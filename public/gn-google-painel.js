/* ⭐ Painel de Gestão › Operação › Google: colar o resumo diário das notas (22/12/2026).
   Pedido do dono: "criar no painel de gestão uma aba onde eu colasse essas informações e ao colar
   elas replicassem lá no painel do Google" (o quadradinho da Home). Ele viu a prévia e escolheu
   "Montar assim".

   Duas partes, na mesma aba:
     Lojas        — média das lojas do Gigante (Maglia à parte), quem caiu, quem está com nota
                    velha e a ficha de cada loja. Mestre e supervisão veem.
     Colar o dia  — SÓ MESTRE: cola, o app lê (gn-google-leitor.js), mostra a conferência e só
                    então salva. Loja não reconhecida ou sem nota trava o Salvar até resolver.
   Regras:
     - loja que não veio no texto não é tocada: fica com a última nota e a data dela;
     - colar de novo o mesmo dia troca só as lojas que vieram; Desfazer volta o lote inteiro;
     - ponto "Só mestre" (padrão para crítica que fala da gerência ou cita alguém) e o recado
       geral nunca chegam à loja: quem corta é o banco (gn_google_notas_listar), não a tela;
     - o texto colado não é guardado.
   Banco: gn_google_notas_salvar / _desfazer / _listar, todas com o crachá (gnRpcCracha). Sem elas
   (migração ainda não aplicada) a aba diz que não deu para carregar e a Home segue só com o link.
   Teste: tests/e2e/e2e_google_notas_painel.js. */
