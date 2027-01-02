/* ── Caixa › Fechar no celular: uma linha por assunto, que abre no lugar (01/01/2027) ─────────
   Pedido do Tiago: "tem como fazer uma prévia da ideia de melhorar?"; prévia aprovada com "Pode fazer. Com opção de usar como era".
     • o que falta aparece uma vez só: o número grande, a barra e o botão "Continuar" que leva ao próximo;
     • cada bloco de sempre vira uma linha com a resposta à direita (Falta, o valor, a diferença em vermelho); uma aberta por vez;
     • cancelamentos e transferências começam por "Não houve / Houve": mostram a assinatura ou o formulário de sempre;
     • relatórios dois a dois; no fim da tela, "Usar o Fechar como era" volta na hora, neste celular.
   É SÓ DESENHO. Os campos, botões, contas, senhas, fotos, travas e gravações são os mesmos, com os mesmos ids. O que falta é
   LIDO do Pré-fechamento de sempre (_cxFalta, gn-caixa-menu.js) e quem decide se o caixa fecha é o fecharCaixa().
   Só dois pedaços mudam de lugar enquanto está ligado, e voltam ao desligar: a foto do sistema e a resposta do delivery, para terem linha própria.
   Não vale: computador, modo consulta, caixa com gn_cx_menu = 'todas' ou gn_cx_linhas = 'antigo' (padrão das suítes).
   Teste: tests/e2e/e2e_caixa_linhas.js. */
