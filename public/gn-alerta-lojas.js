/* ── Alerta urgente dentro do app Lojas (estoquista) e do app Caixa (caixa) — 26/12/2026 ─────────────
   O alerta do "🚨 Alertar lojas" só aparecia na Página Inicial. O estoquista entra direto no Lojas: nenhum
   confirmou um alerta até 25/12, e o recado marcado para ele nunca encerrava.

   Mesma tela, mesma função do banco (gn_alerta_leitura_confirmar) e mesmo vídeo (gn-alerta-video.js) da
   Página Inicial. Gerente e sub leem lá; aqui só o cargo estoquista. O que muda, porque aqui se conta estoque:
   - não abre com alguém digitando: espera a pessoa sair do campo;
   - internet caída não prende: "Li e entendi" fecha, fica guardado no aparelho e sobe depois;
   - só recado a partir de GN_ALERTA_LOJAS_DESDE (gn-lojas-config.js): os antigos cairiam todos de uma vez.
   Não conseguiu ler o banco = não mostra nada. Teste: tests/e2e/e2e_alerta_lojas.js.

   No Caixa (<script data-app="caixa">) tem cliente esperando, então é mais discreto:
   - com um caixa aberto na tela, só depois de 2 minutos sem ninguém tocar em nada, e nunca com janela aberta;
   - vídeo não prende o botão: dá para confirmar sem assistir.
   Teste: tests/e2e/e2e_alerta_caixa.js. */
