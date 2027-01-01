// Avaliações no COMPUTADOR — central com avisos (layout 2027, gn-avaliacoes-central.js).
// Pedido do Tiago (31/12/2026, "Montar o próximo"): o mesmo layout dos outros apps.
// Cobra:
//  - a avaliação feita na central grava IGUAL à feita no layout antigo (mesmas respostas, mesma nota), e corrigir, excluir e
//    começada também; abrir telas não grava nada nem busca tabela a mais;
//  - os textos dos três relatórios e o ranking são os de sempre;
//  - direita: a mesma conta da trava (gnAvalAcesso.calcular), Avaliar leva nome e cargo, Continuar abre onde parou, e as 12
//    perguntas não deixam pular o nome e o cargo; a rolagem dela não volta ao topo a cada resposta;
//  - permissões: gerente sem ranking, aba desligada some, "Todas as lojas" só tem ranking;
//  - sem Escala, login, sair, sem internet, trava por cima e erro no desenho; escuro só na central, sem gravar escolha;
//  - nada ilegível, vazando ou em cima do outro em 1100, 1366 e 1920 px; Antigo, < 1100 px e celular como antes.
// Contraprova: com o arquivo do origin/main (ARQ_AVAL) falha na espera da central. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const AVAL = process.env.ARQ_AVAL || CAMINHOS.pub('gn-avaliacoes.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900)); };

// 31/12/2026, quinta. Ana, Elisa, Fabi, Gustavo, Helena e Jonas em dia; 7 vencidos; Marina novata.
const N = ['Ana Exemplo', 'Beto Teste', 'Caio Modelo', 'Duda Exemplo', 'Elisa Aparecida Teste dos Santos', 'Fabi Modelo', 'Gustavo Exemplo', 'Helena Teste', 'Igor Modelo', 'Jonas Exemplo', 'Kátia Teste', 'Francisco das Chagas Modelo Oliveira', 'Marina Exemplo', 'Nilo Teste'];
const CG = ['Garçom/Garçonete', 'Cozinha', 'Copa', 'Caixa', 'Garçom/Garçonete', 'ASG', 'Cozinha', 'Estoquista', 'Garçom/Garçonete', 'Cozinha', 'Copa', 'Sub-Gerente', 'Recepcionista', 'ASG'];
const EQUIPE = N.map((nome, i) => ({ nome, setor: 'Salão', inicio_contrato: i === 12 ? '2026-12-05' : '2024-01-10', dias: ['PRESENTE', 'PRESENTE', 'FOLGA', 'PRESENTE', 'PRESENTE', 'PRESENTE', 'FOLGA'] }));
const AV = (id, i, data, fin, b) => ({ id, colaborador: N[i], cargo: CG[i], data, criadaEm: data, finalizada: fin, loja: 'Caxias', avaliador: 'Rê', pontualidade: b, uniforme: Math.min(5, b + 1),
  criteriosSetor: Array.from({ length: fin ? 10 : 4 }, (_, k) => Math.max(1, Math.min(5, b + (k % 3) - 1))), autoavaliacao: fin ? 'B' : '', planoAcao: fin ? 'Treinar o cardápio novo.' : '', faltasPeriodo: 0, faltasJanelaDias: 90 });
const AVS = [AV(1, 0, '2026-12-10', true, 5), AV(2, 0, '2026-10-12', true, 4), AV(3, 3, '2026-08-26', true, 3), AV(4, 1, '2026-12-29', false, 4), AV(5, 4, '2026-11-20', true, 4), AV(6, 5, '2026-12-02', true, 2), AV(7, 6, '2026-10-15', true, 4), AV(8, 7, '2026-12-18', true, 5), AV(9, 8, '2026-09-12', true, 3), AV(10, 9, '2026-11-30', true, 3)];
const REDE = { BANGU: AVS.slice(0, 7).map(a => ({ ...a, pontualidade: 2 })), 'NORTE SHOPPING': AVS.slice(2, 3), BOULEVARD: AVS.slice(4, 9) };

