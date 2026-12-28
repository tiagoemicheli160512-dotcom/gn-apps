// "A segurança de dados, para que não se perca com a falta de internet" (24/12/2026): na mesma
// loja, um aparelho não apaga a avaliação feita no outro (gn-avaliacoes.html).
//
// Antes cada aparelho mandava a lista INTEIRA da loja por cima, sem olhar o que tinha chegado:
//   • dois aparelhos abertos: o segundo a salvar apagava a avaliação do primeiro;
//   • só abrir a tela já regravava tudo;
//   • o que foi feito sem internet sumia ao reabrir (a nuvem cobria a cópia do aparelho).
// Aqui o banco de mentira aceita os dois jeitos de gravar (o antigo e o de agora), com a condição
// do updated_at de verdade, então o teste falha no código antigo.
const CAMINHOS = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + JSON.stringify(extra).slice(0, 700)); };

// Servido por http: sob file:// o Chromium perde localStorage no reload (ver _env.js).
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css' };
const srv = require('http').createServer((q, r) => {
  const f = CAMINHOS.pub(decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '').replace(/\.\./g, ''));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPO[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); });
});
const espera = ms => new Promise(r => setTimeout(r, ms));
async function ate(f, ms) { const fim = Date.now() + (ms || 9000); for (;;) { const v = await f(); if (v || Date.now() > fim) return v; await espera(60); } }

const AV = (id, colaborador, extra) => Object.assign({ id, loja: 'Caxias', colaborador, cargo: '', avaliador: 'Renata', data: '2026-12-10', pontualidade: 0, uniforme: 0, criteriosSetor: [], autoavaliacao: '', planoAcao: '', finalizada: false, criadaEm: '2026-12-10' }, extra || {});
function Banco(lista) {
  const b = { linha: lista ? { loja: 'CAXIAS', all_data: lista, updated_at: '2026-12-10T12:00:00.123+00:00' } : null, gravacoes: 0, recusas: 0, atrasoLer: 0, antesDeGravar: null };
  b.ids = () => (b.linha ? b.linha.all_data : []).map(a => a.id);
  b.av = q => (b.linha ? b.linha.all_data : []).find(a => a.id === q || a.colaborador === q) || {};
  return b;
}

