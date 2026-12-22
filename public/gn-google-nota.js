/* ⭐ Avaliações no Google — atalho na Home da loja (17/12/2026).
   Pedido do dono: "buscar as avaliações do Google por loja e colocar no home das lojas".
   Para buscar a nota dentro do app, o Google exige um pagamento único de R$ 170 para ativar a
   conta; o dono escolheu (17/12) "Só o link do Google Maps". Então o quadradinho "Google" em
   "📈 Como a loja está" só ABRE a loja no Google Maps, onde o gerente vê a nota, lê as
   avaliações e responde. Nada é buscado nem guardado; não usa chave nem custa nada.
   O link é o formato público do Google Maps (https://www.google.com/maps/search/?api=1&query=).
   A busca leva o nome e o bairro/shopping de cada loja. Se uma loja abrir a página errada,
   corrija o texto em GN_GOOGLE_BUSCA abaixo. Campo Grande (inativa) não entra.
   22/12/2026 (pedido do dono): o mestre cola no Painel › Operação › ⭐ Google o resumo diário das
   notas (gn-google-painel.js) e o quadradinho passa a mostrar a nota com a data; tocar abre a
   nota, as avaliações recentes e o botão do Google Maps. Sem nota guardada, com nota de mais de
   DIAS_MAX dias, sem crachá ou com o banco fora, fica exatamente como antes: só o link. Daqui pra
   baixo é regra pura e HTML; a busca é da Home (_googleHomeCarregar) e do painel.            */