let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 720, cargo: 'gerente', central: true, sessao: true, loja: 'CAXIAS', avs: AVS }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', isMobile: o.w < 768, hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-31T11:20:00-03:00');
  const pediu = [], gravou = [], erros = [], x = { falha: false, lista: o.avs, aceita: true }; let versao = 1;
  await ctx.route(/^https:\/\/(?!ncx)/, r => r.abort());
  await ctx.route('**/rest/v1/**', r => { const q = r.request(), t = decodeURIComponent(q.url().split('/rest/v1/')[1]), m = q.method(), j = (d, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(d) });
    if (/^gn_avaliacoes_colab/.test(t)) {
      if (x.falha) return r.abort();
      // O banco de mentira guarda o que recebe: sem isso o app relê o velho e grava de novo.
      if (m === 'PATCH' || m === 'POST') { const b = q.postDataJSON(); gravou.push(b); x.lista = b.all_data; versao++; return j([{ updated_at: 'v' + versao }]); }
      pediu.push('gn_avaliacoes_colab');
      if (/loja=eq\./.test(t)) return j([{ all_data: x.lista, updated_at: 'v' + versao }]);
      return j([{ loja: 'CAXIAS', all_data: x.lista }].concat(Object.keys(REDE).map(l => ({ loja: l, all_data: REDE[l] }))));
    }
    if (!/GET|HEAD/.test(m)) return j([]);
    pediu.push(t.split('?')[0]);
    if (/^gn_comissoes\?.*select=w0:/.test(t)) return o.semEscala ? j({ message: 'erro' }, 500) : j([{ w0: EQUIPE, w1: null, w2: null }]);
    if (/^gn_comissoes\?/.test(t)) { const l = {}; (t.match(/s\d+(?=:all_data)/g) || []).forEach(k => { l[k] = EQUIPE; }); return j([l]); }
    return j([]); });
  await ctx.addInitScript(o => { try {
    if (o.sessao) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: o.loja, cargo: o.cargo, ts: Date.now(), permissoes: Object.assign({ avaliacoes: true, master: o.cargo === 'mestre' }, o.abas ? { avaliacoes_abas: o.abas } : {}) }));
    // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.removeItem('gn_av_pc'); if (o.celular) localStorage.removeItem('gn_av_equipe'); }
    if (o.tema) { localStorage.setItem('gn_tema', o.tema.replace('metal-', '')); if (/metal/.test(o.tema)) localStorage.setItem('gn_acabamento', 'metal'); }
  } catch (e) {}
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copiado = t; return Promise.resolve(); } } });
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso,[id^="gn-"][id$="-bloqueio"],#gn-desp-overlay,#gn-vend-overlay,#gn-validade-aviso,#gn-cracha-aviso{display:none!important}'; document.head.appendChild(s); });
  }, { ...o, avs: null });
  const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => { x.pergunta = d.message(); return x.aceita ? d.accept() : d.dismiss(); });
  for (let t = 1; ; t++) {
    await page.goto('file://' + AVAL);
    try { await page.waitForFunction(o => !!window.gnAvalCentral && document.getElementById('root').children.length > 0 && (!o.sessao || o.loja === 'GERAL' || /Ana Exemplo/.test(document.getElementById('root').innerText) || !!document.getElementById('av-equipe')), { sessao: o.sessao, loja: o.loja }, { timeout: 15000 }); break; }
    catch (e) { if (t >= 2) { console.log('FALHOU: as Avaliações não carregaram (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.waitForTimeout(500);
  return Object.assign(x, { ctx, page, pediu, gravou, erros });
}
const calma = (page, ms) => page.waitForTimeout(ms || 130);
const toca = async (page, sel) => { await page.click(sel, { timeout: 5000 }); await calma(page); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)], $ = i => document.getElementById(i), t = e => e ? e.innerText.replace(/\s+/g, ' ').trim() : '';
  return { on: document.body.classList.contains('avc-on'), menu: vis($('sidebar-nav')), pe: !!document.querySelector('.av-nav'), col: vis($('avc-col')), lado: vis($('avc-lado')),
    partes: l('#avc-col button').map(b => b.dataset.avcIr).join(), ativa: (document.querySelector('#avc-col button.on') || { dataset: {} }).dataset.avcIr, selo: t(document.querySelector('#avc-col i')),
    tela: ['avc-equipe', 'avc-relatorio', 'avc-ranking', 'avt-form', 'avt-ficha'].filter(i => $(i)).join(), q: ($('avt-form') || { dataset: {} }).dataset.q, placar: t($('av-eq-hero')), nums: l('.avc-n').map(t), linhas: l('#avc-lista .avc-l:not(.cab)').map(t),
    falta: l('#avc-lado [data-avc-falta]').map(b => b.closest('.avc-p').dataset.avcPessoa + ':' + b.textContent), perto: l('#avc-lado [data-avc-perto]').map(b => b.closest('.avc-p').dataset.avcPessoa), ladoTxt: t($('avc-lado')),
    tema: document.documentElement.getAttribute('data-tema') || 'claro', rol: document.documentElement.scrollWidth - innerWidth };
});
const semHora = l => l.map(a => { const b = { ...a }; delete b.id; return b; });
// Layout antigo: botões pelo texto.
const antigo = async (page, t) => { const r = await page.evaluate(t => { const b = [...document.querySelectorAll('#root button')].find(x => x.innerText.trim().startsWith(t)); if (b) b.click(); return !!b; }, t); if (!r) throw new Error('sem botão ' + t); await calma(page, 90); };
const NOTAS = [4, 5, 3, 4, 5, 2, 4, 5, 3, 1, 5, 4];
const CONTRASTE = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lu = x => x.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = new Set();
  document.querySelectorAll('#root *,#avc-lado *,#avc-col *,#avc-busca *').forEach(e => {
    const R = e.getBoundingClientRect(); if (!R.width || !R.height || e.closest('option,:disabled')) return;
    if (![...e.childNodes].some(n => n.nodeType === 3 && /[\wÀ-ú]/.test(n.textContent))) return;
    const st = getComputedStyle(e); if (st.visibility === 'hidden') return;
    const pilha = []; let k = e; while (k) { const s = getComputedStyle(k), g = s.backgroundImage.includes('gradient') && s.backgroundImage.match(/rgba?\([^)]+\)/g), c = g && rgb(g[g.length - 1]); pilha.push(c && c[3] > .98 ? c : rgb(s.backgroundColor)); if (pilha[pilha.length - 1][3] > .98) break; k = k.parentElement; }
    let bg = [255, 255, 255, 1]; pilha.reverse().forEach(x => { bg = over(x, bg); });
    const fg = over(rgb(st.color), bg), a = lu(fg), d = lu(bg), z = (Math.max(a, d) + .05) / (Math.min(a, d) + .05);
    // Branco no laranja da marca (3,6:1) é o botão de todos os apps; letra grossa de 13,5 px ou mais.
    const marca = /^rgb\(232, 88, 10\)$/.test(getComputedStyle(e).backgroundColor) && +st.fontWeight >= 800 && parseFloat(st.fontSize) >= 13.5;
    if (z < (marca ? 3.5 : 4.4)) out.add(e.textContent.trim().slice(0, 26) + ' ' + z.toFixed(1));
    if (parseFloat(st.fontSize) < 12) out.add(e.textContent.trim().slice(0, 26) + ' letra ' + st.fontSize);
  });
  return [...out].slice(0, 8);
};
// O que passa da coluna do meio ou da direita, é cortado por dentro ou fica em cima do outro.
const MAL = () => { const lim = innerWidth - document.getElementById('avc-lado').offsetWidth, out = [];
  document.querySelectorAll('#root *,#avc-lado *').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && q.right > (e.closest('#avc-lado') ? innerWidth : lim) + 1) out.push('vaza ' + (e.className || e.tagName)); });
  const l = [...document.querySelectorAll('.avc-cab > *,.avc-nums > *,.avc-filtros > *,.avc-l > *,.avc-r > *,.avc-rel > *,.avc-p > *,.avc-q > *,.avt-cab > *,.avt-nota,.avt-card,#avc-col button')].filter(e => e.getBoundingClientRect().width > 0), c = l.map(e => e.getBoundingClientRect());
  l.forEach((a, i) => { if (!/INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.clientWidth && a.scrollWidth > a.clientWidth + 2) out.push('corta ' + a.className + ' ' + a.textContent.trim().slice(0, 24));
    l.forEach((b, j) => { if (j <= i || a.contains(b) || b.contains(a)) return; const p = c[i], q = c[j]; if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push((a.className || a.tagName) + ' x ' + (b.className || b.tagName) + ' ' + b.textContent.slice(0, 20)); }); });
  return [...new Set(out)].slice(0, 5); };

