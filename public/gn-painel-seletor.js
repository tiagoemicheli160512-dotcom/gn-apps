/* ── Painel de Gestão: SELETOR DE LOJAS em cartões com número (layout 2027) ──────────────
   Pedido do Tiago (20/12/2026): "sugerir um para o seletor das lojas, quando toco no painel
   de gestão pra selecionar a loja". Entre 3 prévias (cartões com número, lista com busca,
   botões grandes) escolheu "Cartões com número".

   O que muda, só no celular (< 768 px), na folha que abre em "Trocar loja":
     • a folha ocupa quase a tela toda, com "Escolher loja" e um ✕ no topo e "Fechar" fixo
       embaixo;
     • "Todas as lojas" vira um cartão amarelo no topo, com o % da meta da rede;
     • cada loja vira um cartão na cor dela, separado em Rio de Janeiro e São Paulo, com um
       número grande: o % da meta no período do Painel. O número e a cor são OS MESMOS da
       parte "Lojas × meta" da visão geral (gn-painel-geral.js): venda do período (_dashFat)
       sobre a meta do período (_dashMetaDe), verde no ritmo ou acima (_dashRitmoDe), amarelo
       até 10% abaixo, vermelho abaixo disso. Nada é buscado no banco: só se lê o que o
       Painel já carregou. Sem isso carregado (ou para quem não vê o Painel de Gestão), o
       cartão mostra só o nome;
     • um único aviso, e só quando existe: "💵 caixa de ontem aberto" — o mesmo que o chip
       "💵 cx" do topo cobra (_renderHealthChips guarda a lista em window._chipsSemCx).
       Ao abrir, confere o caixa de novo (_chipsCxConferir): lista com mais de 1 minuto não
       é mostrada, porque com uma loja aberta ela para de se atualizar (31/12/2026);
     • Inativas e as ferramentas do mestre ficam recolhidas embaixo, abrindo num toque.

   Fica tudo igual: quem vê quais lojas (rota do supervisor, Loja Teste só sem rota,
   inativas da rota), ferramentas só para o cargo mestre, o que cada toque faz
   (selecionarLojaMestre, abrirStatusLojas, abrirFeriadoTrabalhado, abrirLojaFechada, abrirCaixaDiasJuntos)
   e a ordem das lojas (a de GN_LOJAS). A Maglia aparece como hoje, com "sem meta" e
   "fora do total da rede", e não entra no número da rede.

   Onde NÃO vale: computador (≥ 768 px — a grade de sempre) e quando o aparelho tem
   gn_painel_sel = 'antigo' — é o padrão das suítes (tests/_env.js), escritas com a grade
   de sempre. Teste: tests/e2e/e2e_painel_seletor.js. */
