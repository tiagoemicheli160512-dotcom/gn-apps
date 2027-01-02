/* ── Foto da nota e número de nota já usado (Entrega, pedido do dono em 28/12/2026) ───────────
   Lojas › Entrega, na tela "Nota fiscal da entrega" (modalNotaEntrega):
   1. NÚMERO JÁ USADO (só aviso, todas menos a Maglia): o mesmo número confirmado em outro dia, 2 dias
      ou mais antes, nos últimos 120. Usado em 2+ dias quase sempre é número inventado ("1234", "3333"):
      a frase ensina a marcar nota manual, porque número inventado trava a loja depois de 7 dias.
      Medido de 23/11 a 28/12: 66 de 1.158 notas, 2 em 3 inventadas.
   2. FOTO OBRIGATÓRIA a partir de REGRA.desde: uma por nota, de TODOS os itens (REGRA.tudoDesde, decisão do
      dono em 02/01/2027; antes era só quando havia carne esperando daquele fornecedor).
      O NÚMERO ENTRA SOZINHO, lido do código de barras da foto (gn-nota-codigo.js). Não leu: o app pede uma
      foto só do código e, por último, a pessoa digita. Entrega com duas notas = duas fotos.
      Número digitado diferente do código da foto pergunta (o segundo toque segue) e aparece no Painel.
      Nunca prende: "Não consigo tirar a foto" pede o motivo e segue. O mestre já vê antes da data.
   A foto fica no aparelho (IndexedDB, não no localStorage: encheria o espaço das filas) até subir.
   Armazenamento gn-notas é FECHADO; ver supabase/migrations/20261228130000_nota_foto.sql.
   Painel › Estoque › 🧾 Entrega × Nota: a foto ao lado do que não bate, e quem confirmou sem foto.
   Se este arquivo não carregar, a Entrega confirma como antes. Teste: tests/e2e/e2e_nota_foto.js. */
