/* ── "Comprei por fora" (Lojas › Entrega, pedido do dono em 28/12/2026) ───────────────────────
   A loja comprou no atacado porque faltou: lança uma vez e vale para o estoque (Entrega) e para a nota (Notas).
   Antes só dava para lançar em Notas, e o estoque mostrava sobra (Nova América, 64 caixas de Coca).
   - Assina gerente ou sub, com nome e senha (conferidos no banco: gn_compra_fora_lancar). Vale no celular de qualquer um.
   - Sem nota pode, com o motivo escrito. Com nota, a foto é obrigatória ("Não consigo tirar a foto" pede o motivo).
   - O preço é o da unidade do Catálogo (caixa, quilo…), como está na nota. O app faz a conta.
   - O id nasce no aparelho: se a internet cair depois de o banco gravar, tocar de novo não dobra. O rascunho fica
     no aparelho (gn_cf_rasc_<slug>), sem senha e sem foto.
   - Notas é gravada pela função _compraForaNotas (gn-lojas.html), com porFora = id da compra.
   Painel › Atenção (🛒): cada compra dos últimos 7 dias, com o motivo e quanto custou a mais. Só mestre remove.
   Teste: tests/e2e/e2e_compra_por_fora.js e tests/sql/compra_por_fora_teste.sql. */
