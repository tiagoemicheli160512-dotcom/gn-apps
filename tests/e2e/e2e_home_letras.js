// Letras maiores no celular (gn-letras.js, 25/12/2026, prévia aprovada). Cobra: no celular as letras
// miúdas sobem (no próprio elemento, no <style> da página e no <style> que chega depois), a ordem entre
// as regras não muda, computador/impressão/gráfico/let-fixa ficam como estavam, e nada passa da largura.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 500))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];
  const medir = async (largura, antigo) => {
    const ctx = await browser.newContext({ viewport: { width: largura, height: 800 }, timezoneId: 'America/Sao_Paulo' });
    await CAMINHOS.fixarRelogio(ctx, '2026-12-22T14:00:00');
    await ctx.route('**/rest/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.abort());
    if (antigo) await ctx.addInitScript(() => { try { localStorage.setItem('gn_letras', 'antigo'); } catch (e) {} });
    const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message)));
    for (let t = 1; ; t++) {
      await page.goto('file://' + HOME);
      try { await CAMINHOS.esperarApp(page, ['LOJAS_LISTA', 'session'], ['showHome', '_homeOrganizar', '_homeMarcar', '_homeTile']); break; }
      catch (e) { if (t >= 4) throw new Error('a Home não carregou'); }
    }
    const r = await page.evaluate(async () => {
      session = { id: 7, nome: 'Ana', cargo: 'gerente', loja: 'BANGU', permissoes: { caixa: true }, ts: Date.now() }; masterLoja = null;
      try { showHome(session); } catch (e) {}
      await new Promise(z => setTimeout(z, 500));
      const longo = '33 manutenções paradas há mais de cinco dias · 4 louças a confirmar';
      const pr = document.getElementById('pra-hoje-card'); pr.innerHTML = '<div>x</div>';
      _homeMarcar(pr, 'acao', { icone: '📌', titulo: 'Pra fazer hoje', n: 2, resumo: longo });
      const v = document.getElementById('vendas-rede-home-card'); v.innerHTML = '<div>x</div>';
      _homeTile(v, { k: 'venda', rotulo: 'Venda do mês', valor: 'R$ 100,0 mil', detalhe: '10% perdido em 63 notas · rede 4,19%', abre: ['vendas-rede-home-card'] });
      _homeOrganizar();
      const cx = document.createElement('div'); document.body.appendChild(cx);
      cx.innerHTML = ['6', '7', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12', '12.5', '13', '14', '18', '19', '110']
        .map(t => `<p data-t="${t}" style="font-size:${t}px">a</p>`).join('') +
        '<p id="js">a</p><p id="corta" style="font-size:11px;overflow:hidden;text-overflow:ellipsis">a</p>' +
        '<div class="let-fixa"><p id="fixa" style="font-size:9px">a</p></div><svg><text id="svg" style="font-size:9px">a</text></svg>' +
        '<p id="ord" class="zz-a zz-b">a</p><p id="tarde" class="zz-a">a</p>';
      document.getElementById('js').style.fontSize = '10px';
      const st = document.createElement('style'); st.textContent = '.zz-a{font-size:10px}.zz-b{font-size:20px}'; document.head.appendChild(st);
      await new Promise(z => setTimeout(z, 80));
      const f = e => e ? parseFloat(getComputedStyle(e).fontSize) : null, id = x => f(document.getElementById(x));
      const sub = document.querySelector('.home-acao-sub') || [...document.querySelectorAll('#home-sec-acao span')].find(e => e.textContent === longo && !e.children.length);
      const det = document.querySelector('.home-tile>.ht-det') || (document.querySelector('.home-tile') || { children: [] }).children[2];
      const out = {
        tam: Object.fromEntries([...cx.querySelectorAll('[data-t]')].map(e => [e.dataset.t, f(e)])),
        js: id('js'), corta: id('corta'), fixa: id('fixa'), svg: id('svg'), ord: id('ord'), tarde: id('tarde'),
        classe: f(document.querySelector('.hero-date')), titulo: f(document.querySelector('.hero-loja-name')),
        sub: sub && { alt: sub.offsetHeight, cortado: sub.scrollHeight > sub.clientHeight + 2 }, det: det && { some: det.scrollWidth > det.clientWidth + 1 },
        gest: (() => { const d = document.createElement('div'); d.innerHTML = '<div class="hero-gestores let-fixa" style="font-size:11.5px"><span style="font-size:11px">a</span></div>'; document.getElementById('hero').appendChild(d); const v = [f(d.firstChild), f(d.firstChild.firstChild)]; d.remove(); return v; })(),
        app: (() => { const g = document.getElementById('mod-list'); const d = document.createElement('div'); d.className = 'mod-row'; d.innerHTML = '<span class="mod-badge bg" data-n="37">37</span><div class="mod-body"><div class="mod-name">Manutenção</div></div>'; g.appendChild(d); const n = d.querySelector('.mod-name'); const v = Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)); const vis = n.offsetWidth > 0; const b = getComputedStyle(d.querySelector('.mod-badge'), '::after').fontSize; d.remove(); return vis ? v + ' ' + b : 'fora da vista'; })(),
        larg: document.documentElement.scrollWidth - innerWidth,
      };
      cx.remove(); return out;
    });
    await page.emulateMedia({ media: 'print' });
    r.impresso = await page.evaluate(() => { const p = document.createElement('p'); p.style.fontSize = '10px'; document.body.appendChild(p); const f = parseFloat(getComputedStyle(p).fontSize); p.remove(); return f; });
    await ctx.close(); return r;
  };
  const [cel, fino, pc, desl] = await Promise.all([medir(360), medir(320), medir(1280), medir(360, true)]);
  const sobe = { 6: 9, 7: 10, 8: 10.5, 8.5: 11, 9: 11.5, 9.5: 11.5, 10: 12, 10.5: 12, 11: 12.5, 11.5: 12.5, 12: 13, 12.5: 13 };
  check('celular: cada letra miúda sobe pro tamanho da tabela', Object.keys(sobe).every(k => cel.tam[k] === sobe[k]), cel.tam);
  check('celular: de 13 px pra cima não muda (nem 19 e 110, que contêm "9px" e "10px")', ['13', '14', '18', '19', '110'].every(k => cel.tam[k] === +k), cel.tam);
  const ts = Object.keys(cel.tam).map(Number).sort((a, b) => a - b).map(k => cel.tam[k]);
  check('a ordem de tamanhos se mantém (menor nunca passa maior)', ts.every((x, i) => !i || x >= ts[i - 1]), ts);
  check('tamanho posto por código (el.style) também sobe', cel.js === 12, cel.js);
  check('regra do <style> da página: a data do topo sobe, o nome da loja não', cel.classe > pc.classe && cel.titulo === desl.titulo, [cel.classe, pc.classe, cel.titulo, desl.titulo]);
  check('<style> que um módulo põe depois também sobe', cel.tarde === 12, cel.tarde);
  check('a regra que vem depois continua ganhando (20 px fica 20)', cel.ord === 20, cel.ord);
  check('let-fixa, gráfico e nome cortado com "…" ficam como estavam', cel.fixa === 9 && cel.svg === 9 && cel.corta === 11, [cel.fixa, cel.svg, cel.corta]);
  check('linha cinza de "Precisa de você hoje" quebra em duas, sem corte', cel.sub && cel.sub.alt > 24 && cel.sub.alt < 44 && !cel.sub.cortado, cel.sub);
  check('detalhe do quadradinho aparece inteiro', cel.det && !cel.det.some, cel.det);
  check('linhas da gerência no topo ficam no tamanho de antes', cel.gest.join() === '11.5,11', cel.gest);
  check('"Manutenção" embaixo do ícone cabe numa linha em 360 px, e a contagem na bolinha fica como era', cel.app === '1 9.5px', cel.app);
  check('360 e 320 px: nada passa da largura', cel.larg <= 0 && fino.larg <= 0, [cel.larg, fino.larg]);
  check('impressão não muda', cel.impresso === 10, cel.impresso);
  check('computador não muda', Object.keys(pc.tam).every(k => pc.tam[k] === +k) && pc.tarde === 10, pc.tam);
  check('gn_letras = antigo desliga', Object.keys(desl.tam).every(k => desl.tam[k] === +k) && desl.tarde === 10, desl.tam);
  check('nenhum erro de JavaScript', !erros.length, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
