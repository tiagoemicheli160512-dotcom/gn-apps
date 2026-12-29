// 28/12/2026: a semana do Natal (6 dias) não fechava: o fechamento das carnes exigia 7 dias de vendidos. Dia marcado
// "loja fechada" vale venda zero já respondida; dia aberto sem lançar continua segurando. Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 900)); };
const CORTES = ['carne_sol', 'carne_seca', 'picanha', 'camarao'], ABERTOS = ['21', '22', '23', '24', '26', '27'];
const carnes = q => Object.fromEntries(CORTES.map(k => [k, { inicial: 100, ent_ter: q || 0, ter: '90', qua: '80', qui: '70', sex: '', sab: '60', dom: '50', contagem_final: 38 }]));
const totais = Object.fromEntries(CORTES.map(k => [k, 10]));
(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  async function abre(fechado, chegou) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-29T10:00:00-03:00');
    await ctx.route('**/rest/v1/**', r => {
      const u = decodeURIComponent(r.request().url()); let b = [];
      if (/gn_lojas_fechadas/.test(u)) b = fechado ? [{ data: '2026-12-25', loja_slug: '*', motivo: 'Natal' }] : [];
      else if (/checklist_carnes/.test(u)) b = ['Bangu', 'Caxias'].map(loja => ({ loja, semana_inicio: '2026-12-21', carnes: carnes(chegou), updated_at: '2026-12-28T12:00:00Z' }));
      else if (/checklist_diario/.test(u)) b = ABERTOS.map(d => ({ loja: 'Bangu', data_operacao: '2026-12-' + d, venda_salao: 1000, venda_delivery: 0 }));
      else if (/gn_vendidos_diario/.test(u)) b = ABERTOS.map(d => ({ loja: 'BANGU', data: '2026-12-' + d, totais, itens: {} })).concat(ABERTOS.slice(1).map(d => ({ loja: 'CAXIAS', data: '2026-12-' + d, totais, itens: {} })));
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    });
    const page = await ctx.newPage(), erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
    await page.goto('file://' + (process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html')));
    await page.waitForFunction(() => { try { return typeof _loadCarnesGerencia === 'function' && typeof LOJAS_LISTA !== 'undefined'; } catch (e) { return false; } }, null, { timeout: 25000 });
    const r = await page.evaluate(async () => {
      LOJAS_LISTA = LOJAS_TODAS.slice(); _carnesGerOff = 0; await _loadCarnesGerencia();
      const P = _carnesGerData.porLoja, v = k => _carnesVendidos(P[k], 'carne_sol', _carnesDoCorte(P[k].carnes, 'carne_sol').venda), rk = _carnesRanking(P);
      const dd = gnCarnesDiario.dias('carne_sol', P.BANGU.carnes.carne_sol, _carnesVendKgDia(P.BANGU, 'carne_sol'), []);
      const vk = k => _carnesVendidos(P.BANGU, k, _carnesDoCorte(P.BANGU.carnes, k).venda);
      return { seca: vk('carne_seca'), pic: vk('picanha'), tela: _buildCarnesPanel(), b: v('BANGU'), c: v('CAXIAS'), modo: rk.modo, ranq: rk.ranq.map(x => x.k), fora: rk.fora.filter(x => x.k === 'CAXIAS').map(x => x.motivo)[0], sab: dd[4], fecha: dd[6], wpp: _carnesRelatorioTexto(true).msg,
        maglia: gnDiasFechadosNaSemana(['2026-12-25'], 'MAGLIA').length, comLanc: gnDiasFechadosNaSemana(['2026-12-25'], 'BANGU', () => true).length,
        coca: gnAcomp && gnAcomp.cocaStatus ? [gnAcomp.cocaStatus({ saida: 60, vendido: 60, diasVend: 6, diasDev: 6 }).status, gnAcomp.cocaStatus({ saida: 60, vendido: 60, diasVend: 5, diasDev: 6 }).motivo, gnAcomp.cocaStatus({ saida: 60, vendido: 60, diasVend: 6 }).status] : null };
    });
    r.erros = erros; await ctx.close(); return r;
  }
  const a = await abre(true);
  check('Bangu: 6 de 6 dias fecham a semana; saiu 62, vendidos explicam 60, diferença 2', a.b.completo && a.b.nDias === 6 && a.b.deDias === 6 && Math.abs(a.b.devia - 60) < .01 && Math.abs(a.b.diff - 2) < .01, a.b);
  check('Bangu entra no ranking pelos vendidos', a.modo === 'vendidos' && a.ranq.join() === 'BANGU', a);
  check('Caxias, com um dia ABERTO sem lançar, continua de fora: 5 de 6', !a.c.completo && a.c.diff === null && /\(5\/6 dias/.test(a.fora), [a.c, a.fora]);
  check('dia a dia: sábado compara com quinta, sem cobrar os vendidos do dia 25', a.sab.esperado === 60 && a.sab.status === 'ok' && a.fecha.dif === -2, [a.sab, a.fecha]);
  check('WhatsApp traz a diferença de Bangu e "5/6 dias" de Caxias', /diferença \+2,0 kg/.test(a.wpp) && /\(5\/6 dias lançados\)/.test(a.wpp), a.wpp);
  check('o dia fechado de todas as lojas não vale para a Maglia, e dia fechado com venda lançada conta normal', a.maglia === 0 && a.comLanc === 0, a);
  if (a.coca) check('Coca: fecha com 6 de 6, não com 5 de 6; semana comum continua exigindo 7', a.coca[0] === 'ok' && /5\/6 dias/.test(a.coca[1]) && a.coca[2] === 'sem_dado', a.coca);
  // Salga: chegaram 20 kg na terça. Sai 82 cru; 6% da sol (1,2) e 30% da seca (6) são perda, não desvio.
  const s = await abre(true, 20);
  check('salga: a perda da carne que chegou sai da diferença, na sol e na seca; picanha não tem', Math.abs(s.b.salga - 1.2) < .001 && Math.abs(s.b.diff - 20.8) < .001 && Math.abs(s.seca.salga - 6) < .001 && Math.abs(s.seca.diff - 16) < .001 && s.pic.salga === 0 && Math.abs(s.pic.diff - 22) < .001, [s.b, s.seca, s.pic]);
  check('a tela e o WhatsApp dizem quanto foi a salga', /perda na salga: 6,0 kg/.test(s.tela) && /já sem 6,0 kg de perda na salga/.test(s.wpp), s.wpp);
  const b = await abre(false);
  check('sem o dia marcado como fechado: continua exigindo 7', !b.b.completo && b.b.deDias === 7 && b.modo === 'razao' && /6\/7 dias/.test(b.wpp), b.b);
  check('sem erro de JavaScript', !a.erros.length && !b.erros.length, [a.erros, b.erros]);
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' FALHA(S)'); process.exit(falhou ? 1 : 0);
})();
