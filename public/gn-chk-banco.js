/* ── Check-list › Banco de horas no celular: uma pessoa por linha (31/12/2026) ──────────────────
   Pedido do Tiago, prévia aprovada. A tabela (nome × 6 meses × saldo × valor) não cabia no celular. Agora: quantas
   pessoas passam de 8 horas, quando o ciclo fecha, a lista do maior saldo para o menor e, ao tocar, a pessoa mês a mês
   com o Lançar horas. SÓ DESENHA: saldo, ciclo, valor, alerta e gravação são os de sempre (_bhContexto, _bhSaldoFunc,
   _bhValorHoras, abrirModalBancoHoras). A tabela continua no HTML; quando ela não veio (carregando, falha, sem ciclo),
   é o aviso dela que aparece, nunca número velho.
   gn_ck_banco = 'antigo' (padrão das suítes) fica como antes. No computador com a central 2027 a lista traz os meses em
   colunas, a pessoa fica à direita e o Lançar horas abre ali embaixo, sem cobrir a tabela (gn-chk-pc.js). Teste: tests/e2e/e2e_chk_banco_celular.js. */
(function () {
  'use strict';
  var F = null, aberto = null, busca = '', dinheiro = false, regra = false;
  function id(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function limpo(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function br(s) { return String(s).split('-').reverse().join('/'); }
  function cls(h) { return h > 0 ? 'pos' : h < 0 ? 'neg' : ''; }
  function situ(h) { return h > 0 ? 'tem horas a receber' : h < 0 ? 'deve horas' : 'zerado'; }

  function valor(nome, saldo) {
    if (!(_bhConfig && _bhConfig.salariosSetor && Object.keys(_bhConfig.salariosSetor).length)) return '';
    var vh = _bhValorHoraFunc(nome); if (vh > 0) return saldo ? _bhFmtR(_bhValorHoras(saldo, vh)) + (saldo > 0 ? ' (com os 50%)' : '') : '';
    var m = _bhMotivoSemValor(nome); return m ? '⚠️ ' + m.tag : '';
  }
  function pessoa(nome, i, ctx, max) {
    var s = _bhSaldoFunc(nome, ctx.mesesSaldo), v = valor(nome, s), leg = new Set(ctx.mesesLegado), maior = 0;
    var ms = ctx.mesesSaldo.map(function (m) { var r = _bhFindReg(_bhRegistros[m], nome), h = r && !r.semBanco ? parseFloat(r.horas) || 0 : null; maior = Math.max(maior, Math.abs(h || 0)); return { m: m, r: r, h: h }; });
    var motivo = v.charAt(0) === '⚠' ? _bhMotivoSemValor(nome) : null;
    return '<div class="bk" data-rf="pessoa" data-k="' + esc(nome) + '" data-bk="' + i + '" data-busca="' + esc(limpo(nome)) + '">' +
      (pc() ? '<button type="button" class="bk-l bk-pc">' + linhaPc(nome, ctx, s, max) + '</button>' : '<button type="button" class="bk-l"><b>' + esc(nome) + '</b><strong class="' + cls(s) + '">' + _bhFmtH(s) + (Math.abs(s) > 8 ? ' ⚠️' : '') + '</strong><span>' + situ(s) + (v ? ' · ' + esc(v) : '') + '</span></button>') +
      (aberto !== nome ? '' : '<div class="rf-det"><div class="bk-g"><strong class="' + cls(s) + '">' + _bhFmtH(s) + '</strong><span>' + situ(s) + (v ? '<br>' + esc(v) : '') + '</span></div>' +
        (motivo && motivo.ajuda ? '<p class="bk-av">' + esc(motivo.ajuda) + '</p>' : '') +
        '<div class="bk-ms">' + ms.map(function (x) {
          var tag = x.r && x.r.semBanco ? String(BH_SEM_BANCO_MOTIVOS[x.r.semBanco] || x.r.semBanco).replace(/^\S+\s/, '') : x.r ? _bhFmtH(x.h) : '—';
          return '<div class="' + cls(x.h) + '"><span>' + (leg.has(x.m) ? '↩ ' : '') + esc(_bhMesLabel(x.m)) + '</span><u><i style="width:' + (maior && x.h ? Math.max(3, Math.round(Math.abs(x.h) / maior * 100)) : 0) + '%"></i></u><b>' + esc(tag) + '</b>' + (x.r && x.r.obs ? '<small>' + esc(x.r.obs) + '</small>' : '') + '</div>';
        }).join('') + '</div>' + (leg.size ? '<p class="bk-n">↩ Lançamento de antes do início do ciclo; continua somando no saldo.</p>' : '') +
        (ctx.somenteLeitura ? '<p class="bk-n">Ciclo encerrado: só consulta.</p>' : '<button type="button" class="bk-ok" data-lancar>⏱ Lançar horas</button>') + '</div>') + '</div>';
  }
  function pc() { return !!(F && F.lado()); }
  function h1(x) { return x ? _bhFmtH(x) : '0h'; }
  // Computador: a linha com os meses do ciclo, a barra e o saldo. Lançamento de antes do ciclo soma na coluna "Antes".
  function colunas(ctx) { var leg = ctx.mesesSaldo.filter(function (m) { return ctx.meses.indexOf(m) < 0; }); return (leg.length ? [{ t: 'Antes', ms: leg }] : []).concat(ctx.meses.map(function (m) { return { t: _bhMesLabel(m), ms: [m] }; })); }
  function linhaPc(nome, ctx, s, maior) {
    var f = _bhAchaFuncCadastro(nome), w = maior ? Math.abs(s) / maior * 100 : 0, v = valor(nome, s);
    return '<span class="p3-n"><b>' + esc(nome) + '</b><span>' + esc((f && f.setor) || '') + (v ? ((f && f.setor) ? ' · ' : '') + esc(v) : '') + '</span></span>' + colunas(ctx).map(function (c) {
      var h = null, tag = ''; c.ms.forEach(function (m) { var r = _bhFindReg(_bhRegistros[m], nome); if (r && r.semBanco) tag = String(BH_SEM_BANCO_MOTIVOS[r.semBanco] || r.semBanco).replace(/^\S+\s/, ''); else if (r) h = (h || 0) + (parseFloat(r.horas) || 0); });
      return '<span class="bk-m ' + cls(h) + '"' + (tag ? ' title="' + esc(tag) + '"' : '') + '>' + (h != null ? h1(h) : esc(tag.length > 7 ? tag.slice(0, 5) + '.' : tag || '–')) + '</span>';
    }).join('') + '<span class="bk-bar"><u>' + (s < 0 ? '<i class="neg" style="width:' + w + '%"></i>' : '') + '</u><u>' + (s > 0 ? '<i style="width:' + w + '%"></i>' : '') + '</u></span><strong class="' + cls(s) + '">' + h1(s) + (Math.abs(s) > 8 ? ' ⚠️' : '') + '</strong>';
  }
  function tresNumeros(l) {
    var soma = function (q) { var g = l.filter(q); return [g.length, g.reduce(function (t, x) { return t + x.s; }, 0)]; };
    var d = soma(function (x) { return x.s < 0; }), r = soma(function (x) { return x.s > 0; });
    return '<div class="bk-3"><div><strong>' + l.filter(function (x) { return Math.abs(x.s) > 8; }).length + '</strong><span>passam de 8 horas</span></div><div><strong class="neg">' + h1(d[1]) + '</strong><span>' + d[0] + (d[0] === 1 ? ' deve horas' : ' devem horas') + '</span></div><div><strong class="pos">' + h1(r[1]) + '</strong><span>' + r[0] + (r[0] === 1 ? ' tem' : ' têm') + ' horas a receber</span></div></div>';
  }
  function topo(ctx, l) {
    var n = l.filter(function (x) { return Math.abs(x.s) > 8; }).length, a = _bhCalcularAlertas(), final = a.length && ctx.meses.filter(function (m) { return m <= hojeLocal().slice(0, 7); }).length >= ctx.meses.length - 1;
    return (pc() ? tresNumeros(l) + '<p class="bk-n" style="margin:0 2px 8px">' + (ctx.verAnterior ? 'Ciclo de ' + br(ctx.alvo.inicio) + ' a ' + br(ctx.alvo.fim) + (ctx.somenteLeitura ? ', encerrado' : '') : 'O banco fecha em ' + br(ctx.fim)) + '.</p>' : '<div class="bk-t"><strong>' + n + '</strong><div><b>' + (n === 1 ? 'pessoa passa' : 'pessoas passam') + ' de 8 horas</b><span>' +
      (ctx.verAnterior ? 'Ciclo de ' + br(ctx.alvo.inicio) + ' a ' + br(ctx.alvo.fim) + (ctx.somenteLeitura ? ', encerrado' : '') : 'O banco fecha em ' + br(ctx.fim)) + '</span></div></div>') +
      (final ? '<p class="bk-av">🚨 Falta 1 mês ou menos para o banco fechar. Compense as folgas de quem passa de 8 horas.</p>' : '') +
      '<button type="button" class="bk-lk" data-regra aria-expanded="' + regra + '">Como funciona o ciclo ' + (regra ? '▴' : '▾') + '</button>';
  }
  function filtrar() { var q = limpo(busca).trim(); id('bk-lista').querySelectorAll('.bk').forEach(function (c) { c.hidden = !!q && c.dataset.busca.indexOf(q) < 0; }); }
  function veio() { var t = id('bh-tabela').querySelector('table'); document.body.classList.toggle('bk-tem', !!t); return !!t; }
  function pronto() {
    var on = !!F && F.ligado(); document.body.classList.toggle('bk-on', on); if (!on) return;
    var ctx = veio() && _bhContexto(); if (!ctx) { id('bk-lista').innerHTML = ''; return; }
    var l = _bhTodosFuncionarios(ctx.mesesSaldo).map(function (n) { return { n: n, s: _bhSaldoFunc(n, ctx.mesesSaldo) }; })
      .sort(function (a, b) { return Math.abs(b.s) - Math.abs(a.s) || gnCmpNome(a.n, b.n); });
    id('bk-topo').innerHTML = topo(ctx, l);
    var lado = pc(), max = l.reduce(function (m, x) { return Math.max(m, Math.abs(x.s)); }, 0);
    document.body.classList.toggle('bk-lado', lado);
    id('bk-lista').style.setProperty('--n', colunas(ctx).length);
    id('bk-lista').innerHTML = (lado ? '<div class="bk-pc bk-cab"><span class="p3-n">Funcionário</span>' + colunas(ctx).map(function (c) { return '<span>' + esc(c.t) + '</span>'; }).join('') + '<span>Deve | Recebe</span><span>Saldo</span></div>' : '') +
      l.map(function (x, i) { return pessoa(x.n, i, ctx, max); }).join('');
    id('bk-din').hidden = id('bh-resumo-monetario').style.display === 'none';
    filtrar(); chaves(); auto();
  }
  // Ao lado sempre tem alguém: o último visto ou o de maior saldo.
  var tAuto = 0, ultimo = null, mexido = false;
  function auto() {
    if (tAuto || !pc() || !document.body.classList.contains('pc3-banco')) return;
    tAuto = setTimeout(function () {
      tAuto = 0; if (!pc() || F.aberta() || !document.body.classList.contains('pc3-banco')) return;
      var cs = [].slice.call(id('bk-lista').querySelectorAll('.bk:not([hidden])')), c = cs.filter(function (x) { return x.dataset.k === ultimo; })[0] || cs[0];
      if (c) F.abrir('pessoa', c.dataset.k);
    }, 0);
  }
  // O formulário fica ao lado: com algo digitado, não troca de pessoa nem some calado.
  function podeTrocar() {
    if (id('bh-modal').style.display === 'none') return true;
    if (!mexido) { window.fecharModalBancoHoras(); return true; }
    showToast('Salve ou feche o lançamento de ' + id('bh-modal-func').textContent + ' antes de trocar de pessoa.', 'error'); return false;
  }
  function chaves() {
    document.body.classList.toggle('bk-regra', regra); document.body.classList.toggle('bk-dinheiro', dinheiro);
    id('bk-din').textContent = '💰 Quanto isso vale em dinheiro ' + (dinheiro ? '▴' : '▾'); id('bk-din').setAttribute('aria-expanded', String(dinheiro));
  }

  var css = `
  .bk-peca{display:none}
  @media screen and (max-width:767px),screen and (min-width:1100px){
    .bk-on.bk-tem .bk-peca:not([hidden]){display:block}
    .bk-on.bk-tem #bh-tabela,.bk-on.bk-tem #bh-alertas,.bk-on.bk-tem:not(.bk-regra) #bh-ciclo-info,.bk-on.bk-tem:not(.bk-dinheiro) #bh-resumo-monetario,.bk-on.bk-tem #bh-periodo-label{display:none!important}
    .bk-on #tab-banco .btn-secondary{min-height:44px;font-size:13px!important}
    .bk-on #tab-banco > button{min-height:48px;font-size:14.5px!important}
    .bk-on #bh-ciclo-sel button{min-height:44px;font-size:13px!important}
    .bk-t{display:flex;align-items:center;gap:14px;background:var(--s2);border:1px solid var(--b2);border-radius:14px;padding:14px;margin-bottom:10px;color:var(--t1)}
    .bk-t > strong{font-size:44px;line-height:1}
    .bk-t b{display:block;font-size:15.5px;line-height:1.3}.bk-t span{font-size:13.5px;color:var(--t2)}
    .bk-av{margin:0 0 10px;padding:11px 13px;border-radius:12px;background:rgba(234,88,12,.12);font-size:14px;line-height:1.4;font-weight:600;color:var(--t1)}
    .bk-lk{border:0;background:none;color:var(--t2);font:600 13.5px/1 inherit;font-family:inherit;min-height:44px;padding:0 2px;cursor:pointer}
    #bk-busca{width:100%;height:46px;border:1px solid var(--b2);border-radius:12px;background:var(--s2);color:var(--t1);padding:0 14px;font-size:16px;font-family:inherit;box-sizing:border-box;margin:0 0 8px}
    .bk[hidden]{display:none}
    .bk-l{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;width:100%;text-align:left;border:1px solid var(--b2);border-radius:12px;background:var(--s2);color:var(--t1);padding:11px 12px;margin-bottom:8px;font-family:inherit;cursor:pointer}
    .bk-l b{font-size:15px;line-height:1.3;overflow-wrap:anywhere}.bk-l strong{font-size:15.5px;white-space:nowrap}
    .bk-l span{grid-column:1/-1;font-size:13px;color:var(--t2);line-height:1.35}
    .bk-l strong.neg,.bk-g strong.neg{color:var(--txt-red,#b91c1c)}.bk-l strong.pos,.bk-g strong.pos{color:var(--txt-green,#15803d)}
    #bk-folha .bk-l{display:none}
    .bk-g{display:flex;align-items:center;gap:14px;margin:2px 2px 14px;color:var(--t1)}.bk-g strong{font-size:34px;line-height:1.1;white-space:nowrap}.bk-g span{font-size:14px;line-height:1.4}
    .bk-ms{background:var(--s2);border:1px solid var(--b2);border-radius:12px;padding:4px 12px}
    .bk-ms > div{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:10px 0;font-size:14.5px;color:var(--t1)}
    .bk-ms > div + div{border-top:1px solid var(--b1,var(--b2))}
    .bk-ms u{height:10px;border-radius:5px;background:rgba(148,163,184,.18);overflow:hidden;text-decoration:none}
    .bk-ms i{display:block;height:100%;border-radius:5px;background:#1D9A63}.bk-ms .neg i{background:#D14343}
    .bk-ms b{min-width:54px;text-align:right}.bk-ms small{grid-column:1/-1;font-size:13px;color:var(--t2);overflow-wrap:anywhere}
    .bk-n{font-size:13px;color:var(--t2);margin:10px 2px 0;line-height:1.4}
    .bk-ok{width:100%;min-height:50px;margin-top:14px;border:0;border-radius:12px;background:#15803D;color:#fff;font-weight:800;font-size:16px;font-family:inherit;cursor:pointer}
    #bk-din{width:100%;border:1px solid var(--b2);border-radius:12px;background:var(--s2);color:var(--t1);font-weight:700;font-family:inherit;margin:4px 0 12px;cursor:pointer}
  }
  @media screen and (min-width:1100px){
    .bk-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:12px}
    .bk-3 > div{background:var(--s2);border:1px solid var(--b2);border-radius:18px;padding:12px 16px;box-shadow:var(--sobe)}
    .bk-3 strong{display:block;font-size:31px;line-height:1.2;letter-spacing:-.8px;color:var(--t1)}.bk-3 span{font-size:14px;color:var(--t2)}
    .bk-3 .neg,.bk-m.neg,.bk-pc strong.neg{color:var(--txt-red,#b91c1c)}.bk-3 .pos,.bk-m.pos,.bk-pc strong.pos{color:var(--txt-green,#15803d)}
    .bk-lado #bk-lista{background:var(--s2);border:1px solid var(--b2);border-radius:18px;overflow:hidden;margin-bottom:14px;box-shadow:var(--sobe)}
    .bk-lado #bk-lista .bk-pc{display:grid;grid-template-columns:minmax(120px,1fr) repeat(var(--n),clamp(44px,4.6vw,70px)) clamp(80px,9vw,150px) 82px;gap:4px;align-items:center;border:0;border-top:1px solid var(--b2);border-radius:0;background:none;margin:0;padding:8px 14px;width:100%;box-sizing:border-box}
    .bk-lado #bk-lista .bk-cab{border-top:0;font-size:13px;font-weight:700;color:var(--t2);text-align:center;padding:10px 14px}
    .bk-lado #bk-lista .bk-cab .p3-n{text-align:left}
    .bk-lado #bk-lista button.bk-pc:hover{background:var(--s4)}
    .bk-lado #bk-lista .rf-lugar .bk-pc{background:color-mix(in srgb,var(--gn) 20%,var(--s2))}
    .bk-lado .bk-pc > .bk-m{grid-column:auto;text-align:center;font-size:13px;font-weight:600}
    .bk-lado .bk-pc > .bk-m:not(.neg):not(.pos){color:var(--t2)}
    .bk-lado .bk-pc > .p3-n,.bk-lado .bk-pc > .bk-bar,.bk-lado .bk-cab > span{grid-column:auto}
    .bk-lado .bk-pc > strong{text-align:right;font-size:14.5px}
    .bk-bar{display:grid;grid-template-columns:1fr 1fr}.bk-bar u{display:flex;height:11px;text-decoration:none}.bk-bar u:first-child{justify-content:flex-end;border-right:2px solid var(--b3)}
    .bk-bar i{background:#1D9A63;border-radius:4px}.bk-bar i.neg{background:#D14343}
    .pc3-banco #bh-ciclo-sel button{color:var(--t1)!important}
    .bk-lado #bk-busca{max-width:340px;font-size:15px}
    .pc3-banco #bh-modal{inset:auto 0 0 auto!important;width:var(--lado);background:none!important;padding:0!important;max-height:100vh}
    .pc3-banco #bh-modal > div{max-width:none!important;border-radius:18px 18px 0 0!important;border-color:var(--b3)!important;max-height:100vh;overflow-y:auto;box-sizing:border-box;box-shadow:0 -14px 34px rgba(0,0,0,.28)}
  }
  @media screen and (min-width:1100px) and (max-width:1279px){
    .bk-lado #bk-lista .bk-pc{grid-template-columns:minmax(0,1fr) repeat(var(--n),50px) 78px;padding-left:10px;padding-right:10px}
    .bk-lado #bk-lista .bk-pc .bk-bar,.bk-lado #bk-lista .bk-cab > span:nth-last-child(2){display:none}
  }`;

  function peca(tag, i, antes) { var e = document.createElement(tag); e.id = i; e.className = 'bk-peca'; if (tag === 'button') e.type = 'button'; antes.parentNode.insertBefore(e, antes); return e; }
  function iniciar() {
    if (window.gnChkBanco || !window.gnFolha || typeof window.renderBancoHoras !== 'function' || !id('bh-tabela')) return;
    var e = document.createElement('style'); e.id = 'gn-chk-banco-css'; e.textContent = css; document.head.appendChild(e);
    peca('div', 'bk-topo', id('bh-ciclo-info'));
    var q = peca('input', 'bk-busca', id('bh-tabela')); q.type = 'search'; q.placeholder = 'Buscar pelo nome'; q.setAttribute('aria-label', 'Buscar funcionário no banco de horas');
    peca('div', 'bk-lista', id('bh-tabela')); peca('button', 'bk-din', id('bh-resumo-monetario'));
    q.addEventListener('input', function () { busca = q.value; filtrar(); });
    // A lista tem que estar pronta ANTES de a folha pegar o cartão: entra primeiro, e a folha embrulha por fora.
    var desenha = window.renderBancoHoras;
    window.renderBancoHoras = function () { var r = desenha.apply(this, arguments); pronto(); return r; };
    window._bkAbrir = function (nome) { aberto = aberto === nome ? null : nome; pronto(); };
    F = window.gnChkBanco = gnFolha.ligar({
      id: 'bk-folha', chave: 'gn_ck_banco', raiz: '#bk-lista', z: 150,
      cores: { bg: 'var(--s1)', card: 'var(--s2)', borda: 'var(--b2)', txt: 'var(--t1)', mut: 'var(--t2)' },
      vista: function () { var c = _bhContexto(); return _activeTab + '|' + LOJA + '|' + (c ? c.alvo.inicio : ''); },
      lado: function () { return window._chkPc && window._chkPc.on(); }, pode: podeTrocar,
      desenhos: ['renderBancoHoras'], toques: [['_bkAbrir', 'pessoa']],
      tipos: { pessoa: {
        vale: function (k) { return aberto !== k; }, por: function (k, v) { aberto = v ? k : null; if (v) ultimo = k; },
        refaz: function () { window.renderBancoHoras(); },
        tit: function (c, k) { var f = _bhAchaFuncCadastro(k); return [k, (f && f.setor) || 'Banco de horas']; }
      } }
    });
    F.auto = auto;
    ['input', 'change'].forEach(function (n) { id('bh-modal').addEventListener(n, function () { mexido = true; }); });
    id('bh-modal').addEventListener('click', function (ev) { if (ev.target.closest('#bh-btn-pos,#bh-btn-neg')) mexido = true; });
    var modal = window.abrirModalBancoHoras; window.abrirModalBancoHoras = function () { mexido = false; return modal.apply(this, arguments); };
    document.addEventListener('click', function (ev) {
      var t = ev.target, b = t.closest && t.closest('.bk-l,[data-lancar],[data-regra],#bk-din'); if (!b) return;
      if (b.id === 'bk-din') { dinheiro = !dinheiro; chaves(); }
      else if (b.hasAttribute('data-regra')) { regra = !regra; pronto(); }
      else if (b.hasAttribute('data-lancar')) window.abrirModalBancoHoras(aberto);
      else window._bkAbrir(b.parentNode.dataset.k);
    });
    // "Carregando", "Falha ao carregar" e "Nenhum funcionário" são escritos direto na tabela.
    new MutationObserver(function () { if (F.ligado()) veio(); }).observe(id('bh-tabela'), { childList: true });
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', function () { if (_bhLoaded) pronto(); }); } catch (x) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
