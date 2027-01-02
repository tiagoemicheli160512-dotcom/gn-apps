// Lançar a nota direto da lista de faltando (Lojas › Notas, dono, 02/01/2027): gn-nota-lancar.js. Dados inventados.
const C = require('../_env'); const { chromium } = require('playwright'); const path = require('path');
const { danfe, chave } = require('../fixtures/nota_danfe'); const FOTOS = process.env.GN_FOTOS;
let ok = 0, falhou = 0;
const check = (n, c, e) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || e === undefined ? '' : ' → ' + JSON.stringify(e).slice(0, 700))); c ? ok++ : falhou++; };
const TK = '11111111-1111-4111-8111-111111111111';
const nf = (numero, fornecedor, nota_valor, nota_digitada) => ({ numero, nota_digitada: nota_digitada || numero, fornecedor, recebido_em: '2027-01-11', nota_valor, recebido: nota_valor, itens: 1, situacao: 'falta' });
const ROWS = [nf('2481630', 'FRIGO EXEMPLO', 1180), nf('905117', 'BEBIDAS EXEMPLO', 300, '905117 / 905118')];
const prov = (cid, und, fx, nota, q, v, em) => ({ catalogo_id: cid, gn_catalogo: { und, und_por_caixa: fx }, gn_recebimentos: [{ nota_numero: nota, qtd_recebida: q, valor_recebido: v, validado_em: em || '2027-01-11T15:00:00Z' }] });
const PROV = [prov('c1', 'KG', null, '2.481.630', 20, 800), prov('c2', 'CX', 12, '002481630', 5, 180), prov('c3', 'UND', null, '2481630', 50, 150), prov('c1', 'KG', null, '2481630', 1.25, 50),
  prov('c3', 'UND', null, '24816301', 9, 9), prov('zz', 'UND', null, '2481630', 3, 30), prov('c3', 'UND', null, '2481630', 0, 0), prov('c2', 'CX', 12, '905117 / 905118', 4, 144), prov('c1', 'KG', null, '2481630', 77, 999, '2026-12-20T15:00:00Z')];