(function () {
  'use strict';
  if (window.gnCompraFora) return;
  var REGRA = { fora: ['maglia'], diasAtras: 20, acima: 10 };
  var MOTIVOS = ['Faltou na semana', 'Fornecedor não entregou', 'Movimento acima do normal', 'Outro'];
  var SEM_FOTO = ['Câmera do celular não funciona', 'Nota rasgada ou apagada', 'Outro motivo'];
  var UND = { CX: ['caixa', 'caixas', 'a'], BB: ['barril', 'barris', 'o'], PCT: ['pacote', 'pacotes', 'o'], PT: ['pote', 'potes', 'o'], FD: ['fardo', 'fardos', 'o'], SC: ['saco', 'sacos', 'o'], RL: ['rolo', 'rolos', 'o'], KG: ['quilo', 'quilos', 'o'], UND: ['unidade', 'unidades', 'a'] };
  var ID = 'modalCompraFora', S = null, cat = null, catRegiao = null;

  function el(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function R(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function N(v) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 }); }
  function dm(i) { i = String(i || ''); return i.slice(8, 10) + '/' + i.slice(5, 7); }
  function diaBR(ts) { return new Date(ts - 3 * 36e5).toISOString().slice(0, 10); }
  function cab() { return { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' }; }
  function chave(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); }
  function und(u) { return UND[u] || [String(u || 'unidade').toLowerCase(), String(u || 'unidades').toLowerCase(), 'a']; }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.from(b, function (x) { return (x + 256).toString(16).slice(1); }).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  }

  // ── Regras (puras) ────────────────────────────────────────────────────────────────────
  // "1.234,50", "46,90", "46.90" → número. "1.500" não dá para saber (mil e quinhentos ou um e meio): NaN, a tela pede para conferir.
  function num(t) {
    t = String(t == null ? '' : t).replace(/[R$\s]/g, '');
    if (/^\d{1,3}(\.\d{3})+,\d{1,3}$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
    if (/^\d+(,\d{1,3})?$/.test(t)) return Number(t.replace(',', '.'));
    if (/^\d+\.\d{1,2}$/.test(t)) return Number(t);
    return NaN;
  }
  // Número de nota que ninguém tem: curto, repetido (3333) ou em sequência (123456).
  function notaRuim(t) {
    var d = String(t || '').replace(/\D/g, ''), s = d.replace(/^0+/, '');
    return s.length < 3 || /^(\d)\1+$/.test(s) || '12345678901234567890'.indexOf(s) >= 0;
  }
  function totalDe(itens) { return itens.reduce(function (s, x) { return s + Math.round((num(x.q) * num(x.v) || 0) * 100) / 100; }, 0); }
  // Chegou no dia da contagem (segunda; Guarulhos, terça): se ainda não tinham contado, a mercadoria já está na contagem e é
  // entrada da semana que fechou, então vale a véspera (mesma regra da Entrega). Senão, contaria duas vezes.
  function diaDeContar(dia, slug) { return !!dia && new Date(dia + 'T12:00:00Z').getUTCDay() === (slug === 'guarulhos' ? 2 : 1); }
  function chegada(dia, slug, antes) { return antes && diaDeContar(dia, slug) ? diaBR(Date.parse(dia + 'T12:00:00Z') - 864e5) : dia; }
  // O que falta, na ordem da tela: { campo, texto } ou null.
  function falta(s) {
    if (!s.itens.length) return { campo: 'cf-busca', texto: 'Procure e escolha o item que você comprou.' };
    for (var i = 0; i < s.itens.length; i++) {
      var x = s.itens[i], u = und(x.c.und);
      if (x.pend && !x.outra) return { campo: 'cf-it-' + i, texto: 'Responda se ' + x.c.produto + ' é a entrega que já estava esperando.' };
      if (!(num(x.q) > 0)) return { campo: 'cf-q-' + i, texto: 'Confira a quantidade de ' + x.c.produto + ', em ' + u[1] + '.' };
      if (!(num(x.v) > 0)) return { campo: 'cf-v-' + i, texto: 'Confira o preço d' + u[2] + ' ' + u[0] + ' de ' + x.c.produto + '. Exemplo: 46,90.' };
    }
    if (String(s.onde).trim().length < 2) return { campo: 'cf-onde', texto: 'Escreva onde comprou.' };
    if (!s.dia || s.dia > s.hoje || s.dia < s.minimo) return { campo: 'cf-dia', texto: 'Confira o dia em que chegou.' };
    if (diaDeContar(s.dia, s.slug) && s.antes === null) return { campo: 'cf-antes', texto: 'Responda se já tinham contado o estoque quando chegou.' };
    if (s.sem) { if (String(s.semMotivo).trim().length < 5) return { campo: 'cf-semmot', texto: 'Escreva por que não tem nota.' }; }
    else {
      if (notaRuim(s.nf)) return { campo: 'cf-nf', texto: 'Digite o número que está na nota, ou marque Sem nota.' };
      if (s.pedeFoto && !s.foto && !s.semFoto) return { campo: 'cf-foto', texto: s.semFoto === '' ? 'Escolha por que não dá para tirar a foto.' : 'Falta a foto da nota.' };
    }
    if (!s.motivo) return { campo: 'cf-mot', texto: 'Escolha por que comprou por fora.' };
    if (s.motivo === 'Outro' && String(s.outro).trim().length < 4) return { campo: 'cf-outro', texto: 'Escreva o motivo.' };
    return null;
  }

  // ── Lojas: a tela ─────────────────────────────────────────────────────────────────────
  function podeVer(slug) { return !!slug && REGRA.fora.indexOf(slug) < 0; }
  function botaoHtml(slug) {
    if (!podeVer(slug)) return '';
    var r = ler(slug);
    return '<button type="button" id="cf-abrir" onclick="_compraForaAbrir()" style="display:block;width:100%;min-height:48px;margin:10px 0;border-radius:12px;border:2px solid #EA580C;background:var(--s2);color:var(--t1);font-weight:800;font-size:14.5px">🛒 '
      + (r ? 'Terminar a compra por fora' : 'Comprei por fora') + '</button>';
  }
  function ler(slug) {
    try { var r = JSON.parse(localStorage.getItem('gn_cf_rasc_' + slug)); return r && r.itens && Date.now() - r.ts < 3 * 864e5 ? r : null; } catch (e) { return null; }
  }
  function apagar(slug) { try { localStorage.removeItem('gn_cf_rasc_' + slug); } catch (e) {} }
  function guardar() {
    if (!S || S.passo === 3) return;
    try {
      localStorage.setItem('gn_cf_rasc_' + S.slug, JSON.stringify({ id: S.id, ts: S.ts, itens: S.itens.map(function (x) { return { c: x.c, q: x.q, v: x.v, outra: x.outra }; }), onde: S.onde, dia: S.dia, antes: S.antes, nf: S.nf, sem: S.sem, semMotivo: S.semMotivo, motivo: S.motivo, outro: S.outro }));
    } catch (e) {}
  }
  function catalogo(regiao) {
    if (cat && catRegiao === regiao) return Promise.resolve(cat);
    return fetch(window.GN_SB_URL + '/rest/v1/gn_catalogo?regiao=eq.' + regiao + '&ativo=is.true&select=id,item_id,origem_item_id,produto,und,und_por_caixa,custo&order=produto,id&limit=1000', { headers: cab() })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (l) { cat = l; catRegiao = regiao; return l; });
  }
  // o: { loja, slug, regiao, nome, pendentes: [{catalogo_id, qtd, forn}], absurdo(item, q, total), notas(dados), irPara(forn) }
  function abrir(o) {
    if (!podeVer(o.slug)) return;
    fechar();
    var hoje = diaBR(Date.now()), r = ler(o.slug);
    S = { o: o, slug: o.slug, id: uuid(), ts: Date.now(), passo: 1, itens: [], onde: '', antes: null, dia: hoje, hoje: hoje, minimo: diaBR(Date.now() - REGRA.diasAtras * 864e5), nf: '', sem: false, semMotivo: '', foto: null, url: null, semFoto: null, motivo: '', outro: '', erro: '', busca: '', pedeFoto: !!(window.gnNotaFoto && gnNotaFoto.encolher), nome: o.nome || '' };
    if (r) { ['id', 'ts', 'onde', 'dia', 'antes', 'nf', 'sem', 'semMotivo', 'motivo', 'outro'].forEach(function (k) { if (r[k] !== undefined) S[k] = r[k]; }); r.itens.forEach(function (x) { por(x.c, x); }); S.voltou = S.itens.length > 0; }
    var m = document.createElement('div'); m.id = ID; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Comprei por fora');
    m.style.cssText = 'position:fixed;inset:0;z-index:9995;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center';
    m.innerHTML = '<style>#' + ID + ' .cx{background:var(--s1);color:var(--t1);border-radius:20px 20px 0 0;width:100%;max-width:520px;height:94vh;height:94dvh;display:flex;flex-direction:column}'
      + '#' + ID + ' .corpo{flex:1;overflow-y:auto;padding:4px 16px 16px}#' + ID + ' .pe{padding:10px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid rgba(128,128,128,.25)}'
      + '#' + ID + ' label,#' + ID + ' .lb{display:block;font-size:14px;font-weight:800;margin:16px 0 6px}'
      + '#' + ID + ' input,#' + ID + ' select{width:100%;box-sizing:border-box;min-height:46px;border-radius:11px;border:1px solid rgba(128,128,128,.45);background:var(--s2);color:var(--t1);padding:9px 11px;font-size:16px}'
      + '#' + ID + ' button{min-height:46px;border-radius:11px;border:1px solid rgba(128,128,128,.45);background:var(--s2);color:var(--t1);font-size:14px;font-weight:700;padding:8px 13px;font-family:inherit}'
      + '#' + ID + ' button.pri{background:#C2410C;border-color:#C2410C;color:#fff;font-weight:800;font-size:15.5px;width:100%}#' + ID + ' button.on{background:#C2410C;border-color:#C2410C;color:#fff}#' + ID + ' button:disabled{opacity:.6}'
      + '#' + ID + ' .ops{display:flex;flex-wrap:wrap;gap:8px}#' + ID + ' .c{background:var(--s2);border:1px solid rgba(128,128,128,.25);border-radius:14px;padding:12px;margin:10px 0}'
      + '#' + ID + ' .dois{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}#' + ID + ' .d{font-size:13px;color:var(--t2);line-height:1.45}#' + ID + ' .av{background:#FEF3C7;color:#78350F;border-radius:11px;padding:10px 12px;font-size:13.5px;line-height:1.45;margin-top:10px}'
      + '#' + ID + ' .av button{background:#fff;color:#78350F;border-color:#D9A441}#' + ID + ' .ln{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(128,128,128,.2);font-size:14px}#' + ID + ' .ln b{text-align:right;overflow-wrap:anywhere}</style>'
      + '<div class="cx"><div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px 6px"><b style="font-size:18px" id="cf-tit"></b><button type="button" data-cf="fechar" aria-label="Fechar" style="border:none;background:none;font-size:20px;padding:0 6px">✕</button></div><div class="corpo"></div><div class="pe"></div></div>';
    m.addEventListener('click', clique); m.addEventListener('input', digitou); m.addEventListener('change', mudou);
    document.body.appendChild(m); desenhar();
    var eu = S;
    catalogo(o.regiao).then(function () { if (S === eu) lista(); }, function () { if (S === eu) { S.semCat = true; lista(); } });
  }
  function fechar() { var m = el(ID); if (m) m.remove(); if (S) { guardar(); if (!S.itens.length && S.passo !== 3) apagar(S.slug); if (S.url) URL.revokeObjectURL(S.url); } S = null; if (window._compraForaBotao) window._compraForaBotao(); }
  function por(c, x) {
    var pend = (S.o.pendentes || []).filter(function (p) { return p.catalogo_id === c.id; });
    S.itens.push({ c: c, q: x ? x.q : '', v: x ? x.v : '', outra: !!(x && x.outra), pend: pend.length ? { qtd: pend.reduce(function (s, p) { return s + (Number(p.qtd) || 0); }, 0), forn: pend[0].forn } : null });
  }
  function contaHtml(x) {
    var q = num(x.q), v = num(x.v), u = und(x.c.und), ref = Number(x.c.custo) || 0, h = '';
    if (q > 0 && v > 0) h += '<div class="d" style="margin-top:8px">Total deste item: <b style="color:var(--t1);font-size:15px">' + R(q * v) + '</b>' + (/^(CX|BB)$/.test(x.c.und) && x.c.und === 'CX' && Number(x.c.und_por_caixa) > 1 ? ' · ' + N(q * x.c.und_por_caixa) + ' unidades' : '') + (ref ? '<br>Preço normal d' + u[2] + ' ' + u[0] + ': ' + R(ref) : '') + '</div>';
    if (v > 0 && ref) {
      var p = Math.round((v / ref - 1) * 100);
      if (p >= REGRA.acima) h += '<div class="av">' + p + '% mais caro que o normal. Confira se é o preço d' + u[2] + ' ' + u[0] + '.</div>';
      else if (p <= -40) h += '<div class="av">Bem mais barato que o normal. Confira se é o preço d' + u[2] + ' ' + u[0] + ' inteir' + u[2] + '.</div>';
    }
    return h;
  }
  function itemHtml(x, i) {
    var u = und(x.c.und), h = '<div class="c" id="cf-it-' + i + '"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><b style="font-size:15px;line-height:1.3">' + esc(x.c.produto) + '</b><button type="button" data-cf="tirar" data-i="' + i + '" aria-label="Tirar ' + esc(x.c.produto) + '" style="min-height:44px;min-width:44px;margin:-10px -10px 0 0;border:none;background:none;color:var(--t2);padding:0">✕</button></div>';
    if (x.pend && !x.outra) return h + '<div class="av"><b>Já tem ' + N(x.pend.qtd) + ' ' + u[x.pend.qtd === 1 ? 0 : 1] + ' deste item esperando na Entrega.</b> É essa mercadoria?<div class="dois" style="margin-top:9px"><button type="button" data-cf="eessa" data-i="' + i + '">Sim, confirmar lá</button><button type="button" data-cf="outra" data-i="' + i + '">Não, é outra</button></div></div></div>';
    return h + '<div class="dois"><div><label for="cf-q-' + i + '" style="margin-top:6px">Quant' + (u[2] === 'a' ? 'as ' : 'os ') + u[1] + '</label><input id="cf-q-' + i + '" data-i="' + i + '" data-k="q" inputmode="decimal" autocomplete="off" value="' + esc(x.q) + '"></div>'
      + '<div><label for="cf-v-' + i + '" style="margin-top:6px">Preço d' + u[2] + ' ' + u[0] + '</label><input id="cf-v-' + i + '" data-i="' + i + '" data-k="v" inputmode="decimal" autocomplete="off" placeholder="R$" value="' + esc(x.v) + '"></div></div>'
      + (x.c.und === 'CX' && Number(x.c.und_por_caixa) > 1 ? '<div class="d" style="margin-top:6px">1 caixa = ' + N(x.c.und_por_caixa) + ' unidades. O preço é o da caixa, como está na nota.</div>' : '') + '<div id="cf-ct-' + i + '">' + contaHtml(x) + '</div></div>';
  }
  function antesHtml() {
    if (!diaDeContar(S.dia, S.slug)) return '';
    var b = function (v, t) { return '<button type="button" data-cf="antes" data-v="' + v + '" aria-pressed="' + (S.antes === !!v) + '" class="' + (S.antes === !!v ? 'on' : '') + '">' + t + '</button>'; };
    return '<span class="lb">Quando chegou, já tinham contado o estoque?</span><div class="ops">' + b(1, 'Ainda não') + b(0, 'Já tinham contado') + '</div>';
  }
  function fotoHtml() {
    if (!S.pedeFoto || S.sem) return '';
    if (S.semFoto !== null) return '<label for="cf-semfoto">Por que não dá para tirar a foto?</label><select id="cf-semfoto"><option value="">Escolha o motivo</option>' + SEM_FOTO.map(function (m) { return '<option' + (m === S.semFoto ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select><button type="button" data-cf="voltafoto" style="border:none;background:none;text-decoration:underline;padding:0;color:var(--t2)">Tirar a foto mesmo assim</button>';
    if (S.foto) return '<div style="display:flex;gap:12px;align-items:center;margin-top:12px;border:1.5px solid #15803D;border-radius:13px;padding:10px"><img src="' + S.url + '" alt="Foto da nota" style="width:64px;height:80px;object-fit:cover;border-radius:8px"><div><b>✓ Foto da nota</b><br><button type="button" data-cf="foto" style="margin-top:6px">Tirar outra</button></div></div>';
    return '<button type="button" data-cf="foto" style="width:100%;margin-top:12px;border:2px dashed #EA580C;font-size:15px;min-height:56px">📷 Tirar foto da nota</button><button type="button" data-cf="semfoto" style="display:block;margin:0 auto;border:none;background:none;text-decoration:underline;color:var(--t2);font-size:13px">Não consigo tirar a foto</button>';
  }
  function desenhar() {
    var m = el(ID); if (!m || !S) return;
    var c = m.querySelector('.corpo'), pe = m.querySelector('.pe'), y = c.scrollTop, h;
    el('cf-tit').textContent = ['', '🛒 Comprei por fora', 'Confira antes de gravar', '✓ Compra lançada'][S.passo];
    if (S.passo === 1) {
      h = (S.voltou ? '<div class="av">Esta compra tinha ficado sem terminar.' + (S.sem ? '' : ' Se já tinha foto, tire de novo.') + ' <button type="button" data-cf="zerar" style="margin-top:8px;display:block">Começar do zero</button></div>' : '')
        + '<div class="d">Só para o que não veio do pedido. Quem grava é o gerente ou o sub, com a senha.</div><div id="cf-itens">' + S.itens.map(itemHtml).join('') + '</div>'
        + '<label for="cf-busca">' + (S.itens.length ? 'Comprou outro item?' : 'O que você comprou?') + '</label><input id="cf-busca" autocomplete="off" placeholder="Digite o nome do item" value="' + esc(S.busca) + '"><div id="cf-lista"></div>'
        + '<div class="dois"><div><label for="cf-onde">Onde comprou</label><input id="cf-onde" data-s="onde" maxlength="60" autocomplete="off" placeholder="Nome do lugar" value="' + esc(S.onde) + '"></div><div><label for="cf-dia">Dia em que chegou</label><input id="cf-dia" data-s="dia" type="date" min="' + S.minimo + '" max="' + S.hoje + '" value="' + esc(S.dia) + '"></div></div>'
        + '<div id="cf-antes">' + antesHtml() + '</div><label for="cf-nf">Número da nota</label><div style="display:flex;gap:8px"><input id="cf-nf" data-s="nf" inputmode="numeric" autocomplete="off" placeholder="Como está na nota" value="' + (S.sem ? '' : esc(S.nf)) + '"' + (S.sem ? ' disabled' : '') + ' style="flex:1;min-width:0"><button type="button" data-cf="sem" aria-pressed="' + S.sem + '" class="' + (S.sem ? 'on' : '') + '" style="white-space:nowrap">Sem nota</button></div>'
        + (S.sem ? '<label for="cf-semmot">Por que não tem nota?</label><input id="cf-semmot" data-s="semMotivo" maxlength="160" autocomplete="off" value="' + esc(S.semMotivo) + '"><div class="d" style="margin-top:6px">Compra sem nota aparece em destaque para a diretoria.</div>' : '')
        + '<div id="cf-foto">' + fotoHtml() + '</div><input id="cf-arq" type="file" accept="image/*" capture="environment" style="display:none">'
        + '<span class="lb" id="cf-mot">Por que comprou por fora?</span><div class="ops">' + MOTIVOS.map(function (x) { return '<button type="button" data-cf="motivo" data-m="' + x + '" aria-pressed="' + (S.motivo === x) + '" class="' + (S.motivo === x ? 'on' : '') + '">' + x + '</button>'; }).join('') + '</div>'
        + (S.motivo === 'Outro' ? '<label for="cf-outro">Qual motivo?</label><input id="cf-outro" data-s="outro" maxlength="100" autocomplete="off" value="' + esc(S.outro) + '">' : '');
      pe.innerHTML = '<div id="cf-erro" role="alert"></div><div id="cf-tot" class="d" style="margin-bottom:8px"></div><button type="button" class="pri" data-cf="conferir">Conferir</button>';
    } else if (S.passo === 2) {
      h = '<div class="c" style="padding:2px 12px">' + S.itens.map(function (x) { var u = und(x.c.und), q = num(x.q); return '<div class="ln"><span>' + esc(x.c.produto) + '<br><span class="d">' + N(q) + ' ' + u[q === 1 ? 0 : 1] + ' × ' + R(num(x.v)) + '</span></span><b>' + R(q * num(x.v)) + '</b></div>'; }).join('')
        + '<div class="ln" style="font-size:17px"><span>Total</span><b>' + R(totalDe(S.itens)) + '</b></div>'
        + [['Onde', S.onde.trim()], ['Chegou', dm(S.dia)], ['Nota', S.sem ? 'Sem nota: ' + S.semMotivo.trim() : S.nf.trim()], ['Motivo', S.motivo === 'Outro' ? S.outro.trim() : S.motivo]].map(function (l) { return '<div class="ln"><span>' + l[0] + '</span><b>' + esc(l[1]) + '</b></div>'; }).join('') + '</div>'
        + '<span class="lb">Gerente ou sub assina</span><input id="cf-nome" autocomplete="off" placeholder="Nome de usuário" aria-label="Nome de usuário" value="' + esc(S.nome) + '"><input id="cf-senha" type="password" autocomplete="new-password" placeholder="Senha" aria-label="Senha" style="margin-top:8px">'
        + '<div class="d" style="margin-top:10px">O dinheiro que saiu do caixa continua sendo lançado no Caixa, em Saídas.</div>';
      pe.innerHTML = '<div id="cf-erro" role="alert"></div><button type="button" class="pri" data-cf="gravar">Está certo, gravar</button><button type="button" data-cf="corrigir" style="width:100%;margin-top:8px">Voltar e corrigir</button>';
    } else {
      h = '<div class="c"><b>Estoque</b><div class="d">' + S.itens.map(function (x) { var q = num(x.q); return N(q) + ' ' + und(x.c.und)[q === 1 ? 0 : 1] + ' de ' + esc(x.c.produto); }).join('<br>') + '</div></div><div class="c"><b>Notas</b><div class="d">'
        + (S.sem ? 'Entrou como compra sem nota. Não gera cobrança.' : 'A nota ' + esc(S.nf.trim()) + ' já ficou lançada. Não precisa lançar de novo.') + '</div></div><div class="c"><b>Diretoria</b><div class="d">A compra aparece no Painel, com o motivo. Assinou: ' + esc(S.por || '') + '.</div></div>';
      pe.innerHTML = '<button type="button" class="pri" data-cf="fechar">Fechar</button><button type="button" data-cf="nova" style="width:100%;margin-top:8px">Lançar outra compra</button>';
    }
    c.innerHTML = h; c.scrollTop = S.rolar === 0 ? 0 : y; S.rolar = null; erro(S.erro); total(); lista();
  }
  function erro(t) { if (S) S.erro = t || ''; var e = el('cf-erro'); if (e) e.innerHTML = t ? '<div class="av" style="margin:0 0 10px">' + esc(t) + '</div>' : ''; }
  function total() { var e = el('cf-tot'); if (!e) return; var t = totalDe(S.itens); e.innerHTML = t > 0 ? 'Total da compra: <b style="font-size:17px;color:var(--t1)">' + R(t) + '</b>' : ''; }
  function lista() {
    var d = el('cf-lista'); if (!d) return;
    var p = chave(S.busca).split(/[^A-Z0-9]+/).filter(Boolean);
    if (S.semCat) { d.innerHTML = '<div class="av">Não deu para abrir a lista de itens. <button type="button" data-cf="recat" style="margin-top:8px;display:block">Tentar de novo</button></div>'; return; }
    if (p.join('').length < 2) { d.innerHTML = ''; return; }
    if (!cat || catRegiao !== S.o.regiao) { d.innerHTML = '<div class="d" style="margin-top:8px">Abrindo a lista…</div>'; return; }
    var a = cat.filter(function (c) { var n = chave(c.produto); return p.every(function (x) { return n.indexOf(x) >= 0; }) && !S.itens.some(function (y) { return y.c.id === c.id; }); });
    a.sort(function (x, y) { return (chave(y.produto).indexOf(p[0]) === 0) - (chave(x.produto).indexOf(p[0]) === 0) || x.produto.localeCompare(y.produto); });
    d.innerHTML = a.length ? a.slice(0, 8).map(function (c) { return '<button type="button" data-cf="por" data-id="' + c.id + '" style="display:block;width:100%;text-align:left;margin-top:6px">' + esc(c.produto) + ' <span class="d">· ' + und(c.und)[0] + '</span></button>'; }).join('') + (a.length > 8 ? '<div class="d" style="margin-top:6px">Mais ' + (a.length - 8) + '. Escreva mais um pedaço do nome.</div>' : '')
      : '<div class="d" style="margin-top:8px">Nenhum item com esse nome. Se é um item novo, peça para o Compras cadastrar.</div>';
  }
  function digitou(e) {
    var t = e.target; if (!S) return;
    if (t.id === 'cf-busca') { S.busca = t.value; return lista(); }
    if (t.dataset.k) { var x = S.itens[+t.dataset.i]; x[t.dataset.k] = t.value; el('cf-ct-' + t.dataset.i).innerHTML = contaHtml(x); total(); }
    else if (t.dataset.s) { S[t.dataset.s] = t.value; if (t.id === 'cf-dia') { S.antes = null; el('cf-antes').innerHTML = antesHtml(); } }
    else if (t.id === 'cf-nome') S.nome = t.value;
    else return;
    if (S.erro) erro(''); guardar();
  }
  function mudou(e) {
    var t = e.target; if (!S) return;
    if (t.id === 'cf-semfoto') { S.semFoto = t.value; if (S.erro) erro(''); return; }
    if (t.id !== 'cf-arq') return;
    var arq = t.files && t.files[0], eu = S; t.value = ''; if (!arq) return;
    gnNotaFoto.encolher(arq).then(function (b) {
      if (S !== eu) return; if (S.url) URL.revokeObjectURL(S.url);
      S.foto = b; S.url = URL.createObjectURL(b); S.semFoto = null; erro(''); el('cf-foto').innerHTML = fotoHtml();
    }, function () { if (S === eu) erro('Não deu para ler esta foto. Tire outra.'); });
  }
  function ir(campo) { var e = el(campo); if (e) { e.scrollIntoView({ block: 'center' }); if (e.focus && /^(INPUT|SELECT)$/.test(e.tagName)) e.focus(); } }
  function clique(e) {
    if (!S) return;
    var b = e.target.closest('[data-cf]'), a = b && b.dataset.cf, i = b && +b.dataset.i; if (!a || S.gravando) return;
    if (a === 'fechar') return fechar();
    if (a === 'nova' || a === 'zerar') { var o = S.o; S.itens = []; S.passo = 3; apagar(S.slug); fechar(); return abrir(o); }
    if (a === 'recat') { S.semCat = false; lista(); var eu = S; return void catalogo(S.o.regiao).then(function () { if (S === eu) lista(); }, function () { if (S === eu) { S.semCat = true; lista(); } }); }
    if (a === 'por') { var c = cat.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!c) return; por(c); S.busca = ''; erro(''); guardar(); desenhar(); return ir('cf-q-' + (S.itens.length - 1)) || ir('cf-it-' + (S.itens.length - 1)); }
    if (a === 'tirar') { S.itens.splice(i, 1); }
    else if (a === 'outra') { S.itens[i].outra = true; }
    else if (a === 'eessa') { var f = S.itens[i].pend.forn, ob = S.o; S.itens.splice(i, 1); fechar(); return ob.irPara && ob.irPara(f); }
    else if (a === 'sem') { S.sem = !S.sem; }
    else if (a === 'foto') return el('cf-arq').click();
    else if (a === 'semfoto') { S.semFoto = ''; }
    else if (a === 'voltafoto') { S.semFoto = null; }
    else if (a === 'antes') { S.antes = b.dataset.v === '1'; }
    else if (a === 'motivo') { S.motivo = b.dataset.m; }
    else if (a === 'corrigir') { S.passo = 1; S.rolar = 0; }
    else if (a === 'conferir') {
      var q = falta(S); if (q) { erro(q.texto); return ir(q.campo); }
      for (var k = 0; k < S.itens.length; k++) {
        var x = S.itens[k], r = S.o.absurdo ? S.o.absurdo(x.c, num(x.q), num(x.q) * num(x.v)) : null;
        if (r && !x.ok) { if (r.pode && confirm(r.texto)) { x.ok = true; continue; } erro(r.curto); return ir('cf-v-' + k); }
      }
      S.passo = 2; S.rolar = 0; guardar();
    } else if (a === 'gravar') return void gravar();
    S.erro = ''; guardar(); desenhar();
  }
  function gravar() {
    var eu = S, nome = el('cf-nome').value.trim(), senha = el('cf-senha').value;
    if (!nome || !senha) return erro('Digite o nome e a senha do gerente ou do sub.');
    if (S.o.mesmaLoja && !S.o.mesmaLoja()) return erro('A loja mudou. Feche e abra de novo.');
    S.gravando = true; erro('');
    var bt = el(ID).querySelector('[data-cf=gravar]'); bt.disabled = true; bt.textContent = 'Gravando…';
    var itens = S.itens.map(function (x) { return { catalogo_id: x.c.id, qtd: num(x.q), valor: Math.round(num(x.q) * num(x.v) * 100) / 100 }; });
    var nf = S.sem ? null : S.nf.trim(), motivo = S.motivo === 'Outro' ? S.outro.trim() : S.motivo, chegou = chegada(S.dia, S.slug, S.antes);
    var ab = window.AbortController ? new AbortController() : null, rel = setTimeout(function () { if (ab) ab.abort(); }, 25000);
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_compra_fora_lancar', { method: 'POST', headers: cab(), signal: ab ? ab.signal : undefined, body: JSON.stringify({ p_nome: nome, p_senha: senha, p_id: S.id, p_loja: S.o.loja, p_slug: S.slug, p_onde: S.onde.trim(), p_nota: nf, p_sem_nota: S.sem ? S.semMotivo.trim() : null, p_sem_foto: S.sem ? null : S.semFoto || null, p_motivo: motivo, p_chegou: chegou, p_itens: itens }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (r) {
        clearTimeout(rel);
        if (S !== eu) return;
        if (!r.ok || !r.j || !r.j.ok) { S.gravando = false; bt.disabled = false; bt.textContent = 'Está certo, gravar'; return erro((r.j && (r.j.erro || (r.status < 500 && r.j.message))) || 'O banco não respondeu. Tente de novo.'); }
        S.por = r.j.por; S.gravando = false;
        // Do banco em diante nada pode parecer que falhou: cada parte cuida do próprio erro.
        try { S.o.notas({ id: S.id, ts: S.ts, dia: chegou, nf: nf || 'S/N', onde: S.onde.trim().toUpperCase(), por: S.por, provs: r.j.provs || {}, itens: S.itens.map(function (x, k) { return { c: x.c, qtd: itens[k].qtd, valor: itens[k].valor }; }) }); }
        catch (e) { if (window.gnLogError) gnLogError('compraFora:notas', e); alert('A compra entrou no estoque, mas a nota não ficou lançada. Lance em Notas.'); }
        if (!S.sem && S.pedeFoto) gnNotaFoto.avulsa({ id: S.id, loja: S.slug, forn: S.onde.trim().toUpperCase(), numero: nf, valor: totalDe(S.itens), motivo: S.foto ? '' : S.semFoto, foto: S.foto || null });
        apagar(S.slug); S.passo = 3; S.rolar = 0; S.erro = ''; desenhar();
      }).catch(function () {
        clearTimeout(rel); if (S !== eu) return; S.gravando = false; bt.disabled = false; bt.textContent = 'Está certo, gravar';
        erro('Sem internet agora. Nada se perdeu: toque em gravar de novo quando voltar, não entra duas vezes.');
      });
  }

  // ── Painel de Gestão ──────────────────────────────────────────────────────────────────
  // → { slug: { n, total, amais, semNota, semFoto, l: [...] } }
  function resumo(rows) {
    var o = {};
    (rows || []).forEach(function (r) {
      if (REGRA.fora.indexOf(r.loja_slug) >= 0) return;
      var k = o[r.loja_slug] = o[r.loja_slug] || { n: 0, total: 0, amais: 0, semNota: 0, semFoto: 0, l: [] };
      k.n++; k.total += Number(r.total) || 0; k.amais += r.normal == null ? 0 : (Number(r.total) || 0) - Number(r.normal);
      if (!r.nota_numero) k.semNota++; else if (r.sem_foto_motivo) k.semFoto++;
      k.l.push(r);
    });
    return o;
  }
  function dif(r) { if (r.normal == null) return ''; var d = Number(r.total) - Number(r.normal); return Math.abs(d) < 1 ? 'No preço normal' : R(Math.abs(d)) + (d > 0 ? ' a mais que no preço normal' : ' a menos que no preço normal'); }
  function painel(por, nomes, so, recarregar) {
    var velho = el('cf-painel');   // refeita depois de remover: a mesma folha, senão o voltar teria de ser tocado duas vezes
    var ks = Object.keys(por || {}).filter(function (k) { return nomes[k]; }).sort(function (a, b) { return (b === so) - (a === so) || por[b].total - por[a].total; });
    var t = ks.reduce(function (s, k) { return s + por[k].total; }, 0), am = ks.reduce(function (s, k) { return s + por[k].amais; }, 0);
    var m = velho || document.createElement('div'); m.id = 'cf-painel'; m.style.cssText = 'position:fixed;inset:0;z-index:9990;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center';
    m.innerHTML = '<div style="background:var(--s1,#fff);color:var(--t1);border-radius:18px 18px 0 0;width:100%;max-width:560px;max-height:88vh;overflow:auto;padding:16px 16px 28px;box-sizing:border-box"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">🛒 Compras por fora</b><button type="button" data-x="1" aria-label="Fechar" style="min-width:44px;min-height:44px;border:none;background:none;font-size:20px;color:var(--t2)">✕</button></div>'
      + '<div style="font-size:13px;color:var(--t2)">Últimos 7 dias, todas as lojas</div><div style="font-size:26px;font-weight:900;margin-top:6px">' + R(t) + '</div><div style="font-size:13.5px;color:var(--t2);margin-bottom:8px">' + (am > 1 ? R(am) + ' a mais que no preço normal' : 'Dentro do preço normal') + '</div>'
      + ks.map(function (k) { return '<div style="font-size:15px;font-weight:800;margin-top:14px">' + esc(nomes[k]) + ' · ' + R(por[k].total) + '</div>' + por[k].l.map(function (r) {
        return '<div class="cf-compra enp-item" data-loja="' + r.loja_slug + '"' + (r.nota_numero && !r.sem_foto_motivo ? ' data-tk="' + tokens(r.nota_numero).join(',') + '"' : '') + ' style="border:1px solid ' + (r.nota_numero ? 'rgba(128,128,128,.3)' : '#DC2626') + ';border-radius:12px;padding:11px 12px;margin-top:8px;font-size:13.5px;line-height:1.5"><b>' + (r.itens || []).map(function (i) { return esc(i.produto) + ': ' + N(i.qtd) + ' ' + und(i.und)[Number(i.qtd) === 1 ? 0 : 1] + ', ' + R(i.valor); }).join('<br>') + '</b><br>'
          + (r.nota_numero ? 'Nota ' + esc(r.nota_numero) + (r.sem_foto_motivo ? ' · 📷 sem foto: ' + esc(r.sem_foto_motivo) : '') : '<b style="color:#DC2626">Sem nota:</b> ' + esc(r.sem_nota_motivo)) + '<br>Motivo: ' + esc(r.motivo) + '<br><span style="color:var(--t2)">' + esc(r.onde) + ' · chegou ' + dm(r.chegou_em) + ' · ' + esc(r.por) + '</span>'
          + (dif(r) ? '<br><span style="color:var(--t2)">' + dif(r) + '</span>' : '') + '<br><button type="button" data-rem="' + r.id + '" style="min-height:44px;border:none;background:none;padding:0;color:var(--t2);text-decoration:underline;font:inherit;font-size:13px">Lançada errada? Remover</button></div>'; }).join(''); }).join('') + '</div>';
    if (velho) return fotos();
    m.addEventListener('click', function (e) {
      if (e.target === m || e.target.closest('[data-x]')) return sair();
      var b = e.target.closest('[data-rem]'); if (b) return pedeRemover(b);
      var g = e.target.closest('[data-rok]'); if (g) return remover(g, recarregar);
    });
    function sair() { if (reg) window.fecharTelaSobreposta(); else m.remove(); }
    document.body.appendChild(m);
    var reg = typeof window._registrarTelaSobreposta === 'function' && typeof window.fecharTelaSobreposta === 'function';
    if (reg) window._registrarTelaSobreposta(m, function () { m.remove(); });
    fotos();
    function fotos() { if (window.gnNotaFoto) gnNotaFoto.painel(m.firstChild, { dias: 7, soItens: true, nomes: nomes, cores: { b1: 'rgba(128,128,128,.35)', t2: 'var(--t2)', mut: 'var(--t2)', warn: '#B45309' } }); }
  }
  function tokens(t) { return window.gnEntregaPeso ? window.gnEntregaPeso.tokens(t) : []; }
  function pedeRemover(b) {
    var d = document.createElement('div'), est = 'width:100%;box-sizing:border-box;min-height:44px;margin-top:8px;border-radius:10px;border:1px solid rgba(128,128,128,.45);background:var(--s2);color:var(--t1);padding:8px 10px;font-size:16px';
    d.innerHTML = '<div style="margin-top:6px">Só mestre. Sai do estoque; a nota, apague no app Lojas, em Notas.</div><input placeholder="Motivo" aria-label="Motivo" maxlength="160" style="' + est + '"><input placeholder="Nome do mestre" aria-label="Nome do mestre" autocomplete="off" style="' + est + '"><input type="password" placeholder="Senha" aria-label="Senha" autocomplete="new-password" style="' + est + '"><div role="alert" style="color:#DC2626;font-weight:700"></div><button type="button" data-rok="' + b.dataset.rem + '" style="width:100%;min-height:46px;margin-top:8px;border:none;border-radius:11px;background:#B91C1C;color:#fff;font-weight:800">Remover esta compra</button>';
    b.replaceWith(d); d.querySelector('input').focus();
  }
  function remover(g, recarregar) {
    var i = g.parentNode.querySelectorAll('input'), av = g.parentNode.querySelector('[role=alert]');
    if (i[0].value.trim().length < 5 || !i[1].value.trim() || !i[2].value) { av.textContent = 'Preencha o motivo, o nome e a senha.'; return; }
    g.disabled = true;
    fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_compra_fora_remover', { method: 'POST', headers: cab(), body: JSON.stringify({ p_nome: i[1].value.trim(), p_senha: i[2].value, p_id: g.dataset.rok, p_motivo: i[0].value.trim() }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || 'Não deu para remover.'); return recarregar && recarregar(); }); })
      .catch(function (e) { g.disabled = false; av.textContent = e instanceof TypeError ? 'Sem internet agora.' : e.message; });
  }

  window.gnCompraFora = { REGRA: REGRA, num: num, notaRuim: notaRuim, chegada: chegada, falta: falta, botaoHtml: botaoHtml, abrir: abrir, fechar: fechar, resumo: resumo, painel: painel, _S: function () { return S; } };
})();