(function () {
  'use strict';
  if (window.gnAlertaLojas) return;
  var PEND = 'gn_alerta_lido_pend';            // [{ id, u }] confirmados aqui e ainda não gravados no banco
  var CAIXA = !!(document.currentScript && document.currentScript.getAttribute('data-app') === 'caixa');
  var REGRA = { cada: 60000, digitando: 4000, parado: 120000 };
  var toque = Date.now();
  if (CAIXA && window.gnAlertaVideo) window.gnAlertaVideo.REGRA.solto = true;
  var ativos = [], lidos = {}, ocupado = false, buscando = false, espera = null, chave = '';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function quem() {
    var u = null; try { u = CAIXA ? S.user : usuarioAtual; } catch (e) {}
    return u && u.id && u.nome && u.loja && u.loja !== 'GERAL' && String(u.cargo).toLowerCase() === (CAIXA ? 'caixa' : 'estoquista') ? u : null;
  }
  function pend() { try { var l = JSON.parse(localStorage.getItem(PEND) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function gravarPend(l) { try { if (l.length) localStorage.setItem(PEND, JSON.stringify(l)); else localStorage.removeItem(PEND); } catch (e) {} }
  function tirarPend(id, u) { gravarPend(pend().filter(function (p) { return !(String(p.id) === String(id) && p.u === u); })); }
  function confirmar(id, u) { return window.gnRpcCracha('gn_alerta_leitura_confirmar', { p_alerta_id: Number(id) }, { usuarioId: u.id, nome: u.nome, app: CAIXA ? 'gn-caixa:alerta' : 'gn-lojas:alerta' }); }

  // O que ficou guardado sobe quando dá. Só com o crachá que o aparelho já tem: nunca pede senha sozinho.
  async function subirPend(u) {
    if (!window.gnCrachaDe || !window.gnCrachaDe(u.id)) return;
    var l = pend().filter(function (p) { return p.u === u.id; });
    for (var i = 0; i < l.length; i++) {
      var r = null; try { r = await confirmar(l[i].id, u); } catch (e) {}
      if (!r || !r.ok) return;
      tirarPend(l[i].id, u.id);
    }
  }

  async function ler(caminho) {
    var r = await fetch(window.GN_SB_URL + '/rest/v1/' + caminho, { headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var j = await r.json(); if (!Array.isArray(j)) throw new Error('resposta'); return j;
  }
  async function checar() {
    var u = quem();
    if (!u) { chave = ''; ativos = []; return tirar(); }
    if (chave !== u.id + '|' + u.loja) { chave = u.id + '|' + u.loja; ativos = []; lidos = {}; tirar(); }
    if (buscando || ocupado || document.hidden) return;
    buscando = true;
    try {
      await subirPend(u);
      var l = await ler('gn_alertas_urgentes?loja=eq.' + encodeURIComponent(u.loja) + '&resolvido=eq.false&criado_em=gte.' + encodeURIComponent(window.GN_ALERTA_LOJAS_DESDE) + '&order=criado_em.asc');
      l = l.filter(function (a) { return a.criado_em >= window.GN_ALERTA_LOJAS_DESDE.slice(0, 10) && (!Array.isArray(a.cargos) || !a.cargos.length || a.cargos.indexOf(u.cargo) >= 0); });
      if (l.length) {
        // Sem conseguir saber o que a pessoa já leu, não mostra: seria cobrar de novo.
        (await ler('gn_alertas_leitura?alerta_id=in.(' + l.map(function (a) { return a.id; }).join(',') + ')&usuario=eq.' + encodeURIComponent(u.nome) + '&select=alerta_id'))
          .forEach(function (x) { lidos[x.alerta_id] = 1; });
      }
      pend().forEach(function (p) { if (p.u === u.id) lidos[p.id] = 1; });
      if (chave !== u.id + '|' + u.loja || quem() !== u) return;   // trocou de pessoa durante a leitura
      ativos = l.filter(function (a) { return !lidos[a.id]; });
      mostrar();
    } catch (e) { /* sem rede: fica como está */ }
    finally { buscando = false; }
  }

  function tela() { return document.getElementById('alerta-urgente-overlay'); }
  function tirar() { var el = tela(); if (el) el.remove(); }
  function digitando() { var a = document.activeElement; return !!(a && a.matches && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select')); }
  // Caixa aberto na tela: espera a pessoa parar. Fora dele (escolha do dia e turno), pode abrir.
  function atendendo() {
    if (!CAIXA) return false;
    var vis = function (e) { return e && e.getClientRects().length > 0; };
    // Qualquer janela por cima (lançamento, senha, assinatura): o que está no meio da tela mora numa camada fixa.
    for (var e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); e && e !== document.body && e.nodeType === 1; e = e.parentElement) {
      if (getComputedStyle(e).position === 'fixed') return true;
    }
    return vis(document.getElementById('app')) && Date.now() - toque < REGRA.parado;
  }
  function preso(a) { return !!window.gnAlertaVideo && window.gnAlertaVideo.preso(a); }
  function mostrar() {
    clearTimeout(espera);
    if (!ativos.length || ocupado) return ativos.length ? undefined : tirar();
    if (document.getElementById('loginOverlay')) return;
    var av = window.gnAlertaVideo, el = tela();
    if (av && av.emTelaCheia()) return;
    if (!el && (digitando() || atendendo())) { espera = setTimeout(mostrar, REGRA.digitando); return; }
    if (!el) { estilo(); el = document.createElement('div'); el.id = 'alerta-urgente-overlay'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Aviso da gestão'); document.body.appendChild(el); }
    var html = '<div class="cx"><div class="tt">' + (ativos.length > 1 ? ativos.length + ' avisos pra ler' : 'Aviso pra ler') + '</div>' + ativos.map(function (a) {
      return '<div class="it"><div class="msg">🚨 ' + (a.motivo ? esc(a.motivo) : 'Alerta urgente') + '</div>' + (a.criado_por ? '<div class="de">de ' + esc(a.criado_por) + '</div>' : '') + (av ? av.bloco(a) : '') +
        '<button type="button" class="ok" ' + (preso(a) ? 'disabled>🔒 Li e entendi' : 'data-al-ok="' + esc(a.id) + '">✅ Li e entendi') + '</button></div>';
    }).join('') + '<div class="pe">Confirme a leitura para continuar no app. Cada pessoa confirma a sua.</div></div>';
    if (el._html === html) return;
    var y = el.scrollTop, vs = av ? av.guardar(el) : [];
    el.innerHTML = html; el._html = html;
    if (av) av.devolver(el, vs);
    el.scrollTop = y;
  }
  async function li(id) {
    var u = quem(), a = ativos.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!u || !a || ocupado || preso(a)) return;
    ocupado = true; tirar();
    var r = null; try { r = await confirmar(id, u); } catch (e) { r = { ok: false }; }
    ocupado = false;
    if (r && r.cancelado) return mostrar();   // não quis confirmar a senha: o aviso volta
    if (!r || !r.ok) { tirarPend(id, u.id); gravarPend(pend().concat([{ id: a.id, u: u.id }])); }
    lidos[id] = 1; ativos = ativos.filter(function (x) { return String(x.id) !== String(id); });
    mostrar();
  }

  function estilo() {
    if (document.getElementById('gn-alerta-lojas-css')) return;
    var s = document.createElement('style'); s.id = 'gn-alerta-lojas-css';
    s.textContent = '#alerta-urgente-overlay{position:fixed;inset:0;z-index:100000;background:rgba(69,10,10,.94);border:8px solid #ef4444;box-sizing:border-box;padding:14px 10px;overflow-y:auto;overscroll-behavior:contain;animation:gnAlPulsa 1s ease-in-out infinite}' +
      '@keyframes gnAlPulsa{50%{border-color:#7f1d1d}}@media (prefers-reduced-motion:reduce){#alerta-urgente-overlay{animation:none}}' +
      '#alerta-urgente-overlay .cx{max-width:440px;margin:0 auto;background:#b91c1c;border-radius:16px;padding:16px}' +
      '#alerta-urgente-overlay .tt{color:#fff;font-size:16px;font-weight:800;text-align:center;margin-bottom:12px}' +
      '#alerta-urgente-overlay .it{background:rgba(0,0,0,.18);border-radius:12px;padding:14px;margin-bottom:10px}' +
      '#alerta-urgente-overlay .msg{color:#fff;font-size:15px;font-weight:600;line-height:1.45;white-space:pre-line;overflow-wrap:anywhere}' +
      '#alerta-urgente-overlay .de{color:#fff;opacity:.85;font-size:13px;margin:6px 0 10px}' +
      '#alerta-urgente-overlay .ok{display:block;width:100%;min-height:48px;margin-top:10px;border:0;border-radius:12px;background:#fff;color:#b91c1c;font:800 16px inherit;font-family:inherit;cursor:pointer}' +
      '#alerta-urgente-overlay .ok:disabled{opacity:.6;cursor:not-allowed}' +
      '#alerta-urgente-overlay .pe{color:#fff;opacity:.9;font-size:13px;line-height:1.45;text-align:center}';
    document.head.appendChild(s);
  }

  window._mostrarAlertaUrgenteOverlay = mostrar;   // o vídeo chama ao liberar o botão
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('#alerta-urgente-overlay [data-al-ok]'); if (b) li(b.getAttribute('data-al-ok')); });
  ['pointerdown', 'keydown', 'input', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { toque = Date.now(); }, { capture: true, passive: true }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checar(); });
  window.addEventListener('online', checar);
  // Entrou (ou trocou de pessoa): confere na hora; depois, de minuto em minuto.
  var ultimo = 0;
  setInterval(function () {
    var u = quem(), k = u ? u.id + '|' + u.loja : '';
    if (k !== chave || (u && Date.now() - ultimo > REGRA.cada)) { ultimo = Date.now(); checar(); }
  }, 1500);
  window.gnAlertaLojas = { checar: checar, REGRA: REGRA };
})();
