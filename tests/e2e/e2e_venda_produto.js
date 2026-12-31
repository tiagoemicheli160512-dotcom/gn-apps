// 🔎 Venda por produto (31/12/2026): DRE › Estoque. Dados inventados, contas à mão. Cobra: soma e cada tipo;
// delivery sem somar duas vezes; preço do dia; dia sem lançamento nunca vira zero; loja fechada não é falta;
// mais de 1.000 linhas; comparação com os mesmos dias; só pede os produtos escolhidos; e que é só leitura.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 700))); c ? ok++ : falhou++; };
const mais = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const CAD = [
  { id: 'rei', grupo: 'cardapio', categoria: 'LANCHINHO', nome: 'REI  DO <b>CANGAÇO</b>', preco: 40, ativo: true, desde: '2026-11-30' },
  { id: 'cabra', grupo: 'cardapio', categoria: 'LANCHINHO', nome: 'CABRA BÃO', preco: 30, ativo: true, desde: '2026-11-30' },
  { id: 'baiao', grupo: 'prato', categoria: null, nome: 'BAIAO DE DOIS P2', preco: 120, preco_hist: [{ ate: '2026-12-22', preco: 100 }], ativo: true, desde: null },
  { id: 'baiao4', grupo: 'prato', categoria: null, nome: 'BAIAO DE DOIS P4', preco: 200, ativo: true, desde: null },
  { id: 'semp', grupo: 'cardapio', categoria: 'PF', nome: 'SEM PRECO', preco: null, ativo: true, desde: null },
  { id: 'saiu', grupo: 'cardapio', categoria: 'PF', nome: 'PRATO ANTIGO', preco: 10, ativo: false, ate: '2026-12-20' },
  { id: 'nunca', grupo: 'cardapio', categoria: 'PF', nome: 'BAIAO DESLIGADO', preco: 10, ativo: false },
];
const LOJAS = ['BANGU', 'CAXIAS', 'RANCHO'];
// Todo dia de 23/11 a 30/12, 3 lojas. Bangu: 2 reis por dia (1 no delivery). Caxias: 1 baião por dia, sem lançar 24/12.
// Rancho: 1 cabra só aos domingos. 25/12 todas fechadas. O resto das lojas nunca lançou.
const DB = [];
for (let d = '2026-11-23'; d <= '2026-12-30'; d = mais(d, 1)) for (const l of LOJAS) {
  if (d === '2026-12-25' || (l === 'CAXIAS' && d === '2026-12-24')) continue;
  const it = { baiao: { q: l === 'CAXIAS' ? 1 : 0 }, baiao4: { q: 0 }, semp: { q: l === 'BANGU' && d === '2026-12-23' ? 3 : 0 } };
  if (d >= '2026-11-30') { it.rei = { q: l === 'BANGU' ? 2 : 0, qd: l === 'BANGU' ? 1 : 0 }; it.cabra = { q: l === 'RANCHO' && new Date(d + 'T12:00:00Z').getUTCDay() === 0 ? 1 : 0 }; }
  DB.push({ loja: l, data: d, itens: it });
}
DB.push({ loja: 'MAGLIA', data: '2026-12-22', itens: { rei: { q: 9999 } } });