(function () {
  'use strict';
  if (window.gnNotaFoto) return;
  var REGRA = { desde: '2027-01-02', tudoDesde: '2027-01-02', fora: ['maglia'], diasAntes: 2, janela: 120, espera: 5000 };
  var CARNES = [207, 209, 392, 237];
  var MOTIVOS = ['Câmera do celular não funciona', 'O motorista levou a nota', 'Nota rasgada ou apagada', 'Outro motivo'];
  var LADO = 1600, TESTE = window.name === 'gn-teste';

  function el(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function falhou(onde, e) { if (window.gnLogError) window.gnLogError('notaFoto:' + onde, e); }
  function diaBR(ts) { return new Date(ts - 3 * 36e5).toISOString().slice(0, 10); }
  function dm(s) { return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function n1(v) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 }); }
  function tokens(t) { return window.gnEntregaPeso ? window.gnEntregaPeso.tokens(t) : []; }
  function cab(extra) { return Object.assign({ apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY }, extra || {}); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.from(b, function (x) { return (x + 256).toString(16).slice(1); }).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  }

  // ── Regras (puras) ────────────────────────────────────────────────────────────────────
  // itens = provisões do fornecedor que ainda não foram confirmadas.
  function exige(slug, itens, hoje, cargo) {
    if (REGRA.fora.indexOf(slug) >= 0 || !slug) return false;
    if (hoje < REGRA.desde && String(cargo || '').toLowerCase() !== 'mestre') return false;
    if (REGRA.tudoDesde && hoje >= REGRA.tudoDesde) return (itens || []).length > 0;
    return (itens || []).some(function (p) { var c = p && p.gn_catalogo; return !!c && CARNES.indexOf(Number(c.origem_item_id || c.item_id)) >= 0; });
  }
  // Vitor (hortifruti, só Rio): a entrega vem com o papel do pedido (0025849) e a nota fiscal é outra, da VERDE MESA
  // PRIME, com 4 números (1423). Digitado o do pedido, a loja lança a nota certa e trava do mesmo jeito (Boulevard,
  // 29/12/2026). De 5 a 8 algarismos = parece pedido; "0001423" não. Só avisa.
  function pareceDePedido(slug, forn, numero) {
    if (forn !== 'VITOR' || !slug || REGRA.fora.concat(['itaquera', 'guarulhos']).indexOf(slug) >= 0) return false;
    var d = String(numero || '').replace(/[\s.]/g, '');
    return /^\d{5,8}$/.test(d) && !/^0*1\d{3}$/.test(d);
  }
  // linhas = recebimentos { nf, forn, item, und, qtd, ts }. null = número novo.
  function usada(numero, forn, linhas, agora) {
    var tk = tokens(numero); if (!tk.length) return null;
    var hoje = Date.parse(diaBR(agora)), curto = tk.every(function (t) { return t.length < 5; });
    var l = (linhas || []).filter(function (x) {
      var d = Math.round((hoje - Date.parse(diaBR(x.ts))) / 864e5);
      if (!(d >= REGRA.diasAntes && d <= REGRA.janela) || !(x.qtd > 0)) return false;
      if (curto && x.forn !== forn) return false;     // número curto em outro fornecedor é coincidência
      return tokens(x.nf).some(function (t) { return tk.indexOf(t) >= 0; });
    });
    if (!l.length) return null;
    var dias = l.map(function (x) { return diaBR(x.ts); }).filter(function (d, i, a) { return a.indexOf(d) === i; }).sort().reverse();
    return { dias: dias, itens: l.filter(function (x) { return diaBR(x.ts) === dias[0]; }) };
  }

  // ── Fila no aparelho ──────────────────────────────────────────────────────────────────
  var mem = {}, naFila = 0, semCracha = false, enviando = null, tenta = {};
  function banco() {
    return new Promise(function (ok, nao) {
      var r = indexedDB.open('gn_nota_foto', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('fila', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { nao(r.error); };
    });
  }
  function op(modo, f) {
    return banco().then(function (db) {
      return new Promise(function (ok, nao) {
        var t = db.transaction('fila', modo), q = f(t.objectStore('fila'));
        t.oncomplete = function () { db.close(); ok(q && q.result); }; t.onerror = t.onabort = function () { db.close(); nao(t.error); };
      });
    });
  }
  function guardar(x) { return op('readwrite', function (s) { return s.put(x); }).catch(function (e) { mem[x.id] = x; falhou('guardar', e); }); }
  function tirar(id) { delete mem[id]; return op('readwrite', function (s) { return s.delete(id); }).catch(function (e) { falhou('tirar', e); }); }
  function fila() {
    return op('readonly', function (s) { return s.getAll(); }).catch(function () { return []; }).then(function (l) {
      return (l || []).concat(Object.keys(mem).map(function (k) { return mem[k]; }));
    });
  }
  function quem() { try { return usuarioAtual || {}; } catch (e) { return {}; } }

  // 'foi', 'cracha' (precisa da senha), 'rede' (para e tenta depois) ou 'recusa'.
  function mandar(x, token) {
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_nota_foto_registrar', { method: 'POST', headers: cab({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(Object.assign({ p_token: token, p_id: x.id, p_loja: x.loja, p_fornecedor: x.forn, p_nota: x.numero, p_valor: x.valor, p_tirada: x.tirada, p_por: x.por, p_motivo: x.motivo || null }, x.chave ? { p_chave: x.chave } : {})) })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (c) {
          if (!r.ok) { if (c && c.code === '28000') { window.gnCrachaLimpar(); return 'cracha'; } return r.status >= 500 ? 'rede' : 'recusa'; }
          if (x.motivo) return 'foi';
          return fetch(window.GN_SB_URL + '/storage/v1/object/gn-notas/' + c, { method: 'POST', headers: cab({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' }), body: x.foto })
            .then(function (u) { if (u.ok) return 'foi'; return u.text().then(function (t) { return /Duplicate|already exists/i.test(t) ? 'foi' : u.status >= 500 ? 'rede' : 'recusa'; }); });
        });
      }).catch(function () { return 'rede'; });
  }
  function enviar() {
    if (TESTE || !window.indexedDB) return Promise.resolve();
    if (enviando) return enviando;
    enviando = fila().then(function (l) {
      naFila = l.length; semCracha = false;
      var passo = function (i) {
        if (i >= l.length) return;
        var x = l[i], token = window.gnCrachaDe && window.gnCrachaDe(quem().id);
        if (!token) { semCracha = true; return; }
        if (tenta[x.id] >= 5) return passo(i + 1);   // recusada várias vezes: só na próxima abertura
        return mandar(x, token).then(function (r) {
          if (r === 'foi') { naFila--; return tirar(x.id).then(function () { return passo(i + 1); }); }
          if (r === 'cracha') { semCracha = true; return; }
          if (r === 'rede') return;
          tenta[x.id] = (tenta[x.id] || 0) + 1; falhou('recusa', x.loja + ' ' + x.id); return passo(i + 1);
        });
      };
      return passo(0);
    }).catch(function (e) { falhou('enviar', e); }).then(function () { enviando = null; mostrarFila(); });
    return enviando;
  }
  function avisoHtml() {
    if (!naFila) return '';
    var t = naFila === 1 ? '1 foto de nota ainda não subiu' : naFila + ' fotos de nota ainda não subiram';
    return '<div style="background:rgba(217,119,6,.1);border:1px solid rgba(217,119,6,.35);border-radius:12px;padding:10px 12px;margin:0 0 10px;font-size:13px;line-height:1.4;color:var(--t1)">📷 <b>' + t + '.</b> '
      + (semCracha ? 'Confirme sua senha para enviar. <button type="button" onclick="gnNotaFoto.senha()" style="display:block;margin-top:8px;min-height:44px;padding:0 16px;border:none;border-radius:11px;background:#B45309;color:#fff;font-weight:800;font-size:13.5px">Confirmar senha</button>'
        : 'A entrega está confirmada, e a foto sobe sozinha quando a internet voltar.') + '</div>';
  }
  function mostrarFila() { var d = el('nf-fila'); if (d) d.innerHTML = avisoHtml(); }
  function senha() {
    var u = quem();
    return window.gnCrachaGarantir({ usuarioId: u.id, nome: u.nome, app: 'gn-lojas' }).then(function (t) { if (t) return enviar(); });
  }

  // ── Tela da nota ──────────────────────────────────────────────────────────────────────
  // A tela aberta: { modal, slug, forn, exige, fotos, motivo, ja, auto, lido, busca }. fotos = [{ id, b, url, cod, lendo, aviso }]
  var T = null;
  function encolher(arq) {
    return new Promise(function (ok, nao) {
      var url = URL.createObjectURL(arq), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(url); nao(new Error('imagem')); };
      im.onload = function () {
        var k = Math.min(1, LADO / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { c.width = c.height = 0; if (b) ok(b); else nao(new Error('canvas')); }, 'image/jpeg', 0.72);
      };
      im.src = url;
    });
  }
  function botao(acao, i, txt) { return '<button type="button" data-nf="' + acao + '" data-i="' + i + '" style="min-height:44px;font-size:13px;font-weight:800;border:1px solid #C7CCD4;border-radius:9px;padding:0 14px;margin:0 8px 6px 0;background:var(--s2);color:var(--t1)">' + txt + '</button>'; }
  function cartao(cor, fundo, img, dentro) { return '<div class="nf-cartao" style="display:flex;gap:12px;align-items:flex-start;border:1.5px solid ' + cor + ';border-radius:14px;padding:10px;margin-bottom:8px;background:' + fundo + '">' + img + '<div style="flex:1;min-width:0">' + dentro + '</div></div>'; }
  function fotoHtml(f, i) {
    var img = '<img alt="Foto da nota, toque para ampliar" data-nf="ver" data-i="' + i + '" src="' + f.url + '" style="width:74px;height:94px;object-fit:cover;border-radius:8px;flex-shrink:0">', p = function (t) { return '<div style="font-size:13px;color:var(--t2);line-height:1.4;margin:3px 0 8px">' + t + '</div>'; };
    if (f.lendo) return cartao('#C7CCD4', 'transparent', img, '<div style="font-size:15px;font-weight:900;color:var(--t1)">Lendo o código…</div>' + p('Leva alguns segundos.'));
    if (f.cod) return cartao('#15803D', 'rgba(21,128,61,.07)', img, '<div style="font-size:14px;font-weight:900;color:var(--txt-green)">✓ Nota lida</div><div class="nf-num" style="font-size:26px;font-weight:900;line-height:1.15;color:var(--t1);overflow-wrap:anywhere">' + esc(f.cod.numero) + '</div>'
      + (f.aviso ? '<div class="nf-aviso" style="font-size:13px;color:var(--txt-red);font-weight:700;line-height:1.4;margin:4px 0 8px">' + esc(f.aviso) + '</div>' : p('Número lido do código de barras.')) + botao('trocar', i, 'Tirar outra'));
    return cartao('#B45309', 'rgba(180,83,9,.08)', img, '<div style="font-size:15px;font-weight:900;color:var(--txt-amber)">' + (f.perto ? 'Ainda não leu o código' : 'Foto guardada, mas o código não leu') + '</div>' + p('Tire uma foto <b>só do código de barras</b>, bem de perto. Se não der, digite o número abaixo.') + botao('codigo', i, '🔎 Foto do código') + botao('trocar', i, 'Tirar outra'));
  }
  // Número da nota = o das fotos, enquanto a pessoa não digitar outro por cima.
  function preencher() {
    var n = el('notaEntregaNumero'); if (!n || !T) return;
    var li = T.fotos.filter(function (f) { return f.cod; }).map(function (f) { return f.cod.numero; });
    if (!li.length || (n.value.trim() && n.value !== T.auto)) return;
    n.value = T.auto = li.join(' / '); conferirNumero(n.value); erro('');
  }
  // O código também denuncia a nota errada: mês velho ou fornecedor que nunca usou este CNPJ. Só avisa.
  function desconfiar(eu, f) {
    var d = new Date(diaBR(Date.now()) + 'T12:00:00'), meses = (d.getFullYear() - f.cod.ano) * 12 + d.getMonth() + 1 - f.cod.mes;
    if (meses >= 2) f.aviso = 'Esta nota é de ' + ('0' + f.cod.mes).slice(-2) + '/' + f.cod.ano + '. Confira se é a nota desta entrega.';
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_nota_cnpj_fornecedores', { method: 'POST', headers: cab({ 'Content-Type': 'application/json' }), body: JSON.stringify({ p_cnpj: f.cod.cnpj }) })
      .then(function (r) { return r.ok ? r.json() : []; }).then(function (l) {
        if (!Array.isArray(l) || f.aviso) return;
        var n = l.reduce(function (s, x) { return s + Number(x.notas || 0); }, 0);
        if (n < 3 || l.some(function (x) { return x.fornecedor === eu.forn; })) return;
        f.aviso = 'O código desta nota costuma ser de ' + l[0].fornecedor + ', e aqui é ' + eu.forn + '. Confira.';
        if (T === eu) desenhar();
      }).catch(function () {});
  }
  function lerCodigo(eu, f, arq, perto) {
    if (!window.gnNotaCodigo) return Promise.resolve();
    f.lendo = true; f.perto = !!perto; desenhar();
    return window.gnNotaCodigo.ler(arq).then(function (c) {
      f.lendo = false;
      if (c && eu.fotos.some(function (o) { return o !== f && o.cod && o.cod.chave === c.chave; })) {     // a mesma nota duas vezes
        eu.fotos.splice(eu.fotos.indexOf(f), 1); URL.revokeObjectURL(f.url); if (T === eu) { desenhar(); erro('⚠️ Esta nota já está aqui. Tire a foto da outra.'); } return;
      }
      f.cod = c || null; if (T !== eu) return;
      if (c) desconfiar(eu, f);
      desenhar(); preencher();
    });
  }
  function caixaHtml() {
    if (T.motivo !== null) return '<div style="border:1px solid #E1E4E9;border-radius:14px;padding:12px"><label for="nf-motivo" style="display:block;font-size:13.5px;font-weight:800;color:var(--t1);margin-bottom:7px">Por que não dá para tirar a foto?</label>'
      + '<select id="nf-motivo" style="width:100%;min-height:44px;background:var(--s2);border:1px solid #E1E4E9;border-radius:9px;color:var(--t1);padding:9px;font-size:14px"><option value="">Escolha o motivo</option>'
      + MOTIVOS.map(function (m) { return '<option' + (m === T.motivo ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>'
      + '<button type="button" data-nf="voltar" style="background:none;border:none;color:var(--t2);font-size:13px;text-decoration:underline;min-height:44px;padding:0">Tirar a foto mesmo assim</button></div>';
    if (T.fotos.length) return T.fotos.map(fotoHtml).join('')
      + (T.fotos.some(function (f) { return f.lendo; }) ? '' : '<button type="button" data-nf="outra" style="display:block;margin:0 auto;background:none;border:none;color:var(--t2);font-size:13px;text-decoration:underline;min-height:44px">Veio mais de uma nota? Tirar foto da outra</button>');
    if (T.ja) return cartao('#15803D', 'rgba(21,128,61,.07)', '', '<div style="font-size:15px;font-weight:900;color:#15803D">✓ Foto da nota</div><div style="font-size:13px;color:var(--t2);line-height:1.4;margin:3px 0 8px">Já foi tirada hoje.</div>' + botao('tirar', 0, 'Tirar outra'));
    return '<button type="button" data-nf="tirar" style="display:block;width:100%;border:2px dashed #EA580C;border-radius:14px;padding:18px 14px;text-align:center;background:rgba(234,88,12,.06)"><span style="font-size:34px;line-height:1">📷</span><span style="display:block;font-size:16px;font-weight:900;color:var(--t1);margin-top:8px">Tirar foto da nota</span>'
      + '<span style="display:block;font-size:13px;color:var(--t2);margin-top:4px;line-height:1.4">A folha inteira, com o código de barras aparecendo. O número entra sozinho.</span></button>'
      + '<button type="button" data-nf="semfoto" style="display:block;margin:0 auto;background:none;border:none;color:var(--t2);font-size:13px;text-decoration:underline;min-height:44px">Não consigo tirar a foto</button>';
  }
  function desenhar() { var c = el('nf-caixa'); if (c && T) c.innerHTML = caixaHtml(); }
  function erro(t) { var e = el('notaEntregaErro'); if (e) { e.textContent = t; if (t) e.scrollIntoView({ block: 'nearest' }); } }
  function montar(modal, o) {
    if (T) T.fotos.forEach(function (x) { URL.revokeObjectURL(x.url); });
    var f = o.atual && !o.atual.semNota && o.atual.foto;
    T = { modal: modal, slug: o.slug, forn: o.forn, exige: exige(o.slug, o.itens, o.hoje, o.cargo), fotos: [], auto: null, lidoCod: null, alvo: null, motivo: f && f.motivo ? f.motivo : null, ja: f && f.id ? { id: f.id, numero: String(o.atual.numero) } : null, vistoDe: null, busca: null };
    var campos = el('notaEntregaCampos'), num = el('notaEntregaNumero');
    if (!campos || !num || REGRA.fora.indexOf(o.slug) >= 0) return;
    var av = document.createElement('div'); av.id = 'nf-usada'; num.after(av);
    num.addEventListener('change', function () { conferirNumero(num.value.trim()); });
    if (!T.exige) return;
    if (window.gnNotaCodigo) window.gnNotaCodigo.aquecer();
    var d = document.createElement('div'); d.style.marginBottom = '14px';
    d.innerHTML = '<div id="nf-caixa"></div><input id="nf-arq" type="file" accept="image/*" capture="environment" style="display:none">';
    campos.prepend(d); desenhar();
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-nf]'), a = b && b.getAttribute('data-nf'); if (!a) return;
      var i = Number(b.getAttribute('data-i')) || 0;
      if (a === 'tirar' || a === 'outra') { T.alvo = { novo: true }; el('nf-arq').click(); }
      else if (a === 'trocar' || a === 'codigo') { T.alvo = { f: T.fotos[i], codigo: a === 'codigo' }; el('nf-arq').click(); }
      else if (a === 'semfoto') { T.motivo = ''; desenhar(); }
      else if (a === 'voltar') { T.motivo = null; desenhar(); }
      else if (a === 'ver') ampliar(T.fotos[i].url);
    });
    d.addEventListener('change', function (e) {
      if (e.target.id === 'nf-motivo') { T.motivo = e.target.value; erro(''); return; }
      if (e.target.id !== 'nf-arq') return;
      var arq = e.target.files && e.target.files[0], eu = T, alvo = T.alvo || { novo: true }; if (!arq) return;
      erro('');
      if (alvo.codigo && eu.fotos.indexOf(alvo.f) >= 0) { lerCodigo(eu, alvo.f, arq, true); setTimeout(function () { e.target.value = ''; }); return; }
      el('nf-caixa').style.opacity = '.5';
      encolher(arq).then(function (b) {
        if (T !== eu) return;
        var f = { id: uuid(), b: b, url: URL.createObjectURL(b), cod: null, lendo: false }, i = alvo.f ? eu.fotos.indexOf(alvo.f) : -1;
        if (i >= 0) {
          URL.revokeObjectURL(alvo.f.url); eu.fotos[i] = f;
          var n = el('notaEntregaNumero'); if (n && eu.auto && n.value === eu.auto) n.value = eu.auto = '';   // o número era da foto que saiu
        } else eu.fotos.push(f);
        eu.motivo = null; desenhar(); lerCodigo(eu, f, arq);
      }, function (x) { falhou('encolher', x); if (T === eu) erro('⚠️ Não deu para ler esta foto. Tire outra.'); })
        .then(function () { var c = el('nf-caixa'); if (c) c.style.opacity = ''; e.target.value = ''; });
    });
  }

  function historico(slug, numero) {
    var tk = tokens(numero); if (!tk.length) return Promise.resolve([]);
    var de = new Date(Date.now() - (REGRA.janela + 1) * 864e5).toISOString();
    return fetch(window.GN_SB_URL + '/rest/v1/gn_recebimentos?select=nota_numero,qtd_recebida,validado_em,gn_provisoes!inner(loja_slug,fornecedor,gn_catalogo(produto,und))&gn_provisoes.loja_slug=eq.' + encodeURIComponent(slug)
      + '&or=(' + tk.slice(0, 4).map(function (t) { return 'nota_numero.ilike.*' + t + '*'; }).join(',') + ')&qtd_recebida=gt.0&validado_em=gte.' + de + '&order=validado_em.desc,id&limit=300', { headers: cab() })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (l) { return l.map(function (r) { var p = r.gn_provisoes || {}, c = p.gn_catalogo || {}; return { nf: r.nota_numero, forn: p.fornecedor, item: c.produto || 'item', und: String(c.und || '').toLowerCase(), qtd: Number(r.qtd_recebida), ts: Date.parse(r.validado_em) }; }); });
  }
  function conferirNumero(numero) {
    var eu = T; if (!eu) return Promise.resolve();
    if (eu.busca && eu.busca.numero === numero) return eu.busca.p;
    var b = eu.busca = { numero: numero, r: null, pronta: false };
    var av = el('nf-usada'); if (av) av.innerHTML = '';
    b.pedido = pareceDePedido(eu.slug, eu.forn, numero);
    var htmlPed = b.pedido ? '<div id="nf-pedido" style="background:rgba(180,83,9,.09);border:1.5px solid #B45309;border-radius:12px;padding:11px 12px;margin:-2px 0 12px;font-size:13.5px;line-height:1.45;color:var(--t1)"><b>Este parece o número do pedido do Vitor.</b><br>A nota fiscal é a da <b>VERDE MESA PRIME</b>, com 4 números (exemplo: 1423). Veja se ela veio junto e use esse número, senão a loja trava depois de 7 dias.<br>Se só veio o pedido, pode salvar assim e avise a gerência.</div>' : '';
    if (av) av.innerHTML = htmlPed;
    b.p = Promise.race([historico(eu.slug, numero), new Promise(function (ok) { setTimeout(function () { ok([]); }, REGRA.espera); })]).then(function (l) {
      b.r = usada(numero, eu.forn, l, Date.now());
    }).catch(function () { b.falhou = true; }).then(function () {
      b.pronta = true; if (T !== eu || eu.busca !== b || !b.r || !el('nf-usada')) return;
      var r = b.r, li = r.itens.slice(0, 3).map(function (x) { return esc(x.item) + ' ' + n1(x.qtd) + ' ' + esc(x.und); }).join(', ') + (r.itens.length > 3 ? ' e mais ' + (r.itens.length - 3) : '');
      el('nf-usada').innerHTML = htmlPed + '<div style="background:rgba(185,28,28,.08);border:1.5px solid #B91C1C;border-radius:12px;padding:11px 12px;margin:-2px 0 12px;font-size:13.5px;line-height:1.45;color:var(--t1)">'
        + (r.dias.length > 1 ? '<b style="color:var(--txt-red)">Este número já foi usado em ' + r.dias.length + ' dias</b><br>Última vez em ' + dm(r.dias[0]) + '. Se a nota não tem número, ou é escrita à mão, marque <b>Chegou sem nota fiscal</b> abaixo. Número inventado trava a loja depois de 7 dias.'
          : '<b style="color:var(--txt-red)">Esta nota já foi usada em ' + dm(r.dias[0]) + '</b><br>' + li + '.<br>Confira o número' + (eu.fotos.length ? ' na foto' : ' na nota') + '. Se está certo, pode salvar.') + '</div>';
      eu.vistoDe = numero;
    });
    return b.p;
  }

  // Chamada pelo Salvar. { erro } para; { esperar } = chama de novo depois; { extra } = segue.
  function conferir(modal, numero) {
    if (!T || T.modal !== modal) return { extra: {} };
    var extra = {}, tk = tokens(numero).join();
    if (T.exige && !T.fotos.length && T.motivo === null && !(T.ja && tokens(T.ja.numero).join() === tk)) {
      if (T.ja) { T.ja = null; desenhar(); return { erro: '⚠️ O número mudou. Tire a foto da nota nova.' }; }
      return { erro: '⚠️ Falta a foto da nota. Toque em Tirar foto da nota, no começo desta tela.' };
    }
    if (T.exige && T.motivo === '') return { erro: '⚠️ Escolha por que não dá para tirar a foto.' };
    var fora = T.fotos.filter(function (f) { return f.cod && tokens(numero).indexOf(f.cod.numero) < 0 && f.cod.numero.length >= 3; });
    if (fora.length && T.lidoCod !== numero) { T.lidoCod = numero; return { erro: '⚠️ A foto é da nota ' + fora[0].cod.numero + ', e o número digitado é ' + numero + '. Corrija. Se o digitado estiver certo mesmo, toque em salvar de novo.' }; }
    if (REGRA.fora.indexOf(T.slug) < 0) {
      if (!T.busca || T.busca.numero !== numero || !T.busca.pronta) return { esperar: conferirNumero(numero) };
      // O aviso acabou de aparecer: a pessoa lê antes, e o próximo toque em Salvar segue.
      if ((T.busca.r || T.busca.pedido) && !T.lido) { T.lido = numero; return { erro: '⚠️ Leia o aviso embaixo do número. Se está certo, toque em salvar de novo.' }; }
      if ((T.busca.r || T.busca.pedido) && T.lido !== numero) { T.lido = numero; return { erro: '⚠️ Leia o aviso embaixo do número. Se está certo, toque em salvar de novo.' }; }
      if (T.busca.r) extra.usadaEm = dm(T.busca.r.dias[0]);
    }
    if (T.fotos.length) extra.foto = { id: T.fotos[0].id };
    else if (T.motivo && T.exige) extra.foto = { motivo: T.motivo, id: null };
    else if (T.ja) extra.foto = { id: T.ja.id };
    return { extra: extra };
  }
  // A nota foi aceita: a foto entra na fila e sobe sem segurar a confirmação.
  function gravar(numero, valor, foto) {
    if (!T || !foto || (!T.fotos.length && !foto.motivo) || TESTE) return Promise.resolve();
    var base = { loja: T.slug, forn: T.forn, valor: valor, tirada: new Date().toISOString(), por: quem().nome || '' };
    var l = foto.motivo ? [Object.assign({ id: uuid(), numero: numero, motivo: foto.motivo, foto: null }, base)]
      : T.fotos.map(function (f) { return Object.assign({ id: f.id, numero: T.fotos.length > 1 && f.cod ? f.cod.numero : numero, motivo: '', foto: f.b, chave: f.cod ? f.cod.chave : null }, base); });
    naFila += l.length; T.fotos.forEach(function (f) { URL.revokeObjectURL(f.url); }); T.fotos = [];
    if (window.gnNotaCodigo) window.gnNotaCodigo.parar();
    return Promise.all(l.map(guardar)).then(enviando ? function () { return enviando.then(enviar); } : enviar);
  }
  // Foto de fora da tela da nota (Comprei por fora, gn-compra-fora.js): x = { id, loja, forn, numero, valor, motivo, foto }.
  function avulsa(x) {
    if (TESTE) return Promise.resolve();
    naFila++;
    return guardar(Object.assign({ tirada: new Date().toISOString(), por: quem().nome || '' }, x)).then(enviando ? function () { return enviando.then(enviar); } : enviar);
  }
  // A nota de hoje já vale, mas ainda falta a foto (ex.: a carne apareceu depois na lista).
  function falta(slug, nota, itens, hoje, cargo) { return !!nota && !nota.semNota && !nota.foto && exige(slug, itens, hoje, cargo); }

  // ── Ver grande ────────────────────────────────────────────────────────────────────────
  function fecharZoom() { var z = el('nf-zoom'); if (z) z.remove(); }
  function ampliar(url) {
    fecharZoom();
    var z = document.createElement('div'); z.id = 'nf-zoom';
    z.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:#111;overflow:auto;-webkit-overflow-scrolling:touch';
    z.innerHTML = '<img alt="Foto da nota" src="' + url + '" style="display:block;width:100%;min-height:0"><button type="button" aria-label="Fechar" style="position:fixed;top:12px;right:12px;width:46px;height:46px;border-radius:50%;border:none;background:#fff;color:#111;font-size:20px;font-weight:900">✕</button>'
      + '<div style="position:fixed;bottom:14px;left:0;right:0;text-align:center;pointer-events:none"><span style="background:rgba(0,0,0,.7);color:#fff;border-radius:20px;padding:7px 14px;font-size:13px">Toque na foto para aproximar</span></div>';
    var im = z.querySelector('img'), perto = false;
    im.onclick = function (e) {
      var r = im.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      perto = !perto; im.style.width = perto ? '250%' : '100%';
      if (perto) { z.scrollLeft = x * im.offsetWidth - z.clientWidth / 2; z.scrollTop = y * im.offsetHeight - z.clientHeight / 2; }
    };
    var noPainel = typeof window._registrarTelaSobreposta === 'function' && typeof window.fecharTelaSobreposta === 'function';
    z.querySelector('button').onclick = function () { if (noPainel) window.fecharTelaSobreposta(); else fecharZoom(); };
    document.body.appendChild(z);
    if (noPainel) window._registrarTelaSobreposta(z, fecharZoom);
  }

  // ── Painel › Estoque › 🧾 Entrega × Nota ──────────────────────────────────────────────
  var abertas = [];
  function pessoa() { try { return session || {}; } catch (e) { return {}; } }
  function listar(token, dias) {
    var pagina = function (de, tudo) {     // o banco corta em 1.000 linhas
      return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_notas_fotos_listar?limit=1000&offset=' + de, { method: 'POST', headers: cab({ 'Content-Type': 'application/json' }), body: JSON.stringify({ p_token: token, p_desde: diaBR(Date.now() - (dias + 14) * 864e5) }) })
        .then(function (r) { return r.json().then(function (c) { if (r.ok) return c || []; if (c && c.code === '28000') { window.gnCrachaLimpar(); throw new Error('cracha'); } throw new Error('HTTP ' + r.status); }); })
        .then(function (l) { tudo = tudo.concat(l); return l.length === 1000 && de < 9000 ? pagina(de + 1000, tudo) : tudo; });
    };
    return pagina(0, []);
  }
  // Foto com código: o número digitado bate com o da nota? null = sem código para comparar.
  function numeroDoCodigo(f) { var c = f.chave && window.gnNotaCodigo ? window.gnNotaCodigo.chave(f.chave) : null; return c ? c.numero : null; }
  function trocado(f) { var n = numeroDoCodigo(f); return !!n && n.length >= 3 && tokens(f.nota_numero).indexOf(n) < 0; }
  // ?v= sorteado: a rede guarda cópia por endereço sem olhar o crachá (ver a migração).
  function baixar(arquivo, token) {
    return fetch(window.GN_SB_URL + '/storage/v1/object/authenticated/gn-notas/' + arquivo + '?v=' + uuid(), { headers: cab({ 'x-gn-cracha': token }), cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); });
  }
  function painel(caixa, o) {
    abertas.forEach(function (u) { URL.revokeObjectURL(u); }); abertas = [];
    if (TESTE || !caixa.isConnected) return Promise.resolve();
    var u = pessoa(), token = window.gnCrachaDe && window.gnCrachaDe(u.id), C = o.cores;
    var p = document.createElement('div'); p.className = 'nf-painel'; caixa.appendChild(p);
    if (!token) {
      if (!o.soItens && diaBR(Date.now()) < REGRA.desde) return Promise.resolve();
      p.innerHTML = '<button type="button" style="min-height:44px;margin-top:10px;padding:0 16px;border-radius:11px;border:1px solid ' + C.b1 + ';background:transparent;color:' + C.t2 + ';font-weight:700;font-size:13px">📷 Confirmar senha para ver as fotos das notas</button>';
      p.firstChild.onclick = function () { window.gnCrachaGarantir({ usuarioId: u.id, nome: u.nome, app: 'gn-home' }).then(function (t) { if (t) { p.remove(); painel(caixa, o); } }); };
      return Promise.resolve();
    }
    return listar(token, o.dias).then(function (fotos) {
      if (!p.isConnected) return;
      var casa = function (loja, tk) { return fotos.filter(function (f) { return f.loja_slug === loja && tokens(f.nota_numero).some(function (t) { return tk.indexOf(t) >= 0; }); }); };
      [].forEach.call(caixa.querySelectorAll('.enp-item[data-tk]'), function (c) {
        casa(c.getAttribute('data-loja'), c.getAttribute('data-tk').split(',')).slice(0, 3).forEach(function (f) {
          var d = document.createElement('div'); d.className = 'nf-foto'; d.style.marginTop = '8px'; c.appendChild(d);
          var leg = '<div style="font-size:12px;color:' + C.mut + '">Foto de ' + dm(diaBR(Date.parse(f.tirada_em))) + (f.por ? ', por ' + esc(f.por) : '') + (trocado(f) ? '. <b style="color:' + C.warn + '">O código da foto é da nota ' + numeroDoCodigo(f) + '</b>' : f.chave ? '. Número lido do código' : '. Número digitado à mão') + '</div>';
          if (!f.arquivo) { d.innerHTML = '<div style="font-size:12px;color:' + C.warn + '">📷 ' + (f.motivo ? 'Sem foto: ' + esc(f.motivo) : 'Foto tirada, ainda não subiu') + (f.por ? ' (' + esc(f.por) + ')' : '') + '</div>'; return; }
          d.textContent = 'Abrindo a foto…';
          baixar(f.arquivo, token).then(function (b) {
            if (!d.isConnected) return;
            var url = URL.createObjectURL(b); abertas.push(url);
            d.innerHTML = '<button type="button" style="display:block;width:100%;padding:0;border:none;background:none"><img alt="Foto da nota, toque para ampliar" src="' + url + '" style="display:block;width:100%;max-height:260px;object-fit:cover;border-radius:10px"></button>' + leg;
            d.firstChild.onclick = function () { ampliar(url); };
          }).catch(function () { if (d.isConnected) d.textContent = 'A foto não abriu agora.'; });
        });
      });
      var sem = o.soItens ? [] : fotos.filter(function (f) { return f.motivo; }), nome = o.nomes || {};
      var dif = o.soItens ? [] : fotos.filter(trocado);
      // Por loja: quantas o app leu sozinho, quantas foram digitadas e quantas ficaram sem foto.
      var cont = {}; if (!o.soItens) fotos.forEach(function (f) { var c = cont[f.loja_slug] = cont[f.loja_slug] || { lida: 0, dig: 0, sem: 0, t: 0 }; c.t++; c[f.motivo ? 'sem' : f.chave ? 'lida' : 'dig']++; });
      var lojasF = Object.keys(cont).sort(function (a, b) { return cont[a].lida / cont[a].t - cont[b].lida / cont[b].t || cont[b].t - cont[a].t; });
      var leitura = !lojasF.length ? '' : '<details class="nf-leitura" style="margin-top:12px;border:1px solid ' + C.b1 + ';border-radius:10px;padding:0 12px;font-size:13px;color:' + C.t2 + '"><summary style="min-height:44px;line-height:44px;font-weight:800;cursor:pointer">📊 Como as lojas estão fotografando</summary>'
        + lojasF.map(function (l) { var c = cont[l]; return '<div style="padding:8px 0;border-top:1px solid ' + C.b1 + ';line-height:1.45"><b>' + esc(nome[l] || l) + '</b>: ' + c.t + (c.t === 1 ? ' nota' : ' notas') + '<br>' + c.lida + ' com o número lido, ' + c.dig + ' digitado' + (c.dig === 1 ? '' : 's') + ', ' + c.sem + ' sem foto</div>'; }).join('') + '</details>';
      var lista = function (titulo, l, diz) {
        return !l.length ? '' : '<details style="margin-top:12px;border:1px solid ' + C.b1 + ';border-radius:10px;padding:0 12px;font-size:13px;color:' + C.t2 + '"><summary style="min-height:44px;line-height:44px;font-weight:800;cursor:pointer">' + titulo + '</summary>'
          + l.slice(0, 60).map(function (f) { return '<div style="padding:8px 0;border-top:1px solid ' + C.b1 + ';line-height:1.45"><b>' + esc(nome[f.loja_slug] || f.loja_slug) + '</b>, ' + dm(diaBR(Date.parse(f.tirada_em))) + ': ' + diz(f) + '<br>' + esc(f.fornecedor) + ', nota ' + esc(f.nota_numero) + (f.por ? ', por ' + esc(f.por) : '') + '</div>'; }).join('') + '</details>';
      };
      p.innerHTML = leitura + lista('🔢 ' + dif.length + (dif.length === 1 ? ' nota com número diferente da foto' : ' notas com número diferente da foto'), dif, function (f) { return 'na foto é ' + numeroDoCodigo(f); })
        + lista('📷 ' + sem.length + (sem.length === 1 ? ' nota sem foto' : ' notas sem foto'), sem, function (f) { return esc(f.motivo); });
    }).catch(function (e) {
      if (!p.isConnected) return;
      if (e.message === 'cracha') { p.remove(); return painel(caixa, o); }
      falhou('painel', e); p.innerHTML = '<div style="font-size:12px;color:' + C.mut + ';margin-top:8px">Não deu para carregar as fotos das notas agora.</div>';
    });
  }

  if (/gn-lojas/.test(location.pathname) || document.documentElement.hasAttribute('data-nf-lojas')) {
    window.addEventListener('online', enviar); setInterval(enviar, 60000); setTimeout(enviar, 6000);
  }
  window.gnNotaFoto = { pareceDePedido: pareceDePedido, encolher: encolher, avulsa: avulsa, REGRA: REGRA, exige: exige, usada: usada, montar: montar, conferir: conferir, gravar: gravar, falta: falta, enviar: enviar, fila: fila, avisoHtml: avisoHtml, senha: senha, painel: painel, baixar: baixar, ampliar: ampliar, fecharZoom: fecharZoom };
})();