(function () {
  'use strict';
  if (window.__gnPainelSeletor) return;
  window.__gnPainelSeletor = true;

  var CHAVE = 'gn_painel_sel';   // 'antigo' desliga
  var CX_VALE_MS = 60000;
  var abertos = { inat: null, ferr: false };

  var css = `
  @media (max-width:767px){
    .picker-sheet.ps-on{height:94vh;height:94dvh;max-height:94dvh;padding:0;display:flex;flex-direction:column;overflow:hidden;background:var(--s1)}
    .picker-sheet.ps-on > .picker-title{display:none}
    .picker-sheet.ps-on > #picker-grid{display:block;flex:1;overflow-y:auto;padding:0 14px 14px;-webkit-overflow-scrolling:touch}
    .picker-sheet.ps-on > .pick-cancel{flex:none;margin:0;border-radius:0;border:none;border-top:1px solid var(--b2);background:var(--s1);
      padding:10px 14px calc(14px + env(safe-area-inset-bottom,0px))}
    .picker-sheet.ps-on > .pick-cancel::before{content:'Fechar';display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:999px;
      background:var(--s2);box-shadow:0 3px 0 var(--b2),inset 0 0 0 1px var(--b2);font-size:14.5px;font-weight:800;color:var(--t1)}
    .picker-sheet.ps-on > .pick-cancel{font-size:0}
    .picker-sheet.ps-on > .pick-cancel:active::before{transform:translateY(2px);box-shadow:0 1px 0 var(--b2),inset 0 0 0 1px var(--b2)}
  }
  .ps-cab{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:14px 2px 10px;background:var(--s1);margin:0 -2px}
  .ps-cab h3{margin:0;font-size:17px;font-weight:900;color:var(--t1);flex:1;line-height:1.2}
  .ps-cab h3 small{display:block;font-size:12px;color:var(--t3);font-weight:600}
  .ps-x{border:none;background:var(--s2);box-shadow:0 2px 0 var(--b2),inset 0 0 0 1px var(--b2);border-radius:999px;width:42px;height:42px;font-size:17px;
    color:var(--t1);font-family:inherit;cursor:pointer;flex:none}
  .ps-todas{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:none;border-radius:20px;padding:14px 16px;font-family:inherit;cursor:pointer;
    background:linear-gradient(120deg,#FACC15,color-mix(in srgb,#FACC15 55%,var(--hero-mix,#fff)));color:#1A1D23;box-shadow:0 3px 0 #CA8A04;transition:transform .06s}
  .ps-todas:active{transform:translateY(2px);box-shadow:0 1px 0 #CA8A04}
  .ps-todas.active{outline:3px solid var(--t1);outline-offset:2px}
  .ps-todas .tx{flex:1}
  .ps-todas .tx b{display:block;font-size:16px;font-weight:900}
  .ps-todas .tx span{font-size:12.5px;font-weight:600;color:#3F3A20}
  .ps-todas .n{font-size:30px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
  .ps-sec{display:flex;justify-content:space-between;font-size:11.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--t3);margin:14px 2px 8px}
  .ps-sec small{font-size:11.5px;letter-spacing:0;text-transform:none;font-weight:600}
  .ps-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  .ps-c{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:none;text-align:left;border-radius:18px;padding:12px 12px 11px;
    font-family:inherit;cursor:pointer;color:var(--t1);min-height:96px;transition:transform .06s;
    background:linear-gradient(145deg,color-mix(in srgb,var(--c) 30%,var(--hero-mix,#fff)) 0%,color-mix(in srgb,var(--c) 10%,var(--hero-mix,#fff)) 50%,var(--hero-mix,#fff) 100%);
    box-shadow:0 3px 0 color-mix(in srgb,var(--c) 45%,transparent),inset 0 0 0 1px var(--b2)}
  .ps-c:active{transform:translateY(2px);box-shadow:0 1px 0 color-mix(in srgb,var(--c) 45%,transparent),inset 0 0 0 1px var(--b2)}
  .ps-c.active{box-shadow:0 3px 0 color-mix(in srgb,var(--c) 45%,transparent),inset 0 0 0 3px var(--c)}
  .ps-c .nm{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:800;width:100%;overflow:hidden}
  .ps-c .nm i{width:9px;height:9px;border-radius:50%;background:var(--c);flex:none}
  .ps-c .nm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ps-c .nm em{margin-left:auto;font-style:normal;font-size:10px;font-weight:900;background:var(--c);color:#fff;border-radius:999px;padding:1px 7px;flex:none}
  .ps-c .n{font-size:28px;font-weight:900;line-height:1.05;font-variant-numeric:tabular-nums;margin-top:4px}
  .ps-c .s{font-size:11.5px;color:var(--t3);font-weight:600}
  .ps-c .av{font-size:11px;font-weight:800;color:#92400e;background:#fef3c7;border-radius:999px;padding:2px 8px;margin-top:4px;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
  .ps-c.sem .n{font-size:14px;color:var(--t3);margin-top:10px;font-weight:800}
  .ps-c.cinza{--c:#94a3b8;opacity:.9}
  .ps-vd{color:#15803d}.ps-am{color:#b45309}.ps-vm{color:#b91c1c}
  :root[data-tema="escuro"] .ps-vd{color:#6EE7A8} :root[data-tema="escuro"] .ps-am{color:#FBBF24} :root[data-tema="escuro"] .ps-vm{color:#FCA5A5}
  :root[data-tema="escuro"] .ps-c .av{color:#FBBF24;background:#33280F}
  .ps-abre{display:flex;align-items:center;gap:10px;width:100%;border:none;background:var(--s2);box-shadow:0 2px 0 var(--b2),inset 0 0 0 1px var(--b2);border-radius:16px;
    padding:12px 14px;margin-top:9px;text-align:left;font-weight:800;font-size:14px;font-family:inherit;color:var(--t1);cursor:pointer;min-height:48px}
  .ps-abre span{flex:1}
  .ps-abre small{color:var(--t3);font-weight:600;font-size:12px}
  .ps-ferr{display:grid;gap:7px;margin-top:8px}
  .ps-ferr button{border:none;background:var(--s2);box-shadow:0 2px 0 var(--b2),inset 0 0 0 1px var(--b2);border-radius:14px;min-height:46px;font-weight:700;font-size:13.5px;
    text-align:left;padding:0 14px;font-family:inherit;color:var(--t1);cursor:pointer}
  .ps-nota{font-size:11.5px;color:var(--t3);margin:12px 2px 0;line-height:1.45}`;

  function injetarCss() {
    if (document.getElementById('ps-css')) return;
    var s = document.createElement('style'); s.id = 'ps-css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  function desligado() { try { return localStorage.getItem(CHAVE) === 'antigo'; } catch (e) { return false; } }
  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return (window.innerWidth || 0) < 768; } }
  function esc(t) { var v = String(t == null ? '' : t); return v.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function js(k) { return esc(String(k).replace(/\\/g, '\\\\').replace(/'/g, "\\'")); }
  function g(nome) { try { return window.eval(nome); } catch (e) { return undefined; } }   // let/const de topo do gn-home
  function mil(v) { return 'R$ ' + (v / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mil'; }
  function corDe(p, rk) { return p === null ? '' : p >= rk ? 'ps-vd' : p >= rk * 0.9 ? 'ps-am' : 'ps-vm'; }

  // Os números só valem para quem vê o Painel de Gestão e quando ele já carregou a venda.
  function dados() {
    var sess = g('session');
    var podeVer = typeof window._podeVerPainelGestao === 'function' && window._podeVerPainelGestao(sess);
    var fat = g('_dashFat');
    if (!podeVer || !fat || typeof window._dashMetaDe !== 'function') return null;
    var per = g('_dashPer'), r = null;
    try { r = window._dashRangeOf(window._dashOff()); } catch (e) {}
    var dts = (r && r.dates) || [];
    var dm = function (iso) { return String(iso || '').slice(8, 10) + '/' + String(iso || '').slice(5, 7); };
    var nomePer = { dia: 'Dia', sem: 'Semana', mes: 'Mês', tri3: 'Trimestre' }[per] || 'Período';
    var faixa = dts.length ? (dts.length === 1 ? dm(dts[0]) : dm(dts[0]) + ' a ' + dm(dts[dts.length - 1])) : '';
    return { fat: fat, rotulo: nomePer + (faixa ? ' · ' + faixa : '') + ' · % da meta' };
  }
  function semCxHoje() {
    var x = window._chipsSemCx;
    if (!x || !(Date.now() - (x.em || 0) < CX_VALE_MS)) return [];
    try { if (typeof window._chipsDatas === 'function' && x.dia === window._chipsDatas(new Date()).cxDia) return x.lojas || []; } catch (e) {}
    return [];
  }

  function cartao(k, D, cx, ativa) {
    var LD = g('LOJA_DISPLAY') || {}, COR = g('COR_LOJA') || {};
    var nome = LD[k] || k, cor = COR[k] || '#444', on = k === ativa;
    var fora = k === g('LOJA_FORA_CONSOLIDADO');
    var topo = '<span class="nm"><i></i><span>' + esc(nome) + '</span>' + (on ? '<em>aberta</em>' : '') + '</span>';
    var abre = '<button class="pick-btn-ps ps-c' + (on ? ' active' : '') + '" style="--c:' + esc(cor) + '" data-k="' + esc(k) + '" onclick="selecionarLojaMestre(\'' + js(k) + '\')">';
    if (!D) return abre.replace('ps-c', 'ps-c sem') + topo + '</button>';
    var m = window._dashMetaDe(k) || 0, v = D.fat[k] || 0;
    var p = m > 0 ? v / m : null;
    var rk = typeof window._dashRitmoDe === 'function' ? window._dashRitmoDe(k) : 1;
    // Loja fechada ontem: o chip cobra o último dia aberto dela, e o cartão diz qual.
    var x = window._chipsSemCx || {}, dx = (x.diaDe || {})[k] || x.dia;
    var aviso = cx.indexOf(k) >= 0 ? '<span class="av">💵 caixa de ' + (dx && dx !== x.dia ? esc(dx.slice(8, 10) + '/' + dx.slice(5, 7)) : 'ontem') + ' aberto</span>' : '';
    if (p === null) return abre.replace('ps-c', 'ps-c sem') + topo + '<span class="n">sem meta</span><span class="s">' + (fora ? 'fora do total da rede' : esc(mil(v))) + '</span>' + aviso + '</button>';
    return abre + topo + '<span class="n ' + corDe(p, rk) + '">' + Math.round(p * 100) + '%</span><span class="s">' + esc(mil(v)) + '</span>' + aviso + '</button>';
  }

  function html() {
    var sess = g('session');
    var restritas = !!g('_lojasRestritas');
    var lista = (g('LOJAS_LISTA') || []).slice();
    var TESTE = g('LOJA_TESTE');
    var ativa = g('masterLoja');
    var inativas = typeof window._lojasInativasVisiveis === 'function' ? window._lojasInativasVisiveis(sess) : [];
    var ehMestre = !!sess && String(sess.cargo || '').toLowerCase() === 'mestre';
    var D = dados(), cx = D ? semCxHoje() : [];
    var LD = g('LOJA_DISPLAY') || {};
    var regiao = {};
    (window.GN_LOJAS || []).forEach(function (l) { regiao[l.userKey] = l.regiao; });

    // Todas as lojas: venda sobre meta só das lojas com meta, sem a Maglia (= visão geral).
    var todasTx = restritas ? 'Todas as lojas (rota)' : 'Todas as lojas';
    var todasSub = 'Visão de todas as lojas', todasN = '';
    if (D) {
      var cons = typeof window._lojasFatConsolidado === 'function' ? window._lojasFatConsolidado() : lista;
      var tot = 0, comMeta = 0, metaTot = 0;
      cons.forEach(function (k) { var m = window._dashMetaDe(k) || 0, v = D.fat[k] || 0; tot += v; if (m > 0) { metaTot += m; comMeta += v; } });
      todasSub = 'Rede · ' + mil(tot);
      if (metaTot > 0) todasN = Math.round(comMeta / metaTot * 100) + '%';
    }
    var out = '<div class="ps-cab"><h3>Escolher loja' + (D ? '<small>' + esc(D.rotulo) + '</small>' : '') + '</h3>' +
      '<button class="ps-x" aria-label="Fechar" onclick="closeLojaPicker()">✕</button></div>' +
      '<button class="pick-btn-ps ps-todas' + (ativa === null || ativa === undefined ? ' active' : '') + '" data-k="" onclick="selecionarLojaMestre(null)">' +
      '<span class="tx"><b>' + esc(todasTx) + '</b><span>' + esc(todasSub) + '</span></span>' + (todasN ? '<span class="n">' + todasN + '</span>' : '') + '</button>';

    var grupos = [['RJ', 'Rio de Janeiro'], ['SP', 'São Paulo']];
    var vistos = {};
    var partes = grupos.map(function (gr) {
      var ks = lista.filter(function (k) { return (regiao[k] || 'RJ') === gr[0]; });
      ks.forEach(function (k) { vistos[k] = 1; });
      return { t: gr[1], ks: ks };
    });
    var resto = lista.filter(function (k) { return !vistos[k]; });
    if (resto.length) partes.push({ t: 'Outras', ks: resto });
    partes = partes.filter(function (p) { return p.ks.length; });
    var teste = !restritas && TESTE ? '<button class="pick-btn-ps ps-c sem cinza' + (ativa === TESTE ? ' active' : '') + '" data-k="' + esc(TESTE) + '" onclick="selecionarLojaMestre(\'' + js(TESTE) + '\')">' +
      '<span class="nm"><i></i><span>' + esc(LD[TESTE] || 'Loja Teste') + '</span>' + (ativa === TESTE ? '<em>aberta</em>' : '') + '</span><span class="n">para testes</span></button>' : '';
    partes.forEach(function (p, i) {
      out += '<div class="ps-sec">' + esc(p.t) + ' <small>' + p.ks.length + (p.ks.length === 1 ? ' loja' : ' lojas') + '</small></div>' +
        '<div class="ps-g">' + p.ks.map(function (k) { return cartao(k, D, cx, ativa); }).join('') + (i === partes.length - 1 ? teste : '') + '</div>';
    });
    if (!partes.length && teste) out += '<div class="ps-g" style="margin-top:12px">' + teste + '</div>';

    if (inativas.length) {
      var inatAberta = abertos.inat === null ? inativas.indexOf(ativa) >= 0 : abertos.inat;
      out += '<button class="ps-abre" data-ps="inat" onclick="_psAbrir(\'inat\')"><span>🔒 Inativas · só histórico</span><small>' + inativas.length + '</small> ' + (inatAberta ? '⌃' : '⌄') + '</button>';
      if (inatAberta) out += '<div class="ps-g" style="margin-top:8px">' + inativas.map(function (k) {
        var txt = typeof window.gnLojaInativaTexto === 'function' ? window.gnLojaInativaTexto(k) : 'INATIVA';
        return '<button class="pick-btn-ps pick-inativa ps-c sem cinza' + (k === ativa ? ' active' : '') + '" data-k="' + esc(k) + '" onclick="selecionarLojaMestre(\'' + js(k) + '\')" title="' + esc(txt) + '">' +
          '<span class="nm"><i></i><span>' + esc(LD[k] || k) + '</span>' + (k === ativa ? '<em>aberta</em>' : '') + '</span><span class="n" style="font-size:12.5px">' + esc(txt) + '</span></button>';
      }).join('') + '</div>';
    }
    if (ehMestre) {
      out += '<button class="ps-abre" data-ps="ferr" onclick="_psAbrir(\'ferr\')"><span>⚙️ Ferramentas do mestre</span><small>5</small> ' + (abertos.ferr ? '⌃' : '⌄') + '</button>';
      if (abertos.ferr) out += '<div class="ps-ferr">' +
        '<button class="pick-testar-btn" onclick="location.href=\'gn-testar-travas.html\'">🧪 Testar travas (ver como o gerente)</button>' +
        '<button class="pick-status-btn" onclick="abrirStatusLojas()">🏬 Ativar / inativar loja</button>' +
        '<button class="pick-fer-trab-btn" onclick="abrirFeriadoTrabalhado()">🎌 Feriado trabalhado (estoque)</button>' +
        '<button class="pick-loja-fech-btn" onclick="abrirLojaFechada()">🚫 Loja fechada no dia</button>' +
        '<button class="pick-cx-juntos-btn" onclick="abrirCaixaDiasJuntos()">📎 Caixa: dois dias num caixa só</button></div>';
    }
    if (D) out += '<div class="ps-nota">Verde: no ritmo da meta ou acima. Amarelo: até 10% abaixo. Vermelho: mais de 10% abaixo. Mesmos números da parte Lojas × meta do Painel.</div>';
    return out;
  }

  window._psAbrir = function (q) {
    if (q === 'inat') {
      var sess = g('session'), ativa = g('masterLoja');
      var inativas = typeof window._lojasInativasVisiveis === 'function' ? window._lojasInativasVisiveis(sess) : [];
      var atual = abertos.inat === null ? inativas.indexOf(ativa) >= 0 : abertos.inat;
      abertos.inat = !atual;
    } else abertos.ferr = !abertos.ferr;
    desenhar();
  };

  // Desenha o seletor novo por cima da grade de sempre, que o original acabou de montar.
  function desenhar() {
    var grid = document.getElementById('picker-grid');
    var folha = grid && grid.closest ? grid.closest('.picker-sheet') : null;
    if (!grid || !folha) return;
    if (desligado() || !celular()) { folha.classList.remove('ps-on'); return; }
    injetarCss();
    folha.classList.add('ps-on');
    grid.innerHTML = html();
  }

  // Confere o caixa na hora em que a folha abre; só redesenha se o aviso mudou, sem perder a rolagem.
  function conferirCaixa() {
    if (desligado() || !celular() || typeof window._chipsCxConferir !== 'function' || !dados()) return;
    var antes = semCxHoje().join('|');
    Promise.resolve(window._chipsCxConferir()).then(function (leu) {
      var ov = document.getElementById('picker-overlay'), grid = document.getElementById('picker-grid');
      if (!leu || !ov || !ov.classList.contains('open') || !grid || semCxHoje().join('|') === antes) return;
      var y = grid.scrollTop; desenhar(); grid.scrollTop = y;
    }).catch(function (e) { try { window.gnLogError && window.gnLogError('painel:seletor-caixa', e); } catch (x) {} });
  }

  function embrulhar() {
    var orig = window.renderLojaPickerGrid;
    if (typeof orig !== 'function' || orig.__ps) return false;
    var novo = function () {
      var r = orig.apply(this, arguments);
      try { desenhar(); } catch (e) { try { window.gnLogError && window.gnLogError('painel:seletor', e); } catch (x) {} var f = document.querySelector('.picker-sheet.ps-on'); if (f) f.classList.remove('ps-on'); }
      return r;
    };
    novo.__ps = true;
    window.renderLojaPickerGrid = novo;
    // Ao abrir de novo, Inativas volta a seguir a loja aberta e as ferramentas recolhidas.
    var abrir = window.openLojaPicker;
    if (typeof abrir === 'function' && !abrir.__ps) {
      var novoAbrir = function () { abertos.inat = null; abertos.ferr = false; var r = abrir.apply(this, arguments); conferirCaixa(); return r; };
      novoAbrir.__ps = true;
      window.openLojaPicker = novoAbrir;
    }
    return true;
  }
  function iniciar() {
    if (!embrulhar()) return;
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', function () { try { if (document.getElementById('picker-grid')) window.renderLojaPickerGrid(); } catch (e) {} }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
