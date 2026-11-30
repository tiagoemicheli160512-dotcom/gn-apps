// "Fizeram uma mudança no BI sobre a comparação do trimestre, que como iniciamos agora não tem
//  como ter essa comparação de crescimento. Tem como mudar no relatório de vendas?" (30/11/2026)
// O Trimestral Set–Nov comparava com Jun–Ago (antes de os dados existirem): +192%, +2026%. A
// mesma regra do BI (BI_G_DESDE): período anterior que começa antes disso não compara — a
// coluna sai "—", o PDF e o texto do WhatsApp dizem por quê. Mês contra mês (Out × Set)
// continua comparando.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 900, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-11-30T07:00:00');
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(String(e.message)));
  for (let t = 1; ; t++) { await page.goto('file://' + HOME); try { await page.waitForFunction(() => { try { return typeof _relCarregarPeriodo === 'function' && typeof _relTexto === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; } catch (e) { if (t >= 4) throw e; } }
  const rodar = (per, off) => page.evaluate(async ([per, off]) => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } };
    // Faturamento falso: R$ 1.000 por dia a partir de 01/07 (antes disso, quase nada — como no banco).
    _fetchFat = async dates => ({ BANGU: dates.reduce((s, d) => s + (d >= '2026-07-01' ? 1000 : 10), 0) });
    _fetchBuffet = async () => ({}); _raioxCancelDoPeriodo = async () => ({});
    window._relCache = {}; window._relOffsets = { [per]: off }; window._relRecorte = '';
    await _relCarregarPeriodo(per);
    const d = window._relData, b = d.lojasDados.find(l => l.k === 'BANGU');
    return { semBase: d.semBase, vP: b.vP, v: b.v, txt: _relTexto(false), label: d.range.label };
  }, [per, off]);

  const tri = await rodar('tri3', 0);
  check('Trimestral Set–Nov (anterior Jun–Ago, antes de 01/07): sem base', tri.semBase === true && tri.vP === 0, tri);
  check('o texto do relatório não traz "% vs ant." e diz por quê', !/vs ant\./.test(tri.txt) && /Sem comparação com o período anterior — os dados começam em 01\/07/.test(tri.txt), tri.txt.slice(0, 400));
  const pdf = await page.evaluate(() => { let html = ''; const orig = window.gnRelatorioPDF; window.gnRelatorioPDF = o => { html = o.html; }; _relPDF(); window.gnRelatorioPDF = orig; return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); });
  check('no PDF a coluna Δ vs Ant. sai "—" e a nota explica (dados desde 01/07)', /Bangu R\$ [\d.,]+ — /.test(pdf) && /Δ vs Ant\.: sem comparação — o período anterior é de antes de 01\/07/.test(pdf), pdf.slice(0, 500));
  const mes = await rodar('mes', -1);
  check('Mensal de outubro (anterior setembro): continua comparando', mes.semBase === false && mes.vP > 0 && /vs ant\./.test(mes.txt), { semBase: mes.semBase, vP: mes.vP });
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
