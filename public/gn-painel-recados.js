/* ── Painel › Visão geral: RECADO SEM CONFIRMAR há mais de 2 dias — 23/12/2026 ──────────────
   Pedido do Tiago (23/12/2026): "uma linha no Painel com as lojas que têm recado sem confirmar há
   mais de 2 dias". Recado = o "🚨 Alertar lojas" (gn_alertas_urgentes), que cada pessoa confirma.

   Regra (calcular, pura):
     - conta só a GERÊNCIA (gerente e sub-gerente) que era destinatária. Caixa e estoquista também
       são marcados em muitos recados, mas não passam pela Home, onde se confirma: medido em
       23/12/2026, nenhum confirmou nada desde outubro, e com eles as 10 lojas ficariam na linha
       para sempre;
     - mandado há mais de 48 horas e nos últimos 60 dias; ainda não encerrado;
     - quem foi cadastrado depois do recado não deve nada. Loja inativa fora (LOJAS_LISTA).
   Cada assunto uma vez: quando há recado atrasado, esta linha entra NO LUGAR de "N alertas
   urgentes em aberto" (gn-painel-geral.js › avisos), que volta quando não há atraso.
   Diz o NOME de quem falta: na Caxias eram 9 recados e só uma pessoa sem confirmar.

   SÓ LEITURA, no máximo 1 vez a cada 10 min. O _dashAlertasUrgentes não serve: traz os 50 últimos
   da rede, e o recado mais atrasado é justamente o que já saiu dessa lista.
   Teste: tests/e2e/e2e_painel_recado_atrasado.js. */
