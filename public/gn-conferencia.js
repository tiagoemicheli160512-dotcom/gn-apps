/* 🔎 Painel de Gestão › Operação › Conferência (28/12/2026). Pedido do dono: "o número tem que estar exato em
   todas as cadeias". O banco compara as pontas toda noite (migração 20261229001500, _gn_conf_rodar) e guarda só o
   que não bate; aqui se lê com o crachá de MESTRE. Só avisa: não trava ninguém e não corrige lançamento.
   Nenhuma conta mora aqui. "Está certo" esconde o caso até o valor mudar (fica na auditoria).
   Teste: tests/e2e/e2e_conferencia.js. */
(function () {
  'use strict';
  var ctx = null, S = novo(), VELHO = 7;
  function novo() { return { d: null, carregando: false, erro: '', senha: false, loja: '', todos: {}, ocupado: '', copiado: '', manual: '', pedido: 0 }; }
  var CAD = [['caixa', '💵 Caixa'], ['mercadoria', '📦 Mercadoria'], ['carnes', '🥩 Carnes']];
  var CORTE = { carne_sol: 'Carne de sol', carne_seca: 'Carne seca', picanha: 'Picanha', camarao: 'Camarão' };
  var DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function rs(v) { return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' '); }
  function kg(v) { return Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' kg'; }
  function dm(iso) { return String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7); }
  function dia(iso) { return DIA[new Date(iso + 'T12:00:00').getDay()] + ', ' + dm(iso); }
  function n(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  function nome(uk) { var l = ctx.lojas().find(function (x) { return x.userKey === uk; }); return l ? l.display : uk; }
  function idade(c) { return Math.floor((ctx.agora() - new Date(c.achado_em)) / 864e5); }
  // Mais de 7 dias sem resolver sobe para o topo; depois, o maior.
  function ordem(a, b) { return (idade(b) > VELHO) - (idade(a) > VELHO) || b.peso - a.peso; }

  // O que cada caso diz: título, as duas pontas e o que fazer.
  function leitura(c) {
    var d = c.dados || {}, a = +d.app || 0, o = +d.outro || 0, dif = Math.abs(a - o);
    if (c.tipo === 'sistema') return { q: dia(c.dia), t: 'App com ' + rs(dif) + (a > o ? ' a mais' : ' a menos') + ' que o sistema', a: [rs(a), 'comprovantes no app'], b: [rs(o), 'total do sistema'], f: 'Conferir os comprovantes e o total do sistema desse dia.' };
    if (c.tipo === 'checklist') return { q: dia(c.dia), t: 'Venda do Caixa diferente do Check-list', a: [rs(a), 'venda pelo Caixa'], b: [rs(o), 'venda no Check-list'], f: dif < 0.05 ? 'O total é igual, mas a divisão entre salão e delivery está diferente.' : 'Conferir a venda do dia no Check-list.' };
    if (c.tipo === 'gorjetas') return { q: dia(c.dia), t: 'Repique do Caixa diferente das Gorjetas', a: [rs(a), 'repique no Caixa'], b: [rs(o), 'repique nas Gorjetas'], f: 'Conferir qual dos dois é o valor certo.' };
    if (c.tipo === 'dobro') { var it = (d.itens || []); return { q: 'nota ' + c.ref + ' · ' + dm(c.dia), t: (it.length === 1 ? String(it[0].p).trim() + ': parece' : n(it.length, 'item parece', 'itens parecem')) + (it.length > 1 ? ' recebidos em dobro' : ' recebido em dobro'), a: [rs(a), 'confirmado na Entrega'], b: [rs(o), d.lancada ? 'lançado nas Entradas' : 'valor da nota'], f: 'Sem o repetido, o total bate com a nota.' + (it.length > 1 ? ' Itens: ' + it.map(function (x) { return String(x.p).trim(); }).join(', ') + '.' : '') }; }
    if (c.tipo === 'maior') return { q: 'nota ' + c.ref + ' · ' + dm(c.dia), t: 'Recebido maior que a nota lançada', a: [rs(a), 'confirmado na Entrega'], b: [rs(o), 'lançado nas Entradas'], f: 'Pode faltar item da nota nas Entradas, ou o número foi digitado na entrega errada.' };
    var corte = CORTE[d.corte] || d.corte, nf = +d.nota || 0;
    return { q: 'semana de ' + dm(d.semana), t: corte + (o === 0 ? ' na aba Carnes, sem entrega confirmada' : a === 0 ? ' confirmada na Entrega, fora da aba Carnes' : ': aba Carnes diferente da Entrega'), a: [kg(a), 'aba Carnes'], b: [kg(o), 'Entrega'],
      f: nf && Math.abs(nf - a) <= 0.5 && a > o ? 'A nota lançada (' + kg(nf) + ') bate com a aba Carnes: falta confirmar na Entrega.' : nf && Math.abs(nf - o) <= 0.5 ? 'A nota lançada (' + kg(nf) + ') bate com a Entrega: conferir a aba Carnes.' : 'Conferir com a nota de papel qual é o peso certo.' };
  }
  function abertos() { return ((S.d || {}).casos || []).filter(function (c) { return !c.ok_por && (!S.loja || c.loja === S.loja); }).sort(ordem); }

  async function pedir(fn, args, senha) {
    var q = ctx.quem() || {};
    try { return senha ? await window.gnRpcCracha(fn, args, { usuarioId: q.id, nome: q.nome, app: 'gn-home:conferencia' }) : await ctx.rpcSilencioso(fn, args); } catch (e) { return { ok: false }; }
  }
  async function buscar(fn, senha) {
    var meu = ++S.pedido, est = S; S.carregando = true; S.erro = ''; S.senha = false; ctx.redesenhar();
    var r = await pedir(fn || 'gn_conferencia_listar', {}, senha);
    if (est !== S || meu !== S.pedido) return;
    S.carregando = false;
    if (r && r.ok && r.data && Array.isArray(r.data.casos)) S.d = r.data; else if (r && r.semCracha) S.senha = true; else S.erro = 'Não deu para carregar a conferência agora.';
    ctx.redesenhar();
  }
  async function marcar(id, sim) {
    if (S.ocupado) return; var est = S, c = S.d.casos.find(function (x) { return x.id === id; }); if (!c) return;
    S.ocupado = id; ctx.redesenhar();
    var r = await pedir('gn_conferencia_ok', { p_id: id, p_ok: sim });
    if (est !== S) return; S.ocupado = '';
    if (r && r.ok && r.data === true) { c.ok_por = sim ? ctx.quem().nome : null; S.erro = ''; } else if (r && r.semCracha) S.senha = true; else S.erro = 'Não gravou. Tente de novo.';
    ctx.redesenhar();
  }

  function mensagem(uk) {
    var cs = abertos().filter(function (c) { return c.loja === uk; }), t = '🔎 *Conferência — ' + nome(uk) + '*\nPessoal, estes números não batem. Podem verificar e me responder?\n';
    CAD.forEach(function (k) {
      var l = cs.filter(function (c) { return c.cadeia === k[0]; }); if (!l.length) return;
      t += '\n*' + k[1] + '*\n' + l.map(function (c) { var x = leitura(c); return '• ' + x.q + ': ' + x.t + ' (' + x.a[1] + ' ' + x.a[0] + ', ' + x.b[1] + ' ' + x.b[0] + ').\n  ' + x.f; }).join('\n') + '\n';
    });
    return t.trim();
  }
  async function copiar(uk) {
    var t = mensagem(uk), foi = false; try { await navigator.clipboard.writeText(t); foi = true; } catch (e) {}
    S.copiado = foi ? uk : ''; S.manual = foi ? '' : t; ctx.redesenhar();
  }

  function cartao(c) {
    var x = leitura(c), i = idade(c), forte = c.tipo === 'dobro' || i > VELHO || (c.cadeia === 'caixa' && c.peso >= 1000);
    return '<div class="gc-c ' + (forte ? 'r' : 'a') + '" data-gcid="' + esc(c.id) + '"><div class="gc-t"><span>' + esc(nome(c.loja)) + '</span><span>' + esc(x.q) + '</span></div><b class="gc-h">' + esc(x.t) + '</b>' +
      '<div class="gc-p"><span>' + esc(x.a[0]) + '<small>' + esc(x.a[1]) + '</small></span><span>' + esc(x.b[0]) + '<small>' + esc(x.b[1]) + '</small></span></div><p>' + esc(x.f) + '</p>' +
      '<div class="gc-r"><small class="' + (i > VELHO ? 'v' : '') + '">' + (i < 1 ? 'Achado hoje' : 'Sem resolver há ' + n(i, 'dia', 'dias')) + '</small><button type="button" data-gc="ok" data-v="' + esc(c.id) + '"' + (S.ocupado ? ' disabled' : '') + '>' + (S.ocupado === c.id ? 'Gravando…' : 'Está certo') + '</button></div></div>';
  }
  function resumo(cs) {
    var de = function (f) { return cs.filter(f).length; }, r = S.d.rodada || {}, sis = de(function (c) { return c.tipo === 'sistema'; }), pontas = de(function (c) { return c.tipo === 'checklist' || c.tipo === 'gorjetas'; }),
      dob = de(function (c) { return c.tipo === 'dobro'; }), mai = de(function (c) { return c.tipo === 'maior'; }), car = cs.filter(function (c) { return c.cadeia === 'carnes'; }), lj = car.map(function (c) { return c.loja; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).length;
    var l = function (t, q, um, vs, txt) { return '<div class="gc-l"><div><b>' + t + '</b><span class="gc-n' + (q ? '' : ' z') + '">' + (q ? n(q, um, vs) : 'tudo certo') + '</span></div><p>' + txt + '</p></div>'; };
    return '<div class="gc-c gc-res">' +
      l(CAD[0][1], sis + pontas, 'caso', 'casos', (pontas ? n(pontas, 'diferença', 'diferenças') + ' com o Check-list ou as Gorjetas. ' : 'Check-list e Gorjetas batem ao centavo. ') + (sis ? n(sis, 'dia tem', 'dias têm') + ' mais de R$ 50 de diferença do sistema.' : 'Nenhum dia com mais de R$ 50 de diferença do sistema.')) +
      l(CAD[1][1], dob + mai, 'nota', 'notas', dob + mai ? [dob && n(dob, 'parece recebida', 'parecem recebidas') + ' em dobro', mai && n(mai, 'tem', 'têm') + ' mais recebido do que foi lançado'].filter(Boolean).join(' e ') + '.' : 'O recebido bate com as notas.') +
      l(CAD[2][1], car.length, 'caso', 'casos', car.length ? 'A aba Carnes não bate com a Entrega em ' + n(lj, 'loja', 'lojas') + '. Só semana fechada.' : 'A aba Carnes bate com a Entrega nas semanas fechadas.') + '</div>';
  }
  function html(c) {
    ctx = c; css();
    var q = ctx.quem() || {}; if (S.dono !== q.id) { S = novo(); S.dono = q.id; }
    if (String(q.cargo || '').toLowerCase() !== 'mestre') return '<div class="gc"><div class="gc-c">Só o mestre vê a conferência.</div></div>';
    if (!S.d && !S.carregando && !S.erro && !S.senha) { S.carregando = true; setTimeout(function () { buscar(); }, 0); }
    var h = '<div class="gc">';
    if (S.senha) return h + '<div class="gc-c"><b>Confirme a sua senha</b><p>É pedida uma vez neste aparelho.</p><button type="button" class="gc-b" data-gc="senha">Confirmar senha</button></div></div>';
    var erro = S.erro ? '<div class="gc-c r" role="alert"><b>' + S.erro + '</b>' + (S.d ? '' : '<button type="button" class="gc-b" data-gc="denovo">Tentar de novo</button>') + '</div>' : '';
    if (!S.d) return h + (erro || '<div class="gc-c">Carregando…</div>') + '</div>';
    var em = (S.d.rodada || {}).em, br = em && new Date(new Date(em).getTime() - 3 * 3600e3).toISOString(), cs = abertos(), lojas = ctx.lojas().filter(function (l) { return S.d.casos.some(function (x) { return x.loja === l.userKey; }); });
    h += '<p class="gc-s">Feita sozinha toda noite. ' + (br ? 'Última: ' + dm(br) + ' às ' + br.slice(11, 16).replace(':', 'h') + '.' : 'Ainda não rodou.') + ' Só avisa: não trava ninguém e não corrige nada sozinha.</p>' +
      '<select data-gcs="loja" aria-label="Loja"><option value="">Todas as lojas</option>' + lojas.map(function (l) { return '<option value="' + esc(l.userKey) + '"' + (S.loja === l.userKey ? ' selected' : '') + '>' + esc(l.display) + ' (' + S.d.casos.filter(function (x) { return x.loja === l.userKey && !x.ok_por; }).length + ')</option>'; }).join('') + '</select>' + erro + resumo(cs);
    h += S.loja ? (cs.length ? '<button type="button" class="gc-b p" data-gc="copia">' + (S.copiado === S.loja ? 'Mensagem copiada ✓' : 'Copiar mensagem para a loja') + '</button>' + (S.manual ? '<textarea readonly rows="8" aria-label="Mensagem para copiar">' + esc(S.manual) + '</textarea>' : '') : '') : '<p class="gc-s">Escolha uma loja para copiar a mensagem dela.</p>';
    CAD.forEach(function (k) {
      var l = cs.filter(function (x) { return x.cadeia === k[0]; }), tudo = S.todos[k[0]] || S.loja; if (!l.length) return;
      h += '<h3>' + k[1] + '</h3>' + (tudo ? l : l.slice(0, 3)).map(cartao).join('') + (!S.loja && l.length > 3 ? '<button type="button" class="gc-b" data-gc="todos" data-v="' + k[0] + '">' + (tudo ? 'Mostrar menos' : 'Ver mais ' + (l.length - 3)) + '</button>' : '');
    });
    var oks = S.d.casos.filter(function (x) { return x.ok_por && (!S.loja || x.loja === S.loja); });
    if (oks.length) h += '<details class="gc-c"' + (S.verOk ? ' open' : '') + '><summary>' + n(oks.length, 'caso marcado', 'casos marcados') + ' como certo</summary>' + oks.map(function (x) { var y = leitura(x); return '<div class="gc-o"><span>' + esc(nome(x.loja) + ' · ' + y.q) + '<br><b>' + esc(y.t) + '</b><br><small>por ' + esc(x.ok_por) + '</small></span><button type="button" data-gc="volta" data-v="' + esc(x.id) + '"' + (S.ocupado ? ' disabled' : '') + '>Voltar</button></div>'; }).join('') + '</details>';
    if (S.d.resolvidos) h += '<p class="gc-s">✅ ' + n(S.d.resolvidos, 'caso resolvido', 'casos resolvidos') + ' nos últimos 7 dias.</p>';
    return h + '<button type="button" class="gc-b" data-gc="agora"' + (S.carregando ? ' disabled' : '') + '>' + (S.carregando ? 'Conferindo…' : 'Conferir agora') + '</button></div>';
  }
  document.addEventListener('click', function (e) {
    var s = e.target.closest && e.target.closest('.gc details>summary'); if (s) { S.verOk = !s.parentNode.open; return; }
    var b = e.target.closest && e.target.closest('[data-gc]'); if (!b || !ctx) return; var a = b.dataset.gc, v = b.dataset.v;
    if (a === 'senha') buscar(null, true); else if (a === 'denovo') buscar(); else if (a === 'agora') buscar('gn_conferencia_agora'); else if (a === 'copia') copiar(S.loja);
    else if (a === 'ok') marcar(v, true); else if (a === 'volta') marcar(v, false); else if (a === 'todos') { S.todos[v] = !S.todos[v]; ctx.redesenhar(); }
  });
  document.addEventListener('change', function (e) { if (!ctx || !e.target.dataset || e.target.dataset.gcs !== 'loja') return; S.loja = e.target.value; S.copiado = S.manual = ''; e.target.blur(); ctx.redesenhar(); });

  function css() {
    if (document.getElementById('gn-conferencia-css')) return;
    var st = document.createElement('style'); st.id = 'gn-conferencia-css';
    st.textContent = '\
.gc{color:var(--t1);font-size:14px;line-height:1.4}.gc *{box-sizing:border-box}.gc p{margin:8px 0 0}.gc h3{font-size:16px;margin:20px 2px 4px}.gc .gc-s{color:var(--t2);margin:8px 2px 10px}\
.gc select,.gc textarea{width:100%;min-height:46px;border-radius:12px;border:1.5px solid var(--b2);background:var(--s1);color:var(--t1);padding:8px 12px;font-size:16px;font-family:inherit;margin:0}.gc textarea{margin-top:8px;line-height:1.4}\
.gc-c{background:var(--s2);border:1px solid var(--b2);border-radius:16px;padding:14px;margin-top:10px}.gc-c.r{border-left:5px solid #dc2626}.gc-c.a{border-left:5px solid #d97706}\
.gc-l+.gc-l{border-top:1px solid var(--b1);margin-top:12px;padding-top:12px}.gc-l>div{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:15px}.gc-l p{color:var(--t2);margin:4px 0 0}\
.gc-n{flex:none;border-radius:999px;padding:3px 11px;font-size:13px;font-weight:800;background:color-mix(in srgb,#f59e0b 24%,var(--s2))}.gc-n.z{background:color-mix(in srgb,#16a34a 20%,var(--s2))}\
.gc-t{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--t2)}.gc-t span{min-width:0;overflow-wrap:anywhere}.gc-t span:last-child{text-align:right}.gc-h{display:block;font-size:15px;margin-top:4px;overflow-wrap:anywhere}\
.gc-p{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.gc-p span{background:var(--fill-sutil);border-radius:12px;padding:8px 6px;text-align:center;font-weight:800;font-size:16px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}\
.gc-p span:first-child{background:color-mix(in srgb,#f59e0b 20%,var(--s2))}.gc-c.r .gc-p span:first-child{background:color-mix(in srgb,#ef4444 16%,var(--s2))}.gc-p small{display:block;font-size:13px;font-weight:600;color:var(--t2);line-height:1.3}\
.gc-r,.gc-o{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px}.gc-r small{font-size:13px;color:var(--t2)}.gc-r small.v{color:var(--txt-red);font-weight:800}.gc-o{border-top:1px solid var(--b1);padding-top:10px}.gc-o span{min-width:0;overflow-wrap:anywhere}.gc summary{cursor:pointer;font-weight:700;min-height:30px}\
.gc-r button,.gc-o button,.gc-b{flex:none;min-height:44px;border:1px solid var(--b2);border-radius:999px;background:var(--s1);color:var(--t1);font-weight:800;font-size:14px;font-family:inherit;padding:0 16px;cursor:pointer}.gc-b{display:block;width:100%;margin-top:10px}.gc-b.p{background:var(--cor);color:#1A1D23}.gc button:disabled{opacity:.6}';
    document.head.appendChild(st);
  }
  window.gnConferencia = { html: html, leitura: function (c, k) { ctx = k || ctx; return leitura(c); }, mensagem: mensagem, _estado: function () { return S; }, _zerar: function () { S = novo(); } };
})();
