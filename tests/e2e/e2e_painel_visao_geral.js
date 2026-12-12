// Painel de Gestão — VISÃO GERAL × ABA A ABA (12/12/2026, gn-painel-geral.js).
// Pedido do Tiago depois da demonstração painel-rede-demo: "olhar macro rápido e intuitivo, e o
// detalhado para o uso de quem olha aba a aba". Cobra:
//  - abre na visão geral: chave com as duas opções, 6 números, avisos, dia a dia, lojas × meta;
//    o detalhado (topo, grupos, abas) fica escondido, não apagado;
//  - venda da rede = consolidado (SEM a Maglia), mesma regra do Faturamento Total; a Maglia
//    aparece na lista de lojas, individual, "sem meta";
//  - avisos dizem o que é e levam pra onde resolve: trava → aba a aba com Pendências aberto;
//    número de venda → aba Faturamento;
//  - a escolha "aba a aba" fica no aparelho e sobrevive ao redesenho; voltar funciona;
//  - visão geral que estoura vira aviso e o Painel aparece aba a aba (nunca derruba o Painel);
//  - 10% não cobrado e carnes (12/12/2026, "Colocar 10% e carnes"): os mesmos números das
//    abas (_sem10MacroDados, _carnesRanking); a carne chega depois (busca da semana passada)
//    e a visão geral se redesenha sozinha; tocar leva pra aba Sem 10% / Carnes;
//  - nada passa da largura do celular (390 px).
// Contraprova: contra o origin/main (ARQ_HOME=public/_base_home.html) falha logo na espera,
// porque lá não existe _painelGeralBloco.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + String(extra).slice(0, 400)); };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-12T12:00:00');
  // O _env deixa toda suíte em "aba a aba"; esta mede a visão geral, que é o padrão do app.
  await ctx.addInitScript(() => { try { localStorage.removeItem('gn_painel_modo'); } catch (e) {} });
  await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', '_dashFat', '_dashChk'], ['renderDashboard', '_painelGeralBloco', '_vgModo', '_vgIr']); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: a Home não carregou (ou falta a visão geral do Painel)'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }
  const espera = (ms) => page.evaluate(n => new Promise(r => setTimeout(r, n)), ms || 80);

  const montar = await page.evaluate(() => {
    session = { id: 1, nome: 'Tiago', cargo: 'mestre', loja: 'GERAL', permissoes: { master: true } }; masterLoja = null;
    document.getElementById('home-screen').style.display = 'block';
    document.getElementById('dash-section').style.display = 'block';
    const fat = {}, prev = {};
    LOJAS_LISTA.forEach((k, i) => { fat[k] = 50000 + i * 1000; prev[k] = 48000 + i * 1000; });
    fat[LOJA_FORA_CONSOLIDADO] = 999000;    // a Maglia não pode entrar na venda da rede
    _dashFat = fat; _dashFatPrev = prev; _dashTab = 'fat'; _dashPer = 'sem';
    // Meta no ritmo da semana (sáb 12/12: 5 de 7 dias fechados ≈ 71%): nenhuma loja vira aviso
    // de "abaixo do ritmo", pra sobrar lugar pros avisos que esta suíte mede.
    _dashMetaDe = k => (k === LOJA_FORA_CONSOLIDADO ? 0 : 75000);
    // 10%: uma nota de R$ 300 numa loja que entra na regra → R$ 30 de 10%.
    const k10 = LOJAS_LISTA.find(k => _sem10LojaDentro(k));
    _dashSem10Per = { [k10]: [{ data: '2026-12-10', turno: 'Noite', mesa: '5', garcom: 'Ana', valor: 300, totalDia: 5000, suspeita: false, semTotalDia: false }] };
    // Carnes: a busca da semana passada responde só quando a suíte mandar (window.__soltarCarnes).
    const carneLojas = LOJAS_LISTA.filter(k => k !== 'MAGLIA');
    const porLoja = {};
    carneLojas.forEach((k, i) => {
      const contou = i !== 0;   // a primeira loja não lançou a contagem → fora do ranking
      const carnes = {};
      CARNES_DEF_HOME.forEach(c => { carnes[c.key] = contou ? { inicial: '20', ent_ter: '10', contagem_final: String(14 - (i % 3)) } : {}; });
      porLoja[k] = { k, carnes: contou ? carnes : null, fat: 40000 + i * 1000, vendDia: [null, null, null, null, null, null, null], rodizios: 0, rodizioLancado: false, foraDoBuffet: false };
    });
    window.__porLojaCarnes = porLoja;
    window.__buscasCarnes = 0;
    _carnesBuscarSemana = off => { window.__buscasCarnes++; window.__offCarnes = off;
      return new Promise(r => { window.__soltarCarnes = () => r({ porLoja, iniISO: '2026-11-30', fimISO: '2026-12-06' }); }); };
    _dashChk = new Set(LOJAS_LISTA.slice(0, LOJAS_LISTA.length - 2));
    _dashAlertasUrgentes = [];
    _dashManut = {}; _dashManutCrit = 0;
    _dashPendenciasEssenciais = { [LOJAS_LISTA[0]]: [{ chave: 'nf', emoji: '🧾', label: 'Nota Fiscal' }] };
    _buildAlertasUrgentesCard = () => '';
    _buildPendenciasEssenciaisCard = () => '<div style="border-left:3px solid rgb(220, 38, 38)"><div>🔒 Pendências essenciais · 1 loja · 1 caso</div><div>Bangu: Nota Fiscal</div></div>';
    _buildVendaFaltaCard = () => '';
    _buildFechamentoSemanalCard = () => '';
    _buildCienciaMesCard = () => '';
    _buildFeriasUmaSemanaCard = () => '';
    _buildVisitasHojeCard = () => '';
    renderDashboard();
    const soma = _lojasFatConsolidado().reduce((s, k) => s + (fat[k] || 0), 0);
    return { esperado: _fmtBRLs(soma), comMaglia: _fmtBRLs(soma + fat[LOJA_FORA_CONSOLIDADO]), nLojas: LOJAS_LISTA.length,
             maglia: LOJA_DISPLAY[LOJA_FORA_CONSOLIDADO] || LOJA_FORA_CONSOLIDADO,
             dez: _fmtBRLs(_sem10MacroDados().dez), loja10: LOJA_DISPLAY[k10] || k10 };
  });
  await espera();

  const estado = () => page.evaluate(() => {
    const vis = el => !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none';
    const ds = document.getElementById('dash-section');
    const wrap = ds.querySelector('.dash-wrap');
    const chave = [...ds.querySelectorAll('.vg-chave button')].map(b => ({ t: b.innerText.trim(), on: b.classList.contains('on') }));
    const kpis = [...ds.querySelectorAll('.vg .vg-kpi')].map(k => ({ l: k.querySelector('.l').innerText.trim(), v: k.querySelector('.v').innerText.trim(), s: k.querySelector('.s').innerText.trim() }));
    const avisos = [...ds.querySelectorAll('.vg .vg-av .t')].map(x => x.innerText.trim());
    const lojas = [...ds.querySelectorAll('.vg .vg-loja')].map(r => ({ nm: r.querySelector('.nm').innerText.trim(), pc: r.querySelector('.pc').innerText.replace(/\s+/g, ' ').trim() }));
    const barras = ds.querySelectorAll('.vg .vg-barra').length;
    const topo = document.getElementById('painel-topo');
    const pend = [...document.querySelectorAll('#painel-topo > div')].find(d => !d.classList.contains('pt-lista') && /Pendências essenciais/.test(d.textContent));
    return {
      geralClasse: !!wrap && wrap.classList.contains('vg-geral'), chave, kpis, avisos, lojas, barras,
      vgVisivel: vis(ds.querySelector('.vg')), topoVisivel: vis(topo), gruposVisiveis: vis(ds.querySelector('.dash-grupos')),
      pendAberto: vis(pend), tab: _dashTab, modo: localStorage.getItem('gn_painel_modo'),
      aviso: (ds.querySelector('.vg-card') || {}).innerText || '',
      larg: { doc: document.documentElement.scrollWidth, vp: window.innerWidth, vg: ds.querySelector('.vg') ? ds.querySelector('.vg').scrollWidth : 0, vgCli: ds.querySelector('.vg') ? ds.querySelector('.vg').clientWidth : 0 },
    };
  });

  let e = await estado();
  check('abre na visão geral (sem escolha guardada no aparelho)', e.geralClasse && e.vgVisivel, JSON.stringify({ g: e.geralClasse, v: e.vgVisivel }));
  check('a chave mostra 📊 Visão geral (ligada) e 🗂 Aba a aba', e.chave.length === 2 && /Visão geral/.test(e.chave[0].t) && e.chave[0].on && /Aba a aba/.test(e.chave[1].t) && !e.chave[1].on, JSON.stringify(e.chave));
  check('o detalhado fica escondido atrás da chave (topo e grupos)', !e.topoVisivel && !e.gruposVisiveis, JSON.stringify({ topo: e.topoVisivel, grupos: e.gruposVisiveis }));
  check('6 números grandes: venda, meta, checklist, trava, 10% e carnes', e.kpis.length === 6 && /Venda/.test(e.kpis[0].l) && /meta/.test(e.kpis[1].l) && /Checklist/.test(e.kpis[2].l) && /trava/.test(e.kpis[3].l) && /10%/.test(e.kpis[4].l) && /Carne/.test(e.kpis[5].l), JSON.stringify(e.kpis));
  check('10% não cobrado = o mesmo número da aba Sem 10% (R$ 30)', e.kpis[4] && e.kpis[4].v === montar.dez && /R\$\s?30/.test(e.kpis[4].v), JSON.stringify({ v: e.kpis[4] && e.kpis[4].v, aba: montar.dez }));
  check('aviso da loja com mais 10% não cobrado', e.avisos.some(a => a.indexOf(montar.loja10) === 0 && /10% não cobrado/.test(a)), JSON.stringify(e.avisos));
  const busca1 = await page.evaluate(() => ({ n: window.__buscasCarnes, off: window.__offCarnes }));
  check('carnes: busca a semana PASSADA (off 0, igual à aba) uma vez só, e mostra que está carregando', busca1.n === 1 && busca1.off === 0 && e.kpis[5] && e.kpis[5].v === '…', JSON.stringify({ busca1, kpi: e.kpis[5] }));
  await page.evaluate(() => window.__soltarCarnes()); await espera(150);
  e = await estado();
  const esperadoCarne = await page.evaluate(() => { const rk = _carnesRanking(window.__porLojaCarnes); return { modo: rk.modo, v: rk.rede === null ? null : rk.rede.toFixed(2).replace('.', ',') + ' kg', fora: rk.fora.length }; });
  check('quando a carne chega, a visão geral se redesenha sozinha com o número da aba Carnes', e.kpis[5] && esperadoCarne.v && e.kpis[5].v === esperadoCarne.v && /30\/11 a 06\/12/.test(e.kpis[5].s), JSON.stringify({ kpi: e.kpis[5], esperadoCarne }));
  check('aviso de loja fora do ranking de carnes (a que não lançou a contagem)', esperadoCarne.fora === 1 && e.avisos.some(a => /1 loja fora do ranking de carnes/.test(a)), JSON.stringify(e.avisos));
  await page.evaluate(() => renderDashboard()); await espera();
  check('redesenhar não busca a carne de novo (1× por dia)', await page.evaluate(() => window.__buscasCarnes) === 1);
  check('venda da rede = consolidado sem a Maglia', e.kpis[0] && e.kpis[0].v === montar.esperado && e.kpis[0].v !== montar.comMaglia, JSON.stringify({ v: e.kpis[0] && e.kpis[0].v, esperado: montar.esperado, comMaglia: montar.comMaglia }));
  check('checklist de hoje conta as lojas que enviaram', e.kpis[2] && e.kpis[2].v === (montar.nLojas - 2) + '/' + montar.nLojas, e.kpis[2] && e.kpis[2].v);
  check('lojas com trava = 1', e.kpis[3] && e.kpis[3].v === '1', e.kpis[3] && e.kpis[3].v);
  check('aviso da trava e das lojas sem checklist aparecem', e.avisos.some(a => /1 loja com trava/.test(a)) && e.avisos.some(a => /2 lojas sem checklist/.test(a)), JSON.stringify(e.avisos));
  check('no máximo 5 avisos', e.avisos.length <= 5, e.avisos.length);
  check('uma linha por loja, com a Maglia individual e "sem meta"', e.lojas.length === montar.nLojas && e.lojas.some(l => l.nm === montar.maglia && /sem meta/.test(l.pc)), JSON.stringify(e.lojas.slice(-2)));
  check('venda dia a dia com os 7 dias da semana', e.barras === 7, e.barras);
  check('nada passa da largura do celular (390 px)', e.larg.doc <= e.larg.vp + 1 && e.larg.vg <= e.larg.vgCli + 1, JSON.stringify(e.larg));

  // Aba a aba
  await page.click('.vg-chave button:nth-child(2)'); await espera();
  e = await estado();
  check('"Aba a aba" mostra o detalhado e some a visão geral', !e.geralClasse && !e.vgVisivel && e.gruposVisiveis && e.topoVisivel, JSON.stringify({ g: e.geralClasse, vg: e.vgVisivel, grupos: e.gruposVisiveis }));
  check('a escolha fica guardada no aparelho', e.modo === 'abas', e.modo);
  await page.evaluate(() => _setDashTab('att')); await espera();
  e = await estado();
  check('trocar de aba (redesenho) continua aba a aba', !e.geralClasse && e.gruposVisiveis && e.tab === 'att', JSON.stringify({ g: e.geralClasse, tab: e.tab }));
  await page.click('.vg-chave button:nth-child(1)'); await espera();
  e = await estado();
  check('"Visão geral" volta', e.geralClasse && e.vgVisivel && e.modo === 'geral', JSON.stringify({ g: e.geralClasse, modo: e.modo }));

  // Aviso da trava leva pro detalhado com Pendências aberto
  await page.evaluate(() => { const av = [...document.querySelectorAll('.vg .vg-av')].find(a => /com trava/.test(a.textContent)); av && av.click(); });
  await espera(200);
  e = await estado();
  check('tocar no aviso da trava abre o aba a aba com Pendências essenciais aberto', !e.geralClasse && e.pendAberto, JSON.stringify({ g: e.geralClasse, pend: e.pendAberto }));

  // Número de venda leva pra aba Faturamento
  await page.click('.vg-chave button:nth-child(1)'); await espera();
  await page.evaluate(() => _setDashTab('att')); await espera();
  await page.evaluate(() => localStorage.setItem('gn_painel_modo', 'geral'));
  await page.evaluate(() => renderDashboard()); await espera();
  await page.click('.vg .vg-kpi >> nth=0'); await espera(200);
  e = await estado();
  check('tocar em "Venda da rede" abre a aba Faturamento', !e.geralClasse && e.tab === 'fat', JSON.stringify({ g: e.geralClasse, tab: e.tab }));

  // 10% e carnes levam pras abas deles
  for (const [i, aba, nome] of [[4, 'sem10', '10% não cobrado'], [5, 'carnes', 'Carnes']]) {
    await page.evaluate(() => { localStorage.setItem('gn_painel_modo', 'geral'); _dashTab = 'fat'; renderDashboard(); }); await espera();
    await page.click('.vg .vg-kpi >> nth=' + i); await espera(200);
    e = await estado();
    check('tocar em "' + nome + '" abre a aba ' + aba, !e.geralClasse && e.tab === aba, JSON.stringify({ g: e.geralClasse, tab: e.tab }));
  }

  // Visão geral que estoura não derruba o Painel
  await page.evaluate(() => { localStorage.setItem('gn_painel_modo', 'geral'); window.__alertasAntes = _dashAlertasUrgentes; _dashAlertasUrgentes = [null]; renderDashboard(); });
  await espera();
  e = await estado();
  check('visão geral com erro vira aviso e o Painel aparece aba a aba', !e.geralClasse && e.gruposVisiveis && /não pôde ser montada/.test(e.aviso), JSON.stringify({ g: e.geralClasse, grupos: e.gruposVisiveis, aviso: e.aviso.slice(0, 80) }));
  await page.evaluate(() => { _dashAlertasUrgentes = window.__alertasAntes; renderDashboard(); });
  await espera();
  e = await estado();
  check('e volta sozinha quando o dado normaliza', e.geralClasse && e.vgVisivel, JSON.stringify({ g: e.geralClasse }));

  check('nenhum erro de JavaScript', erros.length === 0, erros.join(' | '));
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + (e && e.stack || e)); console.log('\n0 OK, 1 falhou'); process.exit(1); });