(async () => {
  const b = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const x = await b.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'America/Sao_Paulo' });
  await CAMINHOS.fixarRelogio(x, '2026-12-31T10:00:00-03:00');
  await x.route('https://cdn.jsdelivr.net/**', r => r.abort());
  const gravou = [], pediu = []; let olhar = false, cai = false, demora = 0, lote = 1000;
  await x.route('**/rest/v1/**', async r => {
    const u = new URL(r.request().url()), q = u.searchParams, resp = (s, o) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (olhar && r.request().method() !== 'GET') gravou.push(u.pathname);
    if (/gn_vendidos_itens/.test(u.pathname)) return resp(200, CAD);
    if (/gn_lojas_fechadas/.test(u.pathname)) return resp(200, [{ data: '2026-12-25', loja_slug: '*' }]);
    if (/gn_vendidos_diario/.test(u.pathname) && olhar) {
      pediu.push(q.get('select')); if (cai) return resp(500, {});
      const e = demora; if (e) { demora = 0; await new Promise(z => setTimeout(z, e)); }
      const [g, l] = q.getAll('data').map(s => s.slice(4)), cols = q.get('select').split(',').slice(2).map(c => c.match(/^(\w+):itens->(\w+)->>(\w+)$/));
      const de = +q.get('offset'), n = Math.min(+q.get('limit'), lote);
      return resp(200, DB.filter(o => o.data >= g && o.data <= l).slice(de, de + n).map(o => { const s = { loja: o.loja, data: o.data }; cols.forEach(c => { const v = (o.itens[c[2]] || {})[c[3]]; s[c[1]] = v == null ? null : String(v); }); return s; }));
    }
    return resp(200, []);
  });
  const p = await x.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e.message)));
  await p.goto('file://' + HOME);
  try { await p.waitForFunction(() => !!window.gnVendaProduto && !!window.gnEstoque, null, { timeout: 15000 }); }
  catch (e) { check('existe a tela Venda por produto', false); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(1); }

  // Busca
  const bus = t => p.evaluate(([c, t]) => window.gnVendaProduto.buscar(c, t).map(i => i.id).join(), [CAD, t]);
  check('"hambúrguer" acha os lanches que não têm essa palavra no nome', await bus('Hambúrguer') === 'rei,cabra' && await bus('hamburgueres') === 'rei,cabra', await bus('hamburgueres'));
  check('"baião de 2" acha BAIAO DE DOIS; vazio não acha tudo', await bus('baião de 2') === 'baiao,baiao4' && await bus('  ') === '' && await bus('xyz') === '', await bus('baião de 2'));
  // Período: até ontem, e o anterior com os mesmos dias corridos
  const per = (t, off, i, f, h) => p.evaluate(a => { const P = window.gnVendaProduto.periodo({ tipo: a[0], off: a[1], ini: a[2], fim: a[3] }, a[4] || '2026-12-31'); return P && [P.ini, P.fim, P.ate, P.antI, P.antF, P.vazio].join(' '); }, [t, off, i, f, h]);
  check('semana aberta: até ontem, contra os mesmos 3 dias', await per('semana', 0) === '2026-12-28 2027-01-03 2026-12-30 2026-12-21 2026-12-23 false', await per('semana', 0));
  check('semana fechada', await per('semana', -1) === '2026-12-21 2026-12-27 2026-12-27 2026-12-14 2026-12-20 false', await per('semana', -1));
  check('mês e virada do ano', await per('mes', 0) === '2026-12-01 2026-12-31 2026-12-30 2026-11-01 2026-11-30 false' && await per('mes', -1, 0, 0, '2027-01-10') === '2026-12-01 2026-12-31 2026-12-31 2026-11-01 2026-11-30 false', await per('mes', 0));
  check('trimestre é o do BI (dez a fev), também em janeiro', await per('tri', 0) === '2026-12-01 2027-02-28 2026-12-30 2026-09-01 2026-09-30 false' && (await per('tri', 0, 0, 0, '2027-01-10')).startsWith('2026-12-01 2027-02-28 2027-01-09'), await per('tri', 0));
  check('datas trocadas são postas em ordem; sem data não calcula', (await per('livre', 0, '2026-12-20', '2026-12-10')).startsWith('2026-12-10 2026-12-20') && await per('livre', 0, '', '2026-12-10') === null);
  check('segunda-feira: a semana que começou ainda não tem dia', (await per('semana', 0, 0, 0, '2026-12-28')).endsWith('true'));

  // Na tela, pelo caminho do Estoque
  olhar = true;
  await p.evaluate(() => { document.body.innerHTML = '<div id="t" style="padding:12px"></div>'; window.gnEstoque.ver(document.getElementById('t'), 'vendaprod'); window.gnEstoque.render(document.getElementById('t'), {}); });
  await p.waitForSelector('.vp-busca');
  const txt = s => p.innerText(s || '.vp-res'), pronto = () => p.waitForSelector('.vp-total', { timeout: 8000 });
  check('abre pela aba do Estoque pedindo para escolher, sem buscar nada', !!await p.$('[data-est-vista="vendaprod"]') && /Escolha um produto/.test(await txt()) && pediu.length === 0);
  await p.fill('.vp-busca', 'hambúrguer'); await p.click('[data-vp-todos]'); await pronto();
  await p.click('[data-vp-nav="-1"]'); await p.waitForFunction(() => /21 a 27\/12/.test((document.querySelector('.vp-total') || {}).textContent || ''));
  let t = await txt();
  // 21 a 27/12 sem o 25: Bangu 6 dias × 2 = 12 (6 delivery) = R$ 480; Rancho 1 cabra no domingo = R$ 30.
  check('total somado em cima, com valor, salão e delivery', await txt('.vp-n') === '13' && /R\$ 510,00/.test(t) && /Salão 7 · Delivery 6/.test(t), t);
  check('o nome da busca vira o título', /^Hambúrguer · Todas as lojas/.test(await txt('.vp-total')));
  check('cada tipo embaixo', /REI DO <b>CANGAÇO<\/b>\s*12[\s\S]*CABRA BÃO\s*1\s/.test(await txt('.vp-prod')), await txt('.vp-prod'));
  check('contra a semana anterior: 15 (7 × 2 + 1), −13,3%', /Antes, 14 a 20\/12: 15 \(−13,3%\)/.test(t), t);
  check('por dia: 25/12 fechado, não zero; e o domingo com 3', /sex 25\/12\s*fechado/.test(await txt('.vp-ev')) && /dom 27\/12\s*3/.test(await txt('.vp-ev')), await txt('.vp-ev'));
  check('loja que nunca lançou aparece como tal; Maglia fora', /São Gonçalo\s*sem lançamento/.test(await txt('.vp-lojas')) && !/Maglia/.test(await txt()) && !/9\.999/.test(t), await txt('.vp-lojas'));
  check('avisa quem não lançou, e o dia fechado não é falta', /Caxias: 24\/12 ·|Caxias: 24\/12 sem/.test(await txt('.vp-aviso')) && !/Bangu/.test(await txt('.vp-aviso')) && /Não é venda zero/.test(await txt('.vp-aviso')), await txt('.vp-aviso'));
  check('avisa que o Natal pesa na comparação', /Dias de loja fechada: 1 neste período e 0 no anterior/.test(await txt('.vp-aviso')), await txt('.vp-aviso'));
  check('pede ao banco só os produtos escolhidos', pediu.every(s => (s.match(/itens->/g) || []).length <= 4 && !/(^|,)itens(,|$)/.test(s)), pediu);
  check('cabe em 360 px', await p.evaluate(() => document.documentElement.scrollWidth) <= 360);
  const nPed = pediu.length; await p.selectOption('.vp-loja', 'RANCHO');
  check('uma loja: conta de novo sem buscar', await txt('.vp-n') === '1' && pediu.length === nPed && !await p.$('.vp-lojas') && /Em 5 dos 6 dias lançados não saiu nenhum/.test(await txt()), await txt());
  const W = await p.evaluate(() => new Promise(z => { window.open = u => z(decodeURIComponent(u.split('text=')[1])); document.querySelector('[data-vp-wpp]').click(); }));
  check('WhatsApp no formato aprovado', /^🍽️ \*Hambúrguer \| Nova Iguaçu\*\nVendas de 21 a 27\/12\n\n\*Total: 1\* \(R\$ 30,00\)\nSalão: 1 \| Delivery: 0/.test(W) && /\*Por produto\*\n• CABRA BÃO: \*1\*/.test(W) && /\*Por dia\*/.test(W), W);
  await p.selectOption('.vp-loja', '');
  const PDF = await p.evaluate(() => { let o; const v = window.gnRelatorioPDF; window.gnRelatorioPDF = a => { o = a; }; document.querySelector('[data-vp-pdf]').click(); window.gnRelatorioPDF = v; return o; });
  check('PDF com produto, loja e dia, sem HTML do nome', PDF.kpis[0].valor === '13' && /Nova Iguaçu/.test(PDF.html) && /sem lançamento/.test(PDF.html) && !/<b>CANGA/.test(PDF.html), PDF);

  // Mês: preço do dia e item que só entrou na lista em 30/11
  await p.click('[data-vp-per="mes"]'); await pronto();
  check('mês: 29 dias × 2 + 4 domingos = 62, por semana, sem comparar com quando não se lançava', await txt('.vp-n') === '62' && /Por semana/.test(await txt()) && /Sem período anterior completo/.test(await txt('.vp-antes')), await txt());
  await p.click('[data-vp-per="tri"]'); await pronto(); check('trimestre soma o que já tem', await txt('.vp-n') === '62');
  await p.click('[data-vp-per="livre"]'); await p.fill('.vp-de', '2026-11-20'); await p.fill('.vp-ate', '2026-12-01');
  await p.waitForFunction(() => (document.querySelector('.vp-n') || {}).textContent === '4');
  check('datas à mão: avisa que estes produtos começam em 30/11', /começam em 30\/11\/2026/.test(await txt('.vp-aviso')), await txt('.vp-aviso'));
  await p.click('[data-vp-limpar]'); check('limpar volta ao começo', /Escolha um produto/.test(await txt()));
  await p.fill('.vp-busca', 'baiao p2'); await p.click('[data-vp-item="baiao"]'); await p.fill('.vp-de', '2026-12-21'); await p.fill('.vp-ate', '2026-12-26'); await p.waitForFunction(() => /21 a 26\/12/.test((document.querySelector('.vp-total') || {}).textContent || ''));
  // Caxias: 21, 22 a R$ 100; 23, 26 a R$ 120 (24 sem lançar, 25 fechada) = 4 e R$ 440
  check('preço de cada dia', await txt('.vp-n') === '4' && /R\$ 440,00/.test(await txt()), await txt());
  await p.fill('.vp-busca', 'sem preco'); await p.click('[data-vp-item="semp"]'); await p.waitForFunction(() => (document.querySelector('.vp-n') || {}).textContent === '7');
  check('sem preço no cadastro: conta a quantidade e avisa', /3 vendidos estão sem preço[\s\S]*SEM PRECO/.test(await txt('.vp-aviso')), await txt('.vp-aviso'));
  check('prato que saiu continua pesquisável; o desligado não', await p.evaluate(async () => { const i = document.querySelector('.vp-busca'); i.value = 'prato antigo'; i.oninput(); const a = !!document.querySelector('[data-vp-item="saiu"]'); i.value = 'desligado'; i.oninput(); return a && /Nenhum produto/.test(document.querySelector('.vp-achou').textContent); }));

  // Mais linhas do que uma página: nada se perde
  await p.click('[data-vp-limpar]'); lote = 7; await p.evaluate(() => { window.gnVendaProduto.REGRA.PAGINA = 7; });
  await p.fill('.vp-busca', 'cangaço'); await p.click('[data-vp-item="rei"]'); await p.click('[data-vp-per="mes"]'); await p.waitForFunction(() => (document.querySelector('.vp-n') || {}).textContent === '58', null, { timeout: 8000 }).catch(() => {});
  check('passou de uma página: lê todas (29 × 2 = 58)', await txt('.vp-n') === '58', await txt()); lote = 1000; await p.evaluate(() => { window.gnVendaProduto.REGRA.PAGINA = 1000; });
  // Resposta atrasada de um pedido velho não cobre a do novo
  demora = 900; await p.click('[data-vp-per="semana"]'); await p.click('[data-vp-nav="-1"]'); await p.waitForFunction(() => /21 a 27/.test((document.querySelector('.vp-total') || {}).textContent || '')); await p.waitForTimeout(1100);
  check('resposta atrasada não cobre a nova', await txt('.vp-n') === '12' && /21 a 27\/12/.test(await txt('.vp-total')), await txt('.vp-total'));
  cai = true; await p.click('[data-vp-nav="-1"]'); await p.waitForSelector('[data-vp-denovo]');
  check('sem internet: avisa, não mostra zero', /Não deu para buscar/.test(await txt()) && !await p.$('.vp-n')); cai = false;
  await p.click('[data-vp-denovo]'); await pronto(); check('tentar de novo funciona', await txt('.vp-n') === '14');
  await p.click('[data-est-vista="minimo"]'); await p.click('[data-est-vista="vendaprod"]'); await pronto();
  check('trocar de aba e voltar mantém a escolha', await txt('.vp-n') === '14' && !!await p.$('[data-vp-tira="rei"]'));
  check('só leitura: nada foi gravado', gravou.filter(u => !/erro|gn_estoque_minimo_dados/.test(u)).length === 0, gravou);
  check('sem erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
