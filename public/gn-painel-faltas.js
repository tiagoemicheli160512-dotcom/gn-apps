/* ── 3 FALTAS SEGUIDAS: Painel › Visão geral e Página Inicial da loja — 27/12/2026 ─────────────
   Prévia aprovada pelo Tiago ("Pode finalizar o aviso e mergear ao finalizar, e pode fazer também a
   sugestão"). Quem está faltando AGORA há 3 dias de trabalho ou mais: uma linha em "Precisa de você
   hoje" no Painel (mestre e supervisão) e outra na Página Inicial da loja (gerente e sub-gerente).
   Motivo: 33 faltas seguidas de uma pessoa só apareceram num relatório de trimestre.

   Regra (calcular, pura), andando para trás a partir de ontem (hoje só conta se já for falta: dia
   que a loja não mexeu fica PRESENTE):
     - FOLGA, não trabalhado, banco de horas e dia de loja fechada não somam nem interrompem;
     - presente, atestado, suspensão, férias ou outro estado encerra a sequência (sai do aviso);
     - última falta há mais de 7 dias não conta; só quem ainda está na escala; horista e Maglia fora;
     - semana sem escala salva não é lida (a herança enche de PRESENTE).
   SÓ AVISA e SÓ LÊ. Depende de a loja marcar a falta: quem não marca não aparece.
   Teste: tests/e2e/e2e_faltas_seguidas.js. */
