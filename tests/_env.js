/* Caminhos das suítes, resolvidos a partir do próprio arquivo.
   As suítes nasceram num diretório de rascunho com tudo cravado em caminho absoluto
   (/home/user/gn-apps/..., /tmp/.../scratchpad/...). Isso prendia tudo a uma máquina e
   era o motivo de elas nunca terem entrado no repositório. Aqui a raiz vem de __dirname,
   então funcionam de qualquer clone. */
const path = require('path');
const fs   = require('fs');
const os   = require('os');

const RAIZ     = path.resolve(__dirname, '..');
const PUBLICO  = path.join(RAIZ, 'public');
const FIXTURES = path.join(__dirname, 'fixtures');

/* Qual Chromium usar.

   Três lugares, três respostas, e a escolha é automática:

   - contêiner de desenvolvimento: tem um Chromium pré-instalado em /opt/pw-browsers, e é
     ele que se usa — a versão do Playwright do projeto nem sempre casa com ela, então
     deixar o Playwright resolver sozinho aqui dá "Executable doesn't exist";
   - CI: não existe esse caminho, então devolve undefined e o executablePath nem é passado
     — o Playwright usa o que o `playwright install` acabou de baixar, que casa por
     construção;
   - qualquer outra máquina: GN_CHROMIUM manda, e `GN_CHROMIUM=` (vazio) força o padrão.

   undefined, e não string vazia: com '' o Playwright ainda entra na resolução própria.    */
const CHROMIUM_CONTEINER = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const CHROMIUM = process.env.GN_CHROMIUM !== undefined
  ? (process.env.GN_CHROMIUM || undefined)
  : (fs.existsSync(CHROMIUM_CONTEINER) ? CHROMIUM_CONTEINER : undefined);

// Saída descartável (prints, PDFs gerados no meio do teste).
const TMP = process.env.GN_TMP || path.join(os.tmpdir(), 'gn-testes');
try { fs.mkdirSync(TMP, { recursive: true }); } catch (_) {}

// O arquivo de comparação: várias suítes medem REGRESSÃO contra a versão que está no
// origin/main, e sem ele não dá pra dizer que nada piorou. Fica em public/ porque os
// <script src> dele são relativos — em outra pasta ele carrega pela metade.
const BASE_CHK  = path.join(PUBLICO, '_base_chk.html');
const BASE_HOME = path.join(PUBLICO, '_base_home.html');

/* Espera o app terminar de carregar — de verdade.

   Declaração de função é ICADA: `typeof minhaFuncao === 'function'` fica verdadeiro no
   instante em que o <script> começa, muito antes dos `let` de topo serem avaliados. Quem
   espera só por função e em seguida LÊ uma variável cai em
   "Cannot access 'X' before initialization" — e só sob carga, porque é corrida. Já
   aconteceu em três suítes desta base, cada uma com um nome diferente no erro.

   Então se espera pela leitura das VARIÁVEIS que a suíte vai usar: ler é o que prova que
   a declaração foi alcançada. Passe os nomes que você toca logo depois.

     await CAMINHOS.esperarApp(page, ['LOJA', '_bhRegistros'], ['_bhTodosFuncionarios']);   */
async function esperarApp(page, variaveis, funcoes, tempoMs) {
  await page.waitForFunction(({ vars, fns }) => {
    try {
      for (const f of fns || []) if (typeof window[f] !== 'function') return false;
      // eval, e não window[v]: `let` de topo não vira propriedade de window, então
      // window['_bhRegistros'] seria undefined mesmo depois de inicializado — e a espera
      // passaria sem provar nada. Dentro do try, o TDZ vira false e a espera continua.
      for (const v of vars || []) eval(v);
      return true;
    } catch (e) { return false; }
  }, { vars: variaveis || [], fns: funcoes || [] }, { timeout: tempoMs || 25000 });
}

/* Fixa o dia que a página vê.

   O app muda de comportamento por dia da semana: o card de fechamento de semana não
   aparece na SEGUNDA, que é o dia do pedido e da contagem. Suíte que depende do card
   renderizado passa de terça a domingo e fica vermelha toda segunda — foi exatamente o que
   derrubou três delas na primeira execução do CI, à meia-noite de domingo pra segunda.

   Vermelha que não é defeito é o que faz todo mundo parar de olhar pro CI. Fixando o dia,
   a suíte passa a medir o comportamento que ela quer medir, em vez de medir que dia é hoje.

   setFixedTime, e não install(): as datas passam a responder o instante escolhido, mas os
   temporizadores continuam correndo — senão as próprias esperas das suítes travavam.      */
