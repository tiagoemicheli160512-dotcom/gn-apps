// Inventário (26/12/2026): leitura que falha não apaga a loja, dois aparelhos se somam, o que
// foi lançado sem internet sobe depois, toque duplo não dobra, transferência não some,
// + e − ficam na auditoria, abre no setor que tem item. Comandas fora da Página Inicial.
const CAMINHOS = require('../_env');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');
const ARQ = process.env.ARQ_INV || CAMINHOS.pub('gn-inventario.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); c ? ok++ : falhou++; };
const espera = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };

const item = (id, nome, setor, q, cat) => ({ id, catalogo_id: cat || 'c-' + id, nome, setor, quantidade: q });
const banco = { inv: {}, cat: [], aud: [], perde: 0 };
const zera = () => {
  banco.inv = {
    BANGU: { rev: 1, dados: { items: [], saidas: [], mkt: { 'Cardápio': 5, x1: 3 }, mktCustomItems: [{ id: 'x1', nome: 'Porta guardanapo', icon: '📣' }],
      patrimonio: [item('a', 'Cadeira', 'Salão', 10), item('b', 'Mesa', 'Salão', 4), item('c', 'Forno', 'Cozinha', 1)] } },
    CAXIAS: { rev: 1, dados: { patrimonio: [item('z', 'Cadeira', 'Salão', 7, 'c-a')] } } };
  banco.cat = [{ id: 'c-a', nome: 'Cadeira' }, { id: 'c-b', nome: 'Mesa' }, { id: 'c-c', nome: 'Forno' }]; banco.aud = [];
};
const pat = (l, nome) => (banco.inv[l].dados.patrimonio || []).filter(i => i.nome === nome).map(i => i.quantidade);