(async () => {
  browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const partes = [
    async () => {   // ── a tela inicial e o que ela não faz
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      let r = await ler(n.page); const v = await ler(a.page);
      check('1366 px: entram a coluna e a direita; o menu lateral e o do pé saem', r.on && r.col && r.lado && !r.menu && !r.pe && r.tela === 'avc-equipe', r);
      check('antigo: menu lateral e do pé de sempre, sem nada da central', !v.on && v.menu && v.pe && !v.col && !v.lado && v.tema === 'claro', v);
      check('gerente: Equipe e Relatórios, sem Ranking', r.partes === 'home,lista,relatorio,buscar,tema,antigo,sair' && r.ativa === 'lista', r.partes);
      const conta = await n.page.evaluate(async avs => { const f = await gnAvalEquipe.carregarFuncs('Caxias'), c = gnAvalAcesso.calcular(f, avs); return { emDia: c.emDia, total: c.total, pct: c.pct, falta: c.vencidos.map(p => p.nome).sort(), prazo: c.prazo, lib: c.faltaPraLiberar }; }, AVS);
      check('placar e selo: a mesma conta da trava (6 de 13)', conta.emDia === 6 && conta.total === 13 && r.placar.startsWith('6 de 13') && r.placar.includes(conta.pct + '% em dia, 50% libera') && r.selo === String(conta.falta.length), [conta, r.placar, r.selo]);
      check('os quatro números são os do layout antigo', r.nums.join() === '10 Total,9 Fechadas,2 Ouro,2 Alerta' && /10\s*Total\s*9\s*Fechadas\s*2\s*Ouro\s*2\s*Alerta/.test(await a.page.innerText('#root')), r.nums);
      check('direita: os 7 que faltam, na ordem do celular, com Continuar para a começada', r.falta.map(x => x.split(':')[0]).sort().join() === conta.falta.join() && r.falta.filter(x => /Continuar/.test(x)).join() === 'Beto Teste:Continuar' && /^Duda/.test(r.falta[5]), r.falta);
      check('direita: prazo, quem vence em 30 dias e a novata fora da conta', /Falta 1 para liberar os apps, prazo 16\/01/.test(r.ladoTxt) && r.perto.join() === 'Gustavo Exemplo' && /1 novato .*Marina Exemplo/.test(r.ladoTxt), r.ladoTxt);
      check('a lista tem as 10 avaliações, da mais nova para a mais velha', r.linhas.length === 10 && /Beto Teste/.test(r.linhas[0]) && /Rascunho/.test(r.linhas[0]) && /84%.*Helena.*Ouro/.test(r.linhas[1]) && /subiu 22/.test(r.linhas[2]), r.linhas.slice(0, 3));
      // busca, filtro e ordem dão a mesma lista do antigo
      const nomes = p => p.evaluate(() => [...document.querySelectorAll('#avc-lista .avc-l:not(.cab) b')].map(e => e.textContent).concat([...document.querySelectorAll('#root [style*="font-weight: 700"]')].filter(e => !document.getElementById('avc-lista') && /Exemplo|Teste|Modelo/.test(e.textContent) && !e.children.length).map(e => e.textContent)).join());
      const dif = [];
      for (const [k, txt] of [['nota', 'Nota'], ['nome', 'Nome'], ['ouro', '🥇 Ouro'], ['alerta', '🔴 Alerta'], ['amarelo', '⚠️ Amarelo'], ['padrao', '✅ Padrão']]) {
        await toca(n.page, `[data-avc-chip="${k}"]`); await antigo(a.page, txt); const p = await nomes(n.page), q = await nomes(a.page); if (!p || p !== q) dif.push([k, p, q]); }
      check('filtrar e ordenar dão a mesma lista do layout antigo', !dif.length, dif);
      await toca(n.page, '[data-avc-chip="todos"]'); await n.page.click('#avc-filtro'); await n.page.keyboard.type('exem'); await calma(n.page);
      check('buscar na lista: filtra enquanto digita, sem perder o campo', (await ler(n.page)).linhas.length === 5 && await n.page.evaluate(() => document.activeElement.id === 'avc-filtro' && document.activeElement.value === 'exem'), (await ler(n.page)).linhas);
      for (const p of ['relatorio', 'lista']) await toca(n.page, `#avc-col [data-avc-ir="${p}"]`);
      const tab = l => [...new Set(l)].sort().join();
      check('não busca tabela a mais nem grava ao andar pelas telas', tab(n.pediu) === tab(a.pediu) && !n.gravou.length && !a.gravou.length, [tab(n.pediu), tab(a.pediu), n.gravou.length]);
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── a mesma avaliação nos dois layouts grava igual
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      // central: Avaliar o Caio pela direita
      await toca(n.page, '[data-avc-pessoa="Caio Modelo"] button'); let r = await ler(n.page);
      check('Avaliar, à direita: abre o formulário já com o nome, e a direita vira as 12 perguntas', r.tela === 'avt-form' && r.q === '0' && await n.page.inputValue('#avt-nome') === 'Caio Modelo' && /0 de 12 respondidas/.test(r.ladoTxt) && !r.falta.length, r);
      check('sem cargo, as perguntas à direita não abrem', await n.page.evaluate(() => [...document.querySelectorAll('.avc-q')].filter(b => !b.disabled).map(b => b.dataset.avcQ).join()) === '0');
      await n.page.selectOption('#avt-cargo', 'Copa'); await calma(n.page); await n.page.fill('#avt-avaliador', 'Renata'); await calma(n.page);
      check('com cargo, a direita mostra as perguntas do cargo', /Velocidade na Produção de Bebidas/.test((await ler(n.page)).ladoTxt));
      await toca(n.page, '#avt-comecar');
      let pulou = [];
      for (let i = 0; i < 12; i++) { r = await ler(n.page); if (+r.q !== i + 1) pulou.push([i + 1, r.q]); if (i === 6) await n.page.evaluate(() => { document.getElementById('avc-lado').scrollTop = 90; });
        await n.page.click(`[data-avt-n="${NOTAS[i]}"]`); await calma(n.page, 540); }
      check('tocou na resposta, passa para a próxima, uma por vez', !pulou.length, pulou);
      check('a direita guarda a rolagem entre as respostas', await n.page.evaluate(() => document.getElementById('avc-lado').scrollTop) > 20 || await n.page.evaluate(() => document.getElementById('avc-lado').scrollHeight <= document.getElementById('avc-lado').clientHeight + 20));
      await n.page.click('[data-avt-n="B"]'); await calma(n.page, 540); r = await ler(n.page);
      check('depois das 12 e da autoavaliação, o resumo, com tudo marcado à direita', r.q === '14' && /12 de 12 respondidas/.test(r.ladoTxt) && await n.page.evaluate(() => document.querySelectorAll('.avc-q.sim').length) === 14, r);
      await n.page.fill('#avt-plano', 'Repor o gelo antes do rush.'); await calma(n.page);
      await toca(n.page, '[data-avc-q="5"]'); r = await ler(n.page); const marcada = await n.page.evaluate(() => (document.querySelector('.avt-nota.on') || { dataset: {} }).dataset.avtN);
      check('tocar numa pergunta à direita abre a pergunta, com a resposta marcada', r.q === '5' && marcada === String(NOTAS[4]), [r.q, marcada]);
      await toca(n.page, '[data-avc-q="14"]'); const pctN = await n.page.innerText('#avt-finalizar'); await toca(n.page, '#avt-finalizar'); await calma(n.page, 1900);
      // antigo: a mesma pessoa, as mesmas respostas
      await antigo(a.page, '+ Nova'); const sel = a.page.locator('#root select'); await sel.nth(0).selectOption('Caio Modelo'); await calma(a.page); await sel.nth(1).selectOption('Copa'); await calma(a.page); await a.page.locator('#root input').nth(1).fill('Renata'); await calma(a.page);
      const marca = async (i, q) => { await a.page.evaluate(([i, q]) => { const t = [...document.querySelectorAll('#root button')].filter(b => b.children.length === 2 && /^\d$/.test(b.children[0].textContent)); t[q * 5 + (5 - i)].click(); }, [i, q]); await calma(a.page, 90); };
      await antigo(a.page, 'Próximo'); await marca(NOTAS[0], 0); await marca(NOTAS[1], 1);
      for (let i = 2; i < 12; i++) { await antigo(a.page, 'Próximo'); await marca(NOTAS[i], 0); }
      await antigo(a.page, 'Próximo'); await antigo(a.page, 'B'); await antigo(a.page, 'Próximo'); await a.page.fill('#root textarea', 'Repor o gelo antes do rush.'); await calma(a.page);
      const pctA = (await a.page.innerText('#root')).match(/(\d+)%/)[1]; await antigo(a.page, '✓ Finalizar'); await calma(a.page, 1900);
      check('a nota é a mesma nos dois', pctN.includes(pctA + '%'), [pctN, pctA]);
      const x = semHora(n.lista), y = semHora(a.lista), ordem = l => JSON.stringify(l.map(z => Object.keys(z).sort().map(k => [k, z[k]])));
      check('o que chega ao banco é igual ao do layout antigo', x.length === 11 && ordem(x) === ordem(y), [x.filter(z => z.colaborador === 'Caio Modelo'), y.filter(z => z.colaborador === 'Caio Modelo')]);
      r = await ler(n.page); check('finalizou: volta para a equipe, 7 de 13, e o Caio sai da direita', r.tela === 'avc-equipe' && /^7 de 13/.test(r.placar) && !r.falta.some(z => /Caio/.test(z)) && r.linhas.length === 11, r.placar);
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── continuar, corrigir, excluir, ficha
      const n = await abrir(), p = n.page; let r;
      await toca(p, '[data-avc-pessoa="Beto Teste"] button'); r = await ler(p);
      check('Continuar abre na primeira pergunta sem resposta (7)', r.tela === 'avt-form' && r.q === '7' && /6 de 12 respondidas/.test(r.ladoTxt), r);
      await p.click('[data-avt-n="4"]'); await calma(p, 540); check('o botão do topo diz para onde volta', await p.innerText('#avt-sair') === 'Voltar à equipe');
      await toca(p, '#avt-sair'); await calma(p, 1600); r = await ler(p);
      check('saiu no meio: a resposta ficou gravada, e a pessoa continua começada', r.tela === 'avc-equipe' && n.lista.find(a => a.id === 4).criteriosSetor[4] === 4 && !n.lista.find(a => a.id === 4).finalizada && r.falta.includes('Beto Teste:Continuar'), n.lista.find(a => a.id === 4));
      await p.click('[data-avt-n]', { timeout: 300 }).catch(() => {});
      await toca(p, '[data-avc-av="4"]'); check('tocar na linha da começada abre o formulário dela', (await ler(p)).q === '8'); await p.click('[data-avt-n="5"]'); await toca(p, '#avc-col [data-avc-ir="relatorio"]'); await calma(p, 500); r = await ler(p);
      check('responder e trocar de tela na mesma hora não puxa a tela de volta', r.tela === 'avc-relatorio' && r.ativa === 'relatorio', r);
      await toca(p, '#avc-col [data-avc-ir="lista"]'); await toca(p, '[data-avc-av="1"]'); r = await ler(p); const fic = await p.innerText('#avt-ficha');
      check('tocar na fechada abre a ficha, com as 12 respostas abertas e a evolução', r.tela === 'avt-ficha' && /85%/.test(fic) && /Subiu 22 pontos/.test(fic) && await p.evaluate(() => document.querySelectorAll('[data-avt-resp]').length) === 12 && r.falta.length === 7, fic.slice(0, 300));
      await toca(p, '#avt-copiar'); const wpp = await p.evaluate(() => window.__copiado); check('a ficha copia o relatório individual', /AVALIA[ÇC]/i.test(wpp) && /Ana Exemplo/.test(wpp) && /85%/.test(wpp), String(wpp).slice(0, 200));
      await toca(p, '#avt-corrigir'); await toca(p, '[data-avc-q="3"]'); await p.click('[data-avt-n="2"]'); await calma(p, 540); await toca(p, '[data-avc-q="14"]'); await p.click('#avt-finalizar'); await calma(p, 1900);
      const c = n.lista.find(a => a.id === 1); check('corrigir uma fechada: só a resposta muda, continua fechada, data e nome iguais', c.criteriosSetor[0] === 2 && c.finalizada && c.data === '2026-12-10' && JSON.stringify({ ...c, criteriosSetor: 0, atualizadaEm: 0 }) === JSON.stringify({ ...AVS[0], criteriosSetor: 0, atualizadaEm: 0 }), c);
      n.aceita = false; await toca(p, '[data-avc-av="6"] .x'); await calma(p, 1500); check('excluir pergunta antes, e "não" não apaga', /Excluir/.test(n.pergunta) && n.lista.some(a => a.id === 6));
      n.aceita = true; await toca(p, '[data-avc-av="6"] .x'); await calma(p, 1900); r = await ler(p); check('excluir: sai da lista e do banco, sem abrir a ficha', !n.lista.some(a => a.id === 6) && r.linhas.length === 9 && r.tela === 'avc-equipe' && r.falta.some(z => /Fabi/.test(z)), r.linhas);
      await toca(p, '[data-avc-av="8"]'); await toca(p, '#av-det-novo'); r = await ler(p); check('Avaliar de novo começa outra, com nome e cargo', r.tela === 'avt-form' && r.q === '0' && await p.inputValue('#avt-nome') === 'Helena Teste' && await p.inputValue('#avt-cargo') === 'Estoquista');
      await toca(p, '#avc-col [data-avc-ir="lista"]'); await toca(p, '#avc-nova'); check('+ Nova avaliação abre vazia e não deixa começar sem nome', await p.evaluate(() => document.getElementById('avt-comecar').disabled && !document.getElementById('avt-nome').value)); await toca(p, '#avt-voltar'); check('a seta volta para a equipe', (await ler(p)).tela === 'avc-equipe');
      await toca(p, '#avc-lado [data-avc-perto]'); check('"Ver" de quem vence logo abre a ficha', /Gustavo Exemplo/.test(await p.innerText('#avt-ficha')));
      await p.goBack().catch(() => {}); await calma(p, 300); check('o voltar do navegador sai da ficha, não do app', (await ler(p)).tela === 'avc-equipe');
      // sem internet
      n.falha = true; await toca(p, '[data-avc-pessoa="Beto Teste"] button'); await p.click('[data-avt-n="3"]'); await calma(p, 2300);
      check('sem internet: o aviso aparece e não cobre o botão', await p.evaluate(() => { const e = document.getElementById('av-sem-rede'); if (!e) return false; const q = e.getBoundingClientRect(), b = document.querySelector('.avt-pe .avt-bt'); return q.width > 0 && (!b || q.bottom <= b.getBoundingClientRect().top + 1); }));
      n.falha = false; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await calma(p, 1500); check('voltou a internet: sobe sozinho', n.lista.find(a => a.id === 4).criteriosSetor.length >= 6 && !await p.evaluate(() => !!document.getElementById('av-sem-rede')));
      check('sem erro na tela', !n.erros.length, n.erros); await n.ctx.close();
    },
    async () => {   // ── relatórios, ranking, permissões
      const [n, a] = await Promise.all([abrir({ cargo: 'mestre', loja: 'GERAL' }), abrir({ cargo: 'mestre', loja: 'GERAL', central: false })]);
      await Promise.all([n.page.waitForFunction(() => /Bangu/.test(document.getElementById('root').innerText) && /62%|8\d%|5\d%/.test(document.getElementById('root').innerText)), a.page.waitForFunction(() => /Bangu/.test(document.getElementById('root').innerText))]); await calma(n.page, 400);
      let r = await ler(n.page); check('"Todas as lojas": só o Ranking, sem Equipe nem Nova', r.partes === 'home,mestre,buscar,tema,antigo,sair' && r.tela === 'avc-ranking' && r.ativa === 'mestre' && !await n.page.$('#avc-nova'), r.partes);
      const rk = (p, s) => p.evaluate(s => [...document.querySelectorAll('[data-av-loja]')].map(e => e.dataset.avLoja + (e.innerText.match(/\d+%/) || ['—'])[0]).join(), s);
      const x = await rk(n.page), y = await rk(a.page); check('ranking das lojas: mesma ordem e mesma nota do antigo', x === y && x.split(',').length > 5 && /\d%/.test(x), [x, y]);
      await toca(n.page, '[data-avc-chip="cargo"]'); await antigo(a.page, '👤 Por Cargo'); const cg = p => p.evaluate(() => (document.getElementById('root').innerText.match(/\d+%/g) || []).join()); const cx = await cg(n.page), cy = await cg(a.page); check('ranking por cargo igual', cx === cy && !!cx, [cx, cy]);
      check('direita: loja sem avaliação nenhuma ou parada há mais de 90 dias', /Lojas sem avaliar há mais de 90 dias/.test(r.ladoTxt) && /Norte Shopping última em 26\/08\/2026/.test(r.ladoTxt) && !/Bangu/.test(r.ladoTxt) && !/Caxias última/.test(r.ladoTxt), r.ladoTxt);
      await toca(n.page, '[data-avc-chip="lojas"]'); await toca(n.page, '[data-av-loja="Caxias"]'); await calma(n.page, 700); r = await ler(n.page);
      check('tocar na loja abre a equipe dela; o mestre tem as três partes', r.tela === 'avc-equipe' && /Caxias/.test(await n.page.innerText('.avc-sub')) && r.partes === 'home,lista,relatorio,mestre,buscar,tema,antigo,sair' && /^6 de 13/.test(r.placar), r);
      await antigo(a.page, '🏪'); await a.page.click('[data-av-loja="Caxias"]'); await calma(a.page, 700); await a.page.evaluate(() => _avIrPara('relatorio')); await calma(a.page); await toca(n.page, '#avc-col [data-avc-ir="relatorio"]');
      const txt = p => p.evaluate(() => (document.querySelector('#root textarea') || {}).value || ''), dif = [];
      for (const [k, t] of [['loja', '🏠'], ['individual', '👤'], ['historico', '📈']]) { await toca(n.page, `[data-avc-chip="${k}"]`); await antigo(a.page, t); if (k !== 'loja') { await n.page.selectOption('#avc-rel-quem', 'Ana Exemplo'); await a.page.selectOption('#root select', 'Ana Exemplo'); await calma(n.page); }
        const u = await txt(n.page), v = await txt(a.page); if (u !== v || u.length < 120) dif.push([k, u.length, v.length]); await toca(n.page, '#avc-copiar'); if (await n.page.evaluate(() => window.__copiado) !== v) dif.push([k, 'copiado']); }
      check('os três relatórios: texto e cópia iguais ao layout antigo', !dif.length, dif); check('depois de copiar, o botão confirma', /Copiado/.test(await n.page.innerText('#avc-copiar')));
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]); await n.ctx.close(); await a.ctx.close();
      const s = await abrir({ abas: ['lista'] }); check('aba desligada no cadastro não aparece', (await ler(s.page)).partes === 'home,lista,buscar,tema,antigo,sair'); await s.ctx.close();
      const e = await abrir({ semEscala: true }); r = await ler(e.page); check('sem a Escala: lista e números de sempre, sem placar, e a direita diz o que falta', r.on && r.linhas.length === 10 && !r.placar && r.nums.length === 4 && /há mais de 90 dias: Duda Exemplo, Igor Modelo/.test(r.ladoTxt) && /Sem a equipe da Escala/.test(r.ladoTxt), r.ladoTxt);
      await toca(e.page, '#avc-nova'); check('sem a Escala, dá para avaliar', (await ler(e.page)).tela === 'avt-form'); await e.ctx.close();
    },
    async () => {   // ── busca, tema, antigo, login, travas, erro
      const n = await abrir({ cargo: 'mestre', loja: 'CAXIAS' }), p = n.page; let r = await ler(p);
      check('abre no escuro sem gravar a escolha', r.tema === 'escuro' && await p.evaluate(() => localStorage.getItem('gn_tema') === null && localStorage.getItem('gn_av_pc') === null));
      await p.keyboard.press('/'); await calma(p); await p.keyboard.type('chag'); await calma(p); const ac = await p.evaluate(() => [...document.querySelectorAll('#avc-res button')].map(b => b.innerText.replace(/\s+/g, ' ')));
      check('/ abre a busca e acha a pessoa sem acento', ac.length === 1 && /Francisco das Chagas/.test(ac[0]) && /avaliar/.test(ac[0]), ac); await p.keyboard.press('Enter'); await calma(p); r = await ler(p); check('Enter na busca abre a avaliação dela', r.tela === 'avt-form' && /^Francisco/.test(await p.inputValue('#avt-nome')));
      await p.focus('#avt-avaliador'); await p.keyboard.type('a/b'); check('/ dentro de um campo só escreve', await p.inputValue('#avt-avaliador') === 'a/b' && !await p.$('#avc-busca.open')); await toca(p, '#avc-col [data-avc-ir="lista"]');
      await p.keyboard.press('Control+k'); await calma(p); await p.keyboard.type('zzz'); await calma(p); check('nada encontrado é dito', /Nada com esse nome/.test(await p.innerText('#avc-res'))); await p.keyboard.press('Escape'); await calma(p); check('Esc fecha', !await p.$('#avc-busca.open'));
      await p.evaluate(() => { const d = document.createElement('div'); d.id = 'trv'; d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000'; document.body.appendChild(d); }); await p.keyboard.press('/'); await calma(p); check('com trava por cima, a busca não abre por baixo', !await p.$('#avc-busca.open')); await p.evaluate(() => document.getElementById('trv').remove());
      await toca(p, '#avc-col [data-botao-tema]'); check('o botão de cor abre a escolha de tons', !!await p.$('#gn-tons')); await p.click('[data-tom="metal-claro"]'); await p.click('#gn-tons .fecha'); await calma(p); check('a cor escolhida vale na central', (await ler(p)).tema === 'claro' && await p.evaluate(() => document.documentElement.dataset.acabamento === 'metal'));
      await p.evaluate(() => { localStorage.removeItem('gn_acabamento'); localStorage.removeItem('gn_tema'); localStorage.setItem('gn_av_pc', 'novo'); }); await p.reload(); await p.waitForSelector('#avc-equipe'); await calma(p, 400);
      await toca(p, '[data-avc-pessoa="Beto Teste"] button'); await toca(p, '#avc-col [data-avc-ir="antigo"]'); r = await ler(p); check('Antigo no meio de uma avaliação: o formulário de sempre, claro, na mesma pessoa', !r.on && r.menu && r.tema === 'claro' && /Passo 7\/14/.test(await p.innerText('#root')) && /🌙/.test(await p.innerText('.av-hdr')) && /Beto Teste/.test(await p.innerText('#root')), (await p.innerText('#root')).slice(0, 200));
      await p.reload(); await p.waitForFunction(() => /Ana Exemplo/.test(document.getElementById('root').innerText)); await calma(p, 300); r = await ler(p); check('a escolha do Antigo fica no aparelho', !r.on && r.menu && await p.evaluate(() => localStorage.getItem('gn_av_pc')) === 'antigo'); await toca(p, '#sidebar-nav .avc-voltar'); r = await ler(p); check('"Layout 2027" traz de volta', r.on && r.tela === 'avc-equipe' && !await p.$('.avc-voltar'));
      await p.setViewportSize({ width: 1099, height: 720 }); await calma(p, 300); r = await ler(p); check('abaixo de 1100 px: o de sempre', !r.on && r.menu && r.pe && r.tema === 'claro'); await p.setViewportSize({ width: 1366, height: 720 }); await calma(p, 300); check('e volta ao alargar', (await ler(p)).on);
      await p.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); check('imprimir sai no claro', (await ler(p)).tema === 'claro'); await p.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await calma(p); check('e volta depois', (await ler(p)).tema === 'escuro');
      await toca(p, '#avc-col [data-avc-ir="sair"]'); r = await ler(p); check('Sair leva ao login, sem coluna nem direita', !r.on && !r.col && !r.lado && !!await p.$('#root input[type="password"]'), r);
      check('sem erro na tela', !n.erros.length, n.erros); await n.ctx.close();
      const e = await abrir(); await e.page.evaluate(() => { window.gnAvalEquipe.__m = window.gnAvalEquipe.montar; const m = window.gnAvalEquipe.montar; window.gnAvalEquipe.montar = function () { const x = m.apply(this, arguments); if (x) Object.defineProperty(x.r, 'pct', { get() { throw new Error('quebra de propósito'); } }); return x; }; _avIrPara('relatorio'); }); await calma(e.page); await e.page.evaluate(() => _avIrPara('lista')); await calma(e.page, 500); r = await ler(e.page);
      check('erro no desenho: volta às telas de sempre, com a lista', !r.on && !r.lado && r.menu && /Buscar|Ana Exemplo/.test(await e.page.innerText('#root')) && !await e.page.$('#avc-equipe'), r); await e.ctx.close();
      const c = await abrir({ w: 390, h: 800, celular: true }); r = await ler(c.page); check('celular: Equipe primeiro, como antes', !r.on && !!await c.page.$('#av-equipe') && !!await c.page.$('#av-eq-nova') && !r.col && r.tema === 'claro'); await c.page.click('#av-eq-nova'); await calma(c.page); await c.page.evaluate(() => _avIrPara('lista')); await calma(c.page); await c.page.evaluate(() => [...document.querySelectorAll('[data-av-pessoa="Beto Teste"] button')][0].click()); await calma(c.page);
      check('celular: no formulário o botão continua "Sair"', await c.page.innerText('#avt-sair') === 'Sair'); await c.ctx.close();
    },
  ].concat([[1100, null], [1366, 'claro'], [1920, null], [1280, 'claro'], [1366, 'metal-claro'], [1366, 'metal-escuro']].map(([w, tema]) => async () => {   // ── tamanho e cor em cada tela
    const n = await abrir({ w, h: w > 1500 ? 1000 : 720, cargo: 'mestre', loja: 'CAXIAS', tema }), p = n.page, ruim = [], nome = `${w} px, ${tema || 'escuro'}`;
    const ver = async k => { await calma(p, 200); const c = await p.evaluate(CONTRASTE), m = await p.evaluate(MAL), r = await ler(p); if (c.length || m.length || r.rol > 0) ruim.push([k, c, m, r.rol]); };
    await ver('equipe'); await toca(p, '#avc-nova'); await ver('dados'); await toca(p, '#avt-voltar'); await toca(p, '[data-avc-av="4"]'); await ver('pergunta'); await toca(p, '[data-avc-q="13"]'); await ver('auto'); await toca(p, '[data-avc-q="14"]'); await ver('resumo'); await toca(p, '#avt-sair');
    await toca(p, '[data-avc-av="1"]'); await ver('ficha'); await p.evaluate(() => scrollTo(0, 9e9)); await ver('fim da ficha'); check(nome + ': o fim da ficha não fica embaixo dos botões', await p.evaluate(() => document.getElementById('avt-excluir').getBoundingClientRect().bottom <= document.querySelector('.avt-pe').getBoundingClientRect().top + 1));
    await toca(p, '#avc-col [data-avc-ir="relatorio"]'); await ver('relatório vazio'); await toca(p, '[data-avc-chip="loja"]'); await ver('relatório'); await toca(p, '[data-avc-chip="historico"]'); await p.selectOption('#avc-rel-quem', 'Ana Exemplo'); await ver('evolução'); check(nome + ': o botão de copiar cabe na tela', await p.evaluate(() => document.getElementById('avc-copiar').getBoundingClientRect().bottom <= innerHeight));
    await toca(p, '#avc-col [data-avc-ir="mestre"]'); await calma(p, 400); await ver('ranking'); await toca(p, '[data-avc-chip="cargo"]'); await ver('cargo'); await p.keyboard.press('/'); await ver('busca');
    check(nome + ': nada ilegível, vazando ou em cima do outro nas 11 telas', !ruim.length, ruim); check(nome + ': sem erro', !n.erros.length, n.erros); await n.ctx.close();
  }));
  await Promise.all([0, 1, 2].map(async i => { for (let k = i; k < partes.length; k += 3) { try { await partes[k](); } catch (e) { check('parte ' + k + ' chegou ao fim', false, String(e.stack || e).slice(0, 700)); } } }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + (falhou === 1 ? ' falhou' : ' falharam')); process.exit(falhou ? 1 : 0);
})();