async function fixarRelogio(ctx, iso) {
  await ctx.clock.setFixedTime(new Date(iso));
}

/* Reload que não perde o que o app já tinha guardado.

   Sob file:// o Chromium nem sempre devolve a mesma partição de armazenamento depois de um
   reload: as últimas escritas de localStorage somem. Não é alguém apagando — grampeei
   Storage.prototype.removeItem/clear e deu ZERO remoção em 18 recarregamentos. Medido neste
   contêiner, com o mesmo roteiro: por file:// perdeu em 1 de 6 e em 3 de 10; servido por
   http://localhost, 12 de 12 limpos. Então é o navegador, e só no file:// — quem usa pelo
   Vercel (https) não passa por isso.

   e2e_tema_escuro já tinha batido nisso e resolveu pra UMA chave conhecida (gn_tema, reposta
   por addInitScript). Aqui vale pra qualquer coisa que o APP tenha gravado, que é o caso de
   quem recarrega pra ver se a tela volta do armazenamento: o dado é escrito pelo app, a
   suíte não sabe a chave nem o conteúdo de antemão.

   Não afrouxa a verificação. O que se cobra do app é LER o que está guardado e remontar a
   tela, e isso continua sendo exercido igual; se o app parar de gravar, o retrato sai vazio
   e a verificação falha do mesmo jeito. Já a GRAVAÇÃO quem confere é a suíte, olhando o
   localStorage antes de recarregar — isso não se terceiriza pro navegador.

   Cada chamada acrescenta um script de inicialização ao page, e eles rodam na ordem em que
   foram adicionados, então o retrato mais novo vence. Chamar duas vezes é seguro; só não
   sirva pra testar REMOÇÃO de chave, porque um retrato antigo a traria de volta.          */
async function recarregarPreservando(page) {
  const guardado = await page.evaluate(() => {
    const o = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k != null) o[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return o;
  });
  await page.addInitScript(dados => {
    try { Object.keys(dados).forEach(k => localStorage.setItem(k, dados[k])); } catch (e) {}
  }, guardado);
  await page.reload();
}

/* Abrir OUTRA página com o que esta já gravou.

   Mesmo defeito do recarregarPreservando, visto de outro ângulo: sob file:// o Chromium às
   vezes entrega à página nova uma partição de armazenamento vazia. Medido no CI em
   14/12/2026 (e2e_validade_loja_certa, com diagnóstico): ao sair do Painel o localStorage
   tinha gn_nav_loja e gn_last_loja = BANGU; na página seguinte, as DUAS chaves voltaram
   null — nem a loja antiga (CAXIAS) estava lá. Não é o app: é a partição. Era a causa das
   vermelhas que mudavam de suíte a cada corrida (validades, loja inativa, visita).

   Use quando a suíte grava numa página e abre OUTRA (ou fecha uma e abre outra) esperando
   ler o mesmo armazenamento. Chame ANTES do goto da página nova.

   `so` diz em que endereço semear (regex no href). Semeia a cada carga desse endereço —
   inclusive na recarga que o próprio app faz (o Check-list se recarrega com ?v=N na
   primeira abertura, e essa recarga também pode cair numa partição vazia). Fora dele não
   semeia: se o app apagar uma chave e for pra outra tela (ex.: "Sair" tira a sessão e
   volta pro Painel), o retrato antigo não volta.                                        */
async function levarArmazenamento(origem, destino, so) {
  const guardado = await origem.evaluate(() => {
    const o = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k != null) o[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return o;
  });
  await destino.addInitScript(([dados, padrao]) => {
    try {
      if (location.protocol === 'about:') return;
      if (padrao && !new RegExp(padrao).test(location.href)) return;
      Object.keys(dados).forEach(k => localStorage.setItem(k, dados[k]));
    } catch (e) {}
  }, [guardado, so ? so.source : null]);
  return guardado;
}

