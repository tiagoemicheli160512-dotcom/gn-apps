/* ── Painel › "Precisa de você hoje": caixa reaberto com vários lançamentos apagados ─────────
   Pedido do Tiago (29/12/2026): a Nova América reabriu o caixa de 28/12, apagou os 48 lançamentos e refez tudo, com
   erros novos. Avisa quando 5 ou mais lançamentos que JÁ ESTAVAM no caixa foram apagados depois de reabrir (7 dias).
   Quem conta é o banco (rpc gn_caixa_reabertos, sobre o gn_historico); aqui só se mostra. SÓ LEITURA, não trava nada.
   Só mestre e com o crachá: sem ele, uma nota oferece confirmar a senha, nunca abre sozinha. "Já conferi" vale neste
   aparelho; apagaram mais 5, volta a avisar. Maglia e loja inativa fora. Teste: tests/e2e/e2e_painel_reaberto.js. */
(function () {
  'use strict';
  var MIN = 5, DIAS = 7, VALE_MS = 10 * 60000, TENTA_MS = 2 * 60000, CHAVE = 'gn_painel_reaberto_visto';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(v) { return Math.round((parseFloat(v) || 0) * 100) / 100; }
  function dm(s) { return String(s || '').slice(8, 10) + '/' + String(s || '').slice(5, 7); }
  function quando(ts) { var d = new Date(ts), p = function (n) { return String(n).padStart(2, '0'); }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' às ' + p(d.getHours()) + 'h' + p(d.getMinutes()); }
  function nome(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  function chave(x) { return x.id + '|' + x.reaberto; }
  function calcular(rows, lojas, visto) {
    visto = visto || {};
    return (rows || []).map(function (r) {
      return { id: r.id, k: r.loja, data: r.data, turno: r.turno === 'DIA' ? 'do dia' : 'da noite', aberto: r.status !== 'FECHADO', reaberto: r.reaberto_em, por: r.reaberto_por || '', apagou: r.apagado_por || '',
        n: Number(r.n) || 0, comp: num(r.comprovantes), desp: num(r.despesas), agora: num(r.agora), sis: num(r.sistema) };
    }).filter(function (x) { var v = visto[chave(x)]; return x.n >= MIN && x.k !== 'MAGLIA' && lojas.indexOf(x.k) >= 0 && !(v && x.n < v.n + MIN); });
  }
  var c = novo();
  function novo() { return { rows: null, quando: 0, falhou: 0, dono: null, no: false, senha: false }; }
  function ler() { try { var o = JSON.parse(localStorage.getItem(CHAVE) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function marcar(x) {
    var o = ler(), n = {}, corte = Date.now() - 12 * 864e5; Object.keys(o).forEach(function (k) { if (o[k] && o[k].em > corte) n[k] = o[k]; });
    n[chave(x)] = { n: x.n, em: Date.now() }; try { localStorage.setItem(CHAVE, JSON.stringify(n)); } catch (e) {}
  }
  function redesenhar() {
    var ds = document.getElementById('dash-section');
    if (!ds || ds.style.display === 'none' || !ds.querySelector('.vg')) return;
    try { renderDashboard(); } catch (e) {}
  }
  function mestre() { return typeof session !== 'undefined' && session && String(session.cargo || '').toLowerCase() === 'mestre'; }
  function carregar(pedir) {
    if (!mestre()) return;
    if (c.dono !== session.id) { c = novo(); c.dono = session.id; }
    if (c.no) return;
    if (!pedir) {
      if (c.rows && Date.now() - c.quando < VALE_MS) return;
      if (c.falhou && Date.now() - c.falhou < TENTA_MS) return;
      if (c.senha && !(window.gnCrachaDe && window.gnCrachaDe(session.id))) return;
    }
    var m = c, a = { p_dias: DIAS, p_minimo: MIN }; m.no = true;
    Promise.resolve(pedir ? window.gnRpcCracha('gn_caixa_reabertos', a, { usuarioId: session.id, nome: session.nome, app: 'gn-home:reabertos' }) : _focoRpcSilencioso(session, 'gn_caixa_reabertos', a)).then(function (r) {
      m.no = false;
      if (r && r.ok && Array.isArray(r.data)) { m.rows = r.data.map(function (x) { return Object.assign({}, x, { loja: _normLoja(x.loja) }); }); m.quando = Date.now(); m.falhou = 0; m.senha = false; }
      else if (r && (r.semCracha || r.cancelado)) m.senha = true;
      else if (r && /sess[ãa]o expirada/i.test(r.erro || '')) { m.senha = true; m.falhou = Date.now(); }   // crachá vencido no banco
      else m.falhou = Date.now();
      redesenhar();
    }).catch(function (e) { m.no = false; m.falhou = Date.now(); window.gnLogError && window.gnLogError('dash:reaberto', e); });
  }
  function agora() { carregar(); return c.rows && mestre() ? calcular(c.rows, LOJAS_LISTA, ler()) : []; }
  function dif(x) { return x.sis > 0 ? num(x.agora - x.sis) : null; }
  function situacao(x) {
    var d = dif(x), s = x.aberto ? 'Ainda está aberto. ' : 'Já foi fechado de novo. ';
    if (d === null) return s + 'O total do sistema não está preenchido.';
    return s + (Math.abs(d) < 0.01 ? 'O total bate com o sistema.' : 'O total está ' + brl(d) + (d > 0 ? ' acima' : ' abaixo') + ' do sistema.');
  }
  function aviso() {
    var l = agora(); if (!l.length) return null;
    var x = l[0];
    return { g: 1, i: '🔓', ir: { reaberto: true },
      t: l.length === 1 ? nome(x.k) + ' reabriu o caixa de ' + dm(x.data) + ' e apagou ' + x.n + ' lançamentos' : l.length + ' caixas reabertos com lançamentos apagados',
      d: l.length === 1 ? situacao(x) : l.slice(0, 3).map(function (y) { return nome(y.k) + ' ' + dm(y.data) + ' (' + y.n + ')'; }).join(' · ') + (l.length > 3 ? ' e mais ' + (l.length - 3) : '') };
  }
  function abrir() {
    var l = agora(); if (!l.length) return;
    var v = document.getElementById('_vgr-tela'); if (v) v.remove();
    var t = document.createElement('div'); t.id = '_vgr-tela';
    t.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    var bt = 'display:block;width:100%;min-height:46px;border-radius:12px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);padding:11px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;margin-top:10px';
    var ln = function (a, b) { return '<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;font-size:14px"><span style="color:var(--t3)">' + a + '</span><span style="white-space:nowrap;font-weight:700">' + b + '</span></div>'; };
    t.innerHTML = '<div style="background:var(--s2);color:var(--t1);border-radius:16px 16px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));width:100%;max-width:520px;max-height:86vh;overflow-y:auto;box-sizing:border-box">' +
      '<div style="font-size:18px;font-weight:800">🔓 Caixa reaberto e refeito</div><div style="font-size:13px;color:var(--t3);line-height:1.45;margin:3px 0 12px">Caixas reabertos nos últimos ' + DIAS + ' dias em que ' + MIN + ' ou mais lançamentos que já estavam lá foram apagados. Pode ser correção: confira se o total voltou a bater.</div>' +
      l.map(function (x, i) {
        return '<div class="vgr-lj" style="border:1px solid var(--b1);border-radius:14px;padding:12px 13px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:10px;font-size:15.5px;font-weight:800"><span>' + esc(nome(x.k)) + '</span><span style="white-space:nowrap">' + x.n + ' apagados</span></div>' +
          '<div style="font-size:13px;color:var(--t3);margin:2px 0 7px;line-height:1.45;overflow-wrap:anywhere">Caixa ' + x.turno + ' de ' + dm(x.data) + ' · reaberto em ' + quando(x.reaberto) + ' por ' + (esc(x.por) || '—') + (x.apagou && x.apagou !== x.por ? ' · apagado por ' + esc(x.apagou) : '') + '</div>' +
          (x.comp ? ln('Vendas apagadas', brl(x.comp)) : '') + (x.desp ? ln('Despesas apagadas', brl(x.desp)) : '') + ln('Lançado agora', brl(x.agora)) + (x.sis > 0 ? ln('Total do sistema', brl(x.sis)) : '') +
          '<div style="font-size:14px;line-height:1.45;margin-top:6px;font-weight:700;' + (dif(x) !== null && Math.abs(dif(x)) >= 0.01 ? 'color:var(--txt-red)' : '') + '">' + situacao(x) + '</div>' +
          '<button type="button" data-ok="' + i + '" style="' + bt + '">Já conferi</button></div>'; }).join('') +
      '<button type="button" data-fechar style="' + bt + '">Fechar</button></div>';
    t.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ok]');
      if (b) { marcar(l[+b.getAttribute('data-ok')]); b.closest('.vgr-lj').remove(); try { renderDashboard(); } catch (x) {} if (!t.querySelector('.vgr-lj')) fecharTelaSobreposta(); return; }
      if (e.target === t || e.target.closest('[data-fechar]')) fecharTelaSobreposta();
    });
    document.body.appendChild(t);
    _registrarTelaSobreposta(t);
  }
  function nota() {
    if (!mestre() || c.rows) return '';
    if (c.senha) return '<div class="vg-nota">🔓 Para ver caixas reabertos com lançamentos apagados, <button type="button" onclick="gnPainelReaberto.liberar()" style="border:0;background:none;color:inherit;font:inherit;font-weight:800;text-decoration:underline;padding:12px 4px;cursor:pointer">confirme sua senha</button></div>';
    return c.falhou ? '<div class="vg-nota">🔓 Não deu para conferir os caixas reabertos agora. Tento de novo sozinho.</div>' : '';
  }
  window.gnPainelReaberto = { calcular: calcular, aviso: aviso, abrir: abrir, nota: nota, liberar: function () { carregar(true); }, _zerar: function () { c = novo(); } };
})();