const K = chave({ numero: 2481630 }), K2 = chave({ numero: 2481630, cnpj: '99888777000166' });
const XML = (n, k) => `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${k}"><ide><nNF>${n}</nNF><dhEmi>2027-01-11T10:00:00-03:00</dhEmi></ide><emit><xNome>FRIGO EXEMPLO LTDA</xNome></emit><det nItem="1"><prod><xProd>FAROFA PRONTA</xProd><qCom>50</qCom><uCom>UN</uCom><vUnCom>3</vUnCom></prod></det></infNFe></NFe></nfeProc>`;
(async () => {
  const b = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const px = await b.newPage(); const jpg = await danfe(px, { numero: 2481630 }); await px.close();
  const x = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: FOTOS ? 2 : 1, timezoneId: 'America/Sao_Paulo' });
  await C.fixarRelogio(x, '2027-01-12T12:00:00-03:00');
  const pedidos = []; let fotos = [{ nota_numero: '2481630', arquivo: 'bangu/a.jpg', chave: K, tirada_em: '2027-01-11T15:00:00Z' }], semRede = false, demora = 0, recusa = false;
  await x.route('**/*', r => /^(data|blob|file):/.test(r.request().url()) ? r.continue() : r.abort());
  await x.route('**/rest/v1/**', async r => { const u = decodeURIComponent(r.request().url()), j = v => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
    if (/gn_notas_fotos_loja/.test(u)) { pedidos.push(r.request().postDataJSON()); return recusa ? r.fulfill({ status: 403, contentType: 'application/json', body: '{"code":"42501"}' }) : j(fotos); }
    if (/gn_provisoes\?/.test(u) && /valor_recebido/.test(u) && /und_por_caixa/.test(u)) { if (semRede) return r.abort(); if (demora) await new Promise(f => setTimeout(f, demora)); return j(PROV); }
    return j([]); });
  const baixou = []; await x.route('**/storage/v1/**', r => { baixou.push([r.request().url(), r.request().headers()['x-gn-cracha']]); return r.fulfill({ status: 200, contentType: 'image/jpeg', body: jpg }); });
  const p = await x.newPage(), erros = [], dlg = []; let resp = true; p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(e.message));
  p.on('dialog', d => { dlg.push(d.message()); return resp ? d.accept() : d.dismiss(); });
  await p.goto('file://' + (process.env.ARQ_LOJAS || C.pub('gn-lojas.html')));
  await C.esperarApp(p, ['entradasAll', '_nfFaltando'], ['goTab', 'render']);
  await p.addStyleTag({ content: '#loginOverlay,#gn-vend-overlay,#gn-vendahist-faixa{display:none!important}' });
  const novo = (o = {}) => p.evaluate(async ([rows, o, TK]) => {
    loja = o.loja || 'BANGU'; usuarioAtual = { id: 7, nome: 'Ana', cargo: 'gerente', loja }; abasPermitidas = null; Object.keys(entradasAll).forEach(k => delete entradasAll[k]);
    if (o.semCracha) { gnCrachaLimpar(); localStorage.removeItem('gn_cracha_v1'); } else localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: TK, usuario_id: 7 }));
    _notaFiscalPendenciasAtivas = []; _atualizarTravaNotaFiscal = async () => {}; _carregarNfFaltando = async () => {}; sbPush = async () => {};
    window.__toast = []; showToast = t => window.__toast.push(t);
    _itensCatalogoLoja = () => [{ nome: 'CARNE EXEMPLO', cid: 'c1' }, { nome: 'REFRI EXEMPLO LATA', cid: 'c2' }, { nome: 'FAROFA PRONTA', cid: 'c3' }];
    _insumosCadastrados = () => ['CARNE EXEMPLO', 'REFRI EXEMPLO LATA', 'FAROFA PRONTA']; fatoresConversao['FAROFA PRONTA'] = 10;
    semana = new Date('2027-01-11T00:00:00');
    _nfFaltando = { loja, ts: Date.now(), rows, carregando: false };
    document.querySelectorAll('body > div').forEach(d => { if (/overlay|trava|bloqueio|modal/i.test(d.id || '') && d.style.position === 'fixed') d.style.display = 'none'; });
    tab = 'entradas'; render(); if (gnNotaLancar._estado()) { document.getElementById('nl-sair').click(); }
  }, [ROWS, o, TK]).then(() => p.waitForTimeout(80));
  const est = () => p.evaluate(() => { const v = i => (document.getElementById(i) || {}).value, t = i => ((document.getElementById(i) || {}).innerText || '').replace(/\s+/g, ' ');
    return { painel: t('nl-painel'), soma: t('nl-soma'), data: v('entDataNF'), nf: v('entNF'), forn: v('entFornecedor'), foto: !!document.getElementById('nl-foto'), senha: !!document.getElementById('nl-senha'),
      itens: [...document.querySelectorAll('#entItens > div')].map(l => ['.ent-insumo', '.ent-unidade', '.ent-fator', '.ent-qtd', '.ent-custo'].map(c => l.querySelector(c).value).join('|')) }; });
  const ir = async n => { await p.tap(`.nf-faltando-linha[data-numero="${n}"] .nl-ir`); await p.waitForFunction(() => !/Buscando/.test((document.getElementById('nl-texto') || {}).innerText || ''), null, { timeout: 8000 }); await p.waitForTimeout(100); };
  const salvar = () => p.evaluate(() => { salvarNota(); }).then(() => p.waitForTimeout(250));
  const gravadas = () => p.evaluate(() => Object.keys(entradasAll).flatMap(k => entradasAll[k].map(e => [k, e.nf, e.insumo, e.qtd, Math.round(e.qtd * e.custoUnit * 100) / 100, e.dataNF].join('|'))));
  const tela = async n => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, n + '.png') }); };

  await novo(); const bt = await p.evaluate(() => [...document.querySelectorAll('.nl-ir')].map(e => { const r = e.getBoundingClientRect(); return [r.height, r.right]; }));
  check('cada nota que falta tem o botão Lançar, de 44 px e dentro da tela', bt.length === 2 && bt.every(r => r[0] >= 44 && r[1] <= 360), bt);
  if (FOTOS) { await p.evaluate(() => document.getElementById('nfFaltando').scrollIntoView({ block: 'center' })); await tela('1_lista'); }
  await ir('2481630'); let r = await est();
  check('número e fornecedor já vêm; data fica em branco', r.nf === '2481630' && r.forn === 'FRIGO EXEMPLO' && r.data === '', r);
  check('itens da Entrega: quilo somado, caixa com 12, unidade sem multiplicar; não chegou, número parecido e a entrega velha com o mesmo número ficam fora', r.itens.join(' ; ') === 'CARNE EXEMPLO|KG||21.25|40 ; REFRI EXEMPLO LATA|CX|12|5|36 ; FAROFA PRONTA|UN||50|3' || r.itens.map(i => i.replace(/\|(1|10)?\|(21|50)/, '||$2')).join(' ; ') === 'CARNE EXEMPLO|KG||21.25|40 ; REFRI EXEMPLO LATA|CX|12|5|36 ; FAROFA PRONTA|UN||50|3', r.itens);
  check('avisa o item que não reconheceu e que a soma bate', /1 item não foi reconhecido/.test(r.painel) && /somam o valor da nota: R\$ 1\.180,00/.test(r.soma), r);
  check('a foto é pedida com o crachá e só desta loja', pedidos.length && pedidos.every(q => q.p_token === TK && q.p_slug === 'bangu') && r.foto, pedidos);
  check('nada passa da tela', await p.evaluate(() => [...document.querySelectorAll('#nl-painel, #nl-painel *')].every(e => e.getBoundingClientRect().right <= 360 && (e.tagName !== 'BUTTON' || e.offsetHeight >= 44))));
  await p.waitForTimeout(500); await tela('2_lancar');
  await p.tap('#nl-foto'); await p.waitForSelector('#nf-zoom img'); await p.waitForTimeout(200); await tela('3_foto');
  check('a foto abre por cima, com o crachá no cabeçalho', /gn-notas\/bangu\/a\.jpg\?v=/.test(baixou[0][0]) && baixou[0][1] === TK, baixou);
  await p.tap('#nf-zoom button'); r = await est(); check('fechar a foto volta ao formulário como estava', r.itens.length === 3 && !await p.$('#nf-zoom'), r);

  await salvar(); check('sem a data não grava', !(await gravadas()).length && /data que está na nota/.test((await p.evaluate(() => __toast.join())))); 
  const por = (id, v) => p.evaluate(([id, v]) => { document.getElementById(id).value = v; }, [id, v]);
  await por('entDataNF', '2027-01-11'); await p.fill('#entItens > div:nth-child(1) .ent-custo', '41');
  r = await est(); check('a soma anda com o que é digitado', /R\$ 1\.201,25 de R\$ 1\.180,00.*Passou R\$ 21,25/.test(r.soma), r.soma);
  await p.evaluate(() => { document.querySelector('.ent-venc-input').value = '2027-02-10'; document.activeElement.blur(); render(); }); r = await est();
  check('a tela se redesenhou no meio: nada digitado se perdeu', r.data === '2027-01-11' && r.itens.length === 3 && /\|41$/.test(r.itens[0]) && /REFRI EXEMPLO LATA\|CX\|12\|5\|36/.test(r.itens[1]) && r.painel && await p.evaluate(() => document.querySelector('.ent-venc-input').value) === '2027-02-10', r);
  await p.fill('#entItens > div:nth-child(1) .ent-custo', '40');
  dlg.length = 0; await salvar(); let g = await gravadas();
  check('salvou pelo caminho de sempre, na semana da nota, com o valor exato', g.length === 3 && g.every(l => l.startsWith('BANGU|2027-01-11|2481630|') && l.endsWith('|2027-01-11')) && g.some(l => /REFRI EXEMPLO LATA\|60\|180\|/.test(l)) && g.some(l => /CARNE EXEMPLO\|21\.25\|850\|/.test(l)) && g.some(l => /FAROFA PRONTA\|50\|150\|/.test(l)), [g, dlg, await p.evaluate(() => __toast)]);
  await p.evaluate(() => render()); r = await est(); check('a nota sai da lista e o quadro some', !r.painel && !await p.$('.nf-faltando-linha[data-numero="2481630"]') && r.nf === '', r);

  await novo(); await ir('2481630'); await por('entDataNF', '2026-12-11'); resp = false; dlg.length = 0; await salvar();
  check('data de outro mês que o código da nota: pergunta, e Cancelar não grava', dlg.length === 1 && /é de 01\/2027/.test(dlg[0]) && !(await gravadas()).length, dlg);
  await por('entDataNF', '2027-01-11'); await p.evaluate(() => document.querySelector('#entItens > div').remove()); dlg.length = 0; await salvar();
  check('faltou item: pergunta antes de gravar', dlg.length === 1 && /somam R\$ 330,00, e a nota é de R\$ 1\.180,00/.test(dlg[0]) && !(await gravadas()).length, dlg);
  await por('entNF', '2481631'); dlg.length = 0; await salvar(); check('número trocado à mão: pergunta', dlg.length === 1 && /não é o da nota que você escolheu/.test(dlg[0]) && !(await gravadas()).length, dlg);
  dlg.length = 0; await p.tap('.nf-faltando-linha[data-numero="905117"] .nl-ir'); await p.waitForTimeout(100); r = await est();
  check('tocar em outra nota com esta aberta pergunta; Cancelar fica nesta', dlg.length === 1 && /Trocar pela 905117/.test(dlg[0]) && /2481630/.test(r.painel), [dlg, r]);
  resp = true; await ir('905117'); r = await est();
  check('entrega com duas notas: avisa para tirar os itens da outra e não compara valor', /veio com duas notas/.test(r.painel) && r.itens.length === 1 && !/de R\$/.test(r.soma) && !r.foto, r);
  await p.tap('#nl-sair'); r = await est(); check('Cancelar limpa tudo', !r.painel && !r.nf && !r.forn && r.itens.length === 1 && /^\|/.test(r.itens[0]), r);

  await novo(); semRede = true; await ir('2481630'); r = await est(); semRede = false;
  check('sem internet: número e fornecedor ficam e a pessoa preenche', /Não deu para buscar/.test(r.painel) && r.nf === '2481630' && r.itens.length === 1, r);
  await novo(); demora = 700; await p.tap('.nl-ir'); await p.fill('#entItens .ent-insumo', 'FAROFA PRONTA'); await p.waitForTimeout(1100); demora = 0; r = await est();
  check('começou a digitar antes de chegar: o dela fica', r.itens.length === 1 && /^FAROFA PRONTA/.test(r.itens[0]), r);
  await novo({ semCracha: true }); await ir('2481630'); r = await est(); check('sem crachá não pede senha sozinho, só oferece', r.senha && !r.foto && r.itens.length === 3, r);

  await novo(); recusa = true; await ir('2481630'); r = await est(); recusa = false; check('crachá vencido: oferece confirmar a senha, o lançamento segue', r.senha && !r.foto && r.itens.length === 3, r);

  // XML
  const xml = async (n, k, botao) => { dlg.length = 0; await p.evaluate(() => { document.querySelectorAll('#modalMatchNF').forEach(m => m.remove()); window.__abriu = null; abrirModalMatchNF = (i, nf) => { window.__abriu = nf; }; });
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), botao ? p.tap(botao) : p.evaluate(() => { abrirImportXMLNF(); })]); await p.waitForTimeout(250);
    await fc.setFiles({ name: 'n.xml', mimeType: 'text/xml', buffer: Buffer.from(XML(n, k)) }); await p.waitForTimeout(250); return p.evaluate(() => window.__abriu); };
  await novo(); await ir('2481630');
  check('XML da mesma nota: abre direto e confirma', await xml('2481630', K, '#nl-xml') === '2481630' && !dlg.length && /mesma nota da foto/.test(await p.evaluate(() => __toast.join())), dlg);
  resp = false; check('XML de outro número: pergunta, Cancelar não importa', await xml('777001', chave({ numero: 777001 }), '#nl-xml') === null && /XML é da nota 777001, e você está lançando a 2481630/.test(dlg[0]), dlg);
  check('mesmo número, outra empresa: o código da foto denuncia', await xml('2481630', K2, '#nl-xml') === null && /não é da nota que foi fotografada.*outra empresa/.test(dlg[0]), dlg);
  resp = true; check('a pessoa pode importar mesmo assim', await xml('2481630', K2, '#nl-xml') === '2481630' && dlg.length === 1, dlg);
  await novo(); resp = false; check('XML pelo botão de sempre também confere com a foto', await xml('2481630', K2) === null && dlg.length === 1, dlg);
  check('XML de nota sem foto: como antes', await xml('600600', chave({ numero: 600600 })) === '600600' && !dlg.length, dlg); resp = true;

  await novo({ loja: 'MAGLIA' }); check('Maglia fora: sem botão e XML como sempre', !await p.$('.nl-ir') && await xml('2481630', K2) === '2481630' && !dlg.length);
  await novo(); await ir('2481630'); await p.evaluate(() => { loja = 'CAXIAS'; render(); }); r = await est(); check('trocou de loja: o lançamento não vai junto', !r.painel && r.nf === '', r);

  // Entrega com duas notas no campo: o par do XML acha pelas duas
  const rec = await p.evaluate(async () => { const s = _sbRequestTudo; _sbRequestTudo = async () => [{ catalogo_id: 'c2', gn_recebimentos: { nota_numero: '905117 / 905118', qtd_recebida: 4 } }, { catalogo_id: 'c1', gn_recebimentos: { nota_numero: '002.481.630', qtd_recebida: 1 } }]; const o = await _recebidosPorNota(['905118', '2481630', '4816']); _sbRequestTudo = s; return o; });
  check('itens da nota achados com duas notas no campo e com zeros na frente', rec['905118'] && rec['905118'][0].cid === 'c2' && rec['2481630'] && rec['2481630'][0].cid === 'c1' && !rec['4816'], rec);

  // Painel: por loja, lidas, digitadas e sem foto
  fotos = []; const lista = [['bangu', K, null], ['bangu', null, null], ['bangu', K2, null], ['caxias', null, 'celular sem câmera'], ['caxias', null, null]].map((f, i) => ({ id: 'f' + i, loja_slug: f[0], fornecedor: 'F', nota_numero: '2481630', motivo: f[2], por: 'x', tirada_em: '2027-01-11T15:00:00Z', arquivo: f[2] ? null : 'a', chave: f[1] }));
  await x.route('**/rpc/gn_notas_fotos_listar**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(lista) }));
  const pn = await p.evaluate(async TK => { localStorage.setItem('gn_cracha_v1', JSON.stringify({ token: TK, usuario_id: 7 })); window.session = { id: 7, nome: 'Ana' }; const d = document.createElement('div'); d.id = 'pn'; document.body.appendChild(d);
    await gnNotaFoto.painel(d, { dias: 14, cores: { b1: '#ccc', t2: '#222', mut: '#666', warn: '#a50' }, nomes: { bangu: 'Bangu', caxias: 'Caxias' } }); const q = d.querySelector('.nf-leitura'); if (!q) return d.innerText; q.open = true; return q.innerText.replace(/\s+/g, ' '); }, TK);
  check('Painel: quem lê menos em cima, com lidas, digitadas e sem foto', /Caxias: 2 notas 0 com o número lido, 1 digitado, 1 sem foto Bangu: 3 notas 2 com o número lido, 1 digitado, 0 sem foto/.test(pn), pn);
  const js = erros.filter(e => !/createClient|supabase is not/.test(e)); check('nenhum erro de JavaScript', !js.length, js);
  await b.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('FALHOU:', e); process.exit(1); });