(function () {
  'use strict';
  var MIN = 3, CONFERE = 7, VELHA = 7, VOLTA = 60, CHAVE = 'gn_painel_faltas_visto';
  var NEUTRO = { 'FOLGA': 1, 'NÃO TRABALHADO': 1, 'BANCO DE HORAS': 1, 'HORISTA': 1, '': 1 };
  var css = '#_vgf-tela{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:flex-end;justify-content:center}' +
    '#_vgf-tela .cx{background:var(--s2);border-radius:16px 16px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));width:100%;max-width:520px;max-height:86vh;overflow-y:auto;box-sizing:border-box}' +
    '#_vgf-tela h3{font-size:17px;font-weight:800;color:var(--t1);margin:0 0 3px}#_vgf-tela .ex{font-size:12.5px;color:var(--t3);line-height:1.4;margin-bottom:12px}' +
    '#_vgf-tela .lj{border:1px solid var(--b1);border-radius:14px;padding:12px;margin-bottom:10px}#_vgf-tela .nm{font-size:14px;font-weight:800;color:var(--t1)}' +
    '#_vgf-tela .pe{display:flex;gap:11px;align-items:flex-start;padding:10px 0 2px;border-top:1px solid var(--b1);margin-top:9px}' +
    '#_vgf-tela .n{flex:none;width:46px;height:46px;border-radius:50%;background:#fef3c7;color:#92400e;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900}' +
    '#_vgf-tela .n.g{background:#fee2e2;color:#b91c1c}#_vgf-tela .q{font-size:14px;font-weight:700;color:var(--t1);line-height:1.3;overflow-wrap:anywhere}' +
    '#_vgf-tela .q small{display:block;font-size:12.5px;font-weight:500;color:var(--t2);margin-top:2px}#_vgf-tela .q em{display:block;font-style:normal;font-size:12.5px;font-weight:700;color:#b91c1c;margin-top:3px}' +
    '#_vgf-tela .b2{display:flex;gap:8px}#_vgf-tela button{display:block;width:100%;border-radius:11px;border:1px solid var(--b2);background:var(--s2);color:var(--t1);padding:12px;font:800 13px inherit;font-family:inherit;font-weight:800;font-size:13px;cursor:pointer;margin-top:9px}' +
    '#_vgf-tela button.z{background:#16a34a;border-color:#16a34a;color:#fff}';
  function esc(s) { return window.escapeHtml(String(s == null ? '' : s)); }
  function nomeLoja(k) { return (typeof LOJA_DISPLAY !== 'undefined' && LOJA_DISPLAY[k]) || k; }
  function norm(n) { return String(n || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s\-.]+/g, ''); }
  function isoDe(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function menos(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - n); return isoDe(d); }
  function dm(iso) { return iso.slice(8) + '/' + iso.slice(5, 7); }

  // rows [{loja: comKey, all_data}], hoje ISO, lojas [chave], cal (calendário das semanas),
  // fechada(iso, loja). Devolve [{k, pessoas:[{nome, setor, n, de, ate}]}], a maior sequência primeiro.
  function calcular(rows, hoje, lojas, comKeyDe, cal, fechada) {
    var onde = {};
    cal.forEach(function (s, i) { (s.days || []).forEach(function (d, j) { onde[_raioxIsoDoDia(d)] = [i, j]; }); });
    var out = [];
    lojas.forEach(function (k) {
      if (k === 'MAGLIA') return;
      var linha = (rows || []).filter(function (r) { return r.loja === comKeyDe(k); })[0], ad = (linha && linha.all_data) || {};
      var h = onde[hoje]; if (!h) return;
      var idx = ad[h[0]] ? h[0] : ad[h[0] - 1] ? h[0] - 1 : null; if (idx === null) return;
      var pessoas = [];
      (ad[idx].funcs || []).forEach(function (f) {
        if (!f || !String(f.nome || '').trim() || f.arquivado || /horista/i.test(f.tipo || '') && !/mensalista/i.test(f.tipo || '')) return;
        var nomes = {}; nomes[norm(f.nome)] = 1; (f._nomesAnteriores || []).forEach(function (n) { nomes[norm(n)] = 1; });
        var dias = [];
        for (var v = 0; v < VOLTA; v++) {
          var iso = menos(hoje, v), p = onde[iso]; if (!p) break;
          var wd = ad[p[0]]; if (!wd) continue;
          var g = p[0] === idx ? f : (wd.funcs || []).filter(function (x) { return x && nomes[norm(x.nome)]; })[0];
          if (!g) break;
          var st = String((g.dias || [])[p[1]] || '').trim();
          if (v === 0 && st !== 'FALTA') continue;
          if (fechada(iso, k) || NEUTRO[st]) continue;
          if (st !== 'FALTA') break;
          dias.push(iso);
        }
        if (dias.length >= MIN && dias[0] >= menos(hoje, VELHA)) pessoas.push({ nome: String(f.nome).trim(), setor: f.setor || '', n: dias.length, de: dias[dias.length - 1], ate: dias[0], id: k + '|' + norm(f.nome) + '|' + dias[dias.length - 1] });
      });
      if (pessoas.length) out.push({ k: k, pessoas: pessoas.sort(function (a, b) { return b.n - a.n; }) });
    });
    return out.sort(function (a, b) { return b.pessoas[0].n - a.pessoas[0].n; });
  }
  function visto() { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } }
  // "Já estou cuidando": some neste aparelho e volta se a pessoa faltar mais 3 dias.
  function lojasAgora() {
    if (typeof _dashComissoesAll === 'undefined' || !_dashComissoesAll) return [];
    var vi = visto();
    return calcular(_dashComissoesAll, isoDe(new Date()), LOJAS_LISTA, function (k) { return LOJA_COM_KEY[k] || k; }, COMISSOES_CAL, function (i, k) { return !!(window.gnLojaFechada && window.gnLojaFechada(i, k)); })
      .map(function (l) { return { k: l.k, pessoas: l.pessoas.filter(function (p) { return !(vi[p.id] && p.n < vi[p.id] + MIN); }) }; })
      .filter(function (l) { return l.pessoas.length; });
  }
  function aviso() {
    var ls = lojasAgora(); if (!ls.length) return null;
    var ps = []; ls.forEach(function (l) { l.pessoas.forEach(function (p) { ps.push({ l: l.k, p: p }); }); });
    ps.sort(function (a, b) { return b.p.n - a.p.n; });
    return { g: 1, i: '🚷', ir: { faltas: true },
      t: ps.length === 1 ? nomeLoja(ps[0].l) + ': ' + ps[0].p.n + ' faltas seguidas' : ps.length + ' pessoas com 3 faltas seguidas ou mais',
      d: ps.slice(0, 3).map(function (x) { return x.p.nome + ' (' + nomeLoja(x.l) + (ps.length > 1 ? ', ' + x.p.n : '') + ')'; }).join(' · ') + (ps.length > 3 ? ' e mais ' + (ps.length - 3) : '') };
  }
  function texto(l) {
    return '*Faltas seguidas: ' + nomeLoja(l.k) + '*\n\n' + l.pessoas.map(function (p) { return '- ' + p.nome + ': ' + p.n + ' faltas, de ' + dm(p.de) + ' a ' + dm(p.ate); }).join('\n') +
      '\n\nMe responde, por favor:\n1. O que aconteceu? Conseguiram falar com a pessoa?\n2. Tem atestado? Se tiver, corrijam na escala.\n3. Se a pessoa saiu, avisem o RH hoje.';
  }
  function abrir() {
    var ls = lojasAgora(); if (!ls.length) return;
    if (!document.getElementById('gn-painel-faltas-css')) { var st = document.createElement('style'); st.id = 'gn-painel-faltas-css'; st.textContent = css; document.head.appendChild(st); }
    var tela = document.createElement('div'); tela.id = '_vgf-tela';
    tela.innerHTML = '<div class="cx"><h3>🚷 Faltas seguidas</h3><div class="ex">Quem está faltando agora há 3 dias de trabalho ou mais. Folga e loja fechada não contam. Sai daqui quando a pessoa volta ou quando entra atestado na escala.</div>' +
      ls.map(function (l) {
        return '<div class="lj" data-loja="' + esc(l.k) + '"><div class="nm">' + esc(nomeLoja(l.k)) + '</div>' + l.pessoas.map(function (p) {
          return '<div class="pe"><div class="n' + (p.n >= CONFERE ? ' g' : '') + '">' + p.n + '</div><div class="q">' + esc(p.nome) + '<small>' + (p.setor ? esc(p.setor) + ' · ' : '') + 'de ' + dm(p.de) + ' a ' + dm(p.ate) + '</small>' + (p.n >= CONFERE ? '<em>Confira com o RH se ainda trabalha na loja</em>' : '') + '</div></div>'; }).join('') +
          '<div class="b2"><button type="button" class="z" data-zap="' + esc(l.k) + '">Perguntar à loja</button><button type="button" data-ok="' + esc(l.k) + '">Já estou cuidando</button></div></div>';
      }).join('') + '<button type="button" data-fechar>Fechar</button></div>';
    tela.addEventListener('click', function (e) {
      var z = e.target.closest('[data-zap]'), o = e.target.closest('[data-ok]'), de = function (k) { return ls.filter(function (l) { return l.k === k; })[0]; };
      if (z) { window.open('https://wa.me/?text=' + encodeURIComponent(texto(de(z.getAttribute('data-zap')))), '_blank'); return; }
      if (o) {
        var vi = visto(); de(o.getAttribute('data-ok')).pessoas.forEach(function (p) { vi[p.id] = p.n; });
        try { localStorage.setItem(CHAVE, JSON.stringify(vi)); } catch (er) {}
        o.closest('.lj').remove(); try { renderDashboard(); } catch (er) {}
        if (!tela.querySelector('.lj')) fecharTelaSobreposta(); return;
      }
      if (e.target === tela || e.target.closest('[data-fechar]')) fecharTelaSobreposta();
    });
    document.body.appendChild(tela); _registrarTelaSobreposta(tela);
  }
  // ── Página Inicial da loja ──────────────────────────────────────────────────────────────
  var vez = 0;
  function pessoasHtml(l) {
    return l.pessoas.map(function (p) {
      return '<div style="display:flex;gap:11px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--b1)"><div style="flex:none;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:900;' + (p.n >= CONFERE ? 'background:#fee2e2;color:#b91c1c' : 'background:#fef3c7;color:#92400e') + '">' + p.n + '</div>' +
        '<div style="min-width:0;font-size:13.5px;font-weight:700;color:var(--t1);line-height:1.3;overflow-wrap:anywhere">' + esc(p.nome) + '<div style="font-size:12.5px;font-weight:500;color:var(--t2);margin-top:2px">' + (p.setor ? esc(p.setor) + ' · ' : '') + 'de ' + dm(p.de) + ' a ' + dm(p.ate) + '</div></div></div>'; }).join('');
  }
  async function home(mostrar, sess, isMaster) {
    var el = document.getElementById('faltas-seguidas-home-card'); if (!el) return;
    var minha = ++vez, limpa = function () { el.innerHTML = ''; _homeMarcar(el, '', {}); };
    var naLoja = isMaster && masterLoja, k = sess ? (naLoja || sess.loja) : null;
    var pode = naLoja || (sess && (sess.cargo === 'gerente' || sess.cargo === 'sub_gerente'));
    if (!mostrar || !pode || !k || k === 'MAGLIA' || LOJAS_LISTA.indexOf(k) < 0) { limpa(); return; }
    if (el.dataset.loja !== k) { limpa(); el.dataset.loja = k; }      // nunca deixa a lista da outra loja
    var com = LOJA_COM_KEY[k] || k;
    if (window.gnLojasFechadasPronto) { try { await window.gnLojasFechadasPronto(); } catch (e) {} }
    var rows = await window.gnFetchJson(SB_URL + '/rest/v1/gn_comissoes?loja=eq.' + encodeURIComponent(com) + '&select=all_data', { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, 'faltasSeguidas:rows', null, { gnJunto: true, gnRev: true });
    if (minha !== vez) return;
    if (!Array.isArray(rows) || !rows[0]) { limpa(); return; }
    var l = calcular([{ loja: com, all_data: rows[0].all_data }], isoDe(new Date()), [k], function () { return com; }, COMISSOES_CAL, function (i, x) { return !!(window.gnLojaFechada && window.gnLojaFechada(i, x)); })[0];
    if (!l) { limpa(); return; }
    var n = l.pessoas.length;
    el.innerHTML = '<div style="margin:0 14px 12px;padding:4px 2px">' + pessoasHtml(l) +
      '<div style="font-size:12.5px;color:var(--t2);line-height:1.5;margin-top:10px"><b>O que fazer:</b><br>1. Fale com a pessoa e anote o que aconteceu.<br>2. Tem atestado? Troque a falta por atestado na escala.<br>3. Saiu da loja? Avise o RH hoje.</div>' +
      '<a href="gn-checklist.html?tab=dados" onclick="return _irComLoja(this)" style="display:block;text-align:center;margin-top:11px;background:#1d4ed8;color:#fff;border-radius:11px;padding:12px;font-size:13px;font-weight:800;text-decoration:none">Abrir a escala no Check-list</a></div>';
    _homeMarcar(el, 'acao', { icone: '🚷', titulo: n === 1 ? l.pessoas[0].n + ' faltas seguidas' : n + ' pessoas com faltas seguidas', n: n, urgente: true,
      resumo: l.pessoas.map(function (p) { return p.nome + (n > 1 ? ' (' + p.n + ')' : ''); }).join(' · ') });
  }

  window.gnPainelFaltas = { home: home, calcular: calcular, aviso: aviso, abrir: abrir, texto: texto, _agora: lojasAgora };
})();