/* O que a página GRAVOU no clique que a fez sair.

   Pra quem testa "clicar leva X pro próximo app": a página seguinte pode abrir com a
   partição vazia (ver levarArmazenamento), e ler o localStorage depois da navegação mede o
   navegador, não o app. Aqui o retrato é tirado na própria página que gravou, logo depois
   do clique — o onclick já rodou (gravou e mandou navegar), mas o documento ainda está
   vivo — e entregue à suíte na hora, por uma função exposta.
   Tentado antes e descartado (CI, 14/12): window.name (às vezes zera ao trocar de
   documento sob file://) e tirar o retrato no pagehide (a entrega não chega a tempo).

     await CAMINHOS.gravarAoSair(page, ['gn_nav_loja', 'gn_last_loja']);
     await clique que navega…
     const g = await CAMINHOS.lerGravadoAoSair(page);   // { gn_nav_loja: '…', … }      */
const _aoSair = new WeakMap();
async function gravarAoSair(page, chaves) {
  if (!_aoSair.has(page)) {
    const caixa = { valor: null };
    _aoSair.set(page, caixa);
    await page.exposeBinding('__gnAoSair', (_src, json) => { caixa.valor = json; });
  }
  _aoSair.get(page).valor = null;   // retrato de uma saída anterior não pode valer
  await page.evaluate(ks => {
    // Na fase de bolha, no window: roda depois do onclick do próprio elemento.
    window.addEventListener('click', () => {
      const o = {};
      ks.forEach(k => { try { o[k] = localStorage.getItem(k); } catch (e) { o[k] = null; } });
      try { window.__gnAoSair(JSON.stringify(o)); } catch (e) {}
    });
  }, chaves);
}
async function lerGravadoAoSair(page) {
  const caixa = _aoSair.get(page);
  for (let t = 0; t < 30 && caixa && caixa.valor == null; t++) await new Promise(r => setTimeout(r, 100));
  if (!caixa || caixa.valor == null) return null;
  try { return JSON.parse(caixa.valor); } catch (e) { return null; }
}

/* O Painel de Gestão abre na VISÃO GERAL desde 12/12/2026 (gn-painel-geral.js): títulos,
   abas e cards do detalhado ficam escondidos atrás da chave "🗂 Aba a aba". As suítes do
   Painel foram escritas medindo o detalhado — então, por padrão, todo navegador de suíte
   começa com a escolha "aba a aba" já feita no aparelho (localStorage gn_painel_modo), como
   faria quem usa o detalhado. Só se a chave ainda não existir: a suíte que mede a visão geral
   (e2e_painel_visao_geral.js) grava 'geral' no próprio script de início e vence, porque os
   scripts de início rodam na ordem em que foram registrados e este é o primeiro.
   Fica aqui porque TODA suíte carrega este arquivo antes de abrir o navegador. */
/* Menu de baixo do Painel (2027, gn-painel-menu.js): no celular ele mostra uma parte do Painel
   por vez e fica fixo por cima do pé da tela. As suítes foram escritas com a tela inteira à
   vista — então começam com o menu desligado ('todas' = tudo como antes). A suíte do menu
   (e2e_painel_menu.js) grava a própria escolha no script de início e vence, como acima. */