(async () => {
  // Por http, como no Vercel: aberto por file:// o Chromium às vezes perde o localStorage ao reabrir a página.
  const srv = http.createServer((q, a) => {
    const n = path.basename(q.url.split('?')[0]), f = n === 'gn-inventario.html' ? ARQ : path.join(path.dirname(ARQ), n);
    fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': n.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); a.end(d); });
  });
  await new Promise(z => srv.listen(0, z));
  const URL_APP = `http://localhost:${srv.address().port}/gn-inventario.html`;
  const b = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const aparelho = async (loja = 'BANGU') => {
    const x = await b.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
    const st = { cai: false, soLe: false, demora: 0 };
    await x.route('**/*', r => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    await x.route('**/rest/v1/**', async r => {
      const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), j = (c, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(c) });
      if (st.cai || (st.soLe && m !== 'GET')) return r.abort();
      if (st.demora) await new Promise(z => setTimeout(z, st.demora));
      if (u.includes('gn_usuarios_publico')) return j([{ nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {} }]);
      if (u.includes('gn_lojas_status')) return j([{ loja_slug: 'campo_grande', ativa: false }]);
      if (u.includes('gn_inventario_cloud')) {
        const l = (/loja=eq\.([^&]+)/.exec(u) || [])[1];
        if (m === 'GET') { const ls = l ? [l] : Object.keys(banco.inv); return j(ls.filter(k => banco.inv[k]).map(k => ({ loja: k, ...JSON.parse(JSON.stringify(banco.inv[k])) }))); }
        const c = q.postDataJSON();
        if (m === 'POST') { banco.inv[c.loja] = { rev: ((banco.inv[c.loja] || {}).rev || 0) + 1, dados: c.dados }; return j([], 201); }
        const rev = (/rev=eq\.(\d+)/.exec(u) || [])[1];
        if (rev && +rev !== banco.inv[l].rev) return j([]);
        banco.inv[l] = { rev: banco.inv[l].rev + 1, dados: c.dados };
        if (banco.perde) { banco.perde--; return r.abort(); }   // gravou, mas a resposta se perdeu
        return j([{ rev: banco.inv[l].rev }]);
      }
      if (u.includes('gn_patrimonio_catalogo')) {
        if (m === 'GET') return j(banco.cat);
        const n = { id: 'n' + banco.cat.length, nome: q.postDataJSON().nome }; banco.cat.push(n); return j([n], 201);
      }
      if (u.includes('gn_inv_auditoria')) { if (m === 'GET') return j(banco.aud); banco.aud.push(q.postDataJSON()); return j([], 201); }
      return j([]);
    });
    await x.addInitScript(l => {
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Mestre', cargo: 'mestre', loja: 'GERAL', permissoes: {}, ts: Date.now() }));
      if (!localStorage.getItem('gn_inv_loja_ativa')) localStorage.setItem('gn_inv_loja_ativa', l);
    }, loja);
    const p = await x.newPage(); p.st = st; p.erros = [];
    p.on('pageerror', e => p.erros.push(e.message)); p.on('dialog', d => d.accept());
    return p;
  };
  const abrir = async p => { await p.goto(URL_APP); await p.waitForSelector('#app:not(.hidden)'); await p.evaluate(() => setTab('patrimonio')); };
  const txt = p => p.locator('#app-content').innerText();
  const mais = (p, id) => p.locator(`.icard:has(#pat-q-${id}) .qty-btn`).last().click();

  zera();
  const A = await aparelho(); A.st.cai = true; await abrir(A);
  await A.evaluate(() => { try { mktAdj('Cardápio', 1, 0); } catch (e) {} });
  A.st.cai = false; await A.waitForTimeout(300);
  check('leitura que falhou: nada é gravado por cima da loja', banco.inv.BANGU.rev === 1 && banco.inv.BANGU.dados.patrimonio.length === 3, banco.inv.BANGU);
  A.st.cai = true; await A.evaluate(() => window._invTentarLer && _invTentarLer()); await A.waitForTimeout(200);
  check('e a tela diz que não conseguiu ler, com "Tentar de novo" e sem o botão +', /Não consegui ler o inventário de Bangu/.test(await txt(A)) && !(await A.locator('#fab').isVisible()), await txt(A));
  A.st.cai = false; await A.getByText('Tentar de novo').click({ timeout: 3000 }).catch(() => {});
  await A.waitForTimeout(400);
  check('Patrimônio abre no setor que tem item (não em Computadores vazio)', /Cadeira/.test(await txt(A)) && /Mesa/.test(await txt(A)), (await txt(A)).slice(0, 200));

  zera();
  const B = await aparelho(); await abrir(A); await abrir(B); await A.waitForTimeout(300);
  await mais(A, 'a'); await espera(() => pat('BANGU', 'Cadeira')[0] === 11);
  await mais(B, 'b'); await espera(() => pat('BANGU', 'Mesa')[0] === 5); await B.waitForTimeout(300);
  check('dois aparelhos: um não apaga o que o outro lançou', pat('BANGU', 'Cadeira')[0] === 11 && pat('BANGU', 'Mesa')[0] === 5, banco.inv.BANGU.dados.patrimonio);
  check('e quem gravou depois já vê o número do outro', await B.locator('#pat-q-a').inputValue() === '11');
  B.st.demora = 400; await mais(B, 'b'); await mais(A, 'c').catch(() => {}); await A.evaluate(() => patAdj('c', 1)); B.st.demora = 0;
  await espera(() => pat('BANGU', 'Mesa')[0] === 6); await A.waitForTimeout(900);
  check('gravações no mesmo instante se somam', pat('BANGU', 'Mesa')[0] === 6 && pat('BANGU', 'Forno')[0] === 2, banco.inv.BANGU.dados.patrimonio);

  zera(); await abrir(A); await A.waitForTimeout(200);
  A.st.cai = true; await mais(A, 'a'); await mais(A, 'a'); await A.waitForTimeout(300);
  check('sem internet: o aviso diz que falta enviar', /Falta enviar/.test(await A.locator('#cloud-badge').innerText()), await A.locator('#cloud-badge').innerText());
  await A.goto(URL_APP); await A.waitForSelector('#app:not(.hidden)'); await A.evaluate(() => setTab('patrimonio')); await A.waitForTimeout(300);
  check('fechou e abriu sem internet: o lançado continua na tela', await A.locator('#pat-q-a').inputValue().catch(() => '') === '12');
  banco.inv.BANGU.dados.patrimonio[1].quantidade = 9; banco.inv.BANGU.rev++;
  A.st.cai = false; await A.evaluate(() => window.dispatchEvent(new Event('online')));
  await espera(() => pat('BANGU', 'Cadeira')[0] === 12); await A.waitForTimeout(400);
  check('a internet voltou: sobe sozinho e soma com o que mudou na nuvem', pat('BANGU', 'Cadeira')[0] === 12 && pat('BANGU', 'Mesa')[0] === 9 && /Salvo/.test(await A.locator('#cloud-badge').innerText()), banco.inv.BANGU.dados.patrimonio);
  banco.perde = 1; await mais(A, 'a'); await A.waitForTimeout(300); await A.evaluate(() => window.dispatchEvent(new Event('online'))); await A.waitForTimeout(600);
  check('gravou mas a resposta se perdeu: reenviar não dobra', pat('BANGU', 'Cadeira')[0] === 13, pat('BANGU', 'Cadeira'));
  check('+ e − ficam registrados (de quanto para quanto), também os feitos sem internet', await espera(() => banco.aud.some(a => a.acao === 'AJUSTAR_QTD' && a.loja === 'BANGU' && a.usuario === 'Mestre' && a.detalhes.item === 'Cadeira' && a.detalhes.qty_antigo === 10 && a.detalhes.qty_novo === 12)), banco.aud);
  await A.fill('#pat-q-b', ''); await A.locator('#pat-q-b').blur(); await A.waitForTimeout(200);
  check('campo apagado não vira zero', pat('BANGU', 'Mesa')[0] === 9 && await A.locator('#pat-q-b').inputValue() === '9');

  zera(); await abrir(A); A.st.demora = 250; await A.locator('#fab').click();
  await A.fill('#fp-nome-novo', 'Telão'); await A.evaluate(() => { addPatrimonioItem(); addPatrimonioItem(); });
  A.st.demora = 0; await espera(() => pat('BANGU', 'Telão').length > 0); await A.waitForTimeout(900);
  check('toque duplo em Salvar: um item só, um nome só no catálogo', pat('BANGU', 'Telão').join() === '1' && banco.cat.filter(c => c.nome === 'Telão').length === 1, [pat('BANGU', 'Telão'), banco.cat]);
  await A.locator('#fab').click(); await A.selectOption('#fp-catalogo', '__novo__'); await A.fill('#fp-nome-novo', 'TELAO '); await A.getByText('✅ Salvar').click(); await A.waitForTimeout(500);
  check('nome igual com outra escrita usa o do catálogo e soma', pat('BANGU', 'Telão').join() === '2' && banco.cat.length === 4, [banco.inv.BANGU.dados.patrimonio, banco.cat.length]);

  zera(); await abrir(A); await A.waitForTimeout(200);
  const enviar = async q => { await A.evaluate(() => openTransferPatrimonio('a')); const op = await A.locator('#ft-destino option').allInnerTexts(); await A.selectOption('#ft-destino', 'CAXIAS'); await A.fill('#ft-qty', String(q)); await A.getByText('✅ Enviar').click(); await A.waitForTimeout(400); return op; };
  A.st.soLe = true; const op = await enviar(3);
  check('loja inativa não aparece como destino', op.includes('Caxias') && !op.some(o => /Campo Grande/.test(o)), op);
  check('sem internet na hora de avisar: a transferência não some', !(banco.inv.CAXIAS.dados.patrimonioTransferencias || []).length && /Aguardando Caxias/.test(await txt(A)));
  A.st.soLe = false; await A.evaluate(() => window.dispatchEvent(new Event('online')));
  await espera(() => (banco.inv.CAXIAS.dados.patrimonioTransferencias || []).length === 1); await A.waitForTimeout(500);
  check('e chega na outra loja quando a internet volta, uma vez só', (banco.inv.CAXIAS.dados.patrimonioTransferencias || []).length === 1 && pat('BANGU', 'Cadeira')[0] === 7, banco.inv);
  const C = await aparelho('CAXIAS'); await abrir(C); await C.waitForTimeout(300);
  await C.evaluate(() => { const id = S.data.patrimonioTransferencias[0].id; confirmarRecebimentoPatrimonio(id); confirmarRecebimentoPatrimonio(id); }); await C.waitForTimeout(900);
  check('recebimento: toque duplo soma uma vez, no item que a loja já tem', pat('CAXIAS', 'Cadeira').join() === '10', banco.inv.CAXIAS.dados.patrimonio);
  await A.evaluate(() => cancelarTransferPatrimonio(S.data.patrimonioTransferencias[0].id)); await A.waitForTimeout(700);
  check('cancelar depois que a outra loja confirmou: não devolve', pat('BANGU', 'Cadeira')[0] === 7 && banco.inv.BANGU.dados.patrimonioTransferencias[0].confirmado, banco.inv.BANGU.dados);
  await enviar(2); await A.evaluate(() => delPatrimonioItem('a')); await A.waitForTimeout(300);
  await A.evaluate(() => cancelarTransferPatrimonio(S.data.patrimonioTransferencias.find(t => !t.confirmado).id)); await A.waitForTimeout(700);
  check('cancelar com o item já excluído devolve a quantidade (recria o item)', pat('BANGU', 'Cadeira').join() === '2' && banco.inv.CAXIAS.dados.patrimonioTransferencias.length === 1, banco.inv);

  await A.evaluate(() => { setTab('marketing'); openSaida('mkt', 'x1'); }); await A.getByText('✅ Confirmar Saída').click(); await A.waitForTimeout(300);
  check('saída de item de marketing da loja: registro com o nome, não com o código', banco.aud.some(a => a.acao === 'SAIDA_ITEM' && a.detalhes.item === 'Porta guardanapo'), banco.aud.slice(-2));
  await A.evaluate(() => { document.querySelector('#selLoja').value = 'RANCHO'; return changeLojaAtiva('RANCHO'); }); await A.waitForTimeout(200);
  check('cabeçalho com o nome da loja (Nova Iguaçu), não o código', /Nova Igua/.test(await A.locator('#hdr-sub').innerText()), await A.locator('#hdr-sub').innerText());
  A.st.demora = 300; const troca = A.evaluate(() => { const x = changeLojaAtiva('BANGU'); mktAdj('Cardápio', 1, 0); return x; }); await troca; A.st.demora = 0; await A.waitForTimeout(400);
  check('toque durante a troca de loja não grava na loja errada', !banco.inv.RANCHO && banco.inv.BANGU.dados.mkt['Cardápio'] === 5, banco.inv.BANGU.dados.mkt);
  await A.evaluate(() => { setTab('relatorio'); relTodasLojas(); }); await A.waitForTimeout(300);
  check('relatório de todas não traz loja inativa', await A.evaluate(() => S.relLojas.includes('CAXIAS') && !S.relLojas.includes('CAMPO GRANDE')));
  check('nenhum erro na tela', ![A, B, C].some(p => p.erros.length), [A.erros, B.erros, C.erros]);

  await A.evaluate(() => setTab('patrimonio')); await A.waitForTimeout(200);
  const larg = async () => A.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.icard button, .mkt-card button')].every(e => e.getBoundingClientRect().right <= innerWidth)]);
  const l1 = await larg(); await A.evaluate(() => setTab('marketing')); const l2 = await larg();
  check('celular (360 px): nenhum botão do Patrimônio ou do Marketing fica fora da tela', [...l1, ...l2].every(Boolean), [l1, l2]);

  const home = fs.readFileSync(process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html'), 'utf8');
  check('Comandas fora da Página Inicial', !/url:\s*'gn-comandas\.html'/.test(home));
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.message); process.exit(1); });