(async () => {
  await new Promise(z => srv.listen(0, '127.0.0.1', z)); const RAIZ = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(CAMINHOS.CHROMIUM ? { executablePath: CAMINHOS.CHROMIUM } : {});
  const erros = [];

  // Um aparelho: armazenamento próprio, rede própria (ap.rede: 'ok' | 'cai' | 'some').
  async function aparelho(banco, nome, semear) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'America/Sao_Paulo' });
    const ap = { ctx, rede: 'ok', nome };
    await ctx.addInitScript(([nome, semear]) => { try { if (!localStorage.getItem('_ini')) {
      localStorage.setItem('_ini', '1'); localStorage.setItem('gn_av_equipe', 'antigo');
      localStorage.setItem('gn_session_v1', JSON.stringify({ id: 7, nome, cargo: 'mestre', loja: 'CAXIAS', permissoes: { avaliacoes: true }, ts: Date.now() }));
      Object.keys(semear || {}).forEach(k => localStorage.setItem(k, semear[k])); }
      const por = () => { if (document.getElementById('t-sem') || !document.documentElement) return; const st = document.createElement('style'); st.id = 't-sem';
        st.textContent = '[id^="gn-"][id$="-bloqueio"],[id^="gn-"][id$="-overlay"],[id^="gn-"][id*="aviso"]{display:none!important}'; document.documentElement.appendChild(st); };
      por(); document.addEventListener('DOMContentLoaded', por);
    } catch (e) {} }, [nome, semear]);
    await ctx.route('https://cdn.jsdelivr.net/**', r => /supabase/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(CAMINHOS.fix('supabase.min.js'), 'utf8') }) : r.abort());
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = decodeURIComponent(q.url().replace(/\+/g, '%2B')), m = q.method();
      const json = (b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
      if (ap.rede === 'cai') return r.abort().catch(() => {});
      if (!/gn_avaliacoes_colab/.test(u)) return json([]);
      if (/select=loja,all_data/.test(u)) return json(banco.linha ? [banco.linha] : []);
      if (m === 'GET') {
        const foto = JSON.parse(JSON.stringify(banco.linha ? [{ all_data: banco.linha.all_data, updated_at: banco.linha.updated_at }] : []));
        if (banco.atrasoLer) await espera(banco.atrasoLer);
        return json(foto);
      }
      const corpo = JSON.parse(q.postData() || '{}');
      if (banco.antesDeGravar) { const f = banco.antesDeGravar; banco.antesDeGravar = null; f(); }
      if (m === 'PATCH') {
        const cond = (/updated_at=eq\.([^&]+)/.exec(u) || [])[1];
        if (!banco.linha || (cond && Date.parse(cond) !== Date.parse(banco.linha.updated_at))) { banco.recusas++; return json([]); }
      } else if (banco.linha && !/on_conflict/.test(u)) { banco.recusas++; return json({ code: '23505' }, 409); }
      banco.linha = Object.assign({}, banco.linha || { loja: 'CAXIAS' }, corpo); banco.gravacoes++;
      if (ap.rede === 'some') return r.abort().catch(() => {});   // gravou, mas a resposta se perdeu
      return json([{ updated_at: banco.linha.updated_at }]);
    });
    ap.page = await ctx.newPage(); ap.page.on('pageerror', e => erros.push(nome + ': ' + e)); ap.page.on('dialog', d => d.accept().catch(() => {}));
    ap.abrir = async () => { await ap.page.goto(RAIZ + 'gn-avaliacoes.html'); await ap.page.waitForSelector('input[placeholder*="Buscar colaborador"]', { timeout: 20000 }); };
    ap.botao = async (t, n) => { await ap.page.evaluate(([t, n]) => { const b = [...document.querySelectorAll('button')].filter(x => x.innerText.trim() === t || x.innerText.trim().endsWith(t))[n || 0]; if (!b) throw new Error('sem botão ' + t); b.click(); }, [t, n || 0]); await espera(40); };
    // Cartão da pessoa na lista de sempre → Editar ou ✕.
    ap.cartao = async (nome, t) => { await ap.page.evaluate(([nome, t]) => {
      const bs = [...document.querySelectorAll('button')].filter(x => x.innerText.trim() === t);
      const b = bs.find(x => { let e = x; while (e && !e.innerText.includes(nome)) e = e.parentElement; return e && [...e.querySelectorAll('button')].filter(y => y.innerText.trim() === t).length === 1; });
      if (!b) throw new Error('sem ' + t + ' de ' + nome); b.click(); }, [nome, t]); await espera(40); };
    ap.passo = async n => { for (let i = 0; i < n; i++) await ap.botao('Próximo →'); };
    ap.nota = async (i, grupo) => { await ap.page.evaluate(([i, grupo]) => { const bs = [...document.querySelectorAll('button')].filter(b => /^[1-5]\n/.test(b.innerText.trim()) || /^[1-5]$/.test((b.firstElementChild || {}).innerText || '')); bs.filter(b => b.firstElementChild.innerText.trim() === String(i))[grupo || 0].click(); }, [i, grupo || 0]); await espera(40); };
    ap.plano = async t => { await ap.page.fill('textarea', t); };
    ap.lista = () => ap.page.evaluate(() => document.body.innerText);
    ap.pend = () => ap.page.evaluate(() => { const k = Object.keys(localStorage).filter(c => c.indexOf('gn_aval_pend_') === 0); return k.length ? Object.keys(JSON.parse(localStorage.getItem(k[0])).itens).length : 0; });
    await ap.abrir(); return ap;
  }
  const nova = async (ap, nome) => { await ap.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /nova avalia/i.test(x.innerText)) || [...document.querySelectorAll('button')].find(x => x.innerText.trim() === '+ Nova'); b.click(); }); await ap.page.fill('input[placeholder="Nome completo"]', nome); };
  const caso = async (n, f) => { try { await f(); } catch (e) { check(n + ': rodou até o fim', false, String(e && e.stack || e).slice(0, 500)); } };

  await Promise.all([
    // ── 1. O caso do dia a dia: dois aparelhos abertos ──
    caso('dois aparelhos', async () => {
      const b = Banco([AV(1, 'Ana', { finalizada: true, pontualidade: 5 })]);
      const [A, B] = await Promise.all([aparelho(b, 'Gerente'), aparelho(b, 'Sub')]);
      await espera(1800);
      check('só abrir a tela não grava nada', b.gravacoes === 0, b.gravacoes);
      await nova(A, 'Beto do A'); await ate(() => b.av('Beto do A').id);
      await nova(B, 'Caio do B'); await ate(() => b.av('Caio do B').id);
      await espera(400);
      check('as duas avaliações ficam, e a que já existia também', !!b.av('Beto do A').id && !!b.av('Caio do B').id && b.av('Ana').pontualidade === 5, b.linha.all_data.map(a => a.colaborador));
      check('quem gravou depois passa a ver a do outro', /Beto do A/.test(await (async () => { await B.page.evaluate(() => window._avIrPara('lista')); await espera(100); return B.lista(); })()));
      check('depois de enviado, nada fica esperando no aparelho', await A.pend() === 0 && await B.pend() === 0);
    }),
    // ── 2. Os dois gravam no mesmo instante: a condição recusa e refaz ──
    caso('mesmo instante', async () => {
      const b = Banco([AV(1, 'Ana')]); const A = await aparelho(b, 'Gerente');
      await espera(300);
      b.antesDeGravar = () => { b.linha = Object.assign({}, b.linha, { all_data: [...b.linha.all_data, AV(77, 'Chegou no meio')], updated_at: '2026-12-10T12:00:05.001+00:00' }); };
      await nova(A, 'Duda'); await ate(() => b.av('Duda').id);
      check('gravação no meio do caminho não é apagada', !!b.av(77).id && !!b.av('Duda').id && b.recusas === 1, { ids: b.ids(), recusas: b.recusas });
    }),
    // ── 3. Sem internet, fecha o app, reabre ──
    caso('sem internet e fecha', async () => {
      const b = Banco([AV(1, 'Ana')]); const A = await aparelho(b, 'Gerente');
      await espera(300); A.rede = 'cai';
      await nova(A, 'Feita sem rede'); await A.passo(1); await A.nota(4, 0);
      const aviso = await ate(() => A.page.evaluate(() => (document.getElementById('av-sem-rede') || {}).innerText), 4000);
      check('avisa que está guardada no aparelho', /guardado neste aparelho/.test(aviso || ''), aviso);
      const larg = await A.page.evaluate(() => { const r = document.getElementById('av-sem-rede').getBoundingClientRect(); return [r.left, r.right, document.documentElement.scrollWidth]; });
      check('o aviso cabe no celular', larg[0] >= 0 && larg[1] <= 360 && larg[2] <= 361, larg);
      const cobre = await A.page.evaluate(() => { const a = document.getElementById('av-sem-rede').getBoundingClientRect(); return [...document.querySelectorAll('button')].filter(b => /Próximo|Anterior|←/.test(b.innerText)).some(b => { const r = b.getBoundingClientRect(); return r.width && r.top < a.bottom && r.bottom > a.top && r.left < a.right && r.right > a.left; }); });
      check('e não cobre os botões do formulário', !cobre);
      // Enquanto isso outra pessoa grava pelo outro aparelho.
      b.linha = Object.assign({}, b.linha, { all_data: [...b.linha.all_data, AV(88, 'Do outro aparelho', { finalizada: true })], updated_at: '2026-12-10T13:00:00.000+00:00' });
      await A.page.close(); A.page = await A.ctx.newPage(); A.page.on('pageerror', e => erros.push('reabriu: ' + e)); A.page.on('dialog', d => d.accept().catch(() => {}));
      await A.abrir();
      check('reabriu ainda sem internet: a avaliação está na tela', /Feita sem rede/.test(await A.lista()));
      A.rede = 'ok'; await A.page.evaluate(() => window.dispatchEvent(new Event('online')));
      await ate(() => b.av('Feita sem rede').id);
      check('a internet voltou: subiu com a nota dada', b.av('Feita sem rede').pontualidade === 4, b.linha.all_data);
      check('e não apagou a do outro aparelho', b.av(88).finalizada === true, b.ids());
      check('o aviso some', await ate(() => A.page.evaluate(() => !document.getElementById('av-sem-rede'))));
      check('nada em dobro', b.ids().length === 3 && new Set(b.ids()).size === 3, b.ids());
    }),
    // ── 4. Fechou logo depois de responder (menos de 1,2 s), com internet ──
    caso('fecha na hora', async () => {
      const b = Banco([AV(1, 'Ana')]); const A = await aparelho(b, 'Gerente');
      await espera(300); await nova(A, 'Saiu correndo');
      await A.page.close(); A.page = await A.ctx.newPage(); A.page.on('dialog', d => d.accept().catch(() => {})); await A.abrir();
      await ate(() => b.av('Saiu correndo').id);
      check('fechar o app logo depois de digitar não perde', !!b.av('Saiu correndo').id && !!b.av('Ana').id, b.ids());
    }),
    // ── 5. A mesma avaliação nos dois aparelhos ──
    caso('mesma avaliação', async () => {
      const cargo = 'Garçom/Garçonete';
      const b = Banco([AV(1, 'Ana', { pontualidade: 3, cargo, criteriosSetor: Array(10).fill(3) })]); // completa, menos o uniforme: só fecha com tudo respondido
      const [A, B] = await Promise.all([aparelho(b, 'Gerente'), aparelho(b, 'Sub')]);
      await espera(300);
      await B.cartao('Ana', 'Editar'); await B.passo(13);            // o Sub abriu o rascunho antes
      await A.cartao('Ana', 'Editar'); await A.passo(1); await A.nota(5, 1); await A.passo(12); await A.botao('Finalizar');
      await ate(() => b.av(1).finalizada);
      await B.plano('Chegar no horário'); await ate(() => b.av(1).planoAcao);
      check('campos diferentes se somam', b.av(1).uniforme === 5 && b.av(1).pontualidade === 3 && b.av(1).planoAcao === 'Chegar no horário', b.av(1));
      check('quem estava no rascunho não desfaz a finalização', b.av(1).finalizada === true, b.av(1));
      await B.botao('Rascunho'); await espera(1700);
      check('nem apertando Rascunho', b.av(1).finalizada === true, b.av(1));
    }),
    // ── 6. Excluir ──
    caso('excluir', async () => {
      const b = Banco([AV(1, 'Ana', { finalizada: true }), AV(2, 'Beto'), AV(3, 'Caio')]);
      const [A, B] = await Promise.all([aparelho(b, 'Gerente'), aparelho(b, 'Sub')]);
      await espera(300);
      await A.cartao('Beto', '✕'); await ate(() => !b.av(2).id);
      check('excluir tira só a escolhida', b.ids().join() === '1,3', b.ids());
      await nova(B, 'Nova do B'); await ate(() => b.av('Nova do B').id);
      check('a excluída não volta quando o outro aparelho salva', !b.av(2).id && b.ids().length === 3, b.ids());
      b.linha = Object.assign({}, b.linha, { all_data: b.linha.all_data.map(a => a.id === 3 ? Object.assign({}, a, { finalizada: true }) : a), updated_at: '2026-12-10T14:00:00.000+00:00' });
      await A.cartao('Caio', '✕'); await espera(2200);
      check('rascunho que outro finalizou no meio-tempo não é apagado', b.av(3).finalizada === true && /Caio/.test(await A.lista()), b.ids());
    }),
    // ── 7. Gravou e a resposta se perdeu ──
    caso('resposta perdida', async () => {
      const b = Banco([AV(1, 'Ana')]); const A = await aparelho(b, 'Gerente');
      await espera(300); A.rede = 'some'; await nova(A, 'Resposta perdida'); await ate(() => b.av('Resposta perdida').id);
      A.rede = 'ok'; await A.page.evaluate(() => window.dispatchEvent(new Event('online')));
      await ate(async () => await A.pend() === 0);
      check('tentar de novo não duplica', b.ids().length === 2 && await A.pend() === 0, b.ids());
    }),
    // ── 8. Loja sem nenhuma avaliação, dois aparelhos criando a linha ──
    caso('primeira da loja', async () => {
      const b = Banco(null); const A = await aparelho(b, 'Gerente');
      await espera(300);
      b.antesDeGravar = () => { b.linha = { loja: 'CAXIAS', all_data: [AV(5, 'Primeira do outro')], updated_at: '2026-12-10T12:00:05.001+00:00' }; };
      await nova(A, 'Primeira minha'); await ate(() => b.av('Primeira minha').id);
      check('as duas primeiras ficam', b.ids().length === 2 && !!b.av(5).id, b.ids());
    }),
    // ── 9. Continua digitando enquanto a rede demora ──
    caso('digitando com rede lenta', async () => {
      const b = Banco([AV(1, 'Ana')]); const A = await aparelho(b, 'Gerente');
      await espera(300); b.atrasoLer = 900;
      await A.cartao('Ana', 'Editar'); await A.passo(13);
      const txt = 'Melhorar o atendimento e chegar no horário combinado';
      await A.page.type('textarea', txt, { delay: 70 });
      await ate(() => b.av(1).planoAcao === txt);
      check('o texto sobe inteiro e a tela não volta atrás', b.av(1).planoAcao === txt && await A.page.inputValue('textarea') === txt, b.av(1).planoAcao);
      await ate(async () => await A.pend() === 0);
      check('no fim nada fica esperando', await A.pend() === 0);
    }),
    // ── 10. Aparelho com cópia velha (loja mexeu por outro) ──
    caso('cópia velha', async () => {
      const b = Banco([AV(1, 'Ana', { finalizada: true }), AV(2, 'Beto', { finalizada: true })]);
      const A = await aparelho(b, 'Gerente', { gn_aval_v5_caxias: JSON.stringify([AV(9, 'Velha que já foi excluída')]) });
      await espera(1800);
      check('cópia velha do aparelho não sobe', b.ids().join() === '1,2' && b.gravacoes === 0, b.ids());
      check('e a tela mostra a nuvem', /Beto/.test(await A.lista()) && !/Velha que/.test(await A.lista()));
      check('a cópia que a Home lê fica igual à nuvem', (await A.page.evaluate(() => JSON.parse(localStorage.getItem('gn_aval_v5_caxias')).map(a => a.id).join())) === '1,2');
    }),
    // ── 11. A regra pura ──
    caso('regra', async () => {
      const b = Banco([]); const A = await aparelho(b, 'Gerente');
      const R = await A.page.evaluate(() => {
        const avAplicar = window.gnAvalAplicar;
        const av = o => Object.assign({ id: 1, colaborador: 'Ana', cargo: 'X', criteriosSetor: [1, 2, 3], planoAcao: '', finalizada: false }, o);
        const it = o => ({ 1: Object.assign({ campos: {}, crit: {}, critTodo: false, full: av({}) }, o) });
        const j = x => JSON.stringify(x), orig = [av({})], antes = j(orig);
        const out = {
          respostas: avAplicar([av({ criteriosSetor: [5, 2, 3] })], it({ crit: { 2: 4 } }))[0].criteriosSetor,
          buraco: avAplicar([av({ criteriosSetor: [] })], it({ crit: { 2: 4 } }))[0].criteriosSetor,
          cargoDoOutro: avAplicar([av({ cargo: 'Y', criteriosSetor: [9] })], it({ campos: { planoAcao: 'p' } }))[0],
          cargoMeu: avAplicar([av({})], it({ campos: { cargo: 'Z' }, critTodo: true, crit: { 0: 5 }, full: av({ cargo: 'Z', criteriosSetor: [5] }) }))[0],
          apagadaPeloOutro: avAplicar([], it({ campos: { planoAcao: 'p' }, full: av({ planoAcao: 'p' }) })).length,
          delFin: avAplicar([av({ finalizada: true })], { 1: { del: true, delFin: true } }).length,
          vazio: avAplicar(null, {}).length };
        avAplicar(orig, it({ campos: { planoAcao: 'q' }, crit: { 0: 9 } })); out.puro = j(orig) === antes;
        return out;
      });
      check('respostas de perguntas diferentes se somam', R.respostas.join() === '5,2,4', R.respostas);
      check('pergunta pulada fica vazia, sem quebrar', JSON.stringify(R.buraco) === '[null,null,4]', R.buraco);
      check('cargo trocado pelo outro não volta por causa de outro campo meu', R.cargoDoOutro.cargo === 'Y' && R.cargoDoOutro.criteriosSetor.join() === '9' && R.cargoDoOutro.planoAcao === 'p', R.cargoDoOutro);
      check('quem troca o cargo leva as respostas do cargo novo', R.cargoMeu.cargo === 'Z' && R.cargoMeu.criteriosSetor.join() === '5', R.cargoMeu);
      check('editou o que o outro apagou: fica guardada', R.apagadaPeloOutro === 1);
      check('excluir uma finalizada de propósito funciona', R.delFin === 0);
      check('a regra não mexe na lista recebida', R.puro === true && R.vazio === 0);
    }),
  ]);
  check('nenhum erro de JavaScript', !erros.length, erros);
  console.log(`\n${ok} ok, ${falhou} falhou`);
  await browser.close(); srv.close(); process.exit(falhou ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