const MODO_PAINEL_PADRAO = () => { try {
  if (!localStorage.getItem('gn_painel_modo')) localStorage.setItem('gn_painel_modo', 'abas');
  if (!localStorage.getItem('gn_painel_aba')) localStorage.setItem('gn_painel_aba', 'todas');
  if (!localStorage.getItem('gn_home_aba')) localStorage.setItem('gn_home_aba', 'todas');   // idem, menu da Home da loja (gn-home-menu.js)
  if (!localStorage.getItem('gn_cl_menu')) localStorage.setItem('gn_cl_menu', 'todas');     // idem, menu de baixo do Check-list (gn-checklist-menu.js)
  if (!localStorage.getItem('gn_cl_pc')) localStorage.setItem('gn_cl_pc', 'antigo');       // idem, Check-list no computador como central (gn-checklist-central.js)
  if (!localStorage.getItem('gn_cx_menu')) localStorage.setItem('gn_cx_menu', 'todas');     // idem, menu de baixo do Caixa (gn-caixa-menu.js)
  if (!localStorage.getItem('gn_gj_menu')) localStorage.setItem('gn_gj_menu', 'antigo');     // idem, menu de baixo do Gorjetas (gn-gorjeta-menu.js)
  if (!localStorage.getItem('gn_gj_saldo')) localStorage.setItem('gn_gj_saldo', 'antigo');   // idem, Saldo Pool como conta da semana (gn-gorjeta-saldo.js)
  if (!localStorage.getItem('gn_lj_menu')) localStorage.setItem('gn_lj_menu', 'antigo');     // idem, menu de baixo do Lojas (gn-lojas-menu.js)
  if (!localStorage.getItem('gn_lj_pc')) localStorage.setItem('gn_lj_pc', 'antigo');         // idem, Lojas no computador como central (gn-lojas-central.js)
  if (!localStorage.getItem('gn_topo_linhas')) localStorage.setItem('gn_topo_linhas', 'antigo'); // idem, alto do Pedido em linhas, Pedidos e Lojas (gn-topo-linhas.js)
  if (!localStorage.getItem('gn_pd_menu')) localStorage.setItem('gn_pd_menu', 'antigo');     // idem, menu de baixo do Pedidos (gn-pedidos-menu.js)
  if (!localStorage.getItem('gn_pd_pc')) localStorage.setItem('gn_pd_pc', 'antigo');         // idem, Pedidos no computador como central (gn-pedidos-central.js)
  if (!localStorage.getItem('gn_cx_linhas')) localStorage.setItem('gn_cx_linhas', 'antigo'); // idem, Caixa › Fechar em linhas no celular (gn-caixa-linhas.js)
  if (!localStorage.getItem('gn_cx_pc')) localStorage.setItem('gn_cx_pc', 'antigo');         // idem, Caixa no computador como central (gn-caixa-central.js)
  if (!localStorage.getItem('gn_painel_sel')) localStorage.setItem('gn_painel_sel', 'antigo'); // idem, seletor de lojas em cartões (gn-painel-seletor.js)
  if (!localStorage.getItem('gn_est_menu')) localStorage.setItem('gn_est_menu', 'antigo'); // idem, Estoque do Painel com 5 botões (gn-estoque.js)
  if (!localStorage.getItem('gn_painel_idx')) localStorage.setItem('gn_painel_idx', 'antigo'); // idem, índice de abas do "🗂 Abas" (gn-painel-abas.js)
  if (!localStorage.getItem('gn_painel_enxuto')) localStorage.setItem('gn_painel_enxuto', 'antigo'); // idem, abas do mesmo assunto juntas no Painel (gn-home.html)
  if (!localStorage.getItem('gn_gj_pc')) localStorage.setItem('gn_gj_pc', 'antigo');         // idem, Gorjetas no computador como central (gn-gorjeta-central.js)
  if (!localStorage.getItem('gn_av_pc')) localStorage.setItem('gn_av_pc', 'antigo');         // idem, Avaliações no computador como central (gn-avaliacoes-central.js)
  if (!localStorage.getItem('gn_mn_pc')) localStorage.setItem('gn_mn_pc', 'antigo');         // idem, Manutenção no computador como central (gn-manutencao-central.js)
  if (!localStorage.getItem('gn_iv_pc')) localStorage.setItem('gn_iv_pc', 'antigo');         // idem, Inventário no computador como central (gn-inventario-central.js)
  if (!localStorage.getItem('gn_rh_pc')) localStorage.setItem('gn_rh_pc', 'antigo');         // idem, RH no computador como central (gn-rh-central.js)
  if (!localStorage.getItem('gn_painel_pc')) localStorage.setItem('gn_painel_pc', 'antigo');   // idem, Painel no computador como central (gn-painel-central.js)
  if (!localStorage.getItem('gn_painel_alto')) localStorage.setItem('gn_painel_alto', 'antigo'); // idem, alto do "🗂 Abas" em duas linhas (gn-painel-topo.js)
  if (!localStorage.getItem('gn_painel_folha')) localStorage.setItem('gn_painel_folha', 'antigo'); // idem, linha do acompanhamento por cima (gn-painel-folha.js)
  if (!localStorage.getItem('gn_home_folha')) localStorage.setItem('gn_home_folha', 'antigo'); // idem, cards da Home da loja por cima (gn-home-folha.js)
  if (!localStorage.getItem('gn_ms_enxuto')) localStorage.setItem('gn_ms_enxuto', 'antigo'); // idem, Gorjetas Mestra só com gorjeta (gn-comissoes-mestra.html)
  if (!localStorage.getItem('gn_ck_gestao')) localStorage.setItem('gn_ck_gestao', 'antigo'); // idem, Check-list › Gestão sem a comparação com o ano passado (gn-checklist.html)
  if (!localStorage.getItem('gn_mn_enxuto')) localStorage.setItem('gn_mn_enxuto', 'antigo'); // idem, Manutenção sem a aba Gastos (gn-manutencao.html)
  if (!localStorage.getItem('gn_iv_enxuto')) localStorage.setItem('gn_iv_enxuto', 'antigo'); // idem, Inventário sem as abas vazias (gn-inventario.html)
  if (!localStorage.getItem('gn_gj_pergunta')) localStorage.setItem('gn_gj_pergunta', 'antigo'); // idem, pergunta do saldo guardado (gn-gorjeta-pergunta.js)
  if (!localStorage.getItem('gn_gj_historico')) localStorage.setItem('gn_gj_historico', 'antigo'); // idem, Log e Auditoria das Gorjetas numa aba só (gn-gorjeta-historico.js)
  if (!localStorage.getItem('gn_lj_enxuto')) localStorage.setItem('gn_lj_enxuto', 'antigo'); // idem, Lojas sem as telas antigas (gn-lojas.html)
  if (!localStorage.getItem('gn_fichas_oficial')) localStorage.setItem('gn_fichas_oficial', 'antigo'); // idem, ficha oficial só para ler no Pedidos e no Lojas (gn-fichas-ver.js)
  if (!localStorage.getItem('gn_rh_menu')) localStorage.setItem('gn_rh_menu', 'antigo');     // idem, menu de 5 e listas do RH no celular (gn-rh-celular.js)
  if (!localStorage.getItem('gn_rh_folha')) localStorage.setItem('gn_rh_folha', 'antigo');   // idem, informação do RH por cima (gn-rh-folha.js)
  if (!localStorage.getItem('gn_ut_partes')) localStorage.setItem('gn_ut_partes', 'antigo'); // idem, Utensílios em três partes (gn-utens-partes.js)
  if (!localStorage.getItem('gn_av_equipe')) localStorage.setItem('gn_av_equipe', 'antigo'); // idem, Avaliações › Equipe primeiro (gn-aval-equipe.js)
  if (!localStorage.getItem('gn_inv_lista')) localStorage.setItem('gn_inv_lista', 'antigo'); // idem, Patrimônio em lista no celular (gn-inventario-lista.js)
  if (!localStorage.getItem('gn_rh_atencao')) localStorage.setItem('gn_rh_atencao', 'antigo'); // idem, RH da loja › Atenção primeiro (gn-rh-loja.js)
  if (!localStorage.getItem('gn_mn_menu')) localStorage.setItem('gn_mn_menu', 'antigo');     // idem, menu de baixo da Manutenção (gn-manutencao-menu.js)
  if (!localStorage.getItem('gn_mn_lista')) localStorage.setItem('gn_mn_lista', 'antigo');   // idem, uma linha por chamado (gn-manutencao-lista.js)
  if (!localStorage.getItem('gn_mn_folha')) localStorage.setItem('gn_mn_folha', 'antigo');   // idem, informação da Manutenção por cima (gn-manutencao-folha.js)
  if (!localStorage.getItem('gn_pd_folha')) localStorage.setItem('gn_pd_folha', 'antigo');   // idem, informação dos Pedidos por cima (gn-pedidos-folha.js)
  if (!localStorage.getItem('gn_ck_folha')) localStorage.setItem('gn_ck_folha', 'antigo');   // idem, informação do Check-list por cima (gn-checklist-folha.js)
  if (!localStorage.getItem('gn_ck_equipe')) localStorage.setItem('gn_ck_equipe', 'antigo'); // idem, Check-list › Equipe em lista, ficha por pessoa (gn-chk-equipe.js; no computador, gn-chk-pc.js)
  if (!localStorage.getItem('gn_ck_escala')) localStorage.setItem('gn_ck_escala', 'antigo'); // idem, Check-list › Escala por dia, semana e mês (gn-chk-escala.js)
  if (!localStorage.getItem('gn_ck_banco')) localStorage.setItem('gn_ck_banco', 'antigo'); // idem, Check-list › Banco de horas por pessoa (gn-chk-banco.js)
  if (!localStorage.getItem('gn_ms_pc')) localStorage.setItem('gn_ms_pc', 'antigo');         // idem, Mestra no computador como central (gn-mestra-central.js)
  if (!localStorage.getItem('gn_ck_rotina')) localStorage.setItem('gn_ck_rotina', 'antigo'); // idem, Check-list › Rotina em uma linha por item (gn-chk-rotina.js)
  if (!localStorage.getItem('gn_ms_menu')) localStorage.setItem('gn_ms_menu', 'antigo');     // idem, menu de baixo da Mestra (gn-mestra-menu.js)
  if (!localStorage.getItem('gn_gj_folha')) localStorage.setItem('gn_gj_folha', 'antigo');   // idem, informação do Gorjetas e da Mestra por cima (gn-gorjeta-folha.js)
  if (!localStorage.getItem('gn_lj_folha')) localStorage.setItem('gn_lj_folha', 'antigo');   // idem, informação do Lojas por cima (gn-lojas-folha.js)
  if (!localStorage.getItem('gn_cx_folha')) localStorage.setItem('gn_cx_folha', 'antigo');   // idem, informação do Caixa por cima (gn-caixa-folha.js)
} catch (e) {} };
try {
  const pw = require('playwright');
  const tipos = [pw.chromium, pw.firefox, pw.webkit].filter(Boolean);
  const comModo = async ctx => { try { await ctx.addInitScript(MODO_PAINEL_PADRAO); } catch (e) {} return ctx; };
  const embrulharBrowser = browser => {
    if (!browser || browser.__gnModoPainel) return browser;
    browser.__gnModoPainel = true;
    const novoCtx = browser.newContext.bind(browser);
    browser.newContext = async (...a) => comModo(await novoCtx(...a));
    const novaPag = browser.newPage.bind(browser);
    browser.newPage = async (...a) => { const pg = await novaPag(...a); try { await pg.addInitScript(MODO_PAINEL_PADRAO); } catch (e) {} return pg; };
    return browser;
  };
  tipos.forEach(t => {
    if (t.__gnModoPainel) return;
    t.__gnModoPainel = true;
    const lancar = t.launch.bind(t);
    t.launch = async (...a) => embrulharBrowser(await lancar(...a));
    if (t.launchPersistentContext) {
      const lancarPers = t.launchPersistentContext.bind(t);
      t.launchPersistentContext = async (...a) => comModo(await lancarPers(...a));
    }
  });
} catch (e) { /* sem playwright instalado (ex.: só listando as suítes): nada a fazer */ }

