/* Caixa › Fechar › COVER DA BANDA (pedido do dono, 28/12/2026).
   "Passar para o caixa a informação da quantidade de cover [...] fazer a multiplicação e jogar certinho para bandas."
   O Caixa já não fechava sem o cover (trioPendenteNoFechamento), mas mandava lançar no Check-list, onde o cargo caixa
   não entra. Aqui é o MESMO registro (gn_trios_agenda), nada é copiado: Bandas, Check-list e Painel leem dele.

   - Aparece em dia com banda na agenda. "Tocou" pede só a quantidade; "Não veio" pede motivo + gerente ou sub.
   - Cover só depois do início do show, como no Check-list. O fechamento só cobra show que já terminou.
   - Um número por dia, mesmo com duas bandas: vai na primeira que tocou e zera as outras (soma igual à do Check-list).
   - Só mostra "salvo" quando o banco devolveu a linha. Sem fila: é a resposta que libera o fechamento.
   - Antes de gravar, relê o banco: outra pessoa lançou no meio-tempo = pergunta.
   - Quantidade fora do normal da loja só pergunta (foraDoNormal, pura).
   - É só registro: não entra na soma do caixa. Maglia fora.
   Teste: tests/e2e/e2e_caixa_cover.js. */
(function () {
  'use strict';
  if (window.gnCaixaCover) return;
  var VALOR = window.GN_COVER_VALOR || 7;
  // rows = null enquanto não leu; esc = {id: 'tocou' | 'nao'} escolhido na tela; qtd/motivo/nome = o que está digitado.
  var C = vazio('');
  function vazio(chave) { return { chave: chave, rows: null, erro: false, lendo: false, em: 0, hist: null, esc: {}, corrigir: false, qtd: null, motivo: {}, nome: {}, msg: '', ocupado: false }; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function agora() { return new Date(); }
  function hm(s) { return /^\d{1,2}:\d{2}/.test(String(s || '')) ? String(s).slice(0, 5) : ''; }
  function slug() { return S.fech && S.loja !== 'MAGLIA' && !S.modoConsulta && S.fech.data >= TRIO_CAIXA_DESDE ? _trioSlugDaLoja(S.loja) : null; }
  function chaveAtual() { var s = slug(); return s ? S.fech.id + '|' + s + '|' + S.fech.data : ''; }
  function fechado() { return !!(S.fech && S.fech.status === 'FECHADO'); }

  function inicio(r) { var h = hm(r.horario_inicio); if (!h) return null; var d = new Date(S.fech.data + 'T' + (h.length < 5 ? '0' + h : h) + ':00'); return isNaN(d) ? null : d; }
  function comecou(r) { var i = inicio(r); return !i || agora() >= i; }
  function total(rows) { return rows.reduce(function (s, r) { return s + (parseFloat(r.couver_qtd) || 0); }, 0); }
  function lancado(rows) { return rows.some(function (r) { return !r.banda_nao_veio && (r.couver_lancado_em || (parseFloat(r.couver_valor) || 0) > 0); }); }

  /* Só pergunta. hist = [{data, q}] dos 90 dias antes. Acima de 1,5× o maior dia, ou abaixo de 30% do normal do mesmo dia
     da semana (sábado e domingo são bem diferentes). Menos de 4 dias iguais = não compara. Zero sempre confirma. */
  function foraDoNormal(q, data, hist) {
    if (q === 0) return 'zero';
    var d = function (x) { return new Date(String(x).slice(0, 10) + 'T12:00:00').getDay(); };
    var v = (hist || []).filter(function (x) { return x.q > 0; });
    if (v.length >= 4 && q > 1.5 * Math.max.apply(null, v.map(function (x) { return x.q; }))) return 'alto';
    var ig = v.filter(function (x) { return d(x.data) === d(data); }).map(function (x) { return x.q; }).sort(function (a, b) { return a - b; });
    if (ig.length >= 4 && q < 0.3 * ig[Math.floor(ig.length / 2)]) return 'baixo';
    return '';
  }
  function perguntar(q) {
    var f = foraDoNormal(q, S.fech.data, C.hist); if (!f) return true;
    if (f === 'zero') return confirm('Nenhum cover vendido neste dia?\n\nOK = confirmar 0.\nCancelar = voltar e digitar.');
    var maior = Math.max.apply(null, C.hist.map(function (x) { return x.q; }));
    var m = 'Confira a quantidade: ' + q + ' covers.\n\n' + (f === 'alto' ? 'O maior dia da loja nos últimos 3 meses teve ' + maior + '.' : 'É bem menos do que a loja costuma ter neste dia da semana.');
    if (f === 'alto' && q % VALOR === 0) m += '\n\nVocê digitou o valor em reais? ' + money(q) + ' são ' + (q / VALOR) + ' covers.';
    return confirm(m + '\n\nOK = está certo, salvar.\nCancelar = voltar e corrigir.');
  }

  function caminho() { return 'gn_trios_agenda?loja=eq.' + encodeURIComponent(slug()) + '&data=eq.' + S.fech.data + '&select=*&order=horario_inicio.asc'; }
  async function carregar() {
    var k = chaveAtual(); if (!k) return;
    if (C.chave !== k) C = vazio(k);
    if (C.lendo || C.ocupado) return;
    var meu = C; meu.lendo = true;
    try {
      var rows = await sb(caminho());
      // Gravou enquanto lia, ou trocou de caixa: a resposta é velha.
      if (C !== meu || meu.ocupado) return;
      meu.rows = Array.isArray(rows) ? rows.filter(function (r) { return r && r.id; }) : []; meu.erro = false; meu.em = Date.now();
    } catch (e) { meu.erro = true; if (window.gnLogError) window.gnLogError('caixa:cover', e); }
    finally { meu.lendo = false; }
    if (C !== meu) return;
    redesenhar();
    if (meu.rows && meu.rows.length && !meu.hist) try {
      var de = _addDiasISO(S.fech.data, -90), h = await sb('gn_trios_agenda?loja=eq.' + encodeURIComponent(slug()) + '&data=gte.' + de + '&data=lt.' + S.fech.data + '&couver_qtd=gt.0&select=data,couver_qtd&order=data.asc');
      var dia = {}; (Array.isArray(h) ? h : []).forEach(function (x) { dia[x.data] = (dia[x.data] || 0) + (parseFloat(x.couver_qtd) || 0); });
      meu.hist = Object.keys(dia).map(function (x) { return { data: x, q: dia[x] }; });
    } catch (e) {}   // sem histórico, não compara
  }

  function escolha(r) { return C.esc[r.id] || (r.banda_nao_veio ? 'nao' : r.presenca_confirmada ? 'tocou' : ''); }
  function redesenhar() { desenhar(); try { renderPreFechamento(); } catch (e) {} }

  function htmlBanda(r) {
    var e = escolha(r), h1 = hm(r.horario_inicio), h2 = hm(r.horario_fim), id = esc(r.id);
    var h = '<div class="cv-tr">' + esc(r.artista || 'Banda') + '</div><div class="cv-su">' + S.fech.data.slice(8, 10) + '/' + S.fech.data.slice(5, 7) + (h1 ? ' · ' + h1 + (h2 ? ' às ' + h2 : '') : '') + '</div>';
    if (r.banda_nao_veio && !C.esc[r.id])
      return h + '<div class="cv-ok nv"><div><b>Não veio</b><div class="cv-su">' + esc(r.banda_nao_veio_motivo || '') + (r.banda_nao_veio_por ? ' · ' + esc(r.banda_nao_veio_por) : '') + '</div></div>' +
        (fechado() ? '' : '<button type="button" data-cv="volta" data-id="' + id + '">Corrigir</button>') + '</div>';
    if (fechado()) return h;
    if (!comecou(r) && !e) h += '<div class="cv-su" style="margin-top:8px">O show começa às ' + h1 + '. O cover é lançado depois do início.</div>';
    if (!(lancado(C.rows) && !C.corrigir && r.presenca_confirmada && !C.esc[r.id]))
      h += '<div class="cv-b"><button type="button" data-cv="tocou" data-id="' + id + '"' + (comecou(r) ? '' : ' disabled') + ' class="' + (e === 'tocou' ? 'on' : '') + '" aria-pressed="' + (e === 'tocou') + '">Tocou</button>' +
        '<button type="button" data-cv="nao" data-id="' + id + '" class="' + (e === 'nao' ? 'no' : '') + '" aria-pressed="' + (e === 'nao') + '">Não veio</button></div>';
    // "Não veio" mexe no cachê: grava com assinatura. Desfazer um "não veio" também.
    var volta = r.banda_nao_veio && C.esc[r.id] === 'tocou';
    if (C.esc[r.id] === 'nao' || volta)
      h += '<div class="cv-as">' + (volta ? '<div class="cv-su" style="margin-bottom:8px">Estava como "não veio". O gerente ou sub confirma que a banda tocou.</div>' :
          '<div class="form-group" style="margin-bottom:10px"><label>Motivo</label><input type="text" data-cvi="motivo" data-id="' + id + '" value="' + esc(C.motivo[r.id] != null ? C.motivo[r.id] : r.banda_nao_veio_motivo || '') + '" placeholder="Ex.: banda cancelou" autocomplete="off"></div>') +
        '<div class="form-row"><div class="form-group"><label>Gerente ou sub</label><input type="text" data-cvi="nome" data-id="' + id + '" value="' + esc(C.nome[r.id] || '') + '" placeholder="Usuário" autocomplete="off" autocapitalize="off"></div>' +
        '<div class="form-group"><label>Senha</label><input type="password" data-cvi="senha" data-id="' + id + '" placeholder="Senha" autocomplete="off"></div></div>' +
        '<button type="button" class="cv-ac' + (volta ? '' : ' no') + '" data-cv="' + (volta ? 'assinaTocou' : 'assinaNao') + '" data-id="' + id + '"' + (C.ocupado ? ' disabled' : '') + '>' + (volta ? 'Confirmar que tocou' : 'Confirmar que não veio') + '</button></div>';
    return h;
  }

  function htmlQtd() {
    var tocou = C.rows.filter(function (r) { return !r.banda_nao_veio && escolha(r) === 'tocou'; });
    if (!tocou.length || !tocou.some(comecou)) return '';
    var ja = lancado(C.rows), q = total(C.rows);
    // Segunda banda respondida depois do cover lançado: abre o campo pra conferir o total do dia.
    if (ja && !C.corrigir && !tocou.some(function (r) { return !r.presenca_confirmada; })) {
      var r0 = C.rows.filter(function (r) { return r.couver_lancado_em; })[0] || {}, em = r0.couver_lancado_em ? new Date(r0.couver_lancado_em) : null;
      var quem = [r0.couver_lancado_por, em && !isNaN(em) ? em.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''].filter(Boolean).join(' · ');
      return '<div class="cv-ok"><div><b>✓ ' + q + (q === 1 ? ' cover' : ' covers') + '</b><div class="cv-rs">' + money(C.rows.reduce(function (s, r) { return s + (parseFloat(r.couver_valor) || 0); }, 0)) + '</div>' + (quem ? '<div class="cv-su">' + esc(quem) + '</div>' : '') + '</div>' +
        (fechado() ? '' : '<button type="button" data-cv="corrigir">Corrigir</button>') + '</div><div class="cv-su" style="margin-top:8px">Só registro: não entra na soma do caixa.</div>';
    }
    if (fechado()) return '';
    var v = C.qtd != null ? C.qtd : (ja ? String(q) : '');
    return (C.rows.length > 1 ? '<div class="cv-su" style="margin-top:14px">Quantidade do dia inteiro, somando as bandas</div>' : '') +
      '<div class="cv-q"><input id="coverQtd" data-cvi="qtd" type="text" inputmode="numeric" maxlength="4" placeholder="0" aria-label="Quantidade de covers" value="' + esc(v) + '"><div><div class="cv-su">covers × ' + money(VALOR) + '</div><b id="coverTot">' + (v === '' ? '—' : money(v * VALOR)) + '</b></div></div>' +
      '<div class="cv-su" style="margin-top:8px">Ninguém pagou? Digite 0.</div><button type="button" class="cv-ac" data-cv="salvar"' + (C.ocupado ? ' disabled' : '') + '>' + (C.ocupado ? 'Salvando...' : 'Salvar cover') + '</button>';
  }

  var ultimo = '';
  function desenhar() {
    var sec = $('secCover'), box = $('coverBox'); if (!sec || !box) return;
    var k = chaveAtual();
    if (C.chave !== k) { C = vazio(k); ultimo = ''; if (k) carregar(); }
    if (!k || (C.rows && !C.rows.length) || (!C.rows && !C.erro)) { sec.style.display = 'none'; box.innerHTML = ultimo = ''; return; }
    sec.style.display = '';
    var h;
    if (!C.rows) h = '<div class="cv-su">Não consegui ler a agenda de bandas.</div><button type="button" class="cv-ac" data-cv="ler">Tentar de novo</button>';
    else h = C.rows.map(function (r) { return '<div class="cv-bd">' + htmlBanda(r) + '</div>'; }).join('') + htmlQtd() + '<div class="err-txt" id="coverMsg" role="alert">' + esc(C.msg) + '</div>';
    if (h === ultimo) return;
    // A leitura de 30 s redesenha tudo: quem está digitando não perde o campo nem o que escreveu.
    var a = document.activeElement, d = a && sec.contains(a) && a.dataset.cvi ? [a.dataset.cvi, a.dataset.id || '', a.selectionStart] : null;
    var senhas = {}; sec.querySelectorAll('[data-cvi=senha]').forEach(function (i) { senhas[i.dataset.id] = i.value; });
    ultimo = h; box.innerHTML = h;
    sec.querySelectorAll('[data-cvi=senha]').forEach(function (i) { i.value = senhas[i.dataset.id] || ''; });
    if (d) sec.querySelectorAll('[data-cvi]').forEach(function (i) { if (i.dataset.cvi === d[0] && (i.dataset.id || '') === d[1]) { i.focus(); try { i.setSelectionRange(d[2], d[2]); } catch (e) {} } });
  }

  function dizer(m) { C.msg = m; redesenhar(); }
  // PATCH que não devolve a linha não gravou.
  async function gravar(meu, id, body) {
    var u = await sb('gn_trios_agenda?id=eq.' + encodeURIComponent(id), { method: 'PATCH', prefer: 'return=representation', body: body });
    if (!u || !u[0]) throw new Error('não gravou');
    meu.rows = meu.rows.map(function (r) { return r.id === id ? Object.assign({}, r, body) : r; });
  }
  function auditar(loja, data, acao, detalhes) {
    sb('gn_chk_auditoria', { method: 'POST', prefer: 'return=minimal', body: { loja: loja, usuario: detalhes.por, acao: acao, detalhes: Object.assign({ data: data, origem: 'Caixa' }, detalhes) } }).catch(function () {});
  }
  async function travado(fn) {
    if (C.ocupado) return; var meu = C; meu.ocupado = true; meu.msg = ''; redesenhar();
    try { await fn(meu); }
    catch (e) { if (window.gnLogError) window.gnLogError('caixa:cover:gravar', e); meu.msg = 'Não salvou. Confira a internet e toque de novo.'; }
    finally { meu.ocupado = false; if (C === meu) redesenhar(); }
  }

  async function salvar() {
    var txt = String(C.qtd != null ? C.qtd : ($('coverQtd') || {}).value || '').trim();
    if (!/^\d{1,4}$/.test(txt)) { dizer('Digite a quantidade de covers (0 se ninguém pagou).'); return; }
    var q = parseInt(txt, 10);
    if (C.rows.some(function (r) { return !escolha(r) && comecou(r); })) { dizer('Responda se cada banda tocou ou não veio.'); return; }
    if (C.rows.some(function (r) { return C.esc[r.id] === 'nao' && !r.banda_nao_veio; })) { dizer('Confirme antes a banda que não veio.'); return; }
    if (!perguntar(q)) return;
    var loja = S.loja, data = S.fech.data;
    await travado(async function (meu) {
      var no = await sb(caminho()); no = Array.isArray(no) ? no : [];
      if (C !== meu) return;
      if (!no.length) { meu.rows = []; return; }
      var antes = lancado(meu.rows) ? total(meu.rows) : null, ja = lancado(no) ? total(no) : null;
      var mudou = ja !== null && ja !== antes && ja !== q;
      meu.rows = no;
      if (mudou && !confirm('Já tem ' + ja + ' covers lançados neste dia' + (no[0].couver_lancado_por ? ' por ' + no[0].couver_lancado_por : '') + '.\n\nOK = trocar por ' + q + '.\nCancelar = deixar ' + ja + '.')) { meu.corrigir = false; meu.qtd = null; return; }
      var em = new Date().toISOString(), por = (S.user && S.user.nome) || S.loja;
      var tocou = no.filter(function (r) { return !r.banda_nao_veio && escolha(r) === 'tocou'; });
      if (!tocou.length) { meu.msg = 'A banda está marcada como "não veio". Corrija antes de lançar o cover.'; return; }
      var pres = function (r) { return !r.presenca_confirmada && tocou.indexOf(r) >= 0 ? { presenca_confirmada: true, presenca_confirmada_por: por, presenca_confirmada_em: em, banda_nao_veio: false } : {}; };
      var p = tocou[0];
      await gravar(meu, p.id, Object.assign(pres(p), { couver_qtd: q, couver_valor: q * VALOR, couver_lancado_em: em, couver_lancado_por: por }));
      for (var i = 0; i < no.length; i++) if (no[i].id !== p.id) await gravar(meu, no[i].id, Object.assign(pres(no[i]), { couver_qtd: 0, couver_valor: 0, couver_lancado_em: em, couver_lancado_por: por }));
      meu.corrigir = false; meu.qtd = null; meu.esc = {}; meu.em = Date.now();
      auditar(loja, data, 'COVER_CAIXA', { por: por, qtd: q, valor: q * VALOR, antes: ja, artista: p.artista });
      toast('Cover salvo: ' + q + ' × ' + money(VALOR) + ' = ' + money(q * VALOR));
    });
  }

  async function assinar(id, nao) {
    var r = C.rows.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var campo = function (c) { var e = document.querySelector('#secCover [data-cvi=' + c + '][data-id="' + id + '"]'); return e ? e.value : ''; };
    var motivo = campo('motivo').trim(), nome = campo('nome').trim(), senha = campo('senha');
    if (nao && motivo.length < 4) { dizer('Escreva o motivo.'); return; }
    if (nao && total(C.rows) > 0 && !C.rows.some(function (x) { return x.id !== id && !x.banda_nao_veio; })) { dizer('Já tem ' + total(C.rows) + ' covers lançados neste dia. Se a banda não veio, corrija para 0 antes.'); return; }
    var loja = S.loja, data = S.fech.data;
    await travado(async function (meu) {
      var a = await _verificarAssinatura(nome, senha, 'gn-caixa:banda');
      if (a.erro) { meu.msg = a.erro; return; }
      var em = new Date().toISOString();
      // Os mesmos campos que o Check-list grava.
      await gravar(meu, id, nao ? { banda_nao_veio: true, banda_nao_veio_motivo: motivo, banda_nao_veio_por: a.u.nome, banda_nao_veio_em: em, presenca_confirmada: false }
        : { banda_nao_veio: false, presenca_confirmada: true, presenca_confirmada_por: a.u.nome, presenca_confirmada_em: em });
      delete meu.esc[id]; delete meu.motivo[id]; delete meu.nome[id];
      if (!nao) meu.corrigir = !lancado(meu.rows) || total(meu.rows) === 0;
      auditar(loja, data, nao ? 'BANDA_NAO_VEIO' : 'CONFIRMAR_PRESENCA_BANDA', { por: a.u.nome, artista: r.artista, motivo: nao ? motivo : 'desfez o "não veio"' });
      toast(nao ? 'Registrado: a banda não veio' : 'Registrado: a banda tocou');
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#secCover [data-cv]'); if (!b || b.disabled) return;
    var a = b.dataset.cv, id = b.dataset.id;
    if (a === 'ler') { carregar(); return; }
    if (a === 'salvar') { salvar(); return; }
    if (a === 'assinaNao' || a === 'assinaTocou') { assinar(id, a === 'assinaNao'); return; }
    C.msg = '';
    if (a === 'corrigir') C.corrigir = true;
    if (a === 'volta') C.esc[id] = 'tocou';
    if (a === 'tocou' || a === 'nao') C.esc[id] = a;
    redesenhar();
    var q = $('coverQtd'); if (q && (a === 'tocou' || a === 'corrigir')) q.focus();
  });
  document.addEventListener('input', function (e) {
    var i = e.target; if (!i.dataset || !i.dataset.cvi || !i.closest('#secCover')) return;
    if (i.dataset.cvi === 'qtd') {
      var v = i.value.replace(/\D/g, ''); if (v !== i.value) i.value = v;
      C.qtd = v; var t = $('coverTot'); if (t) t.textContent = v === '' ? '—' : money(v * VALOR);
    } else if (i.dataset.cvi !== 'senha') C[i.dataset.cvi][i.dataset.id] = i.value;
  });

  // Linha do Pré-fechamento: só quando o show já terminou (é quando o fechamento cobra) ou já foi respondido.
  function estado() {
    if (!chaveAtual() || C.chave !== chaveAtual() || !C.rows || !C.rows.length) return null;
    var p = trioPendencias(C.rows, S.fech.data, agora());
    if (p.semPresenca.length) return { ok: false, txt: 'Cover da banda: falta responder' };
    if (p.faltaCover) return { ok: false, txt: 'Cover da banda: falta a quantidade' };
    if (lancado(C.rows)) return { ok: true, txt: 'Cover da banda lançado (' + total(C.rows) + ')' };
    if (C.rows.every(function (r) { return r.banda_nao_veio; })) return { ok: true, txt: 'Cover da banda: banda não veio' };
    return null;
  }
  // Chamada pelo fecharCaixa quando ele barra pelo trio: relê e leva até o bloco.
  async function ir() {
    if (typeof irPara === 'function' && $('pane-fechar').classList.contains('hidden')) irPara('fechar');
    await carregar();
    var s = $('secCover'); if (s && s.style.display !== 'none') s.scrollIntoView({ block: 'center' });
  }

  var st = document.createElement('style');
  st.textContent = '#secCover .cv-bd+.cv-bd{border-top:1px solid var(--linha);margin-top:14px;padding-top:14px}#secCover .cv-tr{font-size:16px;font-weight:800;overflow-wrap:anywhere}#secCover .cv-su{font-size:12.5px;color:var(--mut);margin-top:2px;line-height:1.4}' +
    '#secCover .cv-b{display:flex;gap:10px;margin-top:12px}#secCover button{font-family:inherit;cursor:pointer;color:var(--txt)}#secCover .cv-b button{flex:1;min-width:0;min-height:50px;border-radius:25px;border:1px solid var(--linha);background:var(--graf3);font-size:15px;font-weight:800;box-shadow:0 3px 0 rgba(0,0,0,.3)}' +
    '#secCover .cv-b button:active,#secCover .cv-ac:active{transform:translateY(3px);box-shadow:none}#secCover button:disabled{opacity:.5;cursor:default}#secCover .cv-b .on{background:#15803d;border-color:#15803d;color:#fff}#secCover .cv-b .no,#secCover .cv-ac.no{background:#b91c1c;border-color:#b91c1c;color:#fff}' +
    '#secCover .cv-q{display:flex;align-items:center;gap:12px;margin-top:14px}#secCover .cv-q input{width:108px;height:58px;flex:none;font-size:26px;font-weight:800;text-align:center;border-radius:12px;border:1px solid var(--linha);background:var(--graf3);color:var(--txt);font-family:inherit}#secCover .cv-q>div{flex:1;min-width:0}#secCover .cv-q b{font-size:22px;overflow-wrap:anywhere}' +
    '#secCover .cv-ac{width:100%;min-height:50px;margin-top:14px;border:0;border-radius:25px;background:#c2410c;color:#fff;font-size:15px;font-weight:800;box-shadow:0 3px 0 rgba(0,0,0,.3)}#secCover .cv-as{margin-top:14px}' +
    '#secCover .cv-ok{background:rgba(22,163,74,.12);border:1px solid var(--ok);border-radius:12px;padding:12px 14px;margin-top:10px;display:flex;gap:10px;align-items:center}#secCover .cv-ok.nv{background:rgba(185,28,28,.08);border-color:#b91c1c}#secCover .cv-ok>div{flex:1;min-width:0}#secCover .cv-ok b{font-size:16px}#secCover .cv-rs{font-size:15px;font-weight:800;margin-top:2px}#secCover .cv-ok button{flex:none;min-height:42px;border:1px solid var(--linha);background:transparent;border-radius:21px;padding:0 15px;font-size:13px;font-weight:700}';
  document.head.appendChild(st);

  window.gnCaixaCover = { desenhar: desenhar, carregar: carregar, estado: estado, ir: ir, naoSalvo: function () { return C.chave === chaveAtual() && C.qtd != null && C.qtd !== '' && !fechado(); }, foraDoNormal: foraDoNormal,
    // Ao abrir a aba Fechar, relê se a leitura tem mais de 20 s (o gerente pode ter lançado pelo Check-list).
    abriu: function () { if (C.chave === chaveAtual() && C.chave && !C.lendo && Date.now() - C.em > 20000) carregar(); } };
})();