(function () {
  'use strict';
  var HORAS = 48, DIAS = 60, VALE_MS = 10 * 60000, TENTA_MS = 2 * 60000;

  var css = `
  #_vgr-tela{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:flex-end;justify-content:center}
  #_vgr-tela .cx{background:var(--s2);border-radius:16px 16px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));width:100%;max-width:520px;max-height:86vh;overflow-y:auto;box-sizing:border-box}
  #_vgr-tela h3{font-size:16px;font-weight:800;color:var(--t1);margin:0 0 2px}
  #_vgr-tela .ex{font-size:11.5px;color:var(--t3);line-height:1.4;margin-bottom:12px}
  #_vgr-tela .lj{border:1px solid var(--b1);border-radius:14px;padding:12px;margin-bottom:10px}
  #_vgr-tela .nm{font-size:14px;font-weight:800;color:var(--t1)}
  #_vgr-tela .ps{font-size:12.5px;color:var(--t2);line-height:1.4;margin-top:3px}
  #_vgr-tela .rc{font-size:12px;color:var(--t1);line-height:1.4;padding:7px 0;border-top:1px solid var(--b1);margin-top:7px;overflow-wrap:anywhere}
  #_vgr-tela .rc + .rc{margin-top:0}
  #_vgr-tela .rc small{display:block;font-size:11px;color:var(--t3)}
  #_vgr-tela button{display:block;width:100%;border-radius:11px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);padding:12px;font:800 13px inherit;font-family:inherit;cursor:pointer;margin-top:6px}
  `;
  function injetarCss() {
    if (document.getElementById('gn-painel-recados-css')) return;
    var st = document.createElement('style'); st.id = 'gn-painel-recados-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nomeLoja(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  function dm(iso) { var d = new Date(iso); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); }
  // Primeira linha com letra, sem os * do WhatsApp: é o título do recado.
  function titulo(m) {
    var l = String(m || '').split('\n').map(function (x) { return x.replace(/\*/g, '').trim(); }).filter(function (x) { return /[a-zà-ú]/i.test(x); })[0] || 'Recado sem texto';
    return l.length > 90 ? l.slice(0, 88) + '…' : l;
  }

  // alertas: [{id,loja,criado_em,motivo,cargos}]; leituras: [{alerta_id,usuario}]; usuarios:
  // [{nome,loja,cargo,criado_em}] ativos. Devolve as lojas, a mais atrasada (mais recados) primeiro.
  function calcular(alertas, leituras, usuarios, agoraMs, lojas) {
    var leu = {}, L = {};
    (leituras || []).forEach(function (l) { leu[l.alerta_id + '|' + l.usuario] = 1; });
    (alertas || []).forEach(function (a) {
      var t = new Date(a.criado_em).getTime();
      if (!(agoraMs - t > HORAS * 3600e3) || a.resolvido || (lojas && lojas.indexOf(a.loja) < 0)) return;
      var faltam = (usuarios || []).filter(function (u) {
        return u.loja === a.loja && (u.cargo === 'gerente' || u.cargo === 'sub_gerente') &&
          (!Array.isArray(a.cargos) || !a.cargos.length || a.cargos.indexOf(u.cargo) >= 0) &&
          !(u.criado_em && new Date(u.criado_em).getTime() > t) && !leu[a.id + '|' + u.nome];
      }).map(function (u) { return u.nome; });
      if (!faltam.length) return;
      var l = L[a.loja] = L[a.loja] || { k: a.loja, recados: [], pessoas: {} };
      l.recados.push({ id: a.id, em: a.criado_em, titulo: titulo(a.motivo), faltam: faltam });
      faltam.forEach(function (n) { l.pessoas[n] = (l.pessoas[n] || 0) + 1; });
    });
    return Object.keys(L).map(function (k) {
      var l = L[k];
      l.recados.sort(function (a, b) { return String(a.em).localeCompare(String(b.em)); });
      l.quem = Object.keys(l.pessoas).map(function (n) { return { nome: n, n: l.pessoas[n] }; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'); });
      return l;
    }).sort(function (a, b) { return b.recados.length - a.recados.length || nomeLoja(a.k).localeCompare(nomeLoja(b.k), 'pt-BR'); });
  }

  var cache = { d: null, quando: 0, falhou: 0, carregando: false };
  async function carregar() {
    if (cache.carregando || typeof window.gnFetchJson !== 'function' || typeof SB_URL === 'undefined') return;
    var agora = Date.now();
    if (cache.d && agora - cache.quando < VALE_MS) return;
    if (cache.falhou && agora - cache.falhou < TENTA_MS) return;
    cache.carregando = true;
    try {
      var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
      var iso = function (ms) { return encodeURIComponent(new Date(agora - ms).toISOString()); };
      var b = SB_URL + '/rest/v1/';
      var r = await Promise.all([
        window.gnFetchJson(b + 'gn_alertas_urgentes?resolvido=eq.false&criado_em=gte.' + iso(DIAS * 86400e3) + '&criado_em=lt.' + iso(HORAS * 3600e3) + '&select=id,loja,criado_em,motivo,cargos&order=criado_em.desc', H, 'dash:recados', null),
        window.gnFetchJson(b + 'gn_usuarios_publico?ativo=eq.true&cargo=in.(gerente,sub_gerente)&select=nome,loja,cargo,criado_em', H, 'dash:recadosUsuarios', null)]);
      var al = r[0], us = r[1], le = [];
      if (!Array.isArray(al) || !Array.isArray(us)) throw 0;
      // Leituras em blocos de 100 recados: cada consulta traz no máximo 1.000 linhas.
      for (var i = 0; i < al.length; i += 100) {
        var p = await window.gnFetchJson(b + 'gn_alertas_leitura?alerta_id=in.(' + al.slice(i, i + 100).map(function (a) { return a.id; }).join(',') + ')&select=alerta_id,usuario', H, 'dash:recadosLeitura', null);
        if (!Array.isArray(p)) throw 0;   // sem as leituras, todo mundo pareceria estar devendo
        le = le.concat(p);
      }
      cache.d = { al: al, us: us, le: le }; cache.quando = Date.now(); cache.falhou = 0;
      cache.carregando = false; redesenhar();
    } catch (e) {
      cache.carregando = false; cache.falhou = Date.now();
      if (e) window.gnLogError && window.gnLogError('dash:recados', e);
    }
  }
  function redesenhar() {
    var ds = document.getElementById('dash-section');
    if (!ds || ds.style.display === 'none' || !ds.querySelector('.vg')) return;
    try { renderDashboard(); } catch (e) {}
  }
  function lojasAgora() { carregar(); return cache.d ? calcular(cache.d.al, cache.d.le, cache.d.us, Date.now(), LOJAS_LISTA) : []; }

  function quemTxt(l) { return l.quem.map(function (q) { return q.nome + ' (' + q.n + ')'; }).join(', '); }
  function aviso() {
    var ls = lojasAgora();
    if (!ls.length) return null;
    return { g: 1, i: '📣', ir: { recados: true },
      t: 'Recado sem confirmar há mais de 2 dias em ' + ls.length + ' loja' + (ls.length > 1 ? 's' : ''),
      d: 'Falta: ' + ls.slice(0, 3).map(function (l) { return nomeLoja(l.k) + ', ' + quemTxt(l); }).join(' · ') + (ls.length > 3 ? ' e mais ' + (ls.length - 3) + ' lojas' : '') };
  }

  function abrir() {
    injetarCss();
    var ls = lojasAgora();
    if (!ls.length) return;
    var velha = document.getElementById('_vgr-tela'); if (velha) velha.remove();
    var tela = document.createElement('div'); tela.id = '_vgr-tela';
    tela.innerHTML = '<div class="cx"><h3>📣 Recado sem confirmar</h3>' +
      '<div class="ex">Recados mandados há mais de 2 dias que alguém da gerência ainda não confirmou. Quem já confirmou não aparece aqui.</div>' +
      ls.map(function (l) {
        var varios = l.quem.length > 1;
        return '<div class="lj" data-loja="' + esc(l.k) + '"><div class="nm">' + esc(nomeLoja(l.k)) + '</div><div class="ps">Falta <b>' + esc(quemTxt(l)) + '</b></div>' +
          l.recados.map(function (r) { return '<div class="rc">' + esc(r.titulo) + '<small>mandado em ' + dm(r.em) + (varios ? ' · falta ' + esc(r.faltam.join(', ')) : '') + '</small></div>'; }).join('') + '</div>';
      }).join('') + '<button type="button" data-alertas>Abrir os alertas urgentes</button><button type="button" data-fechar>Fechar</button></div>';
    tela.addEventListener('click', function (e) {
      if (e.target.closest('[data-alertas]')) { fecharTelaSobreposta(); setTimeout(function () { window._vgIr({ topo: '🚨' }); }, 80); return; }
      if (e.target === tela || e.target.closest('[data-fechar]')) fecharTelaSobreposta();
    });
    document.body.appendChild(tela);
    _registrarTelaSobreposta(tela);
  }

  window.gnPainelRecados = { calcular: calcular, aviso: aviso, abrir: abrir, _zerar: function () { cache = { d: null, quando: 0, falhou: 0, carregando: false }; } };
})();