(function () {
  'use strict';
  if (window._cxLinhas || !document.getElementById('pane-fechar')) return;
  var CHAVE = 'gn_cx_linhas', P = 'body.cxl-on #pane-fechar';
  var aberto = '', houve = {}, de = '', on = false, volta = [], ocupado = false;
  function id(i) { return document.getElementById(i); }
  function pane() { return id('pane-fechar'); }
  function novo() { try { return localStorage.getItem(CHAVE) !== 'antigo'; } catch (e) { return true; } }
  function noCelular() { return document.body.classList.contains('cxm-on') && typeof S === 'object' && !!S.fech && !S.modoConsulta; }
  function seDif(e, k, v) { if (e[k] !== v) e[k] = v; }
  function atr(e, k, v) { if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
  function cls(e, k, v) { if (e.classList.contains(k) !== !!v) e.classList.toggle(k, !!v); }
  function plural(n, um, mais) { return n + ' ' + (n === 1 ? um : mais); }
  function bloco(i) { var e = id(i); return e && e.closest('.secao'); }
  function parenteses(t) { return (/\(([^)]*)\)\s*$/.exec(t) || [])[1] || ''; }

  // [chave, nome, bloco de sempre, começo da linha no Pré-fechamento, resposta à direita quando não falta]
  var GRUPOS = [
    ['Conferir o dinheiro', [
      ['rep', 'Repique', function () { return id('secRepique'); }, /^Repique/, function () { return money(parseMoney(id('repiqueInput').value)); }],
      ['cover', 'Cover da banda', function () { return id('secCover'); }, /^Cover/, function (t) { return parenteses(t) ? parenteses(t) : 'não veio'; }],
      ['buf', function () { return id('buffetTitulo').textContent.split('·')[0].trim(); }, function () { return id('secBuffet'); }, /^(Feijoada|Rodízio)/, function () { return 'informado'; }],
      ['cx', 'Valor em caixa', function () { return bloco('valorEncontrado'); }, /^Valor encontrado/, function () { return dif('difBox'); }],
      ['sis', 'Total do sistema', function () { return bloco('totalSistema'); }, /^Total do sistema/, function () { return dif('difSistema'); }],
      ['foto', 'Foto do sistema', function () { return id('cxl-foto'); }, /^Foto do caixa/, function () { return 'anexada'; }],
      ['ban', 'Sistema por bandeira', function () { return id('secConfBandeiras'); }, /^Sistema por bandeira/, bandeiras]]],
    ['Respostas do dia', [
      ['can', 'Cancelamentos', function () { return id('secCancel'); }, /^Cancelamentos/, function () { return S.cancel.length ? plural(S.cancel.length, 'lançado', 'lançados') : 'não houve'; }],
      ['tr', 'Transferências de mesa', function () { return id('secTransf'); }, /^Transferências/, function () { return S.transf.length ? plural(S.transf.length, 'lançada', 'lançadas') : 'não houve'; }],
      ['ref', 'Prato que voltou', function () { return id('secRefeito'); }, null, function () { return (S.refeito || []).length ? plural(S.refeito.length, 'lançado', 'lançados') : 'se precisar'; }],
      ['dez', 'Notas sem 10%', 'dez', /^Notas sem 10%/, function (t) { return parenteses(t) ? plural(+parenteses(t), 'lançada', 'lançadas') : 'não houve'; }],
      ['del', 'Delivery', function () { return id('cxl-del'); }, /^Delivery/, function (t) { return parenteses(t) || 'não houve'; }]]],
    ['Só para olhar', [
      ['ent', null, function () { return bloco('resEntradas'); }], ['sai', null, function () { return bloco('resSaidas'); }], ['resu', null, function () { return bloco('resResumo'); }],
      ['obs', 'Observação para o RH', function () { return bloco('obsGerenteInput'); }, null, function () { return id('obsGerenteInput').value.trim() ? 'escrita' : 'se precisar'; }]]]
  ];
  var PERG = { can: ['Houve cancelamento hoje?', 'semCancelBox', function () { return S.cancel.length; }, function () { return cancelamentoExigido(); }, function () { return semCancelamentoDeclarado(); }],
    tr: ['Houve transferência de mesa hoje?', 'semTransfBox', function () { return S.transf.length; }, function () { return transferenciaExigida(); }, function () { return semTransferenciaDeclarada(); }] };

  // A diferença é a que o app já calculou e escreveu no quadro: aqui só se lê.
  function dif(i) {
    var e = id(i), n = e.querySelector('.n').textContent.trim();
    if (/Conferido/.test(n)) return 'Bateu';
    return { e: 'e', t: n.replace(/\s*\((faltando|sobra)\)/, '').replace(/^−\s*/, 'Falta ').replace(/^\+\s*/, 'Sobra ') };
  }
  function bandeiras() {
    var m = S.fech.conferencia_loja || {}, usadas = ENTRADAS.filter(function (b) { return totEntradaK(b.k) > 0; }), tem = usadas.filter(function (b) { return m[b.k] != null; });
    var ruim = tem.filter(function (b) { return Math.abs(Number(m[b.k]) - totEntradaK(b.k)) >= 0.01; }).length;
    return ruim ? { e: 'e', t: ruim === 1 ? '1 não bate' : ruim + ' não batem' } : !tem.length ? 'Opcional' : tem.length < usadas.length ? tem.length + ' de ' + usadas.length : 'Bateu';
  }

  var css = '.cxl-l,.cxl-q,.cxl-px,.cxl-gt,.cxl-nota,#cxl-topo,#cxl-foto,#cxl-del,#cxl-troca{display:none}@media (max-width:767px){' + [
    [':not(.hidden)', 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:8px;align-items:start'],
    [' > *', 'grid-column:1/-1;min-width:0;order:90'],
    [' > :is(#cxm-falta,#preFecharCheck)', 'display:none!important'],
    [' > #cxl-topo', 'display:block;order:1;background:var(--graf2,#fff);border:1px solid var(--linha,#E1E4E9);border-radius:18px;padding:14px;margin-bottom:14px;text-align:center'],
    [' #cxl-topo .n', 'font-size:42px;font-weight:900;line-height:1;color:var(--cxl-am)'],
    [' #cxl-topo .n.v', 'color:var(--ok,#16A34A)'],
    [' #cxl-topo b', 'display:block;font-size:15px;margin-top:5px;color:var(--txt)'],
    [' #cxl-topo small', 'display:block;font-size:12.5px;color:var(--mut);margin-top:3px'],
    [' #cxl-topo .p', 'height:8px;border-radius:9px;background:var(--graf3,#EEF1F4);margin:11px 0 12px;overflow:hidden'],
    [' #cxl-topo .p i', 'display:block;height:100%;background:#16A34A'],
    [' .cxl-cta', 'width:100%;min-height:50px;border:0;border-radius:999px;background:#C2410C;color:#fff;font-family:inherit;font-weight:800;font-size:15px;line-height:1.2;padding:8px 14px;cursor:pointer'],
    [' .cxl-cta.v', 'background:#15803D'],
    [' > .cxl-gt', 'display:block;font-size:13px;font-weight:700;color:var(--mut);margin:0 4px 6px'],
    [' > .cxl-g', 'margin:0;padding:0;border-radius:0;border-bottom-width:0;overflow:hidden'],
    [' > .cxl-g.cxl-1', 'border-radius:18px 18px 0 0'],
    [' > .cxl-g.cxl-u', 'border-bottom-width:1px;border-radius:0 0 18px 18px;margin-bottom:14px'],
    [' > .cxl-g.cxl-1.cxl-u', 'border-radius:18px'],
    [' > :is(#cxl-foto,#cxl-del)', 'display:block'],
    [' > .cxl-fora', 'display:none!important'],
    [' > .cxl-tem > h3', 'display:none'],
    [' > .cxl-tem:not(.cxl-ab) > :not(.cxl-l)', 'display:none!important'],
    [' > .cxl-tem > :not(.cxl-l)', 'margin-left:14px!important;margin-right:14px!important'],
    [' .cxl-l', 'display:flex;align-items:center;gap:10px;width:100%;min-height:54px;padding:8px 14px;border:0;background:none;color:var(--txt);font-family:inherit;font-size:14px;font-weight:700;line-height:1.3;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent'],
    [' .cxl-l:focus-visible', 'outline:3px solid var(--laranja,#E8580A);outline-offset:-3px'],
    [' .cxl-l i', 'flex:none;box-sizing:border-box;width:24px;height:24px;border-radius:50%;border:2px solid var(--mut);opacity:.55;font-style:normal;font-size:14px;font-weight:900;display:grid;place-items:center;color:#fff'],
    [' .cxl-l.ok i', 'background:#15803D;border-color:#15803D;opacity:1'],
    [' .cxl-l.sem i', 'visibility:hidden'],
    [' .cxl-l[data-cxl=obs] i', 'display:none'],
    [' .cxl-l .t', 'flex:1;min-width:0'],
    [' .cxl-l .d', 'flex:none;max-width:48%;text-align:right;font-size:13px;color:var(--mut)'],
    [' .cxl-l .d.f', 'color:var(--cxl-am);background:var(--cxl-ab);border-radius:999px;padding:4px 11px'],
    [' .cxl-l .d.e', 'color:var(--cxl-er)'],
    [' .cxl-l u', 'flex:none;text-decoration:none;font-size:12px;color:var(--mut);width:12px;text-align:center'],
    [' > .cxl-ab .cxl-q', 'display:block;padding:2px 0 12px;font-size:13px;color:var(--mut)'],
    [' .cxl-q div', 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px'],
    [' .cxl-q button', 'min-height:48px;border:1px solid var(--linha,#cfd4dc);border-radius:14px;background:var(--graf2,#fff);color:var(--txt);font-family:inherit;font-weight:700;font-size:14px;cursor:pointer'],
    [' .cxl-q button[aria-pressed=true]', 'background:var(--txt);color:var(--graf2,#fff);border-color:var(--txt)'],
    [' > .cxl-tem:is([data-r=""],[data-r=nao]) > :not(.cxl-l,.cxl-q,.cxl-px,.cxl-sim)', 'display:none!important'],
    [' > .cxl-tem[data-r=""] > .cxl-sim', 'display:none!important'],
    [' > .cxl-tem[data-r=sim] > .cxl-sim', 'display:none!important'],
    [' > .cxl-ab > .cxl-nota', 'display:block;font-size:13px;color:var(--mut);padding-bottom:14px'],
    [' > .cxl-ab > .cxl-px:not(:empty)', 'display:block;padding:10px 0 14px'],
    [' > .cxl-ab', 'padding-bottom:6px'],
    // Entradas, Saídas e Resumo do Dia: os de sempre (gn-caixa-menu.js), com a cara das outras linhas.
    [' > .secao.cxl-g.cxm-rec:not(.cxm-aberta)', 'padding:0'],
    [' > .secao.cxl-g.cxm-rec > h3', 'margin:0;min-height:54px;padding:8px 14px;box-sizing:border-box;font-size:14px;font-weight:700;letter-spacing:0;text-transform:none;color:var(--txt)'],
    [' > .secao.cxl-g.cxm-rec > h3 .cxm-v', 'font-size:13px;font-weight:700;color:var(--mut)'],
    [' > .secao.cxl-g.cxm-rec > h3 .cxm-s', 'width:12px;text-align:center'],
    [' > .secao.cxl-g.cxm-rec > :not(h3)', 'margin:0 12px 12px'],
    [' > #btnFechar', 'order:70;min-height:52px;border-radius:999px;margin:0;white-space:normal;line-height:1.25'],
    [' > #btnFechar.cxl-v', 'background:#15803D;color:#fff;border-color:#15803D'],
    [' > #btnFechar[data-falta]::after', 'content:" · falta " attr(data-falta);font-weight:400'],
    [' > #fecharErro', 'order:71;margin:8px 2px 14px'],
    [' > .cxl-gt.rel', 'order:72'],
    [' > :is(#btnLancaChecklist,#btnWhats,#btnPDF,#btnImprimir)', 'order:73;grid-column:auto;align-self:stretch;width:100%;min-height:54px;margin:0 0 8px!important;white-space:normal;line-height:1.25;border-radius:14px;padding:8px 6px;font-size:13px']
  ].map(function (r) { return P + r[0].replace(/,(?=[ >])/g, ',' + P) + '{' + r[1] + '}'; }).join('') +
    'body.cxm-on #cxl-troca:not([hidden]){display:block;grid-column:1/-1;order:95;margin:14px auto 4px;min-height:46px;padding:0 18px;border:0;background:none;color:var(--mut);font-family:inherit;font-weight:700;font-size:13px;line-height:1.3;text-decoration:underline;cursor:pointer}' +
    '}:root{--cxl-am:#B45309;--cxl-ab:#FFF4DD;--cxl-er:#C0261E}:root[data-tema="escuro"]{--cxl-am:#FBBF24;--cxl-ab:#33280F;--cxl-er:#FF8A80}';
  var st = document.createElement('style'); st.id = 'gn-caixa-linhas-css'; st.textContent = css; document.head.appendChild(st);

  function cria(tag, c, html) { var e = document.createElement(tag); if (c) e.className = c; if (tag === 'button') e.type = 'button'; if (html) e.innerHTML = html; return e; }
  // Linha própria para um pedaço que mora dentro de outro bloco. O lugar fica marcado, para devolver ao desligar.
  function separa(nova, pedaco) {
    if (id(nova) || !pedaco) return; var s = cria('div', 'secao'); s.id = nova; pane().appendChild(s);
    var m = document.createComment(nova); pedaco.parentNode.insertBefore(m, pedaco); s.appendChild(pedaco); volta.push([m, pedaco, s]);
  }
  function montar() {
    on = true; document.body.classList.add('cxl-on');
    var p = pane(), t = cria('div'); t.id = 'cxl-topo'; p.appendChild(t);
    var f = id('fotoSistemaBox'); separa('cxl-foto', f && f.closest('.form-group')); separa('cxl-del', id('semDeliveryBox'));
    var nota = cria('div', 'cxl-nota'); nota.textContent = 'O iFood e o Online são lançados na aba Recebido.'; id('cxl-del').appendChild(nota);
    GRUPOS.forEach(function (g, i) { var h = cria('div', 'cxl-gt'); h.textContent = g[0]; h.style.order = 10 + i * 20; h.setAttribute('data-g', i); p.appendChild(h); });
    var r = cria('div', 'cxl-gt rel'); r.textContent = 'Relatórios'; p.appendChild(r);
    Object.keys(PERG).forEach(function (k) {
      var q = cria('div', 'cxl-q'), b = id(PERG[k][1]); q.setAttribute('role', 'group'); q.setAttribute('aria-label', PERG[k][0]);
      q.innerHTML = PERG[k][0] + '<div><button type="button" data-cxl-h="nao">Não houve</button><button type="button" data-cxl-h="sim">Houve</button></div>'; q.setAttribute('data-k', k);
      b.classList.add('cxl-sim'); b.parentNode.insertBefore(q, b.parentNode.firstChild);
    });
  }
  function desmontar() {
    on = false; document.body.classList.remove('cxl-on'); aberto = '';
    volta.forEach(function (v) { v[0].parentNode.insertBefore(v[1], v[0]); v[0].remove(); v[2].remove(); }); volta = [];
    [].forEach.call(pane().querySelectorAll('.cxl-l,.cxl-q,.cxl-px,.cxl-gt,.cxl-nota,.cxl-so,#cxl-topo'), function (e) { e.remove(); });
    [].forEach.call(pane().querySelectorAll('.cxl-g,.cxl-sim'), function (e) { e.classList.remove('cxl-g', 'cxl-1', 'cxl-u', 'cxl-tem', 'cxl-ab', 'cxl-sim'); e.removeAttribute('data-r'); e.style.order = ''; });
    id('btnFechar').classList.remove('cxl-v'); id('btnFechar').removeAttribute('data-falta');
  }

  // Cada linha com o que responder à direita. Pendência sem bloco aqui (fotos das saídas, justificativa) vira linha que leva à aba dela.
  function lista() {
    var pre = _cxFalta.linhas().filter(function (l) { return l.txt !== 'Caixa fechado'; }), usado = [], out = [];
    GRUPOS.forEach(function (g, gi) {
      g[1].forEach(function (it) {
        var l = it[3] && pre.filter(function (x) { return it[3].test(x.txt); })[0]; if (l) usado.push(l);
        var aba = typeof it[2] === 'string', s = aba ? null : it[2]();
        if (aba || it[0] === 'del' ? !l : !s || s.style.display === 'none') { if (s && it[0] === 'del') cls(s, 'cxl-fora', true); return; }
        var r = l && !l.ok ? { e: 'f', t: 'Falta' } : it[4] ? it[4](l ? l.txt : '') : '';
        out.push({ k: it[0], g: gi, nome: typeof it[1] === 'function' ? it[1]() : it[1], sec: s, aba: aba && it[2], obrig: !!l, ok: l ? l.ok : null, r: typeof r === 'string' ? { e: '', t: r } : r });
      });
    });
    pre.filter(function (l) { return usado.indexOf(l) < 0 && !l.ok; }).forEach(function (l, i) {
      var d = _cxFalta.destino(l.txt); out.splice(i, 0, { k: 'x' + i, g: 0, nome: l.txt, sec: null, aba: d.charAt(0) === '#' ? '' : d, alvo: d, obrig: true, ok: false, r: { e: 'f', t: 'Falta' } });
    });
    return out;
  }
  function linhaDe(it) {
    var s = it.sec;
    if (!s) { s = pane().querySelector(':scope > .cxl-so[data-k="' + it.k + '"]'); if (!s) { s = cria('div', 'secao cxl-so'); s.setAttribute('data-k', it.k); pane().appendChild(s); } it.el = s; }
    it.el = s; if (it.nome === null) return;
    var b = s.querySelector(':scope > .cxl-l');
    if (!b) { b = cria('button', 'cxl-l', '<i aria-hidden="true"></i><span class="t"></span><span class="d"></span><u aria-hidden="true"></u>'); b.setAttribute('data-cxl', it.k); s.insertBefore(b, s.firstChild); }
    var ab = !!it.sec && aberto === it.k, c = b.children;
    cls(s, 'cxl-tem', true); cls(s, 'cxl-ab', ab);
    cls(b, 'ok', it.ok === true); cls(b, 'sem', it.ok === null);
    seDif(c[0], 'textContent', it.ok ? '✓' : ''); seDif(c[1], 'textContent', it.nome); seDif(c[2], 'textContent', it.r.t); seDif(c[2], 'className', 'd ' + it.r.e); seDif(c[3], 'textContent', it.sec ? (ab ? '▴' : '▾') : '›');
    if (it.sec) atr(b, 'aria-expanded', String(ab));
    if (it.alvo) b.setAttribute('data-alvo', it.alvo); else if (it.aba) b.setAttribute('data-alvo', it.aba);
  }
  function pergunta(it) {
    var q = PERG[it.k]; if (!q) return;
    var n = q[2](), r = !q[3]() || n ? 'sim' : houve[it.k] || (q[4]() ? 'nao' : ''), e = it.sec.querySelector(':scope > .cxl-q');
    atr(it.sec, 'data-r', r); e.hidden = !q[3]() || n > 0; if (e.hidden) e.style.display = 'none'; else e.style.display = '';
    [].forEach.call(e.querySelectorAll('button'), function (b) { atr(b, 'aria-pressed', String(b.getAttribute('data-cxl-h') === r)); });
  }
  function proxima(l) { return l.filter(function (x) { return x.obrig && !x.ok; })[0]; }
  function atualizar() {
    if (ocupado) return; ocupado = true;
    try {
      var cel = noCelular(), quer = cel && novo(); troca(cel);
      if (!quer) { if (on) desmontar(); return; }
      if (S.fech.id !== de) { de = S.fech.id; aberto = ''; houve = {}; }
      if (!on) montar();
      var l = lista(), ord = {}, falta = l.filter(function (x) { return x.obrig && !x.ok; }), prox = falta[0], tem = {};
      if (aberto && !l.some(function (x) { return x.k === aberto; })) aberto = '';
      [].forEach.call(pane().querySelectorAll(':scope > .cxl-so'), function (e) { if (!l.some(function (x) { return !x.sec && x.k === e.getAttribute('data-k'); })) e.remove(); });
      l.forEach(function (it, i) {
        linhaDe(it); pergunta(it);
        var e = it.el; ord[it.g] = (ord[it.g] || 0) + 1; tem[it.g] = 1; seDif(e.style, 'order', String(10 + it.g * 20 + ord[it.g]));
        cls(e, 'cxl-g', true); cls(e, 'cxl-fora', false); cls(e, 'cxl-1', !l[i - 1] || l[i - 1].g !== it.g); cls(e, 'cxl-u', !l[i + 1] || l[i + 1].g !== it.g);
        // Respondida, a linha aberta oferece a próxima. Não fecha sozinha: a pessoa ainda pode estar digitando.
        if (!it.sec || it.nome === null) return;
        var px = e.querySelector(':scope > .cxl-px'), html = aberto === it.k && it.obrig && it.ok && S.fech.status !== 'FECHADO' ? (prox ? '<button type="button" class="cxl-cta" data-cxl-ir="' + prox.k + '">Próximo: ' + escHtmlCx(prox.nome) + ' ›</button>' : '<button type="button" class="cxl-cta v" data-cxl-ir="fim">Tudo pronto, ir para Fechar ›</button>') : '';
        if (!px && html) { px = cria('div', 'cxl-px'); e.appendChild(px); }
        if (px && px.__h !== html) { px.innerHTML = html; px.__h = html; }
      });
      [].forEach.call(pane().querySelectorAll(':scope > .cxl-gt[data-g]'), function (h) { h.hidden = !tem[h.getAttribute('data-g')]; });
      var nota = id('cxl-del').querySelector('.cxl-nota'); nota.hidden = !!id('semDeliveryBox').innerHTML.trim(); nota.style.display = nota.hidden ? 'none' : '';
      // O mesmo número do selo do menu: todas as pendências do Pré-fechamento.
      var n = _cxFalta.pendencias().length, tot = _cxFalta.linhas().length - 1, fz = _cxFalta.fechado(), t = id('cxl-topo'), h;
      if (fz) h = '<div class="n v">✓</div><b>Caixa fechado</b><small>Reabrir pede usuário e senha de gerente</small>';
      else h = '<div class="n' + (n ? '' : ' v') + '">' + (n || '✓') + '</div><b>' + (n ? (n === 1 ? 'coisa falta' : 'coisas faltam') + ' para fechar' : 'Pronto para fechar') + '</b><div class="p"><i style="width:' + Math.round((tot - n) / Math.max(1, tot) * 100) + '%"></i></div>' +
        (prox ? '<button type="button" class="cxl-cta" data-cxl-ir="' + prox.k + '">Continuar: ' + escHtmlCx(prox.nome) + ' ›</button>' : '<button type="button" class="cxl-cta v" data-cxl-ir="fim">Ir para Fechar ›</button>');
      if (t.__h !== h) { t.innerHTML = h; t.__h = h; }
      var bf = id('btnFechar'); cls(bf, 'cxl-v', !n && !fz); if (n && !fz) atr(bf, 'data-falta', String(n)); else if (bf.hasAttribute('data-falta')) bf.removeAttribute('data-falta');
    } catch (e) {
      // Qualquer erro aqui devolve a tela de sempre: desenho não pode segurar o fechamento.
      try { desmontar(); } catch (_) {} quebrou = true; try { window.gnLogError && window.gnLogError('caixa:linhas', e); } catch (_) {}
    } finally { ocupado = false; }
  }
  var quebrou = false, _novo = novo; novo = function () { return !quebrou && _novo(); };

  function alto() { var h = document.querySelector('.app-header'), r = h && h.getBoundingClientRect(); return r && /sticky|fixed/.test(getComputedStyle(h).position) ? Math.max(0, r.bottom) : 0; }
  function mostra(e, sempre) { var y = e.getBoundingClientRect().top - alto() - 10; if (sempre || y < 0 || y > innerHeight * .55) window.scrollBy(0, y); }
  function abrir(k, foco) {
    if (!on) return; aberto = k; atualizar();
    var it = lista().filter(function (x) { return x.k === k; })[0]; if (!it || !it.sec) return;
    mostra(it.sec);
    if (foco) { var c = it.sec.querySelector(':scope > .form-group input[inputmode],#buffetCampos input'); if (c && it.sec.contains(c)) try { c.focus({ preventScroll: true }); } catch (e) {} }
  }
  function ir(k) {
    if (k === 'fim') { aberto = ''; atualizar(); var b = id('btnFechar'); window.scrollBy(0, b.getBoundingClientRect().top - innerHeight * .4); try { b.focus({ preventScroll: true }); } catch (e) {} return; }
    var b2 = pane().querySelector('.cxl-l[data-cxl="' + k + '"]'), a = b2 && b2.getAttribute('data-alvo');
    if (a) { if (a.charAt(0) !== '#') window._cxMenuIr(a); else { var e = document.querySelector(a); if (e) mostra(e, true); } return; }
    abrir(k, true);
  }
  function troca(cel) {
    var b = id('cxl-troca'); if (!b) { b = cria('button'); b.id = 'cxl-troca'; pane().appendChild(b); b.addEventListener('click', function () {
      try { localStorage.setItem(CHAVE, novo() ? 'antigo' : 'novo'); } catch (e) {} quebrou = false; atualizar(); window.scrollTo(0, 0); }); }
    b.hidden = !cel; seDif(b, 'textContent', novo() ? 'Usar o Fechar como era' : 'Usar o Fechar novo, em linhas');
  }

  pane().addEventListener('click', function (e) {
    if (!on) return; var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-cxl-ir')) return ir(b.getAttribute('data-cxl-ir'));
    if (b.hasAttribute('data-cxl-h')) { houve[b.closest('.cxl-q').getAttribute('data-k')] = b.getAttribute('data-cxl-h'); return atualizar(); }
    if (!b.hasAttribute('data-cxl')) return; var k = b.getAttribute('data-cxl');
    if (b.hasAttribute('data-alvo')) return ir(k);
    if (aberto === k) { aberto = ''; atualizar(); } else abrir(k);
  });
  pane().addEventListener('input', function (e) { if (on && e.target.id === 'obsGerenteInput') atualizar(); });

  // As funções de sempre rodam primeiro; depois a linha acompanha.
  function depois(nome, f) { var o = window[nome]; if (typeof o !== 'function' || o.__cxl) return; var w = function () { var r = o.apply(this, arguments); return f ? f(r) : (atualizar(), r); }; for (var k in o) w[k] = o[k]; w.__cxl = true; w.toString = function () { return String(o); }; window[nome] = w; }
  // Quem barra o fechamento manda o foco para o campo: a linha precisa estar aberta para ele aparecer.
  function seNao(k) { return function (r) { if (r && typeof r.then === 'function') return r.then(function (x) { if (!x) abrir(k); return x; }); if (!r) abrir(k); return r; }; }
  function ligar() {
    ['irPara', 'renderTudo', 'renderPreFechamento', 'calcDif', 'calcDifSistema', 'renderConfBandeiras', 'renderBuffet'].forEach(function (n) { depois(n); });
    depois('_confirmarRepique', seNao('rep')); depois('_confirmarTotalSistema', seNao('sis'));
    if (window.gnCaixaGaveta && !gnCaixaGaveta.__cxl) { gnCaixaGaveta.__cxl = true; var g = gnCaixaGaveta.perguntar; gnCaixaGaveta.perguntar = function () { return Promise.resolve(g.apply(gnCaixaGaveta, arguments)).then(seNao('cx')); }; }
    if (window.gnCaixaCover && !gnCaixaCover.__cxl) { gnCaixaCover.__cxl = true; var c = gnCaixaCover.ir; gnCaixaCover.ir = function () { if (on) { aberto = 'cover'; atualizar(); } return c.apply(gnCaixaCover, arguments); }; }
    atualizar();
  }
  window._cxLinhas = { atualizar: atualizar, abrir: abrir, ligado: function () { return on; } };
  // Primeiro a ouvir a virada para o computador: devolve os blocos ao lugar antes de a central (gn-caixa-central.js) arrumar a tela.
  try { window.matchMedia('(max-width: 767px)').addEventListener('change', function (m) { if (!m.matches && on) desmontar(); else setTimeout(atualizar, 0); }); } catch (e) {}
  new MutationObserver(atualizar).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(atualizar).observe(id('preFecharCheck'), { childList: true });
  if (document.readyState === 'complete') ligar(); else window.addEventListener('load', ligar);
})();