(function () {
  'use strict';
  var N = window.gnGoogleNota, ctx = null;
  var S = novo();
  function novo() { return { aba: 'lojas', dono: null, dados: null, gerais: {}, em: 0, carregando: false, erro: '', semCracha: false, texto: '', conf: null, edita: null, rasc: {}, salvo: null, gravando: false, msg: '', folha: null }; }
  function esc(t) { return N.esc(t); }
  function quem() { return ctx.quem() || {}; }
  function mestre() { return String(quem().cargo || '').toLowerCase() === 'mestre'; }
  function opts() { var q = quem(); return { usuarioId: q.id, nome: q.nome, app: 'gn-home:google' }; }
  function lojas() { return ctx.lojas().filter(function (l) { return N.link(l.k); }); }
  function nome(k) { var l = ctx.lojas().find(function (x) { return x.k === k; }); return l ? l.nome : k; }
  function ds(k) { return (S.dados && S.dados[k]) || []; }
  function redesenhar() { ctx.redesenhar(); folhaDesenhar(); }

  // ── Busca ────────────────────────────────────────────────────────────────────────────
  async function carregar(pedirSenha) {
    if (S.carregando) return;
    S.carregando = true; S.erro = ''; S.semCracha = false;
    var de = quem().id, hoje = ctx.hoje(), args = { p_de: N.somaDias(hoje, -N.JANELA), p_ate: hoje };
    var r;
    try { r = pedirSenha ? await window.gnRpcCracha('gn_google_notas_listar', args, opts()) : await ctx.rpcSilencioso('gn_google_notas_listar', args); }
    catch (e) { r = { ok: false }; }
    S.carregando = false; S.em = Date.now();
    if (quem().id !== de) return;   // trocou de pessoa no meio
    if (r && r.ok && r.data) {
      S.dados = N.porLoja(r.data.notas); S.gerais = {};
      (r.data.gerais || []).forEach(function (g) { S.gerais[String(g.data).slice(0, 10)] = g.geral; });
    } else if (r && r.semCracha) S.semCracha = true;
    else S.erro = 'Não deu para carregar as notas agora.';
    redesenhar();
  }

  // ── Telas ────────────────────────────────────────────────────────────────────────────
  function html(c) {
    ctx = c; N.css(); cssPainel();
    var id = quem().id; if (S.dono !== id) { S = novo(); S.dono = id; }
    if (S.semCracha) return '<div class="gg-p"><div class="gg-card"><div class="gg-h">Confirme a sua senha</div><p class="gg-t">É pedida uma vez neste aparelho para ver as notas do Google.</p>' + bt('senha', '', 'Confirmar senha', 'p') + '</div></div>';
    if (!S.dados && !S.erro) { if (!S.carregando) setTimeout(function () { carregar(false); }, 0); return '<div class="gg-p"><div class="gg-card gg-t">Carregando as notas…</div></div>'; }
    if (S.dados && !S.carregando && Date.now() - S.em > 600000) setTimeout(function () { carregar(false); }, 0);
    var topo = mestre() ? '<div class="gg-ch">' + [['lojas', 'Lojas'], ['colar', 'Colar o dia']].map(function (o) { return '<button type="button" data-gg="aba" data-v="' + o[0] + '" aria-pressed="' + (S.aba === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' : '';
    var erro = S.erro ? av('r', esc(S.erro), bt('denovo', '', 'Tentar de novo')) : '';
    return '<div class="gg-p">' + topo + erro + (S.aba === 'colar' && mestre() ? (S.dados ? telaColar() : '') : S.dados ? telaLojas() : '') + '</div>';
  }
  function bt(a, v, t, cls, off) { return '<button type="button" class="gg-bt ' + (cls || '') + '" data-gg="' + a + '" data-v="' + esc(v) + '"' + (off ? ' disabled' : '') + '>' + t + '</button>'; }
  function av(cls, titulo, corpo) { return '<div class="gg-av ' + cls + '"><b>' + titulo + '</b>' + (corpo || '') + '</div>'; }
  function seta(d) { return d == null ? '<em></em>' : d > 0 ? '<em class="gg-sb">▲ ' + N.n1(d) + '</em>' : d < 0 ? '<em class="gg-ds">▼ ' + N.n1(-d) + '</em>' : '<em>igual</em>'; }

  function telaLojas() {
    var hoje = ctx.hoje(), ks = lojas().map(function (l) { return l.k; }), fora = ctx.foraDaMedia, rede = ks.filter(function (k) { return k !== fora; }), com = rede.filter(function (k) { return ds(k).length; });
    var fresca = function (k) { return ds(k).length && ds(k)[0].data === hoje; }, critica = function (p) { return !p.ref && (p.e == null || p.e <= 2); };
    var cai = com.filter(function (k) { return fresca(k) && N.dif(ds(k)) < 0; }), temHoje = ks.some(fresca), ruim = function (k) { return fresca(k) && ds(k)[0].pontos.some(critica); };
    var peso = function (k) { return !ds(k).length ? 9 : cai.indexOf(k) >= 0 ? 0 : ruim(k) ? 1 : !fresca(k) ? 2 : N.dif(ds(k)) > 0 ? 3 : 4; };
    var linha = function (k) {
      if (!ds(k).length) return '<div class="gg-lj sem"><span><b>' + esc(nome(k)) + '</b><small>Sem informação</small></span></div>';
      var a = ds(k)[0], i = N.idade(a.data, hoje), nv = N.novasDe(ds(k)), r = a.pontos.filter(critica).length;
      return '<button type="button" class="gg-lj" data-gg="abre" data-v="' + esc(k) + '"><span><b>' + esc(nome(k)) + '</b><small class="' + (i ? 'gg-vl' : '') + '">' +
        (i ? 'Nota de ' + N.quando(a.data, hoje) : [nv ? N.pl(nv, 'nova', 'novas') : 'Sem novidade', r ? N.pl(r, 'crítica', 'críticas') : ''].filter(Boolean).join(', ')) + '</small></span><strong>' + N.n1(a.nota) + '</strong>' + seta(i ? null : N.dif(ds(k))) + '</button>';
    };
    var med = com.length ? com.reduce(function (s, k) { return s + ds(k)[0].nota; }, 0) / com.length : null, nr = com.filter(ruim).length;
    var tit = !temHoje ? 'Falta o resumo de hoje' : cai.length ? N.pl(cai.length, 'loja caiu', 'lojas caíram') : nr ? N.pl(nr, 'loja com crítica nova', 'lojas com crítica nova') : 'Nenhuma loja caiu';
    return '<div class="gg-card gg-topo"><div class="gg-gde">' + N.n1(med) + '</div><p><b>' + tit + '</b>' + (com.length ? 'Média de ' + N.pl(com.length, 'loja', 'lojas') : 'Nenhuma nota guardada ainda') + '</p></div>' +
      (!temHoje && mestre() ? bt('aba', 'colar', 'Colar o resumo de hoje', 'p') : '') +
      (S.gerais[hoje] ? av('', 'Recado do resumo', esc(S.gerais[hoje])) : '') +
      '<div class="gg-tit">Lojas</div>' + rede.slice().sort(function (a, b) { return peso(a) - peso(b); }).map(linha).join('') +
      (ks.indexOf(fora) >= 0 ? '<div class="gg-tit">Fora da média</div>' + linha(fora) : '');
  }

  function telaColar() {
    var msg = S.msg ? av('r', esc(S.msg)) : '';
    if (S.salvo) return '<div class="gg-card gg-topo"><div class="gg-gde">' + S.salvo.n + '</div><p><b>' + (S.salvo.n === 1 ? 'loja atualizada' : 'lojas atualizadas') + '</b>Dia ' + N.dm(S.salvo.data) + ', salvo às ' + esc(S.salvo.hora) + '</p></div>' + msg +
      bt('aba', 'lojas', 'Ver as lojas', 'p') + '<div class="gg-duas">' + bt('desfaz', '', S.gravando ? 'Desfazendo…' : 'Desfazer', '', S.gravando) + bt('outro', '', 'Colar outro', '', S.gravando) + '</div>';
    if (S.conf) return msg + telaConf();
    return '<div class="gg-card"><div class="gg-h" style="font-size:17px">Cole o resumo do dia</div>' + msg +
      '<textarea id="gg-txt" aria-label="Resumo do dia" placeholder="Toque e segure aqui para colar">' + esc(S.texto) + '</textarea>' +
      bt('ler', '', 'Ler o texto', 'p', !S.texto.trim()) + '</div>';
  }

  function campo(id, padrao) { return S.rasc[id] != null ? S.rasc[id] : padrao; }
  function campos(x) {
    return '<div class="gg-duas"><label>Nota<input id="gg-en" inputmode="decimal" autocomplete="off" value="' + esc(campo('gg-en', x.nota == null ? '' : N.n1(x.nota))) + '"></label><label>Avaliações<input id="gg-et" inputmode="numeric" autocomplete="off" value="' + esc(campo('gg-et', x.total == null ? '' : x.total)) + '"></label></div>' +
      x.pontos.map(function (p, j) { return '<label>' + (p.e == null ? 'Atenção' : N.pl(p.e, 'estrela', 'estrelas')) + '<textarea class="cp" maxlength="400" id="gg-ep' + j + '">' + esc(campo('gg-ep' + j, p.texto)) + '</textarea></label>'; }).join('');
  }
  function quemVe(so, a, v) { return '<button type="button" class="gg-qv ' + (so ? 'so' : '') + '" data-gg="' + a + '" data-v="' + esc(v) + '" aria-label="' + (so ? 'Só mestre vê. Tocar para a loja ver' : 'A loja vê. Tocar para deixar só para mestre') + '">' + (so ? 'Só mestre' : 'Loja vê') + '</button>'; }
  function estado(C) {
    var com = C.lojas.filter(function (x) { return x.nota != null; }), nv = C.lojas.filter(function (x) { return x.nota == null && x.naoViu; }).map(function (x) { return x.loja; });
    var faltam = lojas().map(function (l) { return l.k; }).filter(function (k) { return !C.lojas.some(function (x) { return x.loja === k; }); });
    return { com: com, nv: nv, faltam: faltam, pend: C.estranhos.length, sem: C.lojas.length - com.length - nv.length };
  }
  function telaConf() {
    var C = S.conf, E = estado(C), hoje = ctx.hoje(), nomes = function (a) { return a.map(function (k) { return esc(nome(k)); }).join(', '); };
    var foraHtml = C.fora.length ? '<details class="gg-card"' + (S.foraAberto ? ' open' : '') + '><summary data-gg="fora">' + N.pl(C.fora.length, 'trecho não usado', 'trechos não usados') + '</summary>' + C.fora.map(function (t) { return '<div class="gg-rv">' + esc(t) + '</div>'; }).join('') + '</details>' : '';
    if (!C.lojas.length && !E.pend) return av('r', 'Não achei nenhuma loja neste texto', 'Confira se colou o resumo inteiro.') + foraHtml + bt('voltar', '', 'Voltar ao texto', 'p');
    var jaTem = E.com.filter(function (x) { return ds(x.loja).some(function (d) { return d.data === C.data; }); }).length, parada = E.faltam.concat(E.nv);
    var ord = C.lojas.filter(function (x) { return x.nota != null || !x.naoViu; }).sort(function (a, b) { return (b.avisos.length ? 1 : 0) - (a.avisos.length ? 1 : 0); });
    return '<div class="gg-card gg-topo"><div class="gg-gde">' + E.com.length + '</div><p><b>' + (E.com.length === 1 ? 'loja lida' : 'lojas lidas') + '</b>Confira e salve. Nada foi gravado ainda.</p></div>' +
      '<label for="gg-dt">Dia destas notas</label><input type="date" id="gg-dt" value="' + esc(C.data) + '" max="' + hoje + '">' +
      (jaTem ? av('', 'Já existe resumo de ' + N.dm(C.data), 'Salvar troca só ' + N.pl(jaTem, 'loja que veio', 'lojas que vieram') + ' neste texto. As outras ficam como estão.') : '') +
      C.estranhos.map(function (x, i) { return av('r', 'Não reconheci esta loja', '<code>' + esc(x.bruto) + '</code><select data-gg-liga="' + i + '" id="gg-liga' + i + '" aria-label="De qual loja é este trecho"><option value="">É de qual loja?</option>' + E.faltam.map(function (k) { return '<option value="' + esc(k) + '">' + esc(nome(k)) + '</option>'; }).join('') + '</select>' + bt('ignora', i, 'Deixar de fora')); }).join('') +
      (C.fechadas.length ? av('', 'Campo Grande ficou de fora', 'A loja está fechada no app.') : '') +
      (C.repetidas.length ? av('', nomes(C.repetidas) + ' veio mais de uma vez', 'Fiquei com a última.') : '') +
      '<div class="gg-card">' + ord.map(function (x) {
        var a = ds(x.loja).find(function (d) { return d.data < C.data; });
        if (S.edita === x.loja) return '<div class="gg-cf"><div class="l"><b>' + esc(nome(x.loja)) + '</b></div>' + campos(x) + bt('okedita', x.loja, 'Pronto', 'p') + '</div>';
        return '<div class="gg-cf"><div class="l"><b>' + esc(nome(x.loja)) + '</b><span>' + (a ? N.n1(a.nota) + ' →' : '') + '</span><strong>' + N.n1(x.nota) + '</strong><button type="button" class="gg-mini" data-gg="edita" data-v="' + esc(x.loja) + '" aria-label="Corrigir ' + esc(nome(x.loja)) + '">Corrigir</button></div>' +
          '<p>' + [x.total != null ? x.total.toLocaleString('pt-BR') + ' avaliações' : '', x.novas ? N.pl(x.novas, 'nova', 'novas') : x.novas === 0 ? 'sem novidade' : ''].filter(Boolean).join(', ') + '</p>' + x.avisos.map(function (v) { return '<span class="gg-so">' + esc(v) + '</span>'; }).join(' ') +
          x.pontos.map(function (p, j) { return '<div class="gg-pt"><div>' + N.estrelas(p.e) + (p.data ? ' <small>' + N.dm(p.data) + '</small>' : '') + '<p>' + (esc(p.texto) || 'Sem comentário no resumo') + '</p></div>' + quemVe(p.so, 'quem', x.loja + '|' + j) + '</div>'; }).join('') + '</div>';
      }).join('') + '</div>' +
      (parada.length ? av('', 'Sem nota neste texto: ' + nomes(parada), parada.length === 1 ? 'Fica com a última nota e a data dela.' : 'Ficam com a última nota e a data dela.') : '') +
      (C.geral ? av('', 'Recado do resumo', esc(C.geral) + '<br><small>Só mestre vê, nunca a loja.</small>') : '') + foraHtml +
      bt('salvar', '', S.gravando ? 'Salvando…' : E.pend ? 'Resolva ' + N.pl(E.pend, 'loja não reconhecida', 'lojas não reconhecidas') : E.sem ? 'Preencha ' + N.pl(E.sem, 'nota que falta', 'notas que faltam') : S.edita ? 'Termine a correção' : 'Salvar ' + N.pl(E.com.length, 'loja', 'lojas'), 'p', S.gravando || E.pend || E.sem || S.edita || !E.com.length) +
      bt('voltar', '', 'Voltar ao texto', '', S.gravando);
  }

  // ── Ficha da loja, por cima (mora no <body>, como as outras folhas do Painel) ──────────
  function folhaDesenhar() {
    var el = document.getElementById('gg-folha');
    if (!S.folha || !ds(S.folha).length) { if (el) el.remove(); return; }
    var k = S.folha, novoEl = !el, a = ds(k)[0], ed = S.edita === 'FICHA';
    if (novoEl) { el = document.createElement('div'); el.id = 'gg-folha'; document.body.appendChild(el); }
    var rol = el.querySelector('.r'), y = rol && !ed ? rol.scrollTop : 0;
    var des = function () { el.innerHTML = '<div class="f gg-p" role="dialog" aria-modal="true" aria-label="Google, ' + esc(nome(k)) + '"><div class="c"><b>' + (ed ? 'Corrigir ' + esc(nome(k)) + ', ' + N.dm(a.data) : 'Google, ' + esc(nome(k))) + '</b><button type="button" data-gg="fecha" aria-label="Fechar">✕</button></div><div class="r">' +
      (S.msg ? av('r', esc(S.msg)) : '') +
      (ed ? campos(a) + bt('okficha', '', S.gravando ? 'Salvando…' : 'Salvar correção', 'p', S.gravando) + '<p class="gg-fonte">A versão anterior fica guardada, com quem mudou e a hora.</p>' : N.card(k, ds(k), ctx.hoje()) + (mestre() ? bt('corrige', '', 'Corrigir') : '')) + '</div></div>'; };
    if (window.gnPreservarUI) window.gnPreservarUI(el, des, {}); else des();
    el.querySelector('.r').scrollTop = y;
    if (novoEl) { ctx.sobrepor(el, function () { S.folha = null; S.edita = null; S.rasc = {}; S.msg = ''; el.remove(); }); try { el.querySelector('[data-gg="fecha"]').focus(); } catch (e) {} }
  }

  // ── Ações ────────────────────────────────────────────────────────────────────────────
  function confere(x) { x.avisos = window.gnGoogleLeitor.conferir(x, ds(x.loja).find(function (d) { return d.data < S.conf.data; })); }
  function lerCampos(x) {
    var v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
    var n = parseFloat(v('gg-en').replace(',', '.')), t = parseInt(v('gg-et').replace(/\D/g, ''), 10);
    if (!(n >= 1 && n <= 5)) { S.msg = 'A nota vai de 1 a 5.'; return null; }
    return Object.assign({}, x, { nota: Math.round(n * 10) / 10, total: isNaN(t) ? null : t, pontos: x.pontos.map(function (p, j) { return Object.assign({}, p, { texto: v('gg-ep' + j).trim() }); }) });
  }
  function item(k, x) { return { loja: k, nota: x.nota, total: x.total, novas: x.novas, pontos: x.pontos.slice(0, 20).map(function (p) { return { e: p.e, data: p.data || null, texto: String(p.texto || '').slice(0, 400), so: !!p.so, ref: !!p.ref }; }) }; }
  async function gravar(data, itens, geral) {
    S.gravando = true; S.msg = ''; redesenhar();
    var r; try { r = await window.gnRpcCracha('gn_google_notas_salvar', { p_data: data, p_itens: itens, p_geral: geral || null }, opts()); } catch (e) { r = { ok: false }; }
    S.gravando = false;
    ctx.mudou();
    if (!r || !r.ok) { S.msg = (r && r.erro) || 'Não deu para salvar. Nada foi gravado.'; redesenhar(); return null; }
    return r.data;
  }
  var F = {
    aba: function (v) { S.aba = v; S.msg = ''; redesenhar(); topo(); },
    senha: function () { carregar(true); },
    denovo: function () { S.erro = ''; carregar(false); redesenhar(); },
    fora: function () { S.foraAberto = !S.foraAberto; },
    abre: function (v) { S.folha = v; S.edita = null; S.rasc = {}; S.msg = ''; folhaDesenhar(); },
    fecha: function () { ctx.fecharSobreposta(); },
    ler: function () {
      var hoje = ctx.hoje(), R = window.gnGoogleLeitor.ler(S.texto, hoje), ks = lojas().map(function (l) { return l.k; });
      if (!R.data || R.data > hoje) R.data = hoje;
      R.lojas = R.lojas.filter(function (x) { return ks.indexOf(x.loja) >= 0 || (R.fora.push(x.bruto), false); });   // loja que não opera
      S.conf = R; R.lojas.forEach(confere); S.edita = null; S.rasc = {}; S.msg = ''; S.foraAberto = false; redesenhar(); topo();
    },
    voltar: function () { S.conf = null; S.edita = null; S.rasc = {}; S.msg = ''; redesenhar(); topo(); },
    ignora: function (v) { var x = S.conf.estranhos.splice(+v, 1)[0]; S.conf.fora.push(x.bruto); redesenhar(); },
    edita: function (v) { S.edita = v; S.rasc = {}; S.msg = ''; redesenhar(); foco(); },
    okedita: function (v) { var i = S.conf.lojas.findIndex(function (l) { return l.loja === v; }), x = lerCampos(S.conf.lojas[i]); if (x) { S.conf.lojas[i] = x; confere(x); S.edita = null; S.rasc = {}; S.msg = ''; } redesenhar(); },
    quem: function (v) { var p = v.split('|'), x = S.conf.lojas.find(function (l) { return l.loja === p[0]; }).pontos[+p[1]]; x.so = !x.so; redesenhar(); },
    salvar: async function () {
      if (S.gravando) return;
      var C = S.conf, com = estado(C).com, lote = await gravar(C.data, com.map(function (x) { return item(x.loja, x); }), C.geral);
      if (!lote) return;
      S.salvo = { n: com.length, data: C.data, hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), lote: lote };
      S.conf = null; S.texto = ''; await carregar(false); topo();
    },
    desfaz: async function () {
      if (S.gravando) return;
      S.gravando = true; S.msg = ''; redesenhar();
      var r; try { r = await window.gnRpcCracha('gn_google_notas_desfazer', { p_lote: S.salvo.lote }, opts()); } catch (e) { r = { ok: false }; }
      S.gravando = false;
      ctx.mudou();
      if (r && r.ok) { S.salvo = null; await carregar(false); } else { S.msg = (r && r.erro) || 'Não deu para desfazer.'; redesenhar(); }
    },
    outro: function () { S.salvo = null; S.msg = ''; redesenhar(); topo(); },
    corrige: function () { S.edita = 'FICHA'; S.rasc = {}; S.msg = ''; folhaDesenhar(); foco(); },
    okficha: async function () {
      if (S.gravando) return;
      var a = ds(S.folha)[0], x = lerCampos(a); if (!x) { folhaDesenhar(); return; }
      if (await gravar(a.data, [item(S.folha, x)], null)) { S.edita = null; S.rasc = {}; await carregar(false); }
    }
  };
  function foco() { var e = document.getElementById('gg-en'); if (e) try { e.focus(); } catch (x) {} }
  function topo() { var e = document.querySelector('.dash-wrap .gg-p'); if (e && e.getBoundingClientRect().top < 0) try { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -140); } catch (x) {} }
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'gg-folha') { F.fecha(); return; }
    var b = e.target && e.target.closest && e.target.closest('[data-gg]'); if (!b || b.disabled || !ctx) return;
    // Quem tocou num botão terminou de digitar: sai do campo antes, senão o Painel adia o
    // redesenho (gnAdiarSeDigitando) e o botão parece não responder (o iPhone não tira o foco).
    var ae = document.activeElement; if (ae && ae.closest && ae.closest('.gg-p') && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) try { ae.blur(); } catch (x) {}
    var f = F[b.getAttribute('data-gg')]; if (f) f(b.getAttribute('data-v'));
  });
  document.addEventListener('input', function (e) {
    var id = e.target && e.target.id; if (!id || id.indexOf('gg-') !== 0) return;
    if (id === 'gg-txt') { S.texto = e.target.value; var b = document.querySelector('[data-gg="ler"]'); if (b) b.disabled = !S.texto.trim(); }
    else if (/^gg-e/.test(id)) S.rasc[id] = e.target.value;
  });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || !t.getAttribute || !S.conf) return;
    if (t.hasAttribute('data-gg-liga') && t.value) { var x = S.conf.estranhos.splice(+t.getAttribute('data-gg-liga'), 1)[0]; x.loja = t.value; S.conf.lojas.push(x); confere(x); redesenhar(); }
    if (t.id === 'gg-dt' && t.value) { var h = ctx.hoje(); S.conf.data = t.value > h ? h : t.value; S.conf.lojas.forEach(confere); redesenhar(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.folha && document.getElementById('gg-folha')) F.fecha(); });

  function cssPainel() {
    if (document.getElementById('gn-google-painel-css')) return;
    var st = document.createElement('style'); st.id = 'gn-google-painel-css';
    st.textContent = '\
.gg-p{color:var(--t1);font-size:14px;line-height:1.45}.gg-p *{box-sizing:border-box}.gg-p [hidden]{display:none}\
.gg-t{color:var(--t2);font-size:14px;margin:4px 0 0}.gg-tit{font-size:15px;font-weight:900;margin:18px 2px 0}\
.gg-ch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;border-radius:999px;padding:4px;background:var(--fill-sutil);border:1px solid var(--b1)}\
.gg-ch button{min-height:44px;border:0;border-radius:999px;background:none;color:var(--t2);font-weight:800;font-size:14px;font-family:inherit;cursor:pointer}\
.gg-ch button[aria-pressed=true]{background:var(--cor);color:#1A1D23;box-shadow:0 2px 0 rgba(0,0,0,.18)}\
.gg-lj{width:100%;display:flex;align-items:center;gap:12px;background:var(--s2);border:1px solid var(--b2);border-radius:18px;padding:11px 14px;margin-top:8px;color:var(--t1);font-family:inherit;text-align:left;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.08),0 5px 12px rgba(0,0,0,.05)}\
.gg-lj:active{transform:translateY(2px)}.gg-lj span{flex:1;min-width:0}.gg-lj b{display:block;font-size:15px}.gg-lj small{display:block;font-size:12.5px;color:var(--t3)}\
.gg-lj strong{font-size:26px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}.gg-lj em{font-style:normal;font-size:12.5px;font-weight:800;width:44px;text-align:right;flex:none;color:var(--t3)}.gg-lj em.gg-sb{color:var(--txt-green)}.gg-lj em.gg-ds{color:var(--txt-red)}\
.gg-lj.sem{box-shadow:none;border-style:dashed;background:none;cursor:default}.gg-lj.sem b{color:var(--t2)}\
.gg-av{border-radius:16px;padding:12px 14px;margin-top:10px;background:color-mix(in srgb,#f59e0b 14%,var(--s2));font-size:14px;overflow-wrap:anywhere}.gg-av.r{background:color-mix(in srgb,#ef4444 12%,var(--s2))}.gg-av>b{display:block}\
.gg-av code{display:block;font:13px/1.4 ui-monospace,monospace;margin:6px 0 10px}\
.gg-p textarea,.gg-p input,.gg-p select{width:100%;border-radius:12px;border:1.5px solid var(--b2);background:var(--s1);color:var(--t1);padding:10px 12px;min-height:46px;font-size:16px;font-family:inherit;line-height:1.4;display:block}\
.gg-p textarea{min-height:200px;resize:vertical;margin-top:10px}.gg-p textarea.cp{min-height:76px;margin-top:4px}.gg-p label{display:block;font-size:13px;font-weight:700;color:var(--t2);margin-top:12px}\
.gg-duas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\
.gg-cf{border-top:1px solid var(--b1);padding:12px 0}.gg-cf:first-child{border-top:0;padding-top:2px}.gg-cf .l{display:flex;align-items:center;gap:9px}.gg-cf .l b{flex:1;min-width:0;font-size:15px}.gg-cf .l span{font-size:13px;color:var(--t3);white-space:nowrap}.gg-cf .l strong{font-size:21px;font-weight:900}\
.gg-cf p{margin:2px 0 0;font-size:13.5px;color:var(--t2);overflow-wrap:anywhere}\
.gg-mini{min-height:44px;border:1px solid var(--b2);border-radius:999px;background:var(--s2);color:var(--t1);font-weight:800;font-size:13px;font-family:inherit;padding:6px 14px;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.08);flex:none}\
.gg-pt{display:flex;gap:10px;align-items:flex-start;margin-top:9px;padding:10px 12px;background:var(--fill-sutil);border-radius:14px}.gg-pt>div{flex:1;min-width:0}.gg-pt small{font-size:12px;color:var(--t3)}\
.gg-qv{flex:none;min-height:44px;border:1px solid var(--b2);border-radius:999px;padding:6px 13px;font-weight:800;font-size:12.5px;font-family:inherit;cursor:pointer;background:color-mix(in srgb,#22c55e 16%,var(--s2));color:var(--txt-green)}.gg-qv.so{background:color-mix(in srgb,#ef4444 14%,var(--s2));color:var(--txt-red)}\
.gg-p summary{font-weight:800;min-height:28px;cursor:pointer}\
#gg-folha{position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}\
#gg-folha .f{background:var(--s1);width:100%;max-width:560px;border-radius:22px 22px 0 0;max-height:88vh;display:flex;flex-direction:column;overflow:hidden}\
#gg-folha .c{flex:none;display:flex;align-items:center;gap:10px;padding:14px 16px 6px}#gg-folha .c b{flex:1;min-width:0;font-size:17px}#gg-folha .c button{flex:none;width:44px;height:44px;border-radius:50%;border:1px solid var(--b2);background:var(--s2);color:var(--t1);font-size:18px;font-family:inherit;cursor:pointer}\
#gg-folha .r{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 16px calc(18px + env(safe-area-inset-bottom,0px))}\
@media(min-width:768px){#gg-folha{align-items:center}#gg-folha .f{border-radius:22px}}';
    (document.head || document.documentElement).appendChild(st);
  }
  window.gnGooglePainel = { html: html, _estado: function () { return S; }, _zerar: function () { S = novo(); } };
})();
