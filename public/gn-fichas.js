/* ── Fichas técnicas (29/11/2026) ──────────────────────────────────────────────────────
   "Iniciar com essa base, deixar os itens com a observação de confirmar se está certo, pra
   eu poder corrigir. Sobre o valor, o ideal seria buscar do catálogo do app Pedido, que é
   atualizado toda semana."
   Base: Caderno Oficial de Fichas Técnicas (184 fichas, custos de 09/04/2026) casado com o
   cardápio de 19/11/2026 → gn_fichas_tecnicas. Toda ficha nasce "a confirmar"; as que têm
   problema detectado carregam os motivos.
   Custo de hoje de cada ingrediente, por ordem:
     1. sub-ficha (ficha de produção: arroz, carne de sol prod, bases…): o custo do caderno
        corrigido pela variação do custo da própria sub-ficha — não depende de unidade;
     2. catálogo do Pedido (gn_catalogo, RJ), pelo vínculo do ingrediente (gn_fichas_vinculos,
        um por NOME de ingrediente: corrigir uma vez vale pra todas as fichas):
        qtd × fator × preço por unidade do catálogo (kg, L ou un — caixa ÷ unidades,
        saco de 20 kg ÷ 20…);
     3. sem vínculo ou sem preço: o custo do caderno, marcado como "de abril".
   Leitura livre; gravação pelas RPCs gn_ficha_salvar / gn_ficha_vinculo_salvar (o Painel só
   mostra os botões pro mestre). Maglia: o cardápio e as fichas são os mesmos da rede.
   Tela "como o PDF" (24/12/2026, pedido do Tiago): cardápio por categoria → toca no prato e abre a
   ficha (preço, custo, CMV, lucro; item por item com quantidade em g/kg/ml/L/un, preço cheio e custo
   no prato); sub-ficha em vermelho abre a receita. A tela mostra gramas, o banco guarda como sempre
   (KG/L): quem converte é `unidadeDe`/`mede`/`lerQtd`. */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
  var CMV_IDEAL = 29;

  function get(url, ctx) { return window.gnFetchJson(SB_URL + '/rest/v1/' + url, H, 'fichas:' + ctx, null, { gnJunto: true }); }
  function rpc(nome, corpo) {
    return fetch(SB_URL + '/rest/v1/rpc/' + nome, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify(corpo) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.message) || ('HTTP ' + r.status)); return j; }); });
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function up(s) { return String(s || '').trim().toUpperCase(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function brl(v) { return v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pct(v) { return v == null ? '—' : v.toFixed(1).replace('.', ',') + '%'; }

  // Preço do catálogo por unidade-base (kg, l ou un), quando dá pra deduzir do cadastro:
  // KG direto; saco/caixa com "NN kg" no nome ÷ NN; caixa com und_por_caixa ÷ unidades;
  // pote/unidade com "500G"/"1LT" no nome → por kg/L; unidade simples → por unidade.
  function precoUnit(c) {
    var custo = num(c && c.custo); if (!custo) return null;
    var u = up(c.und), x = num(c.und_por_caixa), nome = String(c.produto || '');
    // "gm" também é grama (catálogo: "Goiabada Cascão 500gm" — sem ele o preço ficava por barra
    // e a ficha, que pede kg, baixava metade; 05/12/2026).
    var m = nome.match(/(\d+(?:[.,]\d+)?)\s*(KG|L|LT|LITROS|G|GM|GR|GRAMAS|ML)\b/i);
    var q = m ? num(m[1]) : null, uq = m ? m[2].toUpperCase() : null;
    // Pacote com N peças do peso do nome ("CARNE HAMBURGUER 120G (6)" = 6 × 120 g = 0,72 kg):
    // sem isso o preço do pacote virava o preço de 120 g e cada hambúrguer custava o pacote
    // inteiro (10/12/2026). Só vale com o "(N)" logo depois do peso.
    var mp = m && u === 'PCT' ? nome.slice(m.index + m[0].length).match(/^\s*\(\s*(\d+)\s*(?:UN\w*)?\s*\)/i) : null;
    if (mp && num(mp[1]) > 1) q = q * num(mp[1]);
    if (u === 'KG') return { preco: custo, base: 'kg' };
    if (u === 'SC' && m && uq === 'KG') return { preco: custo / q, base: 'kg' };
    if (u === 'CX' && x) return { preco: custo / x, base: 'un' };
    if (['UND', 'PT', 'PCT', 'BB'].indexOf(u) >= 0 && m) {
      if (uq === 'KG') return { preco: custo / q, base: 'kg' };
      if (uq === 'G' || uq === 'GM' || uq === 'GR' || uq === 'GRAMAS') return { preco: custo / (q / 1000), base: 'kg' };
      if (uq === 'L' || uq === 'LT' || uq === 'LITROS') return { preco: custo / q, base: 'l' };
      if (uq === 'ML') return { preco: custo / (q / 1000), base: 'l' };
    }
    if (u === 'UND' || u === 'PCT' || u === 'PT') return { preco: custo, base: u === 'UND' ? 'un' : 'pct' };
    return null;
  }
  function somaCaderno(f) { return (f.ingredientes || []).reduce(function (s, i) { return s + (num(i.custo_caderno) || 0); }, 0); }

  // Custo de hoje de uma ficha: { total, antigo (parte que ainda é custo de abril), linhas }.
  // d = { fichas: {num: ficha}, vinc: {INSUMO: vínculo}, cat: {item_id: item} }.
  function custoFicha(d, numF, pilha) {
    pilha = pilha || [];
    d._memo = d._memo || {};
    if (d._memo[numF] && !pilha.length) return d._memo[numF];
    var f = d.fichas[numF]; if (!f) return { total: 0, antigo: 0, linhas: [] };
    var total = 0, antigo = 0, linhas = [];
    (f.ingredientes || []).forEach(function (i) {
      var v = d.vinc[up(i.insumo)], q = num(i.qtd), cc = num(i.custo_caderno), val = null, fonte = 'sem', det = '';
      // Quantidade corrigida (24/12/2026): custo_caderno é o custo da quantidade ANTIGA (qtd_caderno, gravada
      // na 1ª correção). Sem esta proporção, corrigir a quantidade de sub-ficha ou de item sem preço no
      // catálogo não mudava o custo. custo_caderno fica como está: é a base da variação (somaCaderno).
      var qc = num(i.qtd_caderno); if (cc && qc > 0 && q != null) cc = cc * q / qc;
      if (v && v.tipo === 'subficha' && v.ficha && d.fichas[v.ficha] && pilha.indexOf(v.ficha) < 0 && v.ficha !== numF) {
        var sf = d.fichas[v.ficha], sc = custoFicha(d, v.ficha, pilha.concat([numF])).total, s0 = somaCaderno(sf), rend = num(sf.rendimento);
        // cc/s0 é a fração do lote que o prato usava em abril, medida no rendimento do caderno.
        // Rendimento corrigido pro peso pronto (rendimento_caderno guarda o antigo): a mesma
        // quantidade no prato passa a ser fração menor do lote — igual ao que o estoque baixa.
        var rc = num(sf.rendimento_caderno), ajR = rc > 0 && rend > 0 ? rc / rend : 1;
        // Rendimento confirmado na tela (rendimento_und, 24/12/2026): quantidade × custo da receita ÷ rendimento,
        // a mesma conta do estoque. Em outra unidade (1 pct de uma receita em kg) não há como converter: fica a proporção.
        var ru = undRend(sf), iu = ru && q != null && rend > 0 ? unidadeDe(d, i).u : null, qb = iu === 'ml' || iu === 'g' ? q / 1000 : q;
        if (iu && familia(iu) === familia(ru)) { val = qb * (num(v.fator) || 1) * sc / rend; fonte = 'subficha'; }
        else if (cc && s0) { val = cc * sc / s0 * ajR; fonte = 'subficha'; }
        else if (q && rend) { val = q * sc / rend; fonte = 'subficha'; }
        det = 'ficha ' + String(v.ficha).padStart(3, '0') + ' ' + sf.nome;
      } else if (v && v.tipo === 'catalogo' && v.item_id && d.cat[v.item_id] && q != null && v.status !== 'sem_vinculo') {
        var p = precoUnit(d.cat[v.item_id]);
        if (p) { val = q * (num(v.fator) || 1) * p.preco; fonte = 'catalogo'; det = d.cat[v.item_id].produto + ' · ' + brl(p.preco) + '/' + p.base + ((num(v.fator) || 1) !== 1 ? ' × ' + String(+(+v.fator).toFixed(4)).replace('.', ',') : ''); }
        else det = d.cat[v.item_id].produto + ' (sem preço no catálogo)';
      }
      if (val == null) { if (cc) { val = cc; antigo += cc; fonte = 'abril'; } else fonte = 'sem'; }
      total += val || 0;
      linhas.push({ insumo: i.insumo, qtd: q, und: i.und, valor: val, fonte: fonte, det: det, vinculo: v || null, custo_caderno: num(i.custo_caderno), ref: i.custo_ref || null });
    });
    var r = { total: total, antigo: antigo, linhas: linhas };
    if (!pilha.length) d._memo[numF] = r;
    return r;
  }
  // Ficha de PRODUÇÃO ligada a uma guarnição do cardápio (arroz, feijão, farofa…) é o LOTE
  // (ex.: 5,85 kg de arroz): dividir pelo preço da porção dava CMV de 899%. Sem a ficha da
  // porção vendida, não há CMV — fica `semPorcao`.
  function cmvDe(d, f) {
    var c = custoFicha(d, f.num).total, lote = f.tipo === 'producao', inc = !lote && incompleta(f, c);
    return (f.cardapio || []).map(function (it) { return { item: it.item, preco: it.preco, cat: it.cat, cmv: !lote && !inc && it.preco ? c / it.preco * 100 : null, semPorcao: lote, incompleta: inc }; });
  }
  // Prato sem quantidade em algum ingrediente (Linguiça Croc) saía com CMV 0,0%: é ficha incompleta.
  function incompleta(f, total) { return !total || (f.ingredientes || []).some(function (i) { return num(i.qtd) == null; }); }

  // ── Unidade de cada ingrediente ─────────────────────────────────────────────────────
  // → { u: 'kg'|'l'|'un'|'pct'|'ml'|outra, conferir }. O caderno tem ~180 ingredientes sem unidade ou com
  // "Unid" em 0,3: o custo sempre foi quantidade × preço da unidade do catálogo, então vale a do catálogo.
  // "ML" com 0,05 é litro (50 ml). `conferir` = deduzida; some quando o mestre confirma na correção.
  var UNID = { KG: 'kg', KGS: 'kg', L: 'l', LT: 'l', LITRO: 'l', LITROS: 'l', UNID: 'un', 'UNID.': 'un', UND: 'un', UN: 'un', ML: 'ml', PCT: 'pct', G: 'g', GR: 'g' };
  function undRend(f) { return f && f.rendimento_und ? UNID[up(f.rendimento_und)] || null : null; }
  function familia(u) { return u === 'l' || u === 'ml' || u === 'g' ? 'kg' : u; }   // litro ≈ quilo, como no estoque
  function unidadeDe(d, i) {
    var t = up(i.und), u = t ? UNID[t] || t.toLowerCase() : null, q = num(i.qtd), v = d.vinc[up(i.insumo)];
    if (u === 'ml' && q != null && q < 1) return { u: 'l', conferir: false };
    var cat = v && v.tipo === 'catalogo' ? d.cat[v.item_id] : null, p = cat ? precoUnit(cat) : null, base = p ? p.base : null, ft = (v && num(v.fator)) || 1, um = ft > 0.5 && ft < 2;
    if (u === 'un' && !i.und_ok && q != null && q < 1 && um && (base === 'kg' || base === 'un')) return { u: 'kg', conferir: true };
    if (u) return { u: u, conferir: false };
    var ur = v && v.tipo === 'subficha' ? undRend(d.fichas[v.ficha]) : null;
    if (ur && q != null) return { u: ur, conferir: true };   // sem unidade escrita: a da receita
    if (q == null) return { u: null, conferir: false };
    return { u: base === 'l' && q < 5 ? 'l' : base === 'kg' && um ? 'kg' : q % 1 === 0 ? 'un' : 'kg', conferir: true };
  }
  function nBr(v, max) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: max }); }
  function mede(q, u) {
    if (q == null) return '—';
    if (u === 'kg') return Math.abs(q) < 1 ? nBr(q * 1000, 1) + ' g' : nBr(q, 3) + ' kg';
    if (u === 'l') return Math.abs(q) < 1 ? nBr(q * 1000, 1) + ' ml' : nBr(q, 3) + ' L';
    return nBr(q, 3) + (u ? ' ' + u : '');
  }
  // O que foi digitado + a unidade escolhida → { qtd, u } na unidade em que a ficha guarda.
  function lerQtd(txt, un) {
    var s = String(txt == null ? '' : txt).trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) && (un === 'g' || un === 'ml' || s.indexOf(',') > 0)) s = s.replace(/\./g, '');
    var q = num(s), pequena = un === 'g' || un === 'ml';
    return { qtd: q == null ? null : pequena ? +(q / 1000).toFixed(7) : q, u: { g: 'kg', kg: 'kg', ml: 'l', L: 'l' }[un] || un };
  }

  // Preço do item do Vendidos NAQUELE dia (17/12/2026, cardápio novo): preco_hist guarda
  // [{ate, preco}] — o preço que valeu até aquela data. Sem histórico, o preço de hoje.
  // `loja` (userKey, 23/12/2026): o cardápio vira loja por loja (por_loja). A entrada da loja vale
  // do `inicio` dela até o `fim` (véspera da última virada; sem `fim` = ainda falta loja); fora
  // disso, e sem loja, vale a linha do item.
  function precoEm(c, iso, loja) {
    if (!c) return null;
    var e = loja && c.por_loja ? c.por_loja[loja] : null, dia = iso ? String(iso).slice(0, 10) : null;
    if (e && e.acao === 'preco' && e.preco != null && (!dia || dia >= e.inicio) && (!e.fim || (dia && dia <= e.fim))) return num(e.preco);
    var h = (c.preco_hist || []).filter(function (x) { return x && x.ate; }).slice().sort(function (a, z) { return a.ate < z.ate ? -1 : 1; });
    for (var k = 0; k < h.length; k++) if (iso && String(iso).slice(0, 10) <= h[k].ate) return num(h[k].preco);
    return num(c.preco);
  }

  // Item que alguma loja usa ou usou: ativo, saiu com data (`ate`), ou já é do cardápio novo de
  // alguma loja (por_loja) enquanto a rede não virou inteira.
  function emUso(c) { return !!c && (c.ativo !== false || !!c.ate || Object.keys(c.por_loja || {}).length > 0); }

  // Preço do item num grupo de lojas (qtdPorLoja {loja: q}): com lojas no cardápio novo e outras no
  // antigo, a média pesada pelo que cada uma vendeu. Preço igual em todas = o próprio preço.
  function precoMedio(c, iso, qtdPorLoja) {
    var ls = Object.keys(qtdPorLoja || {}).filter(function (l) { return qtdPorLoja[l] > 0; }), s = 0, q = 0, vistos = {}, falta = false;
    ls.forEach(function (l) { var p = precoEm(c, iso, l); if (p == null) { falta = true; return; } vistos[p] = 1; s += p * qtdPorLoja[l]; q += qtdPorLoja[l]; });
    var k = Object.keys(vistos);
    return !ls.length || falta || !q ? precoEm(c, iso) : k.length === 1 ? num(k[0]) : s / q;
  }

  function carregar() {
    return Promise.all([
      get('gn_fichas_tecnicas?select=*&order=num.asc', 'fichas'),
      get('gn_fichas_vinculos?select=*', 'vinculos'),
      get('gn_catalogo?ativo=eq.true&or=(regiao.is.null,regiao.neq.SP)&select=item_id,produto,und,custo,und_por_caixa,atualizado_em&order=produto.asc', 'catalogo'),
    ]).then(function (r) {
      if (!r[0] || !r[1] || !r[2]) return { erro: true };
      var d = { fichas: {}, vinc: {}, cat: {}, catLista: r[2] };
      r[0].forEach(function (f) { d.fichas[f.num] = f; });
      r[1].forEach(function (v) { d.vinc[up(v.insumo)] = v; });
      r[2].forEach(function (c) { d.cat[c.item_id] = c; });
      return d;
    });
  }

  // ── Tela ────────────────────────────────────────────────────────────────────────────
  var _est = new WeakMap();
  var FILTROS = [['cardapio', 'Cardápio'], ['alto', 'CMV acima de 30%'], ['producao', 'Produção'], ['pend', 'Com pendência'], ['fora', 'Fora do cardápio'], ['confirmadas', 'Confirmadas'], ['todas', 'Todas']];
  var SEM_CUSTO = ['cardapio', 'producao', 'todas'];   // filtros que não falam de custo nem de correção
  var CATS = ['NOVIDADES', 'DESTAQUES', 'SÓ TEM AQUI', 'PETISCOS', 'PASTÉIS', 'CUSCUZ', 'BAHIA', 'CAMBADA', 'PF', 'EXECUTIVO', 'LANCHINHO', 'GUARNIÇÕES', 'SOBREMESAS', 'DRINKS', 'BEBIDAS'];
  var VERM = '#a81e17';   // faixa da ficha (texto branco em cima, claro e escuro)
  function n3(n) { return String(n).padStart(3, '0'); }
  function semAc(s) { return up(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  var C = { ok: 'var(--txt-green,#15803d)', warn: 'var(--txt-amber,#b45309)', bad: 'var(--txt-red,#b91c1c)', mut: 'var(--t3,#64748b)', t1: 'var(--t1,#111)', t2: 'var(--t2,#334155)', s2: 'var(--s2,#fff)', b1: 'var(--b1,rgba(0,0,0,.1))', fill: 'var(--fill-sutil,rgba(0,0,0,.04))' };

  function render(el, opts) {
    var st = _est.get(el) || { filtro: 'cardapio', busca: '', aberta: null, pilha: [], edit: null };
    st.opts = opts || st.opts || {};
    _est.set(el, st);
    el.innerHTML = '<div style="padding:16px;text-align:center;font-size:12px;color:' + C.mut + '">Carregando as fichas…</div>';
    return carregar().then(function (d) { st.d = d; desenhar(el); return d; });
  }
  function lista(st) {
    var d = st.d, b = semAc(st.busca);
    return Object.keys(d.fichas).map(function (k) { return d.fichas[k]; }).filter(function (f) {
      if (b && semAc(f.nome).indexOf(b) < 0 && !(f.cardapio || []).some(function (c) { return semAc(c.item).indexOf(b) >= 0; })) return false;
      if (st.filtro === 'alto') return cmvDe(d, f).some(function (x) { return x.cmv > 30; });
      if (st.filtro === 'fora') return f.tipo !== 'producao' && !(f.cardapio || []).length;
      if (st.filtro === 'pend') return f.status !== 'confirmada' && (f.motivos || []).length;
      if (st.filtro === 'cardapio') return (f.cardapio || []).length;
      if (st.filtro === 'producao') return f.tipo === 'producao';
      if (st.filtro === 'confirmadas') return f.status === 'confirmada';
      return true;
    }).sort(function (a, z) {
      if (st.filtro === 'cardapio' || st.filtro === 'alto') { var ca = (cmvDe(d, a)[0] || {}).cmv || 0, cz = (cmvDe(d, z)[0] || {}).cmv || 0; return cz - ca; }
      return a.num - z.num;
    });
  }
  // Relatório (08/12/2026, "a opção de relatórios dessas abas"): o que está na tela — a ficha
  // aberta (ingrediente por ingrediente) ou a lista do filtro (custo de hoje e CMV).
  // → { titulo, subtitulo, kpis, html (PDF), texto (WhatsApp) } ou null se ainda não carregou.
  function relatorio(el) {
    var st = _est.get(el), d = st && st.d;
    if (!d || d.erro) return null;
    d._memo = {};
    var E = window.gnPdfEsc || esc, agora = window.gnPdfAgora ? window.gnPdfAgora() : '';
    var tdp = 'padding:5px 7px;border-bottom:1px solid #eee;font-size:8.5pt;text-align:right;white-space:nowrap', tdl = tdp.replace('text-align:right', 'text-align:left') + ';white-space:normal';
    var nomeFiltro = (FILTROS.filter(function (x) { return x[0] === st.filtro; })[0] || [0, 'Todas'])[1];
    var fonteTxt = { catalogo: 'catálogo', subficha: 'sub-ficha', abril: 'abril', sem: 'sem preço' };
    var f = st.aberta != null ? d.fichas[st.aberta] : null;
    if (f) {
      var c = custoFicha(d, f.num), cm = cmvDe(d, f), nn = n3(f.num);
      var T = ['📒 *Ficha ' + nn + ' — ' + f.nome + '*', 'Custo de hoje: ' + brl(c.total) + (c.antigo ? ' (' + brl(c.antigo) + ' ainda de abril)' : '') + (f.rendimento ? ' · rende ' + String(f.rendimento).replace('.', ',') : '')];
      cm.forEach(function (x) { T.push(x.semPorcao ? x.item + ': falta a ficha da porção' : x.incompleta ? x.item + ': ' + brl(x.preco) + ' → ficha incompleta, sem CMV' : x.item + ': ' + brl(x.preco) + ' → CMV ' + pct(x.cmv)); });
      T.push('');
      c.linhas.forEach(function (l) { T.push('• ' + l.insumo + ' — ' + (l.qtd == null ? '' : mede(l.qtd, unidadeDe(d, l).u) + ' · ') + brl(l.valor) + ' (' + (fonteTxt[l.fonte] || l.fonte) + ')'); });
      var html = '<h2 class="sec">Ingredientes</h2><table><thead><tr><th style="text-align:left">Ingrediente</th><th>Quantidade</th><th>Preço cheio</th><th>Custo no prato</th><th style="text-align:left">Fonte do preço</th></tr></thead><tbody>' +
        c.linhas.map(function (l) { return '<tr><td style="' + tdl + '">' + E(l.insumo) + '</td><td style="' + tdp + '">' + E(mede(l.qtd, unidadeDe(d, l).u)) + '</td><td style="' + tdp + '">' + E(precoCheio(l, unidadeDe(d, l).u)) + '</td><td style="' + tdp + ';font-weight:700">' + brl(l.valor) + '</td><td style="' + tdl + '">' + E((fonteTxt[l.fonte] || l.fonte) + (l.det ? ' — ' + l.det : '')) + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td style="' + tdl + '">Custo total</td><td></td><td></td><td style="' + tdp + '">' + brl(c.total) + '</td><td></td></tr></tfoot></table>';
      if (cm.length) html += '<h2 class="sec">No cardápio</h2><table><thead><tr><th style="text-align:left">Item</th><th>Preço</th><th>CMV</th></tr></thead><tbody>' + cm.map(function (x) { return '<tr><td style="' + tdl + '">' + E(x.item) + '</td><td style="' + tdp + '">' + brl(x.preco) + '</td><td style="' + tdp + ';font-weight:700;color:' + (x.cmv > 30 ? '#b91c1c' : '#1A1D23') + '">' + (x.semPorcao ? 'falta a porção' : x.incompleta ? 'incompleta' : pct(x.cmv)) + '</td></tr>'; }).join('') + '</tbody></table>';
      html += '<div class="det">Custo de hoje: preço atual do catálogo do Pedido; o que não tem vínculo ainda usa o custo do caderno de abril. Status: ' + (f.status === 'confirmada' ? 'confirmada' : 'a confirmar') + '.</div>';
      return { titulo: 'Ficha ' + nn + ' — ' + f.nome, tituloDoc: 'Ficha ' + nn + ' — ' + f.nome, subtitulo: 'gerado em ' + agora, texto: T.join('\n'), html: html,
        kpis: [{ label: 'Custo de hoje', valor: brl(c.total), sub: c.antigo ? brl(c.antigo) + ' de abril' : 'tudo pelo catálogo' }, { label: 'CMV', valor: cm.length && !cm[0].semPorcao ? pct(cm[0].cmv) : '—', sub: cm.length ? cm[0].item : 'fora do cardápio' }, { label: 'Ingredientes', valor: String(c.linhas.length), sub: c.linhas.filter(function (l) { return l.fonte === 'sem'; }).length + ' sem preço' }] };
    }
    var fl = lista(st), todas = Object.keys(d.fichas).map(function (k) { return d.fichas[k]; });
    var acima = todas.filter(function (x) { return (x.cardapio || []).length && cmvDe(d, x).some(function (y) { return y.cmv > 30; }); }).length;
    var pend = todas.filter(function (x) { return x.status !== 'confirmada' && (x.motivos || []).length; }).length;
    var linhas = fl.map(function (x) { var c = custoFicha(d, x.num), cm = cmvDe(d, x); return { f: x, c: c, cm: cm }; });
    var cmvTxt = function (cm) { return cm.length && cm[0].semPorcao ? 'falta a porção' : cm.length && cm[0].incompleta ? 'ficha incompleta' : cm.map(function (y) { return pct(y.cmv); }).join(' · '); };
    var T2 = ['📒 *Fichas técnicas — ' + nomeFiltro + '*' + (st.busca ? ' (busca: ' + st.busca + ')' : ''), fl.length + ' ficha(s) · ' + pend + ' com pendência · ' + acima + ' com CMV > 30%', ''];
    linhas.slice(0, 60).forEach(function (o) { T2.push(String(o.f.num).padStart(3, '0') + ' ' + o.f.nome + ' — ' + brl(o.c.total) + (o.cm.length ? ' · CMV ' + cmvTxt(o.cm) : '') + (o.f.status === 'confirmada' ? ' ✓' : '')); });
    if (linhas.length > 60) T2.push('… e mais ' + (linhas.length - 60) + ' no PDF');
    var html2 = '<table><thead><tr><th style="text-align:left">Nº</th><th style="text-align:left">Ficha</th><th>Custo hoje</th><th>De abril</th><th style="text-align:left">Cardápio</th><th>CMV</th><th style="text-align:left">Status</th></tr></thead><tbody>' +
      linhas.map(function (o) { var alto = o.cm.some(function (y) { return y.cmv > 30; }); return '<tr><td style="' + tdl + '">' + String(o.f.num).padStart(3, '0') + '</td><td style="' + tdl + ';font-weight:700">' + E(o.f.nome) + (o.f.tipo !== 'prato' ? ' <span style="color:#888">' + (o.f.tipo === 'producao' ? 'produção' : 'funcionário') + '</span>' : '') + '</td><td style="' + tdp + '">' + brl(o.c.total) + '</td><td style="' + tdp + '">' + (o.c.antigo ? brl(o.c.antigo) : '—') + '</td><td style="' + tdl + '">' + E(o.cm.map(function (y) { return y.item + ' ' + brl(y.preco); }).join(' · ')) + '</td><td style="' + tdp + ';font-weight:700;color:' + (alto ? '#b91c1c' : '#1A1D23') + '">' + E(cmvTxt(o.cm) || '—') + '</td><td style="' + tdl + '">' + (o.f.status === 'confirmada' ? '✓ confirmada' : (o.f.motivos || []).length ? '⚠ ' + o.f.motivos.length + ' a ver' : 'a confirmar') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="det">Custo de hoje pelo catálogo do Pedido; "de abril" é a parte que ainda usa o caderno (ingrediente sem vínculo). CMV = custo ÷ preço do cardápio; ficha de produção é o lote e não tem CMV.</div>';
    return { titulo: 'Fichas técnicas — ' + nomeFiltro, tituloDoc: 'Fichas técnicas — ' + nomeFiltro, subtitulo: fl.length + ' ficha(s)' + (st.busca ? ' · busca "' + st.busca + '"' : '') + ' · gerado em ' + agora, texto: T2.join('\n'), html: html2,
      kpis: [{ label: 'Fichas', valor: String(todas.length), sub: fl.length + ' neste filtro' }, { label: 'Com pendência', valor: String(pend), sub: 'a corrigir' }, { label: 'CMV > 30%', valor: String(acima), sub: 'do cardápio' }] };
  }

  // Preço da unidade em que a ficha guarda (R$/kg, R$/L, R$/un): custo ÷ quantidade, como no PDF.
  function precoCheio(l, u) { return l.valor && l.qtd ? brl(l.valor / l.qtd) + (u ? '/' + (u === 'l' ? 'L' : u) : '') : '—'; }
  // Fora do Painel (02/01/2027, gn-fichas-ver.js): a mesma ficha, só para ler. `semCusto` mostra só
  // ingrediente e quantidade (quem não é mestre/compras); `onde` diz onde se corrige.
  function semCusto(st) { return !!st.opts.semCusto; }
  function soMestre(st) { return 'Só o mestre edita' + (st.opts.onde ? ', em ' + st.opts.onde : ''); }
  function ehMestre(st) { return !!(st.opts.podeEditar && st.opts.podeEditar()); }
  var CSS = '<style>.fichas{color:var(--t1,#111)}.fichas button{font-family:inherit;cursor:pointer}.fichas .fx-cat{font-size:15px;font-weight:900;color:var(--txt-red,#b91c1c);padding:16px 0 4px;border-bottom:2px solid ' + VERM + '}' +
    '.fichas .fichas-cab{display:grid;grid-template-columns:minmax(0,1fr) auto 58px;gap:10px;align-items:center;width:100%;min-height:48px;padding:7px 0;border:0;border-bottom:1px solid var(--b1,rgba(0,0,0,.1));background:none;color:inherit;text-align:left}' +
    '.fichas .fx-n{font-size:13px;font-weight:700;overflow-wrap:anywhere}.fichas .fx-n small{display:block;font-size:10.5px;font-weight:600;color:var(--t3,#64748b)}.fichas .fx-p{font-size:12.5px;white-space:nowrap;font-variant-numeric:tabular-nums}.fichas .fx-c{font-size:13px;font-weight:800;text-align:right;font-variant-numeric:tabular-nums}' +
    '.fichas .fx-top{background:' + VERM + ';color:#fff;padding:6px 14px 14px}.fichas .fx-volta{border:0;background:none;color:#fff;font-size:13px;font-weight:700;min-height:44px;padding:0 10px 0 0;text-align:left;text-decoration:underline;text-underline-offset:3px}' +
    '.fichas .fx-tit{font-size:23px;line-height:1.1;font-weight:900;overflow-wrap:anywhere}.fichas .fx-sub{font-size:12px;margin-top:4px;color:#ffe3df}.fichas .fx-corpo{padding:0 14px 14px}' +
    '.fichas .fx-nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-bottom:2px solid ' + VERM + '}.fichas .fx-nums>div{padding:11px 10px 9px;border-left:1px solid var(--b1,rgba(0,0,0,.1))}.fichas .fx-nums>div:first-child{border-left:0;padding-left:0}.fichas .fx-nums small{display:block;font-size:11.5px;color:var(--t3,#64748b)}.fichas .fx-nums b{font-size:19px;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}' +
    '.fichas table.fx-t{width:100%;border-collapse:collapse;margin-top:8px;font-variant-numeric:tabular-nums}.fichas .fx-t th{font-size:10.5px;font-weight:700;color:var(--t3,#64748b);text-align:right;padding:6px 0 5px 7px;border-bottom:1px solid var(--t1,#111);vertical-align:bottom;line-height:1.15}.fichas .fx-t td{font-size:12px;padding:9px 0 9px 7px;border-bottom:1px solid var(--b1,rgba(0,0,0,.1));text-align:right;white-space:nowrap}' +
    '.fichas .fx-t th:first-child,.fichas .fx-t td:first-child{text-align:left;padding-left:0;white-space:normal;overflow-wrap:anywhere}.fichas .fx-t td small{display:block;font-size:10.5px;font-weight:600;white-space:normal;line-height:1.35}.fichas .fx-t tfoot td{border-bottom:0;border-top:2px solid var(--t1,#111);font-size:14px;font-weight:900}' +
    '.fichas .fe-sub{border:0;background:none;padding:4px 0;min-height:30px;font-size:12px;font-weight:800;color:var(--txt-red,#b91c1c);text-align:left;text-decoration:underline;text-underline-offset:3px}.fichas .fx-nota{font-size:11.5px;color:var(--t2,#334155);line-height:1.45;margin-top:8px}' +
    '.fichas .fx-ac{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}.fichas .fx-ac button{min-height:44px}.fichas .fx-l{border-bottom:1px solid var(--b1,rgba(0,0,0,.1));padding:9px 0}.fichas .fx-l>div{display:flex;gap:6px;align-items:center}.fichas .fx-l>div+div{margin-top:6px}.fichas .fx-rend>.fx-nota,.fichas .fx-rend>.fr-efeito,.fichas .fx-rend>.fr-sug{display:block}' +
    '.fichas .fx-l input,.fichas .fx-l select{height:44px;font-size:16px;font-family:inherit;border:1px solid var(--b1,rgba(0,0,0,.2));border-radius:8px;background:var(--s2,#fff);color:var(--t1,#111);padding:0 8px;box-sizing:border-box}.fichas .fe-ins{flex:1;min-width:0}.fichas .fe-qtd{width:92px;text-align:right}.fichas .fe-und{width:78px}.fichas .fe-custo{flex:1;text-align:right;font-size:13px;font-weight:800;white-space:nowrap}.fichas .fe-del{width:44px;height:44px;flex:none;border:0;background:none;font-size:15px;color:var(--txt-red,#b91c1c)}' +
    '@media(max-width:560px){.fichas .fx-nums{grid-template-columns:repeat(2,minmax(0,1fr))}.fichas .fx-nums>div:nth-child(odd){border-left:0;padding-left:0}.fichas .fx-nums>div:nth-child(n+3){border-top:1px solid var(--b1,rgba(0,0,0,.1))}}</style>';
  var CAIXA = 'background:' + C.s2 + ';border:1px solid ' + C.b1 + ';border-radius:14px;overflow:hidden';

  function desenhar(el) {
    var st = _est.get(el), d = st.d;
    if (!d || d.erro) { el.innerHTML = '<div style="padding:16px;font-size:12px;color:' + C.bad + '">Não deu pra carregar as fichas agora. Tente de novo.</div>'; return; }
    d._memo = {};
    if (st.aberta != null && d.fichas[st.aberta]) el.innerHTML = CSS + '<div class="fichas" style="' + CAIXA + '">' + detalhe(st, d.fichas[st.aberta], custoFicha(d, st.aberta)) + '</div>';
    else { st.aberta = null; el.innerHTML = CSS + '<div class="fichas" style="' + CAIXA + '">' + cardapio(st) + '</div>'; }
    ligar(el);
  }
  // Receita cujo custo usado nos pratos não bate (10%+) com custo ÷ rendimento → { num: { uso, rec } }.
  // Só as de rendimento ainda não confirmado: confirmado, a conta é uma só.
  function divergencias(d) {
    var m = d._memo = d._memo || {}; if (m._div) return m._div;
    var r = {};
    Object.keys(d.fichas).forEach(function (k) {
      custoFicha(d, +k).linhas.forEach(function (l) {
        var v = l.vinculo, s = l.fonte === 'subficha' && v ? d.fichas[v.ficha] : null, rd = s ? num(s.rendimento) : null;
        if (!s || !(rd > 0) || !l.qtd || undRend(s) || ['kg', 'l'].indexOf(unidadeDe(d, l).u) < 0) return;
        var rec = custoFicha(d, v.ficha).total / rd, uso = l.valor / l.qtd;
        if (rec > 0 && Math.abs(uso / rec - 1) > 0.1 && (!r[v.ficha] || uso > r[v.ficha].uso)) r[v.ficha] = { uso: uso, rec: rec };
      });
    });
    return (m._div = r);
  }
  // Uma linha: nome · preço (ou custo, fora do cardápio) · CMV.
  function linhaFicha(st, f, k) {
    var d = st.d, cm = cmvDe(d, f), x = k == null ? null : cm[k], c = custoFicha(d, f.num), sub = [], sc = semCusto(st);
    if (sc) return '<div class="fichas-item" data-num="' + f.num + '"><button class="fichas-cab" data-num="' + f.num + '" data-k="' + (k || 0) + '"><span class="fx-n">' + esc(x ? x.item : f.nome) +
      '</span><span class="fx-p" style="color:' + C.mut + '">' + (f.ingredientes || []).length + ' itens</span><span class="fx-c" aria-hidden="true">›</span></button></div>';
    if (k == null) sub.push(n3(f.num) + (f.tipo !== 'prato' ? ' · ' + (f.tipo === 'producao' ? 'produção' : 'funcionário') : '') + ' · custo');
    if (f.status !== 'confirmada') sub.push('<span style="color:' + C.warn + '">' + ((f.motivos || []).length ? '⚠️ ' + f.motivos.length + ' a ver' : 'a confirmar') + '</span>');
    if (f.tipo === 'producao' && divergencias(d)[f.num]) sub.push('<span style="color:' + C.warn + '">conferir rendimento</span>');
    var y = x || (k == null && cm.length ? cm[0] : null);
    var cmv = !y ? '' : y.semPorcao ? '<span style="color:' + C.warn + ';font-size:10.5px">falta porção</span>' : y.incompleta ? '<span style="color:' + C.warn + ';font-size:10.5px">incompleta</span>' : '<span style="color:' + (y.cmv > 30 ? C.bad : C.ok) + '">' + pct(y.cmv) + '</span>';
    return '<div class="fichas-item" data-num="' + f.num + '"><button class="fichas-cab" data-num="' + f.num + '" data-k="' + (k || 0) + '"><span class="fx-n">' + esc(x ? x.item : f.nome) + (sub.length ? '<small>' + sub.join(' · ') + '</small>' : '') + '</span><span class="fx-p">' + brl(x ? x.preco : c.total) + '</span><span class="fx-c">' + cmv + '</span></button></div>';
  }
  function cardapio(st) {
    var d = st.d, todas = Object.keys(d.fichas).map(function (k) { return d.fichas[k]; });
    var pend = todas.filter(function (f) { return f.status !== 'confirmada' && (f.motivos || []).length; }).length;
    var conf = todas.filter(function (f) { return f.status === 'confirmada'; }).length;
    var acima = todas.filter(function (f) { return cmvDe(d, f).some(function (x) { return x.cmv > 30; }); }).length;
    var fl = lista(st), html = '', n = fl.length, porCat = st.filtro === 'cardapio' || st.filtro === 'alto';
    if (porCat) {
      var g = {}, b = semAc(st.busca); n = 0;
      fl.slice().sort(function (a, z) { return a.num - z.num; }).forEach(function (f) {
        cmvDe(d, f).forEach(function (x, k) {
          if (st.filtro === 'alto' && !(x.cmv > 30)) return;
          if (b && semAc(x.item + ' ' + f.nome).indexOf(b) < 0) return;
          var ct = x.cat || 'OUTROS'; (g[ct] = g[ct] || []).push(linhaFicha(st, f, k)); n++;
        });
      });
      html = Object.keys(g).sort(function (a, z) { var i = CATS.indexOf(a), j = CATS.indexOf(z); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); }).map(function (ct) { return '<div class="fx-cat">' + esc(ct) + '</div>' + g[ct].join(''); }).join('');
    } else html = fl.map(function (f) { return linhaFicha(st, f, null); }).join('');
    return '<div class="fx-top" style="padding-top:13px"><div class="fx-tit">Cardápio e fichas técnicas</div><div class="fx-sub">Toque no prato para abrir a ficha. Uso interno' + (semCusto(st) ? '' : ', com CMV') + '.' + (ehMestre(st) ? '' : ' <b>' + soMestre(st) + '.</b>') + '</div>' +
      '<input id="fichas-busca" type="search" placeholder="Buscar prato ou ficha" aria-label="Buscar prato ou ficha" value="' + esc(st.busca) + '" style="width:100%;height:44px;box-sizing:border-box;border:0;border-radius:9px;padding:0 12px;font-size:16px;margin-top:10px;font-family:inherit;background:#fff;color:#241a18"></div>' +
      '<div class="fx-corpo"><div style="display:flex;flex-wrap:wrap;gap:6px;padding:11px 0 8px">' + FILTROS.filter(function (x) { return !semCusto(st) || SEM_CUSTO.indexOf(x[0]) >= 0; }).map(function (x) {
        var on = st.filtro === x[0];
        return '<button class="fichas-filtro" data-f="' + x[0] + '" aria-pressed="' + on + '" style="min-height:36px;border:1px solid ' + (on ? C.t1 : C.b1) + ';background:' + (on ? C.t1 : 'transparent') + ';color:' + (on ? C.s2 : C.t2) + ';border-radius:9px;padding:5px 11px;font-size:12px;font-weight:700">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="fichas-resumo" style="font-size:11.5px;color:' + C.mut + ';line-height:1.5">' + todas.length + ' fichas' + (semCusto(st) ? '' : ' · ' + pend + ' com pendência · ' + conf + ' confirmada' + (conf === 1 ? '' : 's') + ' · ' + acima + ' com CMV acima de 30%') + '<br>Mostrando ' + n + (st.busca ? ' com "' + esc(st.busca) + '"' : '') + '</div>' +
      (html || '<div style="padding:14px 0;font-size:12.5px;color:' + C.mut + '">Nada neste filtro.</div>') + '</div>';
  }

  function caixaNum(rot, val, cls, cor) { return '<div><small>' + rot + '</small><b class="' + (cls || '') + '"' + (cor ? ' style="color:' + cor + '"' : '') + '>' + val + '</b></div>'; }
  var NOMEU = { kg: 'kg', l: 'litro', un: 'unidade', pct: 'pacote' };
  // Os 4 números do topo. `x` = item do cardápio pelo qual a ficha foi aberta.
  function numeros(f, x, total) {
    if (f.tipo === 'producao') { var r = num(f.rendimento); return caixaNum('Custo da receita', brl(total)) + caixaNum('Rendimento', r ? (undRend(f) ? mede(r, undRend(f)) : nBr(r, 3)) : '—') + caixaNum(undRend(f) ? 'Custo por ' + NOMEU[undRend(f)] : 'Custo ÷ rendimento', r ? brl(total / r) : '—') + caixaNum('Ingredientes', String((f.ingredientes || []).length)); }
    var cmv = x && x.preco && !x.incompleta ? total / x.preco * 100 : null;
    return caixaNum('Preço de venda', x ? brl(x.preco) : '—') + caixaNum('Custo do prato', brl(total), 'fx-total') + caixaNum('CMV', pct(cmv), 'fx-cmv', cmv == null ? '' : cmv > 30 ? C.bad : C.ok) + caixaNum('Lucro bruto', cmv == null ? '—' : brl(x.preco - total), 'fx-lucro');
  }
  function detalhe(st, f, c) {
    var d = st.d, mestre = ehMestre(st), ed = st.edit && st.edit.num === f.num ? st.edit : null, prod = f.tipo === 'producao';
    var cm = cmvDe(d, f), x = cm[st.k] || cm[0] || null, ant = st.pilha.length ? d.fichas[st.pilha[st.pilha.length - 1].num] : null;
    var cE = ed ? custoEdicao(st) : c, avisos = '';
    if ((f.motivos || []).length && f.status !== 'confirmada') avisos += '<div style="background:rgba(180,83,9,.08);border:1px solid rgba(180,83,9,.25);border-radius:9px;padding:8px 10px;margin-top:10px"><div style="font-size:11.5px;font-weight:800;color:' + C.warn + ';margin-bottom:3px">A ver nesta ficha</div>' + f.motivos.map(function (m) { return '<div style="font-size:11.5px;color:' + C.t2 + ';line-height:1.45">• ' + esc(m) + '</div>'; }).join('') + '</div>';
    if (x && x.semPorcao) avisos += '<div class="fx-nota" style="color:' + C.warn + '">' + esc(cm.map(function (y) { return y.item; }).join(', ')) + ' (cardápio): esta é a ficha do lote — falta a ficha da porção vendida pra calcular o CMV.</div>';
    if (x && x.incompleta && !ed) avisos += '<div class="fx-nota" style="color:' + C.warn + '">Ficha incompleta: falta quantidade, por isso o CMV não aparece.</div>';
    if (cm.length > 1 && !prod) avisos += '<div class="fx-nota">Mesma ficha no cardápio: ' + cm.filter(function (y) { return y !== x; }).map(function (y) { return esc(y.item) + ' ' + brl(y.preco) + ' (CMV ' + pct(y.cmv) + ')'; }).join(' · ') + '</div>';
    var dv = prod && !ed ? divergencias(d)[f.num] : null;
    if (dv) avisos += '<div class="fx-nota fx-diverge" style="color:' + C.warn + '">Nos pratos esta receita entra a ' + brl(dv.uso) + ' o quilo, mas por ela mesma o quilo sai a ' + brl(dv.rec) + '. Confirme quanto ela rende pronta' + (mestre ? ' em "Corrigir quantidades e rendimento"' : '') + '.</div>';
    var usa = !prod || ed ? [] : Object.keys(d.fichas).map(function (k) { return d.fichas[k]; }).filter(function (y) { return (y.ingredientes || []).some(function (i) { var v = d.vinc[up(i.insumo)]; return v && v.tipo === 'subficha' && +v.ficha === f.num && y.num !== f.num; }); });
    var temSub = c.linhas.some(function (l) { return l.vinculo && l.vinculo.tipo === 'subficha' && d.fichas[l.vinculo.ficha] && l.vinculo.ficha !== f.num; });
    if (semCusto(st)) return '<div class="fx-top"><button class="fx-volta">← ' + (ant ? esc(ant.nome) : 'Voltar ao cardápio') + '</button><div class="fx-tit">' + esc(x && !prod ? x.item : f.nome) + '</div>' +
        '<div class="fx-sub">' + (prod ? 'Ficha de produção' : 'Ficha técnica') + ' nº ' + n3(f.num) + ' · ' + (f.status === 'confirmada' ? '✓ confirmada' : 'a confirmar') + ' · ' + soMestre(st) + '</div></div>' +
      '<div class="fx-corpo fichas-det">' + (prod && num(f.rendimento) ? '<div class="fx-nota">Rende ' + (undRend(f) ? mede(num(f.rendimento), undRend(f)) : nBr(num(f.rendimento), 3)) + '</div>' : '') + tabela(st, f, c, false) +
      (temSub ? '<div class="fx-nota">Os itens em vermelho são receitas de produção: toque para abrir.</div>' : '') + (f.obs ? '<div class="fx-nota">Obs.: ' + esc(f.obs) + '</div>' : '') + '</div>';
    var hist = (f.historico || []).slice(-3).reverse().map(function (h) { return esc(h.por) + ' · ' + new Date(h.em).toLocaleDateString('pt-BR') + ' · ' + esc(h.o_que); }).join('<br>');
    return '<div class="fx-top"><button class="fx-volta">← ' + (ant ? esc(ant.nome) : 'Voltar ao cardápio') + '</button><div class="fx-tit">' + esc(x && !prod ? x.item : f.nome) + '</div>' +
        '<div class="fx-sub">' + (prod ? 'Ficha de produção' : 'Ficha técnica') + ' nº ' + n3(f.num) + ' · custos de hoje · ' + (f.status === 'confirmada' ? '✓ confirmada' : 'a confirmar') + (mestre ? '' : ' · ' + soMestre(st)) + '</div></div>' +
      '<div class="fx-corpo fichas-det"><div class="fx-nums">' + numeros(ed ? fichaEditada(st) : f, ed && x ? Object.assign({}, x, { incompleta: false }) : x, cE.total) + '</div>' + avisos +
      (ed ? editor(st, cE) : tabela(st, f, c, mestre)) +
      (temSub && !ed ? '<div class="fx-nota">Os itens em vermelho são receitas de produção: toque para ver como o custo deles é formado.</div>' : '') +
      (!ed && c.linhas.length ? '<button class="fe-fontes" style="border:0;background:none;padding:8px 0;min-height:40px;font-size:12px;font-weight:700;color:' + C.t2 + ';text-decoration:underline;text-underline-offset:3px">' + (st.fontes ? 'Esconder de onde vem cada preço' : 'De onde vem cada preço' + (mestre ? ' / trocar vínculo' : '')) + '</button>' : '') +
      (usa.length ? '<div class="fx-nota">Usada em:</div><div style="display:flex;flex-wrap:wrap;gap:0 14px">' + usa.map(function (y) { return '<button class="fe-sub" data-num="' + y.num + '">' + esc(y.nome) + '</button>'; }).join('') + '</div>' : '') +
      (ed ? '<button class="fe-add" style="margin-top:10px;min-height:44px;border:1px dashed ' + C.mut + ';background:none;border-radius:9px;padding:6px 12px;font-size:12.5px;font-weight:700;color:' + C.t2 + '">+ ingrediente</button>' +
            '<textarea id="fe-obs" placeholder="Observação (opcional)" style="display:block;width:100%;box-sizing:border-box;margin-top:10px;border:1px solid ' + C.b1 + ';border-radius:8px;padding:9px;font-size:16px;font-family:inherit;background:transparent;color:' + C.t1 + '">' + esc(ed.obs || '') + '</textarea>' : (f.obs ? '<div class="fx-nota">Obs.: ' + esc(f.obs) + '</div>' : '')) +
      (st.erro ? '<div class="fe-erro" role="alert" style="font-size:12.5px;font-weight:700;color:' + C.bad + ';margin-top:8px">' + esc(st.erro) + '</div>' : '') +
      (mestre ? '<div class="fx-ac">' + (ed
          ? '<button class="fe-salvar" data-conf="0" style="' + bt('#334155') + '">Salvar</button><button class="fe-salvar" data-conf="1" style="' + bt('#047857') + '">Salvar e confirmar</button><button class="fe-cancelar" style="' + bt(null) + '">Cancelar</button>'
          : '<button class="fe-editar" style="' + bt(VERM) + '">' + (prod ? 'Corrigir quantidades e rendimento' : 'Corrigir quantidades') + '</button>' + (f.status !== 'confirmada' ? '<button class="fe-confirmar" style="' + bt('#047857') + '">✓ Está certa — confirmar</button>' : '<button class="fe-reabrir" style="' + bt(null) + '">Reabrir</button>')) + '</div>' : '') +
      (hist ? '<div style="font-size:11px;color:' + C.mut + ';margin-top:10px;line-height:1.5">' + hist + '</div>' : '') + '</div>';
  }
  function tabela(st, f, c, mestre) {
    var d = st.d, corF = { catalogo: C.ok, subficha: C.ok, abril: C.warn, sem: C.bad }, nomeF = { catalogo: 'catálogo', subficha: 'sub-ficha', abril: 'custo de abril', sem: 'sem custo' }, sc = semCusto(st);
    var rows = (f.ingredientes || []).map(function (i, k) {
      var l = c.linhas[k] || {}, un = unidadeDe(d, i), v = l.vinculo, sf = v && v.tipo === 'subficha' && d.fichas[v.ficha] && v.ficha !== f.num;
      var fonte = l.fonte === 'abril' && l.ref ? 'custo do PDF ' + esc(l.ref) : nomeF[l.fonte];
      return '<tr><td>' + (sf ? '<button class="fe-sub" data-num="' + v.ficha + '">' + esc(i.insumo) + '</button>' : esc(i.insumo)) +
          (un.conferir ? '<small style="color:' + C.warn + '">conferir a unidade</small>' : '') +
          (!sc && (l.fonte === 'abril' || l.fonte === 'sem' || st.fontes) ? '<small style="color:' + corF[l.fonte] + '">' + fonte + '</small>' : '') +
          (st.fontes ? '<small style="color:' + C.mut + '">' + esc(l.det || '') + (i.custo_caderno != null ? (l.det ? ' · ' : '') + 'em abril ' + brl(num(i.custo_caderno)) : '') + (v && v.status === 'conferir' ? ' <span style="color:' + C.warn + '">· vínculo a conferir' + (v.obs ? ': ' + esc(v.obs) : '') + '</span>' : '') + '</small>' +
            (mestre ? '<button class="fe-vinc" data-ins="' + esc(i.insumo) + '" style="border:0;background:none;padding:6px 0;min-height:32px;color:' + C.t2 + ';font-size:11.5px;font-weight:700;text-decoration:underline">' + (v && v.tipo !== 'nenhum' ? 'trocar vínculo' : 'vincular ao catálogo') + '</button>' : '') : '') + '</td>' +
        '<td style="font-weight:800">' + mede(num(i.qtd), un.u) + '</td>' + (sc ? '</tr>' : '<td style="font-size:11.5px">' + precoCheio(l, un.u) + '</td><td>' + brl(l.valor) + '</td></tr>') +
        (st.fontes && st.vinc === up(i.insumo) ? '<tr><td colspan="4">' + vincForm(st, i) + '</td></tr>' : '');
    }).join('');
    if (sc) return '<table class="fx-t"><thead><tr><th>Ingrediente</th><th>Quantidade</th></tr></thead><tbody>' + rows + '</tbody></table>';
    return '<table class="fx-t"><thead><tr><th>Ingrediente</th><th>Quantidade</th><th>Preço cheio</th><th>Custo no prato</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td>Custo total</td><td></td><td></td><td>' + brl(c.total) + '</td></tr></tfoot></table>';
  }
  // ── Correção ────────────────────────────────────────────────────────────────────────
  // Cada linha da edição guarda o ingrediente como está no banco (`orig`) e o que está nos campos.
  function linhaEdicao(d, i) {
    var u = unidadeDe(d, i), q = num(i.qtd), peq = (u.u === 'kg' || u.u === 'l') && (q == null || Math.abs(q) < 1);
    var un = u.u === 'kg' ? (peq ? 'g' : 'kg') : u.u === 'l' ? (peq ? 'ml' : 'L') : u.u || 'g';
    return { orig: i, insumo: i.insumo || '', txt: q == null ? '' : String(+(peq ? q * 1000 : q).toFixed(6)).replace('.', ','), un: un, u0: u.u, conferir: u.conferir, tocou: false };
  }
  function rendInicial(f) {
    var l = linhaEdicao({ vinc: {}, cat: {} }, { insumo: '', qtd: num(f.rendimento), und: f.rendimento_und || 'KG' });
    return { txt: l.txt, un: l.un, usar: !!undRend(f), tocou: false };
  }
  var GRAVA = { kg: 'KG', l: 'L', un: 'UNID', pct: 'PCT' };
  function ingrDaLinha(l, confirmar) {
    var i = Object.assign({}, l.orig, { insumo: l.insumo });
    if (l.tocou) {
      var r = lerQtd(l.txt, l.un), q0 = num(l.orig.qtd), mesma = !l.u0 || r.u === l.u0;
      i.qtd = r.qtd; i.und = GRAVA[r.u] || String(r.u).toUpperCase();
      if (num(i.custo_caderno) && r.qtd > 0) {   // o custo do caderno é da quantidade antiga
        if (!mesma || !(q0 > 0)) i.qtd_caderno = r.qtd;
        else if (!(num(i.qtd_caderno) > 0) && r.qtd !== q0) i.qtd_caderno = q0;
      }
      if (r.u === 'un') i.und_ok = true;
    } else if (confirmar && l.conferir) i.und = GRAVA[l.u0] || i.und;   // "Salvar e confirmar" = a unidade mostrada está certa
    return i;
  }
  function ingrDaEdicao(st, confirmar) { return st.edit.linhas.filter(function (l) { return l.insumo; }).map(function (l) { return ingrDaLinha(l, confirmar); }); }
  // Custo ao vivo: a mesma conta, com a ficha como ficaria.
  function fichaEditada(st) {
    var f = st.d.fichas[st.edit.num];
    return Object.assign({}, f, { ingredientes: st.edit.linhas.map(function (l) { return ingrDaLinha(l, false); }) }, rendDaEdicao(st) || {});
  }
  function dEditado(st) {
    var fs = Object.assign({}, st.d.fichas); fs[st.edit.num] = fichaEditada(st);
    return { fichas: fs, vinc: st.d.vinc, cat: st.d.cat };
  }
  function custoEdicao(st) { return custoFicha(dEditado(st), st.edit.num); }
  // Rendimento: só vai pro banco quando o mestre mexe nele ou aperta "Está certo".
  function rendDaEdicao(st) {
    var r = st.edit.rend; if (!r || !r.usar) return null;
    var x = lerQtd(r.txt, r.un);
    if (!(x.qtd > 0)) return null;
    var f = st.d.fichas[st.edit.num], rc = num(f.rendimento_caderno), r0 = num(f.rendimento);
    return { rendimento: x.qtd, rendimento_und: GRAVA[x.u], rendimento_caderno: rc != null ? rc : x.qtd !== r0 ? r0 : null };
  }
  // Média de mercado do rendimento (24/12/2026, pedido do Tiago): SUGESTÃO, só entra se o mestre tocar em Usar.
  // Só receita com fonte conferida: f = peso pronto ÷ peso cru; `de` = em qual ingrediente o fator vale
  // (os outros entram com o peso cru); sem `de`, vale na soma de todos.
  // UAN = Nutrição Brasil 2015;14(1), pesagens numa cozinha industrial de Minas (e a média de 5 farofas que o artigo cita).
  var UAN = 'pesagem em cozinha industrial (Nutrição Brasil, 2015)', UNIFAL = 'manual da UNIFAL para alimentação escolar';
  var REND_REF = [
    { re: /^CUPIM PROD/, f: 0.46, fonte: 'cupim assado perde 54%: ' + UAN + ', uma pesagem só' },
    { re: /^CARNE SECA DESSALGADA/, f: 0.65, fonte: 'dessalgada e cozida, 1 kg vira 600 a 700 g: estimativa do Guia da Nutri' },
    { re: /^FAROFA($| DE (CARNE SECA|DEND|OVOS))/, f: 0.84, fonte: 'média de 5 tipos de farofa citada em Nutrição Brasil, 2015' },
    { re: /^PUR. DE AB.B.RA/, de: /^AB.B.RA/, f: 0.92, fonte: 'abóbora moranga cozida: ' + UAN },
    { re: /^PUR. DE BATATA/, de: /^BATATA/, f: 0.80, fonte: 'batata sem casca e cozida: Guia prático de indicadores de preparo, 2023' },
    { re: /^FICHA ARROZ/, de: /^ARROZ/, f: 2.33, fonte: 'arroz tipo 1 cozido: ' + UNIFAL },
    { re: /^FICHA DE FEIJ.O DE CORDA/, de: /^FEIJ/, f: 2.18, fonte: 'feijão carioca cozido, o mais próximo: ' + UNIFAL },
  ];
  // Peso cru dos ingredientes em kg (litro ≈ quilo; ovo = 50 g).
  function pesoCru(d, f, de) {
    return (f.ingredientes || []).reduce(function (s, i) {
      var u = unidadeDe(d, i).u, q = num(i.qtd) || 0, kg = u === 'kg' || u === 'l' ? q : u === 'un' && /^OVOS?\b/.test(up(i.insumo)) ? q * 0.05 : 0;
      return !de || de.test(up(i.insumo)) ? s + kg : s;
    }, 0);
  }
  function rendMercado(d, f) {
    var r = f.tipo === 'producao' && REND_REF.filter(function (x) { return x.re.test(up(f.nome)); })[0];
    if (!r) return null;
    var tot = pesoCru(d, f), base = r.de ? pesoCru(d, f, r.de) : tot;
    if (!(base > 0)) return null;
    var kg = base * r.f + (tot - base);
    return { kg: kg < 1 ? Math.round(kg * 100) / 100 : Math.round(kg * 10) / 10, fonte: r.fonte };
  }
  function sugRend(st) {
    var f = fichaEditada(st), m = rendMercado(st.d, f), r = st.edit.rend, x = lerQtd(r.txt, r.un), o = st.d.fichas[f.num];
    var media = !undRend(o) && num(o.rendimento_caderno) != null && !r.tocou ? '<div>O valor acima já é uma média lançada em dezembro, não uma pesagem da sua cozinha.</div>' : '';
    if (!m) return '<div class="fx-nota">' + media + 'Não achei média de mercado confiável para esta receita. O certo é pesar.</div>';
    var igual = familia(x.u) === 'kg' && x.qtd > 0 && Math.abs(x.qtd / m.kg - 1) < 0.005;
    return '<div class="fx-nota" style="background:' + C.fill + ';border-radius:9px;padding:9px 10px">' + media + '<div style="display:flex;align-items:center;gap:10px"><span style="flex:1;min-width:0">Média de mercado: <b>' + mede(m.kg, 'kg') + '</b></span>' +
      (igual ? '<b style="color:' + C.ok + '">em uso</b>' : '<button class="fr-usar" style="min-height:40px;border:1px solid ' + C.b1 + ';border-radius:8px;background:' + C.s2 + ';color:' + C.t1 + ';font-size:12px;font-weight:700;padding:0 12px">Usar esta média</button>') + '</div>' +
      '<div style="font-size:11px;color:' + C.mut + '">Opcional. Fonte: ' + esc(m.fonte) + '. Pesar na sua cozinha é melhor.</div></div>';
  }
  function blocoRend(st) {
    var r = st.edit.rend; if (!r) return '';
    return '<div class="fx-l fx-rend"><b style="font-size:13px">Quanto esta receita rende, pronta?</b><div style="margin-top:6px"><input class="fr-qtd" inputmode="decimal" aria-label="Rendimento da receita pronta" value="' + esc(r.txt) + '" style="width:110px;text-align:right"><select class="fr-und" aria-label="Unidade do rendimento">' +
      ['g', 'kg', 'ml', 'L', 'un', 'pct'].map(function (o) { return '<option' + (o === r.un ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>' +
      (r.usar ? '' : '<button class="fr-ok" style="flex:1;min-width:0;min-height:44px;border:1px solid ' + C.b1 + ';border-radius:8px;background:none;color:' + C.t1 + ';font-size:12px;font-weight:700">✓ Está certo</button>') + '</div>' +
      '<div class="fx-nota">Pese a receita pronta, já com a perda do preparo. Vale para o custo dos pratos e para a baixa do estoque.</div><div class="fr-sug">' + sugRend(st) + '</div><div class="fr-efeito">' + efeitoRend(st) + '</div></div>';
  }
  // Pratos do cardápio que mudam de custo com o que está nos campos (antes de salvar).
  function efeitoRend(st) {
    var d = st.d, n = dEditado(st), f = st.edit.num, mud = [], fora = 0, ru = undRend(n.fichas[f]);
    Object.keys(d.fichas).forEach(function (k) {
      var x = d.fichas[k];
      if (ru) (x.ingredientes || []).forEach(function (i) { var v = d.vinc[up(i.insumo)]; if (v && v.tipo === 'subficha' && +v.ficha === f && familia(unidadeDe(n, i).u) !== familia(ru)) fora++; });
      if (+k === f || x.tipo === 'producao' || !(x.cardapio || []).length) return;
      var a = custoFicha(d, +k).total, b = custoFicha(n, +k).total;
      if (Math.abs(a - b) >= 0.01) mud.push({ n: x.cardapio[0].item, a: a, b: b });
    });
    mud.sort(function (a, z) { return Math.abs(z.b - z.a) - Math.abs(a.b - a.a); });
    // O caderno somava o peso cru como rendimento (carne seca, cupim: 1 kg cru = 1 kg pronto).
    var fe = n.fichas[f], cru = pesoCru(d, fe), rr = num(fe.rendimento);
    var aviso = cru > 0 && rr > 0 && familia(ru || 'kg') === 'kg' && Math.abs(rr / cru - 1) < 0.01 ? '<div class="fx-nota fr-cru" style="color:' + C.warn + ';font-weight:700">⚠️ ' + mede(rr, ru || 'kg') + ' é a soma dos ingredientes crus. Só confirme se a receita não perde nem ganha peso no preparo.</div>' : '';
    return aviso + (mud.length ? '<div class="fx-nota"><b>' + (mud.length === 1 ? '1 prato do cardápio muda' : mud.length + ' pratos do cardápio mudam') + ' de custo ao salvar:</b>' + mud.slice(0, 8).map(function (m) { return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0"><span>' + esc(m.n) + '</span><span style="white-space:nowrap">' + brl(m.a) + ' → <b>' + brl(m.b) + '</b></span></div>'; }).join('') + (mud.length > 8 ? '<div>e mais ' + (mud.length - 8) + '</div>' : '') + '</div>'
        : st.edit.rend.usar ? '<div class="fx-nota">Nenhum prato do cardápio muda de custo.</div>' : '') +
      (fora ? '<div class="fx-nota" style="color:' + C.warn + '">' + fora + (fora === 1 ? ' ficha usa' : ' fichas usam') + ' esta receita em outra unidade: nela' + (fora === 1 ? '' : 's') + ' o custo segue pela proporção do caderno.</div>' : '');
  }
  function editor(st, c) {
    return blocoRend(st) + '<div class="fx-nota">Digite a quantidade e escolha a unidade. O custo muda na hora e só vale depois de salvar.</div>' + st.edit.linhas.map(function (l, k) {
      var ops = ['g', 'kg', 'ml', 'L', 'un', 'pct']; if (ops.indexOf(l.un) < 0) ops.push(l.un);
      return '<div class="fx-l"><div><input class="fe-ins" data-k="' + k + '" aria-label="Ingrediente" placeholder="Ingrediente" value="' + esc(l.insumo) + '"><button class="fe-del" data-k="' + k + '" title="Tirar ingrediente" aria-label="Tirar ' + esc(l.insumo) + '">✕</button></div>' +
        '<div><input class="fe-qtd" data-k="' + k + '" inputmode="decimal" aria-label="Quantidade de ' + esc(l.insumo) + '" value="' + esc(l.txt) + '"><select class="fe-und" data-k="' + k + '" aria-label="Unidade de ' + esc(l.insumo) + '">' + ops.map(function (o) { return '<option' + (o === l.un ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select><span class="fe-custo" data-k="' + k + '">' + brl((c.linhas[k] || {}).valor) + '</span></div>' +
        (l.conferir ? '<small style="display:block;font-size:11px;font-weight:600;color:' + C.warn + ';margin-top:4px">a ficha não dizia a unidade: confira</small>' : '') + '</div>';
    }).join('');
  }
  function bt(cor) { return 'border:' + (cor ? 'none' : '1px solid ' + C.b1) + ';background:' + (cor || 'transparent') + ';color:' + (cor ? '#fff' : C.t2) + ';border-radius:8px;padding:7px 12px;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit'; }
  // Vínculo de um ingrediente: item do catálogo (busca) ou sub-ficha de produção, e o fator.
  function vincForm(st, i) {
    var v = st.d.vinc[up(i.insumo)] || {}, d = st.d;
    var prods = Object.keys(d.fichas).map(function (k) { return d.fichas[k]; }).filter(function (f) { return f.tipo === 'producao'; });
    return '<div class="fv" style="margin:6px 0;padding:8px;border:1px solid ' + C.b1 + ';border-radius:8px;background:' + C.fill + '">' +
      '<div style="font-size:10px;color:' + C.mut + ';margin-bottom:4px">Vale pra <b>todas</b> as fichas com "' + esc(i.insumo) + '".</div>' +
      '<select id="fv-tipo" style="font-size:11px;margin-bottom:4px;width:100%"><option value="catalogo"' + (v.tipo !== 'subficha' ? ' selected' : '') + '>Item do catálogo</option><option value="subficha"' + (v.tipo === 'subficha' ? ' selected' : '') + '>Ficha de produção</option><option value="nenhum">Sem vínculo (usar custo de abril)</option></select>' +
      '<input id="fv-cat" list="fv-cat-l" placeholder="Buscar no catálogo" value="' + esc(v.item_id && d.cat[v.item_id] ? d.cat[v.item_id].produto : '') + '" style="width:100%;box-sizing:border-box;font-size:11px;margin-bottom:4px;padding:5px;border:1px solid ' + C.b1 + ';border-radius:6px;background:transparent;color:' + C.t1 + '">' +
      '<datalist id="fv-cat-l">' + d.catLista.map(function (c) { var p = precoUnit(c); return '<option value="' + esc(c.produto) + '">' + (p ? brl(p.preco) + '/' + p.base : 'sem preço') + '</option>'; }).join('') + '</datalist>' +
      '<select id="fv-ficha" style="font-size:11px;margin-bottom:4px;width:100%"><option value="">— ficha de produção —</option>' + prods.map(function (f) { return '<option value="' + f.num + '"' + (v.ficha === f.num ? ' selected' : '') + '>' + String(f.num).padStart(3, '0') + ' ' + esc(f.nome) + '</option>'; }).join('') + '</select>' +
      '<label style="font-size:10.5px;color:' + C.t2 + '">Fator (1 ' + esc(i.und || 'un') + ' da ficha = fator × unidade do preço) <input id="fv-fator" inputmode="decimal" value="' + String(v.fator == null ? 1 : +v.fator).replace('.', ',') + '" style="width:70px;font-size:11px;padding:4px;border:1px solid ' + C.b1 + ';border-radius:6px;background:transparent;color:' + C.t1 + '"></label>' +
      '<div style="display:flex;gap:6px;margin-top:6px"><button class="fv-salvar" data-ins="' + esc(i.insumo) + '" style="' + bt('#059669') + '">Salvar vínculo</button><button class="fv-cancelar" style="' + bt(null) + '">Cancelar</button></div></div>';
  }
  // Abre a ficha. `veio` = de dentro de outra (sub-ficha / "usada em"): o voltar devolve para ela.
  function abrir(el, n, k, veio) {
    var st = _est.get(el); if (!st.d.fichas[n]) return;
    if (veio) st.pilha.push({ num: st.aberta, k: st.k }); else { st.pilha = []; st.volta = window.scrollY; }
    st.aberta = n; st.k = k || 0; st.edit = null; st.vinc = null; st.erro = ''; st.fontes = false;
    if (st.opts.aoAbrir) st.opts.aoAbrir(function () { return fechar(el); });   // voltar do celular
    desenhar(el); topo(el);
  }
  function topo(el) { if (!el.isConnected) return; var y = el.getBoundingClientRect().top + window.scrollY - 134; if (window.scrollY > y) window.scrollTo(0, Math.max(0, y)); }
  // Um passo pra trás. Devolve false quando a pessoa preferiu ficar (correção sem salvar).
  function fechar(el) {
    var st = _est.get(el);
    if (st.edit && ((st.edit.rend && st.edit.rend.tocou) || st.edit.linhas.some(function (l) { return l.tocou || l.insumo !== (l.orig.insumo || ''); })) && !window.confirm('Sair sem salvar a correção?')) return false;
    var a = st.pilha.pop();
    st.aberta = a ? a.num : null; st.k = a ? a.k : 0; st.edit = null; st.vinc = null; st.erro = ''; st.fontes = false;
    desenhar(el);
    if (a) topo(el); else if (st.volta != null) window.scrollTo(0, st.volta);
    return true;
  }
  function ligar(el) {
    var st = _est.get(el), d = st.d;
    var q = function (s, fn) { el.querySelectorAll(s).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); fn(b); }; }); };
    q('.fichas-filtro', function (b) { st.filtro = b.dataset.f; desenhar(el); });
    var bs = el.querySelector('#fichas-busca');
    if (bs) bs.oninput = function () { st.busca = bs.value; clearTimeout(st._t); st._t = setTimeout(function () { if (st.aberta != null) return; var pos = bs.selectionStart; desenhar(el); var n = el.querySelector('#fichas-busca'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } }, 250); };
    q('.fichas-cab', function (b) { abrir(el, +b.dataset.num, +b.dataset.k); });
    q('.fe-sub', function (b) { abrir(el, +b.dataset.num, 0, true); });
    q('.fx-volta', function () { if (!(st.opts.voltar && st.opts.voltar())) fechar(el); });
    q('.fe-fontes', function () { st.fontes = !st.fontes; st.vinc = null; desenhar(el); });
    q('.fe-editar', function () { var f = d.fichas[st.aberta]; st.edit = { num: f.num, linhas: (f.ingredientes || []).map(function (i) { return linhaEdicao(d, i); }), obs: f.obs || '', rend: f.tipo === 'producao' ? rendInicial(f) : null }; st.erro = ''; desenhar(el); });
    q('.fr-ok', function () { lerObs(el); st.edit.rend.usar = st.edit.rend.tocou = true; desenhar(el); });
    var sg = el.querySelector('.fr-sug');   // o conteúdo é refeito a cada tecla: o clique fica na caixa
    if (sg) sg.onclick = function (e) {
      var m = e.target.closest('.fr-usar') && rendMercado(d, fichaEditada(st)); if (!m) return;
      lerObs(el); var l = m.kg < 1;
      st.edit.rend = { txt: String(+(l ? m.kg * 1000 : m.kg).toFixed(3)).replace('.', ','), un: l ? 'g' : 'kg', usar: true, tocou: true, mercado: true };
      desenhar(el);
    };
    el.querySelectorAll('.fr-qtd,.fr-und').forEach(function (i) {
      i.oninput = function () {
        var r = st.edit && st.edit.rend; if (!r) return;
        r.usar = r.tocou = true; r.mercado = false; if (i.classList.contains('fr-qtd')) r.txt = i.value; else r.un = i.value;
        var b = el.querySelector('.fr-ok'); if (b) b.remove();
        aoVivo(el);
      };
    });
    q('.fe-cancelar', function () { st.edit = null; st.erro = ''; desenhar(el); });
    q('.fe-add', function () { lerObs(el); st.edit.linhas.push(linhaEdicao(d, { insumo: '', qtd: null, und: 'KG', custo_caderno: null })); desenhar(el); var u = el.querySelectorAll('.fe-ins'); if (u.length) u[u.length - 1].focus(); });
    q('.fe-del', function (b) { lerObs(el); st.edit.linhas.splice(+b.dataset.k, 1); desenhar(el); });
    q('.fe-salvar', function (b) { lerObs(el); salvar(el, b.dataset.conf === '1'); });
    q('.fe-confirmar', function () { salvarStatus(el, 'confirmada'); });
    q('.fe-reabrir', function () { salvarStatus(el, 'confirmar'); });
    q('.fe-vinc', function (b) { st.vinc = st.vinc === up(b.dataset.ins) ? null : up(b.dataset.ins); desenhar(el); });
    q('.fv-cancelar', function () { st.vinc = null; desenhar(el); });
    q('.fv-salvar', function (b) { salvarVinculo(el, b.dataset.ins); });
    el.querySelectorAll('.fe-ins,.fe-qtd,.fe-und').forEach(function (i) {
      i.oninput = function () {
        var l = st.edit && st.edit.linhas[+i.dataset.k]; if (!l) return;
        if (i.classList.contains('fe-ins')) l.insumo = i.value.trim(); else { l.tocou = true; if (i.classList.contains('fe-qtd')) l.txt = i.value; else l.un = i.value; }
        aoVivo(el);
      };
    });
  }
  // Refaz só os números: redesenhar tiraria o foco do campo.
  function aoVivo(el) {
    var st = _est.get(el), f = fichaEditada(st), c = custoEdicao(st), cm = cmvDe(st.d, st.d.fichas[st.edit.num]), x = cm[st.k] || cm[0] || null;
    el.querySelectorAll('.fe-custo').forEach(function (s) { s.textContent = brl((c.linhas[+s.dataset.k] || {}).valor); });
    el.querySelector('.fx-nums').innerHTML = numeros(f, x ? Object.assign({}, x, { incompleta: false }) : null, c.total);
    var ef = el.querySelector('.fr-efeito'); if (ef) { ef.innerHTML = efeitoRend(st); el.querySelector('.fr-sug').innerHTML = sugRend(st); }
  }
  function lerObs(el) { var st = _est.get(el), o = el.querySelector('#fe-obs'); if (st.edit && o) st.edit.obs = o.value; }
  function quem(st) { return (st.opts.quem && st.opts.quem()) || ''; }
  function aplicar(st, f) { st.d.fichas[f.num] = f; st.d._memo = {}; }
  function salvar(el, confirmar) {
    var st = _est.get(el), f = st.d.fichas[st.edit.num];
    var ingr = ingrDaEdicao(st, confirmar);
    if (ingr.some(function (i) { return i.qtd == null || i.qtd < 0; })) { st.erro = 'Preencha a quantidade de todos os ingredientes.'; desenhar(el); return; }
    var dados = { ingredientes: ingr, obs: st.edit.obs || null }, oq = confirmar ? 'corrigiu e confirmou' : 'corrigiu ingredientes';
    if (st.edit.rend && st.edit.rend.tocou) {
      var rn = rendDaEdicao(st);
      if (!rn) { st.erro = 'Preencha quanto a receita rende.'; desenhar(el); return; }
      dados.rendimento = rn.rendimento; dados.rendimento_und = rn.rendimento_und;
      oq += ' · rendimento ' + nBr(num(f.rendimento) || 0, 3) + ' → ' + mede(rn.rendimento, undRend(rn)) + (st.edit.rend.mercado ? ' (média de mercado)' : '');
    }
    if (confirmar) { dados.status = 'confirmada'; dados.motivos = []; }
    rpc('gn_ficha_salvar', { p_num: f.num, p_dados: dados, p_por: quem(st), p_o_que: oq })
      .then(function (r) { aplicar(st, r); st.edit = null; st.erro = ''; desenhar(el); })
      .catch(function (e) { st.erro = 'Não salvou: ' + e.message; desenhar(el); });
  }
  function salvarStatus(el, status) {
    var st = _est.get(el), f = st.d.fichas[st.aberta];
    var dados = { status: status }; if (status === 'confirmada') dados.motivos = [];
    rpc('gn_ficha_salvar', { p_num: f.num, p_dados: dados, p_por: quem(st), p_o_que: status === 'confirmada' ? 'confirmou' : 'reabriu' })
      .then(function (r) { aplicar(st, r); st.erro = ''; desenhar(el); })
      .catch(function (e) { st.erro = 'Não salvou: ' + e.message; desenhar(el); });
  }
  function salvarVinculo(el, insumo) {
    var st = _est.get(el), d = st.d, tipo = el.querySelector('#fv-tipo').value;
    var dados = { tipo: tipo, fator: num(el.querySelector('#fv-fator').value) || 1, status: 'confirmado' };
    if (tipo === 'catalogo') {
      var nome = el.querySelector('#fv-cat').value.trim(), it = d.catLista.find(function (c) { return c.produto === nome; });
      if (!it) { st.erro = 'Escolha um item da lista do catálogo.'; desenhar(el); return; }
      dados.item_id = it.item_id;
    } else if (tipo === 'subficha') {
      var n = +el.querySelector('#fv-ficha').value; if (!n) { st.erro = 'Escolha a ficha de produção.'; desenhar(el); return; }
      dados.ficha = n; dados.fator = 1;
    } else dados.status = 'sem_vinculo';
    rpc('gn_ficha_vinculo_salvar', { p_insumo: insumo, p_dados: dados, p_por: quem(st) })
      .then(function (r) { d.vinc[up(r.insumo)] = r; d._memo = {}; st.vinc = null; st.erro = ''; desenhar(el); })
      .catch(function (e) { st.erro = 'Não salvou o vínculo: ' + e.message; desenhar(el); });
  }

  window.gnFichas = { relatorio: relatorio, carregar: carregar, custoFicha: custoFicha, precoUnit: precoUnit, cmvDe: cmvDe, render: render, unidadeDe: unidadeDe, rendMercado: rendMercado, mede: mede, lerQtd: lerQtd, precoEm: precoEm, precoMedio: precoMedio, emUso: emUso, CMV_IDEAL: CMV_IDEAL };
})();