/* Caixa com crachá (22/12/2026). As 7 tabelas do caixa gravam por rpc/gn_caixa_gravar. Suíte que
   já imitava a tabela (POST/PATCH/DELETE em /rest/v1/gn_caixa_...) chama isto DEPOIS das rotas
   dela: quem está logado passa a ter crachá, e a chamada da função chega às rotas da suíte com a
   tabela, a ação, o id e o corpo que ela já esperava — e a resposta volta como a função daria. */
async function caixaComCracha(ctx) {
  await ctx.addInitScript(() => Object.defineProperty(window, 'gnCrachaDe', { get: () => () => 'cracha-de-teste', set() {}, configurable: true }));
  await ctx.route('**/rest/v1/rpc/gn_caixa_gravar', r => {
    const q = r.request(), p = JSON.parse(q.postData() || '{}');
    return r.fallback({ url: q.url().replace(/rpc\/gn_caixa_gravar.*$/, p.p_tabela + (p.p_id ? '?id=eq.' + p.p_id : '')),
      method: p.p_acao, postData: p.p_dados ? JSON.stringify(p.p_dados) : undefined });
  });
}

module.exports = {
  RAIZ, PUBLICO, FIXTURES, CHROMIUM, TMP, BASE_CHK, BASE_HOME, esperarApp, caixaComCracha, fixarRelogio,
  recarregarPreservando, levarArmazenamento, gravarAoSair, lerGravadoAoSair,
  pub: n => path.join(PUBLICO, n),
  fix: n => path.join(FIXTURES, n),
};
