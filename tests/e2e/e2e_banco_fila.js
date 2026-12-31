// Banco de horas: o lançamento não some sem internet nem apaga o do outro aparelho (gn-banco-fila.js, 31/12/2026).
// Antes: o app regravava o mês inteiro com a cópia da tela, e sem internet dizia "Salvo localmente" guardando só na memória. Cobra:
//  - dois aparelhos no mesmo mês: os dois lançamentos ficam, e um regravado não leva junto a cópia velha do resto;
//  - sem internet: avisa, guarda, sobrevive a FECHAR e abrir o app, e vai sozinho quando a rede volta, uma vez só;
//  - resposta perdida (o banco gravou e a rede caiu): não dobra;
//  - guardado que chega depois de um mais novo de outro aparelho não passa por cima, e a pessoa é avisada;
//  - valor recusado pelo banco: a janela fica aberta e não fica tentando para sempre;
//  - o formulário do bloqueio também; trocar de loja não mistura; celular e computador.
// Contraprova: ARQ_CHK=<gn-checklist.html antigo, dentro de public/> falha.
const C = require('../_env');
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const CHK = process.env.ARQ_CHK || C.pub('gn-checklist.html'), PUB = path.dirname(CHK);
const SB_LIB = fs.readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 600))); c ? ok++ : falhou++; };
const SEM = 51, P = Array(7).fill('PRESENTE');
const funcs = ['Ana Teste Souza', 'Bruno Exemplo Lima', 'Carla Modelo Dias'].map((nome, id) => ({ id, nome, setor: 'Salão', tipo: 'CLT / MENSALISTA', dias: P.slice(), horario: '08:00-16:00' }));
const chave = n => String(n).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s-]+/g, '');