(function () {
  'use strict';
  // userKey da loja → texto da busca no Google Maps.
  var GN_GOOGLE_BUSCA = {
    'BANGU':          'Gigante Nordestino Bangu',
    'CAXIAS':         'Gigante Nordestino Caxias Shopping Duque de Caxias',
    'SÃO GONÇALO':    'Gigante Nordestino São Gonçalo',
    'NORTE SHOPPING': 'Gigante Nordestino Norte Shopping',
    'BOULEVARD':      'Gigante Nordestino Boulevard Vila Isabel',
    'RANCHO':         'Gigante Nordestino Rancho Novo Nova Iguaçu',
    'PEDREIRA':       'Gigante Nordestino Pedreira Nova Iguaçu',
    'NOVA AMERICA':   'Gigante Nordestino Nova América',
    'ITAQUERA':       'Gigante Nordestino Itaquera',
    'GUARULHOS':      'Gigante Nordestino Guarulhos',
    'MAGLIA':         'Maglia Nova Iguaçu',
  };
  function link(loja) {
    var q = GN_GOOGLE_BUSCA[String(loja || '').toUpperCase()];
    return q ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) : '';
  }
  function tileInfo(loja) {
    if (!link(loja)) return null;
    return { k: 'google', rotulo: 'Google', valor: 'Avaliações', detalhe: 'abrir no Google Maps' };
  }
  // Abre fora do app (no celular, o Android oferece o app do Google Maps).
  function abrir(loja) {
    var u = link(loja);
    if (!u) return false;
    // Sem 'noopener' na chamada: com ele o window.open devolve null e não dá para saber se
    // abriu. Corta o vínculo depois. Só se o navegador bloquear a aba nova, abre nesta mesma.
    var w = null;
    try { w = window.open(u, '_blank'); } catch (e) { w = null; }
    if (w) { try { w.opener = null; } catch (e) {} }
    else { try { window.location.href = u; } catch (e) {} }
    return true;
  }

  // ── Nota guardada ────────────────────────────────────────────────────────────────────
  var DIAS_MAX = 7;        // nota mais velha que isto não vai pro quadradinho da Home
  var DIAS_RECENTES = 14;  // até quando uma avaliação aparece em "recentes"
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function dm(d) { return String(d).slice(8, 10) + '/' + String(d).slice(5, 7); }
  function idade(d, hoje) { return Math.round((Date.parse(hoje + 'T12:00:00Z') - Date.parse(d + 'T12:00:00Z')) / 864e5); }
  function n1(v) { return v == null ? '–' : Number(v).toFixed(1).replace('.', ','); }
  function pl(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function quando(d, hoje) { var i = idade(d, hoje); return i === 0 ? 'hoje, ' + dm(d) : i === 1 ? 'ontem, ' + dm(d) : dm(d) + ', há ' + i + ' dias'; }
  // Resposta de gn_google_notas_listar → { LOJA: [registros, o mais novo primeiro] }.
  function porLoja(notas) {
    var o = {};
    (Array.isArray(notas) ? notas : []).forEach(function (r) {
      if (!r || !r.loja || !r.data || r.nota == null) return;
      (o[r.loja] = o[r.loja] || []).push({ data: String(r.data).slice(0, 10), nota: Number(r.nota), total: r.total == null ? null : Number(r.total),
        novas: r.novas == null ? null : Number(r.novas), pontos: Array.isArray(r.pontos) ? r.pontos : [], ocultas: Number(r.ocultas) || 0, em: r.em || null });
    });
    Object.keys(o).forEach(function (k) { o[k].sort(function (a, b) { return a.data < b.data ? 1 : -1; }); });
    return o;
  }
  // Diferença para o registro anterior (null = não há com o que comparar).
  function dif(ds) { return ds && ds[0] && ds[1] ? Math.round((ds[0].nota - ds[1].nota) * 10) / 10 : null; }
  function novasDe(ds) {
    var a = ds[0], b = ds[1]; if (a.novas != null) return a.novas;
    return b && a.total != null && b.total != null ? Math.max(0, a.total - b.total) : null;
  }
  // Junta os últimos dias. A avaliação citada de novo no dia seguinte ("ontem 2★") não sai duas vezes.
  function recentes(ds, hoje) {
    var r = [];
    (ds || []).filter(function (d) { return idade(d.data, hoje) <= DIAS_RECENTES; }).forEach(function (d) {
      d.pontos.forEach(function (p) { r.push({ e: p.e, texto: p.texto || '', so: !!p.so, ref: !!p.ref, dia: p.data || d.data, doResumo: !p.data }); });
    });
    return r.filter(function (p, i) { return !p.ref || !r.some(function (q, j) { return j !== i && (!q.ref || j < i) && q.e === p.e && q.dia === p.dia; }); })
      .sort(function (a, b) { return a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : (a.e || 0) - (b.e || 0); }).slice(0, 8);
  }
  function estrelas(n) {
    if (n == null) return '<b>Atenção</b>';
    return '<span class="gg-st" role="img" aria-label="' + n + ' de 5 estrelas">' + '★'.repeat(n) + '<u>' + '★'.repeat(5 - n) + '</u></span>';
  }
  function css() {
    if (document.getElementById('gn-google-css')) return;
    var st = document.createElement('style'); st.id = 'gn-google-css';
    st.textContent = '\
.gg-card{background:var(--s2);border:1px solid var(--b1);border-radius:18px;padding:14px;margin-top:10px;color:var(--t1)}\
.gg-topo{display:flex;align-items:center;gap:14px;background:linear-gradient(135deg,color-mix(in srgb,var(--cor) 38%,var(--s2)),var(--s2) 75%)}\
.gg-topo>p{flex:1;min-width:0;margin:0;font-size:13px;color:var(--t2);line-height:1.4}.gg-topo>p b{display:block;font-size:15px;color:var(--t1)}\
.gg-gde{font-size:50px;font-weight:900;letter-spacing:-2px;line-height:1;font-variant-numeric:tabular-nums}\
.gg-h{font-size:14px;font-weight:900}\
.gg-rv{padding:9px 0;border-top:1px solid var(--b1);font-size:14px;overflow-wrap:anywhere}.gg-h+.gg-rv{border-top:0}\
.gg-rv p{margin:2px 0 0;color:var(--t2)}.gg-rv small{font-size:12px;color:var(--t3)}\
.gg-st{color:#C98500;letter-spacing:1px;font-size:15px}.gg-st u{color:var(--b3);text-decoration:none}\
.gg-bt{display:block;width:100%;box-sizing:border-box;min-height:50px;margin-top:10px;padding:13px 16px;border:1px solid var(--b2);border-radius:999px;background:var(--s2);color:var(--t1);font-weight:800;font-size:15px;line-height:1.4;font-family:inherit;text-align:center;text-decoration:none;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.10),0 5px 12px rgba(0,0,0,.07)}\
.gg-bt.p{background:var(--cor);border-color:var(--cor);color:#1A1D23}.gg-bt:active{transform:translateY(2px)}.gg-bt:disabled{opacity:.5;box-shadow:none;cursor:default}\
.gg-hs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin-top:9px;text-align:center}\
.gg-hs div{background:var(--fill-sutil);border-radius:12px;padding:7px 2px;font-size:12px;color:var(--t3)}.gg-hs b{display:block;font-size:16px;color:var(--t1)}\
.gg-so{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:3px 10px;background:color-mix(in srgb,#ef4444 14%,transparent);color:var(--txt-red)}\
.gg-fonte{font-size:12px;color:var(--t3);text-align:center;margin:10px 0 0}\
.gg-sb{color:var(--txt-green)}.gg-ds{color:var(--txt-red)}.gg-vl{color:var(--txt-amber)!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  // Quadradinho com nota. null = sem nota que valha: quem chama usa o tileInfo (só o link).
  function tileNota(loja, ds, hoje) {
    var a = ds && ds[0]; if (!a || !link(loja) || a.data > hoje) return null;
    var i = idade(a.data, hoje); if (i > DIAS_MAX) return null;
    var d = dif(ds), nv = novasDe(ds);
    return { k: 'google', rotulo: 'Google', valor: n1(a.nota) + ' ★', cor: i > 1 ? 'amber' : '', detalhe: (i > 1 ? 'nota de ' : '') + quando(a.data, hoje),
      pos: i > 1 ? '' : d < 0 ? '▼ caiu ' + n1(-d) : d > 0 ? '▲ subiu ' + n1(d) : nv ? pl(nv, 'nova', 'novas') : '' };
  }
  // O que abre ao tocar (Home) e na ficha da loja (Painel). A loja recebe do banco só os pontos
  // que pode ver (`ocultas` = quantos ficaram de fora); mestre recebe todos, com a etiqueta.
  function card(loja, ds, hoje) {
    css();
    var a = ds[0], b = ds[1], d = dif(ds), i = idade(a.data, hoje), nv = novasDe(ds), rs = recentes(ds, hoje);
    var oc = ds.filter(function (x) { return idade(x.data, hoje) <= DIAS_RECENTES; }).reduce(function (s, x) { return s + x.ocultas; }, 0);
    var hora = a.em ? new Date(a.em) : null;
    return '<div class="gg-card gg-topo"><div class="gg-gde">' + n1(a.nota) + '</div><p><b class="' + (i > 1 ? 'gg-vl' : '') + '">Nota de ' + esc(quando(a.data, hoje)) + '</b>' +
      (b ? (d ? '<span class="' + (d < 0 ? 'gg-ds' : 'gg-sb') + '">' + (d < 0 ? 'Caiu ' : 'Subiu ') + n1(Math.abs(d)) + ' desde ' + dm(b.data) + '</span>' : 'Igual a ' + dm(b.data)) + '<br>' : '') +
      (a.total != null ? a.total.toLocaleString('pt-BR') + ' avaliações' : '') + (nv ? (a.total != null ? ', ' : '') + pl(nv, 'nova', 'novas') : '') + '</p></div>' +
      '<div class="gg-card"><div class="gg-h">Avaliações recentes</div>' +
      rs.map(function (r) { return '<div class="gg-rv">' + estrelas(r.e) + ' <small>' + (r.doResumo ? 'no resumo de ' : '') + dm(r.dia) + '</small>' + (r.so ? ' <span class="gg-so">Só mestre</span>' : '') + '<p>' + (esc(r.texto) || 'Sem comentário no resumo') + '</p></div>'; }).join('') +
      (oc ? '<div class="gg-rv">' + (rs.length ? 'Mais ' : '') + pl(oc, 'avaliação', 'avaliações') + ' no Google Maps.</div>' : !rs.length ? '<div class="gg-rv">Nenhuma nos últimos dias.</div>' : '') + '</div>' +
      '<a class="gg-bt p" href="' + esc(link(loja)) + '" target="_blank" rel="noopener noreferrer">Ver no Google Maps</a>' +
      (b ? '<div class="gg-card"><div class="gg-h">Últimos dias</div><div class="gg-hs">' + ds.slice(0, 5).reverse().map(function (x) { return '<div><b>' + n1(x.nota) + '</b>' + dm(x.data) + '</div>'; }).join('') + '</div></div>' : '') +
      '<p class="gg-fonte">Fonte: Google Maps. Informado em ' + dm(hora ? isoLocal(hora) : a.data) + (hora ? ' às ' + hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '') + '.</p>';
  }
  function isoLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function somaDias(iso, n) { var x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

  window.gnGoogleNota = { link: link, tileInfo: tileInfo, abrir: abrir, _busca: GN_GOOGLE_BUSCA,
    porLoja: porLoja, tileNota: tileNota, card: card, recentes: recentes, dif: dif, novasDe: novasDe, idade: idade, quando: quando,
    estrelas: estrelas, css: css, esc: esc, dm: dm, n1: n1, pl: pl, isoLocal: isoLocal, somaDias: somaDias, DIAS_MAX: DIAS_MAX, JANELA: 35 };
})();
