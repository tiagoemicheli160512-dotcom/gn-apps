// Avaliações no celular: uma pergunta por vez e ficha da pessoa (gn-aval-tela.js, opção A da prévia de
// 26/12/2026). Tocar na resposta passa para a próxima; o resumo deixa mudar uma só; as fichas entram no
// lugar de "Feitas" e "Relatórios"; o voltar do celular anda uma tela. A gravação continua a de sempre.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs');
const AVAL = process.env.ARQ_AVAL || CAMINHOS.pub('gn-avaliacoes.html');
const FOTOS = process.env.FOTOS || '';
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 600))); c ? ok++ : falhou++; };

const P = (nome, extra) => Object.assign({ nome, setor: 'Salão', inicio_contrato: '2024-01-10', dias: ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'] }, extra || {});
const EQUIPE = [P('Ana Souza', { _nomesAnteriores: ['Ana S. garçonete'] }), P('Beto Lima', { setor: 'Cozinha' }), P('Caio Ramos'), P('Duda Alves')];
const AV = (id, colaborador, data, fin, extra) => Object.assign({ id, colaborador, cargo: 'Caixa', avaliador: 'Rita', data, criadaEm: data, finalizada: fin, loja: 'Caxias', pontualidade: 4, uniforme: 4, criteriosSetor: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4], autoavaliacao: 'B', planoAcao: '' }, extra || {});
const AVS = () => [
  AV('a0', 'Ana S. garçonete', '2026-06-10', true, { pontualidade: 5 }),                    // regra antiga, nome antigo
  AV('a1', 'Ana Souza', '2026-10-15', true),
  AV('a2', 'Ana Souza', '2026-12-10', true, { pontualidade: 5, uniforme: 5, criteriosSetor: [5, 5, 5, 5, 5, 5, 5, 5, 5, 2], planoAcao: 'Chegar 10 minutos antes.' }),
  AV('b1', 'Beto Lima', '2026-12-19', false, { uniforme: 0, criteriosSetor: [3], autoavaliacao: '' }),
  AV('d1', 'Duda Alves', '2026-08-26', true),
  AV('z1', 'Zeca Saiu', '2026-11-02', true, { pontualidade: 1, uniforme: 1, criteriosSetor: Array(10).fill(1) })];

(async () => { try {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const abrir = async ({ largura, com, abas, loja } = {}) => {
    const x = await browser.newContext({ viewport: { width: largura || 390, height: 800 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(x, '2026-12-20T10:00:00');
    await x.addInitScript(([com, abas, loja]) => { try {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome: 'Renata', cargo: 'gerente', loja, permissoes: Object.assign({ avaliacoes: true }, abas ? { avaliacoes_abas: abas } : {}), ts: Date.now() }));
      if (com) localStorage.setItem('gn_av_equipe', 'novo'); else localStorage.setItem('gn_av_equipe', 'antigo');
      window.__copiado = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copiado.push(t); return Promise.resolve(); } } });
      const por = () => { if (document.getElementById('t-sem-travas') || !(document.head || document.documentElement)) return;
        const st = document.createElement('style'); st.id = 't-sem-travas';
        st.textContent = '[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-senha-curta-aviso,#gn-cracha-aviso{display:none!important;pointer-events:none!important}';
        (document.head || document.documentElement).appendChild(st); };
      por(); document.addEventListener('DOMContentLoaded', por);
    } catch (e) {} }, [com !== false, abas || null, loja || 'CAXIAS']);
    await x.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    const nuvem = { avs: AVS(), rev: 1 };
    await x.route('**/rest/v1/**', r => {
      const q = r.request(), u = decodeURIComponent(q.url());
      const json = (b, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/\/gn_avaliacoes_colab/.test(u)) {
        if (q.method() === 'GET') return json([{ loja: 'CAXIAS', all_data: nuvem.avs, updated_at: 't' + nuvem.rev }]);
        nuvem.avs = JSON.parse(q.postData()).all_data; nuvem.rev++;
        return json([{ loja: 'CAXIAS', updated_at: 't' + nuvem.rev }]);
      }
      if (/\/gn_comissoes\?.*w0:/.test(u)) return json([{ w0: EQUIPE, w1: null, w2: null }]);
      if (/\/gn_lojas\?.*select=all_data/.test(u)) return json([{ all_data: { utensilios_saldo: Object.fromEntries(Array.from({ length: 25 }, (_, i) => ['u' + i, 1])) } }]);
      return json([]);
    });
    const p = await x.newPage(); p.on('pageerror', e => erros.push(String(e)));
    p.respostaDialogo = true; p.perguntas = [];
    p.on('dialog', d => { p.perguntas.push(d.message()); p.respostaDialogo ? d.accept() : d.dismiss(); });
    await p.goto('file://' + AVAL); await p.waitForSelector('#root button'); await p.waitForTimeout(1200);
    return { p, x, nuvem };
  };
  const txt = p => p.evaluate(() => document.getElementById('root').innerText.replace(/\s+/g, ' '));
  const toca = async (p, sel, ms) => { try { await p.tap(sel, { timeout: 4000 }); } catch (e) { check('toque em ' + sel, false, String(e.message).split('\n').slice(0, 3)); } await p.waitForTimeout(ms || 150); };
  const q = p => p.evaluate(() => { const e = document.getElementById('avt-form'); return e ? +e.dataset.q : null; });
  const responde = async (p, n) => toca(p, `[data-avt-n="${n}"]`, 560);
  const larga = p => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const foto = async (p, n) => { if (FOTOS) await p.screenshot({ path: FOTOS + '/av_' + n + '.png' }); };

  // ── Uma pergunta por vez ──
  let { p, x, nuvem } = await abrir();
  await toca(p, '[data-av-pessoa="Duda Alves"] button');
  check('Avaliar abre com o nome e o cargo da última vez', await q(p) === 0 && await p.inputValue('#avt-nome') === 'Duda Alves' && await p.inputValue('#avt-cargo') === 'Caixa');
  await foto(p, '1_dados');
  await toca(p, '#avt-voltar');
  check('voltar dos dados fecha o formulário', await q(p) === null && await p.evaluate(() => !!document.getElementById('av-equipe')));
  await toca(p, '[data-av-pessoa="Caio Ramos"] button');
  check('sem cargo não começa, e diz o que falta', await p.evaluate(() => { const b = document.getElementById('avt-comecar'); return b.disabled && /cargo/.test(b.innerText); }));
  await p.selectOption('#avt-cargo', 'Caixa'); await p.waitForTimeout(100);
  await p.fill('#avt-data', '2027-01-05'); await p.waitForTimeout(100);
  check('data no futuro não começa', await p.evaluate(() => { const b = document.getElementById('avt-comecar'); return b.disabled && /futuro/.test(b.innerText); }));
  await p.fill('#avt-data', '2026-12-20'); await p.waitForTimeout(100);
  await p.fill('#avt-avaliador', 'Renata'); await p.waitForTimeout(100);
  await toca(p, '#avt-comecar');
  check('Começar vai para a pergunta 1', await q(p) === 1 && /Pergunta 1 de 12/.test(await txt(p)) && await p.locator('.avt-nota').count() === 5);
  await foto(p, '2_pergunta');
  await responde(p, 5);
  check('tocou, passou para a 2', await q(p) === 2 && /Uniforme/.test(await txt(p)));
  // toque duplo não responde a seguinte
  const cx = await p.locator('[data-avt-n="4"]').boundingBox();
  await p.touchscreen.tap(cx.x + 60, cx.y + 25); await p.waitForTimeout(260); await p.touchscreen.tap(cx.x + 60, cx.y + 25); await p.waitForTimeout(500);
  check('toque duplo não responde a pergunta seguinte', await q(p) === 3 && await p.locator('.avt-nota.on').count() === 0, await q(p));
  await responde(p, 3); await responde(p, 2);
  check('chegou na 5', await q(p) === 5);
  // voltar do celular anda uma pergunta
  await p.goBack().catch(() => {}); await p.waitForTimeout(250);
  check('voltar do celular: pergunta 4, com a resposta marcada', await q(p) === 4 && await p.evaluate(() => (document.querySelector('.avt-nota.on') || { dataset: {} }).dataset.avtN) === '2', await q(p));
  await p.goBack().catch(() => {}); await p.waitForTimeout(250);
  check('de novo: pergunta 3', await q(p) === 3, await q(p));
  await toca(p, '#avt-seguir');
  check('Seguir sem mudar', await q(p) === 4);
  await responde(p, 3);
  check('mudou a 4 e pulou para a primeira sem resposta', await q(p) === 5);
  await toca(p, '#avt-voltar'); await toca(p, '#avt-voltar');
  check('botão voltar da tela também anda uma', await q(p) === 3);
  await toca(p, '#avt-sair');
  check('Sair volta para a equipe com o rascunho guardado', /Continuar/.test(await p.evaluate(() => document.querySelector('[data-av-pessoa="Caio Ramos"]').innerText)));
  await toca(p, '[data-av-pessoa="Caio Ramos"] button');
  check('Continuar cai na pergunta que falta', await q(p) === 5, await q(p));
  // trocar o cargo com resposta dada pergunta antes
  for (let i = 0; i < 5; i++) await toca(p, '#avt-voltar');
  p.respostaDialogo = false; await p.selectOption('#avt-cargo', 'Copeira').catch(async () => { const v = await p.evaluate(() => [...document.querySelectorAll('#avt-cargo option')].map(o => o.value).filter(v => v && v !== 'Caixa')[0]); await p.selectOption('#avt-cargo', v); });
  await p.waitForTimeout(200); p.respostaDialogo = true;
  check('trocar o cargo pergunta, e "não" mantém', p.perguntas.some(t => /apaga as respostas/.test(t)) && await p.inputValue('#avt-cargo') === 'Caixa');
  await toca(p, '#avt-comecar');
  check('Continuar volta para a 5', await q(p) === 5);
  for (let i = 5; i <= 12; i++) await responde(p, 4);
  check('depois da 12, a autoavaliação', await q(p) === 13 && /Quem responde é o funcionário/.test(await txt(p)));
  await foto(p, '3_auto');
  await responde(p, 'A');
  check('e o resumo com a nota', await q(p) === 14 && /%/.test(await p.innerText('#avt-nota-final')) && /Finalizar com \d+%/.test(await p.innerText('#avt-finalizar')), await txt(p));
  await foto(p, '4_resumo');
  const antes = await p.innerText('#avt-finalizar');
  await toca(p, '[data-avt-q="3"]');
  check('tocar na linha abre a pergunta', await q(p) === 3 && /Manter assim/.test(await txt(p)));
  await responde(p, 5);
  check('mudou só essa e voltou para o resumo com a nota nova', await q(p) === 14 && await p.innerText('#avt-finalizar') !== antes);
  await toca(p, '[data-avt-q="4"]'); await toca(p, '#avt-voltar');
  check('voltar, vindo do resumo, volta para o resumo', await q(p) === 14);
  await p.click('#avt-plano'); await p.keyboard.type('Treinar o fechamento'); await p.waitForTimeout(150);
  check('digitar o combinado não perde o foco', await p.inputValue('#avt-plano') === 'Treinar o fechamento');
  await toca(p, '#avt-finalizar', 2600);
  const caio = nuvem.avs.find(a => a.colaborador === 'Caio Ramos');
  check('gravou igual ao formulário de sempre', caio && caio.finalizada && caio.pontualidade === 5 && caio.uniforme === 4 && JSON.stringify(caio.criteriosSetor) === '[5,3,4,4,4,4,4,4,4,4]' && caio.autoavaliacao === 'A' && caio.planoAcao === 'Treinar o fechamento' && caio.avaliador === 'Renata' && caio.data === '2026-12-20' && caio.cargo === 'Caixa', caio);
  check('as outras avaliações não mudaram', JSON.stringify(nuvem.avs.filter(a => a.colaborador !== 'Caio Ramos')) === JSON.stringify(AVS()));
  check('voltou para a equipe, e o Caio está em dia', /^2\s*de 4/.test((await p.innerText('#av-eq-hero')).trim()));

  // ── Fichas ──
  await toca(p, '[data-av-parte="feitas"]');
  const nomes = () => p.evaluate(() => [...document.querySelectorAll('[data-avt-pessoa]')].map(e => e.dataset.avtPessoa));
  check('uma linha por pessoa (Ana com o nome antigo junto)', JSON.stringify(await nomes()) === JSON.stringify(['Ana Souza', 'Caio Ramos', 'Duda Alves', 'Zeca Saiu']), await nomes());
  check('Zeca aparece como fora da Escala, e o rascunho do Beto à parte', /Fora da Escala desta semana Zeca/.test(await txt(p)) && /Beto Lima/.test(await p.innerText('#avt-rascunhos')));
  await foto(p, '5_fichas');
  await p.tap('#avt-busca'); await p.keyboard.type('ána'); await p.waitForTimeout(200);
  check('busca sem acento, sem perder o foco', JSON.stringify(await nomes()) === '["Ana Souza"]' && await p.inputValue('#avt-busca') === 'ána', await nomes());
  await p.fill('#avt-busca', ''); await p.waitForTimeout(150);
  await toca(p, '[data-avt-filtro="vermelho"]');
  check('filtro Alerta', JSON.stringify(await nomes()) === '["Zeca Saiu"]', await nomes());
  await toca(p, '[data-avt-filtro="todos"]');
  await toca(p, '#avt-rel-loja');
  check('relatório da loja copiado', await p.evaluate(() => /RELATÓRIO GERAL DA LOJA/.test(window.__copiado[0])) && /Copiado/.test(await txt(p)));
  await toca(p, '[data-avt-pessoa="Ana Souza"]');
  const f = await txt(p);
  check('ficha: melhor ponto, o que melhorar e o combinado', await p.evaluate(() => !!document.getElementById('avt-ficha')) && /Melhor ponto/.test(f) && /Precisa melhorar [^]*\(2\)/.test(f) && /Chegar 10 minutos antes/.test(f), f);
  check('três avaliações na evolução, a antiga em cinza', await p.locator('.avt-evo button').count() === 3 && await p.locator('.avt-evo button.velha').count() === 1);
  check('subiu contra a anterior da mesma regra', /^Subiu \d+ pontos/.test(await p.innerText('#avt-delta')), await p.innerText('#avt-delta'));
  await foto(p, '6_ficha');
  await toca(p, '[data-avt-av="a1"]');
  check('a de outubro não se compara com a regra antiga', /regra antiga/.test(await p.innerText('#avt-delta')) && /Avaliação de 15\/10\/2026/.test(await txt(p)));
  await toca(p, '[data-avt-av="a2"]');
  await toca(p, '#avt-ver-resp');
  check('as 12 respostas com o texto', await p.locator('[data-avt-resp]').count() === 12 && /Nunca se atrasa/.test(await txt(p)));
  await toca(p, '#avt-copiar'); await toca(p, '#avt-copiar-evo');
  check('WhatsApp individual e evolução (as 3)', await p.evaluate(() => /AVALIAÇÃO DE DESEMPENHO/.test(window.__copiado[1]) && /EVOLUÇÃO/.test(window.__copiado[2]) && /3 avaliação/.test(window.__copiado[2])), await p.evaluate(() => window.__copiado[2]));
  await toca(p, '#avt-corrigir');
  check('corrigir abre no resumo', await q(p) === 14 && /Salvar correção/.test(await txt(p)));
  await toca(p, '[data-avt-q="12"]'); await responde(p, 4); await toca(p, '#avt-finalizar', 2600);
  const a2 = nuvem.avs.find(a => a.id === 'a2');
  check('correção gravada, continua fechada, mesma data', a2.criteriosSetor[9] === 4 && a2.finalizada === true && a2.data === '2026-12-10', a2);
  await toca(p, '[data-avt-pessoa="Zeca Saiu"]');
  p.respostaDialogo = false; await toca(p, '#avt-excluir');
  check('excluir com "não" fica na ficha', await p.evaluate(() => !!document.getElementById('avt-ficha')));
  p.respostaDialogo = true; await toca(p, '#avt-excluir', 2600);
  check('excluir com "sim" tira e volta', !nuvem.avs.some(a => a.id === 'z1') && nuvem.avs.length === 6 && !(await nomes()).includes('Zeca Saiu'));
  await toca(p, '[data-avt-pessoa="Duda Alves"]');
  await p.goBack().catch(() => {}); await p.waitForTimeout(250);
  check('voltar do celular fecha a ficha e fica no app', await p.evaluate(() => !!document.getElementById('av-equipe')) && (await nomes()).length === 3);
  await toca(p, '[data-avt-pessoa="Duda Alves"]'); await toca(p, '#av-det-novo');
  check('Avaliar de novo começa outra, com nome e cargo', await q(p) === 0 && await p.inputValue('#avt-nome') === 'Duda Alves' && await p.inputValue('#avt-cargo') === 'Caixa' && !nuvem.avs.some(a => a.colaborador === 'Duda Alves' && !a.finalizada));
  await x.close();

  // ── Telas estreitas, tudo dentro ──
  await Promise.all([320, 360].map(async largura => {
    const { p, x } = await abrir({ largura });
    let pior = await larga(p);
    await toca(p, '[data-av-parte="feitas"]'); pior = Math.max(pior, await larga(p));
    await toca(p, '[data-avt-pessoa="Ana Souza"]'); pior = Math.max(pior, await larga(p)); await toca(p, '#avt-ver-resp'); pior = Math.max(pior, await larga(p));
    await foto(p, 'ficha_' + largura);
    await toca(p, '#avt-corrigir'); pior = Math.max(pior, await larga(p));
    for (let i = 1; i <= 13; i++) { await toca(p, `[data-avt-q="${i}"]`, 60); pior = Math.max(pior, await larga(p)); await toca(p, '#avt-voltar', 60); }
    check(largura + ' px: nada passa da tela', pior <= 0, pior);
    await x.close();
  }));

  // ── Faixa azul das vendas de 2026 no pé: rolando até o fim, o último botão fica inteiro acima dela ──
  ({ p, x } = await abrir({ largura: 360 }));
  const fimLivre = sel => p.evaluate(async sel => { const f = document.getElementById('gn-vendahist-faixa'); if (!f) return 'sem faixa'; window.scrollTo(0, 9e9); await new Promise(r => setTimeout(r, 80));
    const u = [...document.querySelectorAll(sel)].pop().getBoundingClientRect(); return Math.round(f.getBoundingClientRect().top - u.bottom); }, sel);
  await toca(p, '[data-av-parte="feitas"]');
  let folga = await fimLivre('#avt-rel-loja'); check('faixa não cobre o fim das fichas', folga >= 0, folga);
  await p.evaluate(() => scrollTo(0, 0)); await p.evaluate(() => document.querySelector('[data-avt-pessoa="Ana Souza"]').click()); await p.waitForTimeout(150);
  folga = await fimLivre('#avt-excluir'); check('faixa não cobre o Excluir da ficha', folga >= 0, folga);
  await p.evaluate(() => document.getElementById('avt-corrigir').click()); await p.waitForTimeout(150);
  folga = await fimLivre('[data-avt-q="0"]'); check('faixa não cobre o fim do resumo', folga >= 0, folga);
  await x.close();

  // ── Como antes ──
  ({ p, x } = await abrir({ com: false }));
  await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /^\+ Nova/.test(b.innerText)).click()); await p.waitForTimeout(200);
  check("gn_av_equipe = 'antigo': formulário de 14 passos", /Passo 1\/14/.test(await txt(p)) && await q(p) === null);
  await x.close();
  ({ p, x } = await abrir({ loja: 'MAGLIA' }));
  check('Maglia: telas de sempre, com Relatórios', /Relatórios/.test(await txt(p)) && await p.evaluate(() => !document.getElementById('av-equipe')));
  await x.close();
  ({ p, x } = await abrir({ abas: ['lista'] }));
  await toca(p, '[data-av-parte="feitas"]');
  check('sem permissão de relatórios, sem o relatório da loja', await p.evaluate(() => !document.getElementById('avt-rel-loja') && !!document.querySelector('[data-avt-pessoa]')));
  await x.close();

  check('sem erro de script', !erros.length, erros);
  await browser.close();
  } catch (e) { check('suíte rodou até o fim', false, String(e && e.stack || e).slice(0, 700)); }
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