(async () => {
  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  // O banco de mentira, dividido pelos aparelhos. Mesma regra da função de verdade (tests/sql/banco_horas_lancar_teste.sql).
  const novo = () => ({ chamadas: 0, inteiras: 0, linhas: { Bangu: { CONFIG: { periodo_inicio: '2026-09-26' }, '2026-11': [{ nome: 'Carla Modelo Dias', horas: 1, obs: '' }] }, Caxias: { CONFIG: { periodo_inicio: '2026-09-26' } } } });
  const lanca = (bd, c) => {
    const l = bd.linhas[c.p_loja], m = l[c.p_mes] = l[c.p_mes] || [], em = Date.now() - c.p_idade_ms, i = m.findIndex(x => chave(x.nome) === chave(c.p_reg.nome));
    if (Math.abs(c.p_reg.horas) > 744) return null;
    if (i >= 0 && m[i].em > em) return { ok: true, aplicou: false, registros: m };
    const r = { ...c.p_reg, em }; if (i >= 0) m[i] = r; else m.push(r);
    return { ok: true, aplicou: true, registros: m };
  };
  async function aparelho(bd, largura = 360) {
    const cel = largura < 768;
    const ctx = await browser.newContext({ viewport: { width: largura, height: 740 }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_ck_folha', 'novo'); localStorage.setItem('gn_ck_banco', 'novo'); } catch (e) {} });
    const a = { ctx, rede: true };
    await ctx.route('**/*', async r => {
      const q = r.request(), u = q.url(), json = (x, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/^http:\/\/gn\.test\//.test(u)) { const f = path.join(PUB, decodeURIComponent(new URL(u).pathname)); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ status: 200, contentType: /\.html/.test(f) ? 'text/html' : 'application/javascript', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); }
      if (/cdn\.jsdelivr/.test(u)) return r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB });
      if (!/\/rest\/v1\//.test(u)) return r.abort();
      if (/gn_banco/.test(u) && !a.rede) return r.abort();
      if (/rpc\/gn_banco_lancar/.test(u)) {
        const c = q.postDataJSON(); bd.chamadas++; (bd.idades = bd.idades || []).push(c.p_idade_ms);
        const x = lanca(bd, c); if (!x) return json({ code: '22023', message: 'mais horas do que o mês tem' }, 400);
        if (a.perde) { a.perde = false; return r.abort(); }
        return json(x);
      }
      if (/\/gn_banco_horas/.test(u)) {
        const loja = decodeURIComponent((u.match(/loja=eq\.([^&]+)/) || [])[1] || '');
        if (q.method() !== 'GET') { bd.inteiras++; [].concat(q.postDataJSON()).forEach(l => { bd.linhas[l.loja][l.mes] = l.registros; }); return json([]); }
        return json(Object.entries(bd.linhas[loja] || {}).map(([mes, registros]) => ({ mes, registros })));
      }
      if (/\/gn_comissoes\?/.test(u)) return json([{ rev: 1, all_data: { [SEM]: { funcs, brutos: Array(7).fill(0) } } }]);
      if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return json([]);
    });
    const pg = a.pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
    pg.on('pageerror', e => erros.push(String(e))); pg.on('dialog', d => d.dismiss().catch(() => {}));
    a.abrir = async (loja = 'Bangu') => {
      await pg.goto('http://gn.test/' + path.basename(CHK));
      await C.esperarApp(pg, ['state'], ['carregarBancoHoras', 'renderBancoHoras', '_salvarBancoHorasFunc']);
      await pg.addStyleTag({ content: 'body>div[style*="position:fixed"]:not(#bh-modal),body>div[id^="gate"]{display:none!important}' });
      await pg.evaluate(async ([loja, funcs]) => {
        try { hideLogin(); } catch (e) {}
        LOJA = loja; usuarioLogado = { id: 1, nome: 'T', cargo: 'mestre', permissoes: {} };
        _atualizarPendenciasEssenciais = async () => {}; window.__t = []; const st = showToast; showToast = (m, t) => { window.__t.push(m); return st(m, t); };
        comissoesWD = { funcs: JSON.parse(JSON.stringify(funcs)) }; comissoesWeekIdx = 51;
        switchTab('banco'); await carregarBancoHoras(true);
      }, [loja, funcs]);
    };
    // Pela janela de sempre, como a pessoa faz.
    a.lancar = async (nome, mes, horas, obs) => {
      await pg.evaluate(n => abrirModalBancoHoras(n), nome);
      await pg.waitForFunction(() => !document.getElementById('bh-modal-btn-salvar').disabled);
      await pg.evaluate(([m, h, o]) => { const e = document.getElementById('bh-modal-mes'); e.value = m; e.dispatchEvent(new Event('change')); _bhSetSinal(h < 0 ? -1 : 1); document.getElementById('bh-modal-horas').value = Math.abs(h); document.getElementById('bh-modal-obs').value = o || ''; }, [mes, horas, obs]);
      await pg.locator('#bh-modal-btn-salvar').click(); await pg.waitForTimeout(250);
    };
    a.ditos = () => pg.evaluate(() => window.__t.splice(0).join(' | '));
    a.modal = () => pg.locator('#bh-modal').isVisible();
    a.faixa = () => pg.locator('#bh-pend').isVisible();
    a.tela = (nome, mes) => pg.evaluate(([n, m]) => { const r = _bhFindReg(_bhRegistros[m], n); return r ? r.horas : null; }, [nome, mes]);
    a.volta = async () => { a.rede = true; await pg.evaluate(() => window.dispatchEvent(new Event('online'))); await pg.waitForTimeout(500); };
    return a;
  }
  const horas = (bd, mes, loja = 'Bangu') => Object.fromEntries((bd.linhas[loja][mes] || []).map(x => [x.nome.split(' ')[0], x.horas]));

  // ── dois aparelhos no mesmo mês
  let bd = novo(); const a = await aparelho(bd), pc = await aparelho(bd, 1200);
  await Promise.all([a.abrir(), pc.abrir()]);
  await Promise.all([a.pg.evaluate(() => _salvarBancoHorasFunc('Ana Teste Souza', '2026-12', 3, '')), pc.pg.evaluate(() => _salvarBancoHorasFunc('Bruno Exemplo Lima', '2026-12', -2, ''))]);
  check('celular e computador no mesmo mês, na mesma hora: ficam os dois', JSON.stringify(horas(bd, '2026-12')) === '{"Ana":3,"Bruno":-2}' || JSON.stringify(horas(bd, '2026-12')) === '{"Bruno":-2,"Ana":3}', horas(bd, '2026-12'));
  await pc.pg.evaluate(() => _salvarBancoHorasFunc('Carla Modelo Dias', '2026-12', 5, ''));
  check('o lançamento novo não regrava a cópia velha do resto', horas(bd, '2026-12').Ana === 3 && bd.inteiras === 0, { h: horas(bd, '2026-12'), i: bd.inteiras });
  check('a tela de quem lançou já traz o do outro aparelho', await pc.tela('Ana Teste Souza', '2026-12') === 3);
  await a.lancar('Ana Teste Souza', '2026-11', 2.5, 'feriado');
  check('pela janela: salva, avisa e fecha', horas(bd, '2026-11').Ana === 2.5 && !(await a.modal()) && /Banco de horas salvo/.test(await a.ditos()) && !(await a.faixa()));

  // ── sem internet, fechando o app
  for (const [quem, ap] of [['celular', a], ['computador', pc]]) {
    const nome = quem === 'celular' ? 'Bruno Exemplo Lima' : 'Carla Modelo Dias', n = nome.split(' ')[0], antes = horas(bd, '2026-11')[n];
    await ap.ditos(); ap.rede = false;
    await ap.lancar(nome, '2026-11', -4, 'saiu cedo');
    const dito = await ap.ditos();
    check(`${quem}, sem internet: diz que guardou, não que salvou`, /Sem internet: guardado neste aparelho/.test(dito) && !/✓ Banco/.test(dito) && horas(bd, '2026-11')[n] === antes, dito);
    check(`${quem}: a faixa mostra o que está esperando`, await ap.faixa() && new RegExp(nome).test(await ap.pg.locator('#bh-pend').innerText()));
    ap.rede = true; const ch = bd.chamadas;
    await ap.abrir(); await ap.pg.waitForTimeout(150);
    check(`${quem}: fechou e abriu, o número continua na tela`, await ap.tela(nome, '2026-11') === -4, await ap.tela(nome, '2026-11'));
    await ap.volta();
    check(`${quem}: vai sozinho para o banco, uma vez só`, horas(bd, '2026-11')[n] === -4 && bd.chamadas === ch + 1 && !(await ap.faixa()), { h: horas(bd, '2026-11'), c: bd.chamadas - ch });
    await ap.volta(); check(`${quem}: nada fica repetindo`, bd.chamadas === ch + 1);
  }
  check('a idade do lançamento vai junto (a hora é a do banco)', bd.idades.every(x => x >= 0) && bd.idades.some(x => x > 300), bd.idades);

  // ── abrir já sem internet e lançar
  a.rede = false; await a.abrir();
  check('abrir sem internet: diz que falhou, sem número velho', /Falha ao carregar/.test(await a.pg.locator('#bh-tabela').innerText()));
  await a.lancar('Ana Teste Souza', '2026-12', 7);
  check('…e lançar mesmo assim guarda, sem abrir o cadastro do ciclo', await a.faixa() && !(await a.pg.locator('#bh-ciclo-setup').isVisible()));
  await a.volta();
  check('…e entra sem mexer nos outros do mês', JSON.stringify(Object.entries(horas(bd, '2026-12')).sort()) === '[["Ana",7],["Bruno",-2],["Carla",5]]', horas(bd, '2026-12'));

  // ── resposta perdida
  await a.abrir(); a.perde = true; await a.lancar('Ana Teste Souza', '2026-12', 8); await a.volta();
  check('o banco gravou e a resposta se perdeu: não dobra', bd.linhas.Bangu['2026-12'].filter(x => /Ana/.test(x.nome)).length === 1 && horas(bd, '2026-12').Ana === 8 && !(await a.faixa()));

  // ── guardado antigo × mais novo de outro aparelho
  a.rede = false; await a.lancar('Bruno Exemplo Lima', '2026-12', 1); await pc.pg.waitForTimeout(100);
  await pc.lancar('Bruno Exemplo Lima', '2026-12', 6); await a.ditos(); await a.volta();
  const d2 = await a.ditos();
  check('guardado que chega depois não cobre o mais novo, e avisa', horas(bd, '2026-12').Bruno === 6 && /Bruno Exemplo Lima.*mais novo/.test(d2) && await a.tela('Bruno Exemplo Lima', '2026-12') === 6, { h: horas(bd, '2026-12'), d2 });

  // ── recusa
  await a.lancar('Ana Teste Souza', '2026-12', 9999); const ch = bd.chamadas, d3 = await a.ditos();
  check('valor impossível: não diz que salvou e a janela fica aberta', await a.modal() && /não aceitou/.test(d3) && horas(bd, '2026-12').Ana === 8, d3);
  await a.volta(); check('…e não fica tentando', bd.chamadas === ch && !(await a.faixa()));
  await a.pg.evaluate(() => fecharModalBancoHoras());

  // ── formulário do bloqueio
  await a.pg.evaluate(() => { const d = document.createElement('div'); d.id = 'hard-t'; document.body.appendChild(d); return _renderInlineHardBanco('hard-t', { faltandoNomes: ['Ana Teste Souza', 'Bruno Exemplo Lima'], mes: '2026-10' }); });
  await a.pg.evaluate(() => { document.querySelector('[data-banco-hard-horas="0"]').value = '2'; document.querySelector('[data-banco-hard-horas="1"]').value = '-1'; });
  a.rede = false; await a.ditos(); await a.pg.evaluate(() => _salvarInlineHardBanco());
  check('bloqueio, sem internet: guarda os dois e avisa', /Sem internet: guardado/.test(await a.ditos()) && await a.pg.evaluate(() => gnBhFila.pendentes('Bangu')) === 2);
  await a.volta(); check('bloqueio: os dois chegam ao banco', JSON.stringify(horas(bd, '2026-10')) === '{"Ana":2,"Bruno":-1}', horas(bd, '2026-10'));

  // ── outra loja
  a.rede = false; await a.lancar('Ana Teste Souza', '2026-10', 3); a.rede = true;
  await a.pg.evaluate(async () => { LOJA = 'Caxias'; await carregarBancoHoras(); });
  check('trocou de loja: não mostra os números nem o guardado da outra', await a.tela('Carla Modelo Dias', '2026-12') === null && !(await a.faixa()));
  await a.volta();
  check('…e o guardado vai para a loja certa', horas(bd, '2026-10').Ana === 3 && !bd.linhas.Caxias['2026-10'], bd.linhas.Caxias);
  await a.ctx.close(); await pc.ctx.close();

  check('nenhum erro na página', erros.length === 0, erros);
  await browser.close();
  console.log(`${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
