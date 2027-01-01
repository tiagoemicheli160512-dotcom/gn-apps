/* ── Check-list › Rotina no celular: uma linha por item, um setor aberto por vez (01/01/2027) ──
   Pedido do Tiago: levar para os outros lugares o jeito de Equipe, Escala e Banco. Prévia aprovada ("Montar as quatro em ordem").
     • Abertura, Check-list e Fechamento: círculo grande, a linha inteira marca; barra do quanto já foi feito em cada setor.
     • Foto, Problema e Não conforme ficam nos três pontos da linha; o que já foi registrado continua à vista.
     • Foto e lista de validade abrem num botão da própria linha; a trava é a mesma e abre o painel sozinha quando falta algo.
   É SÓ O DESENHO: os itens são os de sempre (renderSetorItems), com os mesmos ids, as mesmas funções e gravações. Aqui
   se acrescenta classe e botão. Única pergunta nova: desmarcar item com problema escrito ou foto (o app apaga os dois).
   Vale só no celular com o menu de baixo. gn_ck_rotina = 'antigo' (padrão das suítes) fica como antes, e no fim da
   lista há o botão que troca. No computador nada muda. Teste: tests/e2e/e2e_chk_rotina.js. */
(function () {
  'use strict';
  if (window.__gnChkRotina || typeof renderSetorItems !== 'function') return;
  window.__gnChkRotina = true;
  var CHAVE = 'gn_ck_rotina', FASES = ['abertura', 'checklist', 'fechamento'];
  var aberto = {}, opcoes = {}, validade = {}, de = '';   // setor escolhido por fase, linhas com os três pontos abertos, painéis abertos
  function id(i) { return document.getElementById(i); }
  function cel() { try { return window.matchMedia('(max-width: 767px)').matches && localStorage.getItem('gn_cl_menu') !== 'todas'; } catch (e) { return false; } }
  function ligado() { try { return cel() && localStorage.getItem(CHAVE) !== 'antigo'; } catch (e) { return false; } }
  function conta(f, s) { try { return _chkContagem(f, s); } catch (e) { return { done: 0, total: 0 }; } }

  var R = 'body.crt-on :is(#abertura-container,#checklist-container,#fechamento-container) ';
  var css = '.crt-mais,.crt-val,.crt-prox,.crt-foto,#crt-troca{display:none}@media (max-width:767px){' + [
    ['.card', 'padding:0!important;overflow:hidden;border-radius:18px;margin-bottom:10px!important'],
    ['.setor-header', 'margin:0;border-radius:0;background:none;padding:16px 16px 18px;min-height:58px;position:relative'],
    ['.setor-header span:nth-child(2)', 'font-size:15px!important;font-weight:800!important'],
    ['.setor-badge', 'font-size:12.5px;padding:3px 10px'],
    ['.setor-arrow', 'font-size:12px;color:var(--t3)'],
    ['.setor-header::before,' + R + '.setor-header::after', 'content:"";position:absolute;left:16px;bottom:8px;height:4px;border-radius:9px;width:calc(100% - 32px);background:var(--s4)'],
    ['.setor-header::after', 'width:calc((100% - 32px)*var(--crt,0));background:#16a34a'],
    ['.setor-items.collapsed', 'display:none'],
    ['.setor-items>div', 'gap:0!important;margin:0!important'],
    ['.check-row', 'display:block;margin:0;padding:0;border:0;border-top:1px solid var(--b1);border-radius:0;background:none;opacity:1;scroll-margin:120px 0'],
    ['.check-row.naoconf', 'box-shadow:inset 4px 0 0 #ef4444'],
    ['.check-row.val-pendente:not(.naoconf)', 'box-shadow:inset 4px 0 0 #0EA5E9'],
    ['.check-row>div', 'gap:0!important;align-items:flex-start!important'],
    ['.check-row input[type=checkbox],' + R + '#chk-sem-reservas', 'appearance:none;-webkit-appearance:none;flex:none;box-sizing:border-box;width:30px!important;height:30px!important;margin:12px 0 0 14px!important;padding:0;border:2px solid var(--t4)!important;border-radius:50%!important;background:none;display:grid;place-items:center;cursor:pointer'],
    ['.check-row input[type=checkbox]:checked,' + R + '#chk-sem-reservas:checked', 'background:#15803d!important;border-color:#15803d!important'],
    ['.check-row input[type=checkbox]:checked::after,' + R + '#chk-sem-reservas:checked::after', 'content:"✓";color:#fff;font-size:17px;font-weight:900;line-height:1'],
    ['.check-row input[type=checkbox]:focus-visible', 'outline:3px solid var(--gn);outline-offset:2px'],
    ['.check-row>div>div', 'display:flex;flex-wrap:wrap;align-items:flex-start'],
    ['.check-label', 'flex:1 1 calc(100% - 56px);max-width:calc(100% - 52px);box-sizing:border-box;min-height:54px;display:block;padding:17px 6px 15px 12px;margin:0;font-size:15px;line-height:1.35;letter-spacing:0;font-weight:600;color:var(--t1);-webkit-tap-highlight-color:transparent'],
    ['.check-row.done .check-label', 'color:var(--t3);font-weight:500;text-decoration:none'],
    ['label[for=chk-sem-reservas]', 'flex:1;padding:17px 8px 15px 2px;font-size:14px!important;letter-spacing:0'],
    ['.crt-mais', 'display:grid;place-items:center;flex:none;width:48px;height:54px;border:0;background:none;color:var(--t2);font-family:inherit;font-weight:900;font-size:20px;line-height:1;cursor:pointer;border-radius:14px;padding:0'],
    ['.crt-mais[aria-expanded=true]', 'color:var(--gn)'],
    ['.check-row :is(.btn-problema,.btn-naoconf,.crt-foto,.crt-val)', 'min-height:44px;margin:0 0 12px 6px;padding:0 9px;border-radius:999px;font-family:inherit;font-weight:700;font-size:12.5px;line-height:1.2;align-items:center;justify-content:center'],
    ['.check-row:not(.crt-op) .btn-problema:not(.tem-prob):not(.btn-marcado)', 'display:none'],
    ['.check-row:not(.crt-op) .btn-naoconf:not(.ativo)', 'display:none'],
    ['.check-row.crt-op .crt-foto', 'display:inline-flex;gap:5px;border:1px solid var(--b2);background:var(--s2);color:var(--t1)'],
    ['.crt-val', 'display:inline-flex;gap:6px;border:1px solid #0EA5E9;background:none;color:var(--t1);cursor:pointer'],
    ['.check-row:not(.crt-va) .val-painel', 'display:none'],
    ['.check-row :is(.problem-panel,.val-painel)', 'flex:1 1 100%;margin:0 14px 14px 8px!important;max-width:calc(100% - 22px);box-sizing:border-box'],
    ['.crt-prox', 'display:block;width:calc(100% - 28px);margin:12px 14px 16px;min-height:50px;border:0;border-radius:999px;background:var(--gn);color:#fff;font-family:inherit;font-weight:800;font-size:15px;line-height:1.2;cursor:pointer']
  ].map(function (r) { return R + r[0] + '{' + r[1] + '}'; }).join('') +
    'body.clm-rotina #crt-troca{display:block;margin:18px auto 0;min-height:44px;padding:0 18px;border:0;background:none;color:var(--t3);font-family:inherit;font-weight:700;font-size:13px;line-height:1.2;text-decoration:underline;cursor:pointer}}';
  var st = document.createElement('style'); st.id = 'gn-chk-rotina-css'; st.textContent = css; document.head.appendChild(st);

  function setores(f) { return Object.keys(getMap(f)).filter(function (s) { return id('items-' + f + '_' + s); }); }
  // Enquanto ninguém tocou, fica aberto o primeiro setor com item faltando; depois vale o último tocado.
  function escolhido(f) {
    if (f in aberto) return aberto[f];
    return setores(f).filter(function (s) { var c = conta(f, s); return c.done < c.total; })[0] || '';
  }
  function novoDia() { var d = (window.LOJA || (typeof LOJA !== 'undefined' ? LOJA : '')) + '|' + (state && state.data); if (d !== de) { de = d; aberto = {}; opcoes = {}; validade = {}; } }

  function botao(cls, html, fazer) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; b.addEventListener('click', fazer); return b; }
  function linha(row, f, s, i) {
    var corpo = row.querySelector('.check-label'), k = row.id; if (!corpo || row.querySelector('.crt-mais')) return;
    var nome = corpo.textContent.trim(), cx = corpo.parentNode;
    var mais = botao('crt-mais', '⋯', function () { opcoes[k] = !opcoes[k]; ops(); });
    function ops() { row.classList.toggle('crt-op', !!opcoes[k]); mais.setAttribute('aria-expanded', opcoes[k] ? 'true' : 'false'); }
    mais.setAttribute('aria-label', 'Foto, problema ou não conforme: ' + nome);
    cx.insertBefore(mais, corpo.nextSibling); ops();
    // Foto do item: o mesmo campo de foto do painel, com um toque a menos.
    var arq = cx.querySelector('.problem-panel input[type=file]');
    if (arq) cx.insertBefore(botao('crt-foto', '📷 Foto', function () { arq.click(); }), cx.querySelector('.btn-naoconf').nextSibling);
    var p = cx.querySelector('.val-painel');
    if (p) {
      var b = botao('crt-val', '', function () { validade[k] = !validade[k]; val(row); });
      cx.insertBefore(b, mais.nextSibling); val(row);
    }
  }
  function val(row) {
    var b = row.querySelector('.crt-val'), m = /^row-checklist_(.+)-(\d+)$/.exec(row.id); if (!b || !m) return;
    var d = _valDef('checklist', m[1], Number(m[2])), falta = d ? _valFalta('checklist', m[1], Number(m[2]), d).length : 0, on = !!validade[row.id];
    row.classList.toggle('crt-va', on); b.setAttribute('aria-expanded', on ? 'true' : 'false');
    b.textContent = (falta ? '📷 Falta foto ou lista de validade' : '✓ Foto e lista de validade') + (on ? ' ▴' : ' ▾');
  }
  function setor(f, s) {
    var it = id('items-' + f + '_' + s), cab = it && it.previousElementSibling, seta = id('arrow-' + f + '_' + s); if (!it) return;
    var on = escolhido(f) === s, c = conta(f, s);
    it.classList.toggle('collapsed', !on); if (seta) seta.style.transform = on ? '' : 'rotate(-90deg)';
    if (cab) { cab.style.setProperty('--crt', c.total ? c.done / c.total : 0); cab.setAttribute('role', 'button'); cab.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    // Setor completo: o botão leva ao próximo que falta. Não fecha sozinho, para ninguém marcar o item errado sem ver.
    var velho = it.querySelector('.crt-prox'), todos = setores(f), depois = todos.slice(todos.indexOf(s) + 1).concat(todos).filter(function (x) { var k = conta(f, x); return x !== s && k.done < k.total; })[0];
    var txt = on && c.total && c.done >= c.total && depois ? 'Próximo: ' + getMap(f)[depois].label + ' ›' : '';
    if (velho && velho.textContent !== txt) { velho.remove(); velho = null; }
    if (txt && !velho) { var b = botao('crt-prox', '', function () { abrir(f, depois); }); b.textContent = txt; it.appendChild(b); }
  }
  function fase(f) { setores(f).forEach(function (s) { setor(f, s); }); }
  function abrir(f, s) {
    aberto[f] = s; fase(f);
    var cab = s && id('items-' + f + '_' + s); cab = cab && cab.previousElementSibling; if (!cab) return;
    // Fechar o setor de cima puxa a página: traz o título do que abriu para baixo do cabeçalho.
    var alto = document.querySelector('.chk-header'), y = cab.getBoundingClientRect().top - (alto ? Math.max(0, alto.getBoundingClientRect().bottom) : 0) - 8;
    if (y < 0 || y > innerHeight * .6) window.scrollBy(0, y);
  }
  function itens(f, s) { var d = id('inner-' + f + '_' + s); if (d) [].forEach.call(d.querySelectorAll('.check-row'), function (r, i) { linha(r, f, s, i); }); }

  function troca() {
    var fim = id('clm-espaco'), pai = document.querySelector('.page-content'); if (!pai) return;
    var b = id('crt-troca'); if (!b) { b = botao('', '', function () { try { localStorage.setItem(CHAVE, ligado() ? 'antigo' : 'novo'); } catch (e) {} aplicar(true); window.scrollTo(0, 0); }); b.id = 'crt-troca'; pai.appendChild(b); }
    var t = ligado() ? 'Voltar ao jeito antigo neste celular' : 'Usar o jeito novo: uma linha por item'; if (b.textContent !== t) b.textContent = t;
  }
  var era = null;
  function aplicar(forcar) {
    var on = ligado(); if (!document.body) return;
    if (on !== era || forcar) {
      document.body.classList.toggle('crt-on', on);
      if (on) { novoDia(); FASES.forEach(function (f) { setores(f).forEach(function (s) { itens(f, s); }); fase(f); }); }
      else if (era) FASES.forEach(function (f) { setores(f).forEach(function (s) { id('items-' + f + '_' + s).classList.remove('collapsed'); var a = id('arrow-' + f + '_' + s); if (a) a.style.transform = ''; }); });
      era = on;
    }
    if (cel()) troca();
  }

  // As funções de sempre rodam primeiro; aqui só se arruma o que elas desenharam.
  function depois(nome, f) { var o = window[nome]; if (typeof o !== 'function') return; window[nome] = function () { var r = o.apply(this, arguments); if (ligado()) { try { f.apply(null, arguments); } catch (e) { try { window.gnLogError && window.gnLogError('chk-rotina:' + nome, e); } catch (_) {} } } return r; }; }
  depois('renderSetorItems', function (f, s) { itens(f, s); });
  depois('renderCheckGroup', function (f) { aplicar(); novoDia(); fase(f); });
  depois('updateBadge', function (f, s) { if (FASES.indexOf(f) >= 0) setor(f, s); });
  depois('_valRedesenhar', function () { [].forEach.call(document.querySelectorAll('#checklist-container .check-row'), val); });
  var abreFecha = window.toggleSetor;
  window.toggleSetor = function (x) {
    var m = ligado() && /^(abertura|checklist|fechamento)_(.+)$/.exec(x);
    if (!m) return abreFecha.apply(this, arguments);
    abrir(m[1], escolhido(m[1]) === m[2] ? '' : m[2]);
  };
  var marcar = window.toggleCheck;
  window.toggleCheck = function (f, s, i, el) {
    if (ligado()) {
      aberto[f] = s;
      var d = (state[f] && state[f][s] && state[f][s][i]) || {}, v = el.checked && _valDef(f, s, i);
      if (!el.checked && ((d.problema || '').trim() || d.fotoBase64) && !confirm('Desmarcar apaga o problema e a foto deste item.\n\nDesmarcar mesmo assim?')) { el.checked = true; return; }
      if (v && _valFalta(f, s, i, v).length) { var r = id('row-' + f + '_' + s + '-' + i); if (r) { validade[r.id] = true; val(r); } }
    }
    return marcar.apply(this, arguments);
  };
  // Quem está mexendo num setor fica nele quando a tela se redesenha sozinha.
  document.addEventListener('pointerdown', function (e) {
    var it = ligado() && e.target.closest && e.target.closest('.setor-items'), m = it && /^items-(abertura|checklist|fechamento)_(.+)$/.exec(it.id);
    if (m) aberto[m[1]] = m[2];
  }, true);
  window._chkRotina = { ligado: ligado, aplicar: aplicar };
  aplicar();
  try { window.matchMedia('(max-width: 767px)').addEventListener('change', function () { aplicar(); }); } catch (e) {}
})();
