/* ── Estoque inteligente — Etapa B: a base (03/12/2026) ─────────────────────────────────
   "Primeiro audite, depois apresente o diagnóstico, só então implemente por etapas." A Etapa B
   não calcula consumo ainda: deixa a BASE confiável, porque sem ela o motor (Etapa C) erra
   calado. Três coisas, todas aproveitando o que já existe:
     1. CONVERSÃO por item do catálogo (gn_estoque_conversao): quanto vale, na unidade-base do
        motor (kg, l ou un — a mesma das fichas), 1 unidade do catálogo (pedido/recebimento) e
        1 unidade CONTADA. Caixa entra no pedido em caixas e é contada em unidades
        (atual = cx × und_por_caixa + und) — por isso são dois números.
     2. NOMES das avarias e transferências → item do catálogo (ou sub-ficha), na MESMA tabela
        dos ingredientes das fichas (gn_fichas_vinculos, coluna `origens`).
     3. CONTAGEM DA SEMANA (a de segunda que já existe — não há outra): a oficial é o primeiro
        dia de segunda a quarta em que a loja contou de verdade (≥ CONTAGEM_MIN itens); terça e
        quarta ficam marcadas como atrasadas. Contagem pequena em outro dia (carne obrigatória)
        não é a da semana.
   Também mostra as entregas sem conferência — o maior gerador de divergência falsa.
   Maglia fora (não está no controle de estoque desta etapa). */
(function () {
  'use strict';
  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
  var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
  var CONTAGEM_MIN = 100;           // itens: abaixo disso é contagem avulsa (carne obrigatória), não a da semana
  var DIAS = ['seg', 'ter', 'qua'];
  var INICIO_MOTOR = '2026-11-30';  // vendas completas (cardápio inteiro no Vendidos) só a partir daqui

  function get(url, ctx) { return window.gnFetchJson(SB_URL + '/rest/v1/' + url, H, 'estoque:' + ctx, null, { gnJunto: true }); }
  function rpc(nome, corpo) {
    return fetch(SB_URL + '/rest/v1/rpc/' + nome, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify(corpo) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.message) || ('HTTP ' + r.status)); return j; }); });
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDias(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function dm(s) { return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function q(v) { return v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 4 }); }

  // Segunda-feira da semana (seg–dom) de uma data.
  function semanaIni(s) { var d = new Date(s + 'T12:00:00'), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); }

  // Contagem oficial de cada loja na semana que começa em `ini`, a partir do resumo por dia
  // ({loja_slug, data_contagem, itens}). → { slug: {data, dia, atrasada, itens} | null }
  // 03/12/2026: "só é feito [na terça] quando tem feriado na segunda — o estoquista não
  // trabalha". Terça depois de segunda-feriado (da loja: nacional, estadual ou municipal — a
  // mesma regra que tira o estoquista do app, gnEscalaAcesso._feriadoDoDia) NÃO é atraso.
  function feriadoDaLoja(slug, dataISO) {
    var f = window.gnEscalaAcesso && window.gnEscalaAcesso._feriadoDoDia, l = (window.GN_LOJAS || []).filter(function (x) { return x.lojaSlug === slug; })[0];
    if (!f) return null;
    try { return f(new Date(dataISO + 'T12:00:00'), l ? l.userKey : null) || null; } catch (e) { return null; }
  }
  function contagemOficial(resumo, ini) {
    var out = {};
    (resumo || []).forEach(function (r) {
      var d = String(r.data_contagem).slice(0, 10), k = DIAS.indexOf(['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'][((new Date(d + 'T12:00:00').getDay()) + 6) % 7]);
      if (d < ini || d > addDias(ini, 2) || k < 0 || (+r.itens || 0) < CONTAGEM_MIN) return;
      var o = out[r.loja_slug];
      if (!o || d < o.data) {
        var fer = k === 1 ? feriadoDaLoja(r.loja_slug, ini) : null;
        out[r.loja_slug] = { data: d, dia: DIAS[k], atrasada: k > 0 && !fer, feriado: fer, itens: +r.itens };
      }
    });
    return out;
  }

  // Quantidade na unidade-base do motor. tipo: 'catalogo' (pedido/recebimento) ou 'contagem'.
  // Sem conversão, ou marcada pra confirmar: null (o motor não chuta).
  function converter(qtd, conv, tipo) {
    if (qtd == null || !conv) return null;
    if (conv.status === 'confirmar') return null;
    var f = num(tipo === 'contagem' ? conv.por_und_contagem : conv.por_und_catalogo);
    return f == null ? null : qtd * f;
  }

  function carregar() {
    var hoje = iso(new Date()), desde = addDias(semanaIni(hoje), -28);
    return Promise.all([
      get('gn_estoque_conversao?select=*&order=item_id.asc', 'conversao'),
      get('gn_catalogo?ativo=eq.true&select=item_id,origem_item_id,produto,und,und_por_caixa,grupo,regiao,custo&order=produto.asc', 'catalogo'),
      get('gn_fichas_vinculos?select=*&order=insumo.asc', 'vinculos'),
      get('gn_contagens_resumo?data_contagem=gte.' + desde + '&select=loja_slug,data_contagem,itens', 'contagens'),
      window.gnFetchJson(SB_URL + '/rest/v1/gn_entregas_pendentes_resumo?select=loja_slug,semana,status,n,valor', H, 'estoque:pendentes', []),
      get('gn_contagem_hora?data_contagem=gte.' + desde + '&select=loja_slug,data_contagem,contado_em', 'horas'),
    ]).then(function (r) {
      if (!r[0] || !r[1] || !r[2] || !r[3]) return { erro: true };
      var cat = {}; r[1].forEach(function (c) { var b = c.origem_item_id || c.item_id; if (!cat[b] || c.regiao === 'RJ') cat[b] = c; });
      return { conv: r[0], cat: cat, catLista: r[1].filter(function (c) { return c.regiao === 'RJ'; }), vinc: r[2], contagens: r[3], pend: r[4] || [], horas: horasPorLoja(r[5]), hoje: hoje };
    });
  }

  // ── Etapa C: o motor da semana (03/12/2026) ─────────────────────────────────────────
  // Respostas do dono: a contagem de segunda é feita ANTES de abrir (então as vendas de
  // segunda já são da semana nova); quando a contagem é na terça (segunda-feriado), as vendas
  // de segunda ficam na semana que fecha; entrega sem conferência só aparece (não trava —
  // a venda já aconteceu).
  // Nada é gravado: o teórico é CALCULADO das fontes, então reprocessar não duplica nada.
  //   teórico = inicial (contagem que abre) + entradas conferidas + transferências recebidas
  //             − transferências enviadas − avarias − consumo (vendas lançadas × ficha)
  //   saída real = inicial + entradas ± transferências − avarias − contagem que fecha
  //   diferença  = contagem que fecha − teórico  (só com a semana fechada)
  // Unidade de tudo: a base do item (kg, l ou un), pela conversão da Etapa B. Item sem
  // conversão, com conversão a confirmar, ou cuja ficha usa outra unidade NÃO é calculado —
  // vai pras pendências com o motivo. Utilidades (sem_controle) ficam fora do motor.
  function diaBR(ts) { if (!ts) return null; var t = new Date(ts); if (isNaN(t)) return null; t = new Date(t.getTime() - 3 * 3600000); return t.toISOString().slice(0, 10); }
  function upN(s) { return String(s || '').trim().toUpperCase(); }

  // Consumo, por item do catálogo (item_id), de `mult` lotes da ficha `numF`.
  // out = { itens: {item_id: qtd}, base: {item_id: base da ficha}, nao: {INSUMO: qtd} }
  function expandirFicha(fd, numF, mult, out, pilha) {
    var f = fd.fichas[numF]; if (!f || !mult) return;
    pilha = (pilha || []).concat([numF]);
    (f.ingredientes || []).forEach(function (i) {
      var v = fd.vinc[upN(i.insumo)], q = num(i.qtd);
      if (q == null) { out.nao[upN(i.insumo)] = (out.nao[upN(i.insumo)] || 0); return; }
      if (v && v.tipo === 'subficha' && v.ficha && fd.fichas[v.ficha] && pilha.indexOf(v.ficha) < 0) {
        var rend = num(fd.fichas[v.ficha].rendimento);
        if (rend > 0) { expandirFicha(fd, v.ficha, mult * q * (num(v.fator) || 1) / rend, out, pilha); return; }
        out.nao[upN(i.insumo)] = (out.nao[upN(i.insumo)] || 0) + mult * q; return;
      }
      // Insumo que só entra no custo (fora_estoque, 05/12/2026 — o refrigerante do executivo
      // varia e não sai de um item contado): no controle semanal (out.est) não baixa estoque,
      // fica à parte pra tela dizer o que ficou de fora. Custo e CMV não passam por aqui.
      if (out.est && v && v.fora_estoque && v.tipo === 'catalogo') { out.fora[upN(i.insumo)] = (out.fora[upN(i.insumo)] || 0) + mult * q; return; }
      if (v && v.tipo === 'catalogo' && v.item_id && v.status !== 'sem_vinculo') {
        out.itens[v.item_id] = (out.itens[v.item_id] || 0) + mult * q * (num(v.fator) || 1);
        // Unidade da quantidade: a do preço do catálogo (a mesma que a ficha usa pro custo);
        // sem preço deduzível, a unidade escrita na própria ficha (kg, L, unid., pct).
        if (!out.base[v.item_id] || out.base[v.item_id] === '?') { var p = window.gnFichas && fd.cat[v.item_id] ? window.gnFichas.precoUnit(fd.cat[v.item_id]) : null; out.base[v.item_id] = p ? p.base : undFicha(i.und); }
        return;
      }
      out.nao[upN(i.insumo)] = (out.nao[upN(i.insumo)] || 0) + mult * q;
    });
  }
  // Consumo de uma quantidade `q` de um item do Vendidos (cadastro c).
  function consumoVenda(fd, c, q, out) {
    var fator = num(c && c.custo_fator);
    if (!c || fator == null) { out.semFicha[c ? c.id : '?'] = (out.semFicha[c ? c.id : '?'] || 0) + q; return; }
    if (c.ficha_num && fd.fichas[c.ficha_num]) { expandirFicha(fd, c.ficha_num, q * fator, out); return; }
    if (c.custo_item_id) {
      out.itens[c.custo_item_id] = (out.itens[c.custo_item_id] || 0) + q * fator;
      // Sem preço no catálogo (ex.: embalagem), vale a unidade do próprio catálogo (UND → un).
      if (!out.base[c.custo_item_id]) { var p = fd.cat[c.custo_item_id] && window.gnFichas ? window.gnFichas.precoUnit(fd.cat[c.custo_item_id]) : null; out.base[c.custo_item_id] = p ? p.base : (fd.cat[c.custo_item_id] ? undFicha(fd.cat[c.custo_item_id].und) : '?'); }
      return;
    }
    out.semFicha[c.id] = (out.semFicha[c.id] || 0) + q;
  }
  // Quantidade de um nome digitado (avaria/transferência) → itens do catálogo, pelo vínculo.
  function porNome(fd, nome, qtd, out) {
    var v = fd.vinc[upN(nome)];
    if (!v || v.status === 'sem_vinculo' || qtd == null) { out.nao[upN(nome)] = (out.nao[upN(nome)] || 0) + (qtd || 0); return; }
    if (v.tipo === 'catalogo' && v.item_id) { out.itens[v.item_id] = (out.itens[v.item_id] || 0) + qtd * (num(v.fator) || 1); return; }
    if (v.tipo === 'subficha' && v.ficha && fd.fichas[v.ficha]) {
      var rend = num(fd.fichas[v.ficha].rendimento);
      if (rend > 0) { expandirFicha(fd, v.ficha, qtd * (num(v.fator) || 1) / rend, out); return; }
    }
    out.nao[upN(nome)] = (out.nao[upN(nome)] || 0) + qtd;
  }
  function undFicha(u) { u = upN(u).replace(/\.$/, ''); return u === 'KG' ? 'kg' : ['L', 'LT', 'LITRO'].indexOf(u) >= 0 ? 'l' : ['UNID', 'UND', 'UN'].indexOf(u) >= 0 ? 'un' : u === 'PCT' ? 'pct' : '?'; }
  // Carne de sol por rodízio — o mesmo número do Painel › Carnes e do Acompanhamento.
  var RODIZIO_KG = 0.250, RODIZIO_INSUMO = 'CARNE DE SOL PROD';
  function normLoja(n) { if (n === 'SAO_GONCALO') return 'SÃO GONÇALO'; return String(n || '').trim().toUpperCase().replace('AMÉRICA', 'AMERICA'); }
  // Itens contados separados mas controlados juntos (mesma base 1:1). O principal é o que o
  // Vendidos baixa (EMBALAGEM → papelão M).
  var AGRUPADOS = [{ nome: 'Embalagens de papelão (P R05 + M R07 + G R06 + multiuso R29, somadas)', principal: 340, ids: [339, 340, 341, 343] },
    // O copo de 300 ml de refrigerante do executivo sai da garrafa de guaraná — 2 L ou 3 L,
    // comum ou zero (06/12/2026: "o guaraná é de 2l e 3l e o copo é de 300ml"). As quatro
    // contam em LITROS (gn_estoque_conversao base 'l') e somam numa linha só; a ficha baixa
    // 0,3 L por copo. Antes só as de 2 L entravam: a loja que abria a de 3 L ficava com sobra
    // numa e falta na outra. A Pepsi 3 L / Pepsi zero 2 L (510/511) também vai pro copo — vem
    // às vezes no lugar do guaraná (Boulevard, 06/12/2026) — então entra na mesma soma em litros.
    { nome: 'Guaraná + Pepsi 2 L / 3 L (refrigerante do copo, em litros)', principal: 20, ids: [17, 18, 20, 21, 510, 511] }];
  function novoAcc() { return { itens: {}, base: {}, nao: {}, semFicha: {} }; }

  // e = { loja: {slug, userKey}, A: {data}, F: {data} | null, ate (último dia
  //       de venda considerado, quando a semana está aberta), conv: [], catPorId: {uuid:
  //       {item, und, upc, regiao}}, catBase: {item_id: linha RJ}, fd (gnFichas.carregar),
  //       cad: [], contA: [{catalogo_id, atual}], contF, rec: [{catalogo_id, qtd, ts}],
  //       pend: [{catalogo_id, qtd, status, data}], vend: [{data, itens}], avarias: [{ts, qtd,
  //       insumo}], transf: [{data, qtd, insumo, origem, destino}] }
  function calcularSemana(e) {
    var fd = e.fd, convPor = {}; (e.conv || []).forEach(function (c) { convPor[c.item_id] = c; });
    var cadPor = {}; (e.cad || []).forEach(function (c) { cadPor[c.id] = c; });
    var fimVendas = e.F ? addDias(e.F.data, -1) : e.ate;
    var I = {};   // item_id → linha
    var linha = function (id) { return I[id] = I[id] || { item_id: +id, ini: 0, ent: 0, trIn: 0, trOut: 0, av: 0, aj: 0, ajustes: [], cons: 0, fim: 0, contA: false, contF: false, motivos: {}, entPend: 0 }; };
    // Janela: do dia da contagem que abre (inclusive — contada antes de abrir, então o que
    // chega na segunda já é da semana nova) até o dia da que fecha (exclusive). Dia pelo
    // horário de Brasília, não pelo UTC gravado.
    var dentro = function (ts) { var d = diaBR(ts); return !!d && d >= e.A.data && (e.F ? d < e.F.data : d <= e.ate); };
    // Semana aberta: o que foi lançado DEPOIS do último dia considerado (hoje) não entra na conta
    // — a venda de hoje só é lançada no fechamento do dia. Lista à parte pra ninguém achar que
    // o lançamento sumiu (04/12/2026: "linha lançado hoje, entra amanhã").
    var depois = [], ehDepois = function (ts) { var d = diaBR(ts); return !e.F && !!d && d > e.ate; };
    // Embalagem de SP: o pedido vem pelo item de SP; se a caixa de lá tem outra quantidade,
    // a conversão vale pela unidade contada × unidades da caixa de SP.
    var fatorCat = function (meta, cv) {
      var rj = e.catBase[meta.item] || {};
      if (meta.regiao !== 'SP' || (String(rj.und) === String(meta.und) && (num(rj.und_por_caixa) || 0) === (meta.upc || 0))) return num(cv.por_und_catalogo);
      if (String(meta.und).toUpperCase() === 'CX' && meta.upc) return num(cv.por_und_contagem) * meta.upc;
      return null;
    };
    var aplica = function (rows, campo, tipo, sinal) {
      (rows || []).forEach(function (r) {
        var meta = e.catPorId[r.catalogo_id]; if (!meta) return;
        var cv = convPor[meta.item], L = linha(meta.item);
        if (tipo === 'contA') L.contA = true; if (tipo === 'contF') L.contF = true;
        if (!cv) { L.motivos.semConv = 1; return; }
        if (cv.status === 'confirmar') { L.motivos.convConfirmar = 1; return; }
        var f = tipo === 'ent' ? fatorCat(meta, cv) : num(cv.por_und_contagem);
        if (f == null) { L.motivos.convSP = 1; return; }
        L[campo] += (num(r.atual != null ? r.atual : r.qtd) || 0) * f * (sinal || 1);
      });
    };
    aplica(e.contA, 'ini', 'contA');
    if (e.F) aplica(e.contF, 'fim', 'contF');
    (e.rec || []).forEach(function (r) { if (!ehDepois(r.ts)) return; var meta = e.catPorId[r.catalogo_id] || {}; if (!convPor[meta.item] || convPor[meta.item].status === 'sem_controle') return; /* utilidade (detergente…) fica fora do motor */ var cb = e.catBase[meta.item] || {}; depois.push({ tipo: 'Entrega conferida', nome: cb.produto || 'item do catálogo', qtd: num(r.qtd), und: meta.und || cb.und || '', ts: r.ts }); });
    var recDentro = (e.rec || []).filter(function (r) { return dentro(r.ts); }), nMov = { ent: recDentro.length, av: 0, tr: 0, aj: (e.ajustes || []).length };
    aplica(recDentro, 'ent', 'ent');
    // Devolução de item RECEBIDO (Lojas › Entrega › ↩️, desde 19/12/2026): o recebimento fica
    // como foi confirmado e a parte que voltou sai da entrada, na mesma unidade do recebimento.
    // Devolução antiga (sem recebida) era de item pendente: nunca entrou, não desconta.
    (e.dev || []).forEach(function (r) { if (!ehDepois(r.ts)) return; var meta = e.catPorId[r.catalogo_id] || {}; if (!convPor[meta.item] || convPor[meta.item].status === 'sem_controle') return; var cb = e.catBase[meta.item] || {}; depois.push({ tipo: 'Devolução ao fornecedor', nome: cb.produto || 'item do catálogo', qtd: -num(r.qtd), und: meta.und || cb.und || '', ts: r.ts }); });
    var devDentro = (e.dev || []).filter(function (r) { return dentro(r.ts); });
    nMov.ent += devDentro.length;
    aplica(devDentro, 'ent', 'ent', -1);
    // Compra por fora (06/12/2026: o flocão "é comprado por fora mesmo, tem que dar entrada
    // manual"). Item marcado em gn_estoque_conversao.entrada_lojas não vem pelo Pedido/Entrega:
    // a entrada é a nota lançada no Lojas › Entradas (e.entLojas). SÓ esses itens — o resto das
    // notas do Entradas é a NF do que já entrou pela Entrega e contaria em dobro.
    // Casa pelo nome que o Lojas grava: o do produto no catálogo (quantidade na unidade do
    // catálogo; caixa já convertida pelo fator da nota volta pra caixa) ou um nome ligado ao
    // item na tabela de vínculos (quantidade × fator do vínculo, como na avaria).
    var porFora = {}, entLojas = [];
    (e.conv || []).forEach(function (cv) {
      if (!cv.entrada_lojas || cv.status === 'confirmar') return;
      var id = +cv.item_id;
      [e.catBase[id], (e.catReg || {})[id]].forEach(function (c) {
        if (!c || !c.produto) return;
        var cx = String(c.und || '').toUpperCase() === 'CX';
        porFora[upN(c.produto)] = { id: id, f: function (q, fat) { return (cx && fat > 1 ? q / fat : q) * num(cv.por_und_catalogo); } };
      });
      Object.keys((e.fd && e.fd.vinc) || {}).forEach(function (n) {
        var v = e.fd.vinc[n];
        if (v && v.tipo === 'catalogo' && +v.item_id === id && v.status !== 'sem_vinculo' && !porFora[n]) porFora[n] = { id: id, f: function (q) { return q * (num(v.fator) || 1); } };
      });
    });
    (e.entLojas || []).forEach(function (x) {
      var m = porFora[upN(x.insumo)], q = num(x.qtd); if (!m || !q || !x.data_nf) return;
      var ts = String(x.data_nf).slice(0, 10) + 'T12:00:00-03:00', b = m.f(q, num(x.fator) || 0);
      if (!(b > 0)) return;
      var cb = e.catBase[m.id] || {};
      if (ehDepois(ts)) { depois.push({ tipo: 'Compra por fora (Lojas › Entradas)', nome: cb.produto || x.insumo, qtd: b, und: (convPor[m.id] || {}).base || '', ts: ts }); return; }
      if (!dentro(ts)) return;
      var L = linha(m.id); L.ent += b; L.entLojas = (L.entLojas || 0) + b; nMov.ent++;
      entLojas.push({ item_id: m.id, produto: cb.produto || x.insumo, qtd: b, base: (convPor[m.id] || {}).base || '', data: String(x.data_nf).slice(0, 10), nf: x.nf || '' });
    });
    (e.pend || []).forEach(function (p) { var meta = e.catPorId[p.catalogo_id]; if (meta && p.data >= e.A.data && (e.F ? p.data < e.F.data : p.data <= e.ate)) linha(meta.item).entPend++; });
    // Avarias e transferências pelo nome digitado.
    var avA = novoAcc(), tiA = novoAcc(), toA = novoAcc(), nTrSemConf = 0;
    // A lista de avarias do app Lojas também guarda o que NÃO é perda (04/12/2026, Pedreira:
    // carne seca pra Maglia paga em PIX virou "avaria"):
    //   · saida_terceiro — o produto saiu da loja de verdade, mas foi vendido (PIX): entra como
    //     saída, junto das transferências enviadas, nunca como perda;
    //   · transferencia_dinheiro — empréstimo entre lojas quitado em PIX: o estoque já andou pela
    //     transferência (sai da origem, entra no destino); contar de novo seria baixa dobrada.
    //   · cancelada não conta.
    (e.avarias || []).forEach(function (a) {
      if (!a || a.status === 'cancelado' || a.tipo === 'transferencia_dinheiro') return;
      if (ehDepois(a.ts)) { depois.push({ tipo: a.tipo === 'saida_terceiro' ? 'Saída pra terceiro' + (a.terceiro ? ' (' + a.terceiro + ')' : '') : 'Avaria', nome: a.insumo, qtd: num(a.qtd), und: a.unidade || '', ts: a.ts }); return; }
      if (!dentro(a.ts)) return;
      if (a.tipo === 'saida_terceiro') { nMov.tr++; porNome(fd, a.insumo, num(a.qtd), toA); return; }
      nMov.av++; porNome(fd, a.insumo, num(a.qtd), avA);
    });
    (e.transf || []).forEach(function (t) {
      var o = upN(t.origem) === upN(e.loja.userKey), d = upN(t.destino) === upN(e.loja.userKey);
      if (!o && !d) return;
      if (ehDepois(t.data)) { depois.push({ tipo: d ? 'Transferência recebida de ' + t.origem : 'Transferência enviada pra ' + t.destino, nome: t.insumo, qtd: num(t.qtd), und: t.unidade || '', ts: t.data }); return; }
      if (!dentro(t.data)) return;
      nMov.tr++;
      if (!(t.confirmadoDestino && t.confirmadoOrigem)) nTrSemConf++;
      porNome(fd, t.insumo, num(t.qtd), d ? tiA : toA);
    });
    Object.keys(avA.itens).forEach(function (id) { linha(id).av += avA.itens[id]; });
    Object.keys(tiA.itens).forEach(function (id) { linha(id).trIn += tiA.itens[id]; });
    Object.keys(toA.itens).forEach(function (id) { linha(id).trOut += toA.itens[id]; });
    // Consumo das vendas lançadas, dia a dia.
    var cons = novoAcc(), dias = {}, nVend = 0; cons.est = true; cons.fora = {};
    (e.vend || []).forEach(function (r) {
      var dia = String(r.data).slice(0, 10); if (dia < e.A.data || dia > fimVendas) return;
      dias[dia] = 1;
      Object.keys(r.itens || {}).forEach(function (id) { var q = Number((r.itens[id] || {}).q) || 0; if (q) { nVend += q; consumoVenda(fd, cadPor[id] || { id: id }, q, cons); } });
    });
    // Itens que alguma venda PODERIA consumir (cobertos pelas fichas), pra saber se "consumo 0"
    // é zero de verdade ou "não calculado".
    var cob = novoAcc(); cob.est = true; cob.fora = {}; (e.cad || []).forEach(function (c) { if (c.ativo !== false || Object.keys(c.por_loja || {}).length) consumoVenda(fd, c, 1, cob); });
    // Rodízio (fechamento de caixa): cada rodízio consome RODIZIO_KG de carne de sol pronta,
    // convertida pelo vínculo do insumo (CARNE DE SOL PROD → carne de sol in natura, com a
    // perda da salga) — a mesma conta das fichas. e.rod já vem sem os dias travados pelo
    // mestre (gn-rodizio.js), e Maglia (fora do buffet) nem chega aqui.
    var nRod = 0, rodA = novoAcc();
    (e.rod || []).forEach(function (r) {
      var dia = String(r.data).slice(0, 10); if (dia < e.A.data || dia > fimVendas) return;
      nRod += Math.max(0, parseInt(r.rodizio_inteira, 10) || 0) + Math.max(0, parseInt(r.rodizio_meia, 10) || 0);
    });
    if (nRod) { porNome(fd, RODIZIO_INSUMO, nRod * RODIZIO_KG, rodA); Object.keys(rodA.itens).forEach(function (id) { cons.itens[id] = (cons.itens[id] || 0) + rodA.itens[id]; if (!cons.base[id]) cons.base[id] = 'kg'; }); }
    // Carne de sol entra como "coberta" mesmo sem prato do cardápio: o rodízio a consome.
    if (!e.rodEncerrado) porNome(fd, RODIZIO_INSUMO, 1, cob);
    Object.keys(cons.itens).forEach(function (id) { linha(id).cons += cons.itens[id]; });
    // Ajustes autorizados (Etapa F): entram no teórico como linha à parte, com o motivo.
    (e.ajustes || []).forEach(function (a) { var L = linha(a.item_id); L.aj += num(a.qtd) || 0; L.ajustes.push(a); });
    // Itens somados numa linha só (04/12/2026, embalagens: "juntar o valor em estoque de todas e
    // dar baixa a cada uma vendida, só pra ter uma noção"). Tudo dos outros tamanhos (contagem,
    // entrada, avaria, transferência, ajuste) vai pro item principal, que é o que o Vendidos baixa.
    AGRUPADOS.forEach(function (g) {
      if (!g.ids.some(function (id) { return I[id]; })) return;
      var P = linha(g.principal); P.agrupado = g.nome;
      g.ids.forEach(function (id) {
        if (id === g.principal || !I[id]) return;
        var L = I[id];
        ['ini', 'ent', 'trIn', 'trOut', 'av', 'aj', 'cons', 'fim', 'entPend'].forEach(function (k) { P[k] += L[k]; });
        P.contA = P.contA || L.contA; P.contF = P.contF || L.contF;
        Object.keys(L.motivos).forEach(function (k) { P.motivos[k] = 1; });
        P.ajustes = P.ajustes.concat(L.ajustes);
        delete I[id];
      });
      g.ids.forEach(function (id) { if (id !== g.principal && cob.itens[id] != null) { cob.itens[g.principal] = (cob.itens[g.principal] || 0) + cob.itens[id]; delete cob.itens[id]; } });
    });
    // Custo (Etapa E): o preço do catálogo da região da loja (atualizado toda semana pelo
    // Compras), por unidade-base: custo da embalagem ÷ quanto ela vale na base. É o mesmo
    // preço que as fichas usam. O "valor recebido" dos recebimentos não serve: é o preço do
    // catálogo × quantidade, não o da nota por item.
    var custoBase = function (id) {
      var row = (e.catReg || {})[id] || e.catBase[id], cv = convPor[id];
      if (!row || !cv || cv.status === 'confirmar' || !(num(row.custo) > 0)) return null;
      var f = fatorCat({ item: +id, und: row.und, upc: num(row.und_por_caixa) || 0, regiao: row.regiao }, cv);
      return f > 0 ? num(row.custo) / f : null;
    };
    var vEstA = 0, vEstF = 0, semCustoEst = 0;
    Object.keys(I).forEach(function (id) {
      var L = I[id]; L.custo = custoBase(id);
      // Utilidades (sem controle) ficam fora do R$: a conversão delas nunca foi conferida — a
      // loja conta saquinho e o catálogo vende caixa de 3 mil; com 1:1, cada saquinho valeria a
      // caixa (dados reais 30/11: R$ 1 mi de "estoque" em Bangu).
      if ((convPor[id] || {}).status === 'sem_controle') { L.custo = null; return; }
      if (L.contA || L.contF) { if (L.custo == null) semCustoEst++; else { vEstA += L.ini * L.custo; vEstF += L.fim * L.custo; } }
    });
    var diasEsperados = []; for (var dd = e.A.data; dd <= fimVendas; dd = addDias(dd, 1)) diasEsperados.push(dd);
    var faltamDias = diasEsperados.filter(function (x) { return !dias[x]; });
    // Loja fechada no dia (Natal, Ano Novo): não teve venda, então não falta lançamento.
    var diasFech = window.gnDiasFechadosNaSemana ? window.gnDiasFechadosNaSemana(faltamDias, e.loja && e.loja.userKey) : [];
    faltamDias = faltamDias.filter(function (x) { return diasFech.indexOf(x) < 0; });
    var itens = Object.keys(I).map(function (id) {
      var L = I[id], cv = convPor[id];
      if (cv && cv.status === 'sem_controle') return null;
      if (!L.contA && !L.contF && !L.ini && !L.ent && !L.trIn && !L.trOut && !L.av && !L.cons) return null;
      L.produto = L.agrupado || (e.catBase[id] || {}).produto || ('item ' + id); L.base = cv ? cv.base : null;
      var bFicha = cob.base[id] || cons.base[id];
      L.coberto = id in cob.itens;
      // A ficha conta pela unidade do preço do catálogo (gnFichas.precoUnit): "un" de uma caixa
      // é a unidade que se conta na segunda (1 lata, 1 litro de creme de leite); "pct" é a
      // embalagem do catálogo. Converte pra base do estoque; kg × l não tem conversão.
      var fb = !bFicha || !cv || bFicha === cv.base ? 1 : bFicha === 'un' ? num(cv.por_und_contagem) : bFicha === 'pct' ? num(cv.por_und_catalogo) : null;
      if (L.coberto && cv && fb == null) L.motivos.unidade = bFicha;
      L.consFicha = L.cons; L.cons = L.cons * (fb || 0);
      // Item que a ficha usa mas a loja não conta na segunda (hortifruti, temperos…): não é
      // erro de cadastro — só não dá pra fechar. Fica à parte, com o consumo teórico.
      if (!L.contA && !L.contF && !(L.ent || L.trIn || L.trOut || L.av)) L.naoContado = true;
      else if (!L.contA) L.motivos.semContA = 1;
      if (e.F && !L.contF) L.motivos.semContF = 1;
      L.calculado = !Object.keys(L.motivos).length && !L.naoContado;
      L.teo = L.ini + L.ent + L.trIn - L.trOut - L.av + L.aj - L.cons;
      if (e.F) { L.real = L.ini + L.ent + L.trIn - L.trOut - L.av + L.aj - L.fim; L.dif = L.coberto ? L.fim - L.teo : null; }
      var c = L.custo;
      L.v = c == null ? null : { ini: L.ini * c, ent: L.ent * c, av: L.av * c, cons: L.cons * c, teo: L.teo * c, fim: L.fim * c, dif: L.dif == null ? null : L.dif * c, aj: L.aj * c };
      return L;
    }).filter(Boolean).sort(function (a, z) { return String(a.produto).localeCompare(String(z.produto), 'pt-BR'); });
    var calcs = itens.filter(function (x) { return x.calculado && x.coberto; });
    function soma(lista, k, sinal) { return lista.reduce(function (s, x) { var v = x.v && x.v[k]; if (v == null) return s; if (sinal === -1) return s + (v < 0 ? v : 0); if (sinal === 1) return s + (v > 0 ? v : 0); return s + v; }, 0); }
    return {
      loja: e.loja, A: e.A, F: e.F || null, fechada: !!e.F, fimVendas: fimVendas, itens: itens,
      diasVenda: Object.keys(dias).sort(), faltamDias: faltamDias, diasFech: diasFech.length, nVendido: nVend,
      semFicha: Object.keys(cons.semFicha).map(function (id) { return { id: id, nome: (cadPor[id] || {}).nome || id, q: cons.semFicha[id] }; }),
      foraEstoque: cons.fora,
      naoCalc: { vendas: cons.nao, avarias: avA.nao, transf: Object.assign({}, tiA.nao, toA.nao) },
      trSemConf: nTrSemConf,
      // Compra por fora: o que entrou pelo Lojas › Entradas e os itens marcados (pra tela avisar
      // quando não há nota nenhuma). entLojasFalhou = a leitura das Entradas não veio.
      entLojas: entLojas, porFora: (e.conv || []).filter(function (cv) { return cv.entrada_lojas; }).map(function (cv) { return +cv.item_id; }), entLojasFalhou: !!e.entLojasFalhou,
      lancadoDepois: depois.sort(function (a, z) { return String(a.ts).localeCompare(String(z.ts)); }),
      rodizio: { n: nRod, kg: nRod * RODIZIO_KG, itens: rodA.itens, encerradoDesde: e.rodEncerradoDesde || null, falhou: !!e.rodFalhou },
      resumo: {
        calculados: itens.filter(function (x) { return x.calculado && x.coberto; }).length,
        semConsumo: itens.filter(function (x) { return x.calculado && !x.coberto; }).length,
        naoContados: itens.filter(function (x) { return x.naoContado; }).length,
        pendentes: itens.filter(function (x) { return !x.calculado && !x.naoContado; }).length,
        entPend: itens.reduce(function (s, x) { return s + x.entPend; }, 0),
        // R$ — só dos itens com custo; o que não tem custo é contado à parte, não vira zero.
        vEstoqueA: vEstA, vEstoqueF: e.F ? vEstF : null, semCustoEstoque: semCustoEst,
        vEnt: soma(itens, 'ent'), vAv: soma(itens, 'av'), vAj: soma(calcs, 'aj'),
        vCons: soma(calcs, 'cons'), vEntCalc: soma(calcs, 'ent'),
        vFalta: e.F ? soma(calcs, 'dif', -1) : null, vSobra: e.F ? soma(calcs, 'dif', 1) : null,
        semCustoCalc: calcs.filter(function (x) { return x.v == null; }).length,
        // Movimentações da semana (quantos lançamentos), pro painel.
        nEnt: nMov.ent, nAv: nMov.av, nTr: nMov.tr, nAj: nMov.aj,
        vendSemFicha: Object.keys(cons.semFicha).reduce(function (s, k) { return s + cons.semFicha[k]; }, 0), nVendido: nVend,
      },
    };
  }

  // Fechamento (Etapa F): a foto da semana de uma loja. Guarda TODOS os itens (com os números
  // arredondados) e o que a tela precisa das pendências, pra reabrir igual ao que foi fechado.
  var r4 = function (v) { return v == null ? null : Math.round(v * 1e4) / 1e4; };
  var r2 = function (v) { return v == null ? null : Math.round(v * 100) / 100; };
  function fotoSemana(res) {
    var v2 = function (v) { if (!v) return null; var o = {}; Object.keys(v).forEach(function (k) { o[k] = r2(v[k]); }); return o; };
    return {
      itens: res.itens.map(function (i) {
        return { item_id: i.item_id, produto: i.produto, base: i.base, ini: r4(i.ini), ent: r4(i.ent), trIn: r4(i.trIn), trOut: r4(i.trOut), av: r4(i.av), aj: r4(i.aj),
          ajustes: (i.ajustes || []).map(function (a) { return { id: a.id, qtd: num(a.qtd), motivo: a.motivo, autorizado_por: a.autorizado_por, criado_em: a.criado_em }; }),
          cons: r4(i.cons), teo: r4(i.teo), fim: r4(i.fim), dif: r4(i.dif), custo: r4(i.custo), v: v2(i.v), calculado: !!i.calculado, coberto: !!i.coberto,
          naoContado: !!i.naoContado, motivos: i.motivos, entPend: i.entPend };
      }),
      resumo: (function () { var o = {}; Object.keys(res.resumo).forEach(function (k) { o[k] = typeof res.resumo[k] === 'number' && /^v/.test(k) ? r2(res.resumo[k]) : res.resumo[k]; }); return o; })(),
      pendencias: { A: res.A, F: res.F, fimVendas: res.fimVendas, diasVenda: res.diasVenda, faltamDias: res.faltamDias, diasFech: res.diasFech, nVendido: res.nVendido, semFicha: res.semFicha, naoCalc: res.naoCalc, trSemConf: res.trSemConf },
    };
  }
  function doFechamento(l, f) {
    var diaSem = function (d) { return ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'][((new Date(d + 'T12:00:00').getDay()) + 6) % 7]; };
    var p = f.pendencias || {}, A = Object.assign({ data: f.contagem_abre, dia: diaSem(f.contagem_abre) }, p.A || {}), F = Object.assign({ data: f.contagem_fecha, dia: diaSem(f.contagem_fecha) }, p.F || {});
    return { loja: l, A: A, F: F, fechamento: f, res: {
      loja: { slug: l.lojaSlug, userKey: l.userKey }, A: A, F: F, fechada: true, congelada: true, itens: f.itens || [], resumo: f.resumo || {},
      fimVendas: p.fimVendas, diasVenda: p.diasVenda || [], faltamDias: p.faltamDias || [], diasFech: p.diasFech || 0, nVendido: p.nVendido, semFicha: p.semFicha || [],
      naoCalc: p.naoCalc || { vendas: {}, avarias: {}, transf: {} }, trSemConf: p.trSemConf || 0 } };
  }

  // Em que dia um recebimento conta pro estoque.
  //  · chegou_em (a loja respondeu "chegou antes da contagem de segunda?" no Lojas › Entrega):
  //    vale esse dia — só data, então meio-dia de Brasília pra diaBR() devolver o mesmo dia;
  //  · conferido NO DIA de uma contagem e ANTES dela (validado_em < criado_em da contagem do
  //    item): a mercadoria estava na prateleira quando contaram, então é entrada do dia
  //    anterior — senão entrava duas vezes na semana nova (na contagem que abre e na entrada)
  //    e faltava na que fechou. Item não contado nesse dia: vale o fim da contagem da loja.
  //    criado_em é a hora do ENVIO; se a loja respondeu a que horas contou (gn_contagem_hora, desde
  //    24/12/2026), vale essa hora: o que foi conferido entre a contagem e o envio é entrada nova;
  //  · senão, o validado_em.
  function tsRecebimento(c, cont, horas) {
    if (c.chegou_em) return c.chegou_em + 'T12:00:00-03:00';
    var d = diaBR(c.validado_em), cid = c.gn_provisoes && c.gn_provisoes.catalogo_id, doItem = null, fimDia = null;
    (cont || []).forEach(function (k) {
      if (k.data_contagem !== d || !k.criado_em) return;
      if (!fimDia || k.criado_em > fimDia) fimDia = k.criado_em;
      if (k.catalogo_id === cid && (!doItem || k.criado_em < doItem)) doItem = k.criado_em;
    });
    var hora = (fimDia && horas && horas[d]) || doItem || fimDia;
    if (hora && new Date(c.validado_em).getTime() < new Date(hora).getTime()) return addDias(d, -1) + 'T12:00:00-03:00';
    return c.validado_em;
  }

  // Linhas de gn_contagem_hora → { slug: { 'AAAA-MM-DD': ISO } }. Sem resposta (ou sem a tabela): {}.
  function horasPorLoja(rows) {
    var o = {}; (Array.isArray(rows) ? rows : []).forEach(function (h) { if (h && h.contado_em) (o[h.loja_slug] = o[h.loja_slug] || {})[String(h.data_contagem).slice(0, 10)] = h.contado_em; });
    return o;
  }

  // Carrega a semana que começa na segunda `ini` pra todas as lojas (Maglia fora) e roda o
  // motor em cada uma. → { ini, hoje, lojas: [{ loja, A, F, res | motivo }] }
  function carregarSemana(ini) {
    if (ini < INICIO_MOTOR) return Promise.resolve({ ini: ini, antes: true, erro: true });
    var hoje = iso(new Date()), W1 = addDias(ini, 7), ls = lojas();
    var pegarTodos = function (url, ctx) {   // o banco devolve no máximo 1000 por vez
      var out = [], ir = function (de) {
        return window.gnFetchJson(SB_URL + '/rest/v1/' + url + '&limit=1000&offset=' + de, H, 'estoque:' + ctx, null).then(function (r) {
          if (!r) return null; out = out.concat(r); return r.length === 1000 ? ir(de + 1000) : out;
        });
      };
      return ir(0);
    };
    return Promise.all([
      get('gn_contagens_resumo?data_contagem=gte.' + ini + '&data_contagem=lte.' + addDias(W1, 2) + '&select=loja_slug,data_contagem,itens', 'semResumo'),
      get('gn_estoque_conversao?select=*', 'semConv'),
      get('gn_catalogo?select=id,item_id,origem_item_id,produto,und,und_por_caixa,regiao,custo,ativo', 'semCat'),
      get('gn_vendidos_itens?select=*', 'semCad'),
      get('gn_vendidos_diario?data=gte.' + ini + '&data=lte.' + addDias(W1, 1) + '&select=loja,data,itens', 'semVend'),
      get('gn_lojas?loja=in.(' + ls.map(function (l) { return '"' + l.userKey + '"'; }).join(',') + ')&select=loja,av:all_data->avariasAll,tr:all_data->transferAll,dv:all_data->devolucoesAll', 'semLojas'),
      window.gnFichas.carregar(),
      get('gn_estoque_ajustes?semana_ini=eq.' + ini + '&select=*&order=id.asc', 'semAj'),
      get('gn_estoque_fechamentos?semana_ini=eq.' + ini + '&select=*', 'semFech'),
      get('gn_caixa_fechamento?data=gte.' + ini + '&data=lte.' + addDias(W1, 1) + '&select=loja,data,rodizio_inteira,rodizio_meia', 'semRod'),
      window.gnRodizio ? window.gnRodizio.carregar() : Promise.resolve(null),
      // Preço da SEMANA, não o de hoje: o Compras atualiza o catálogo toda terça, e a semana
      // já encerrada (fechada pela contagem da segunda W1) tem que ser valorizada pelo preço
      // que valia nela — senão a terça reescreve o R$ do desperdício de quem já fechou.
      // gn_catalogo_custo_hist guarda cada mudança de custo; vale a última antes de W1 00:00
      // de Brasília. Semana aberta usa o preço atual (é o mesmo que a última linha).
      W1 <= hoje ? pegarTodos('gn_catalogo_custo_hist?desde=lt.' + W1 + 'T03:00:00Z&select=catalogo_id,custo,desde&order=desde.desc,id.desc', 'semHist') : Promise.resolve([]),
      // A que horas contaram (complemento: sem ela vale a hora do envio, como sempre).
      get('gn_contagem_hora?data_contagem=gte.' + ini + '&data_contagem=lte.' + addDias(W1, 2) + '&select=loja_slug,data_contagem,contado_em', 'semHora'),
      window.gnLojasFechadasPronto ? window.gnLojasFechadasPronto().catch(function () {}) : null,
    ]).then(function (r) {
      var horas = horasPorLoja(r[12]);
      // Rodízio é complemento: sem ele o resto calcula (r[9] null = só a carne de sol fica sem
      // o rodízio, e a tela avisa).
      var rodCfg = r[10], rodRows = r[9] ? (window.gnRodizio ? window.gnRodizio.filtrar(r[9], rodCfg) : r[9]) : null;
      var rodEnc = (rodCfg && rodCfg.encerrado_desde) || null;
      if (!r[0] || !r[1] || !r[2] || !r[3] || !r[4] || !r[5] || !r[6] || r[6].erro || !r[7] || !r[8]) return { erro: true };
      var A = contagemOficial(r[0], ini), Fx = contagemOficial(r[0], W1);
      var catPorId = {}, catBase = {};
      var catReg = { RJ: {}, SP: {} };   // preço por região: a linha ativa daquela região
      // Sem o histórico (falha de rede) fica o preço atual — melhor que não calcular.
      var precoSemana = {}; (r[11] || []).forEach(function (h) { if (!(h.catalogo_id in precoSemana)) precoSemana[h.catalogo_id] = h.custo; });
      r[2].forEach(function (c0) {
        var c = c0.id in precoSemana ? Object.assign({}, c0, { custo: precoSemana[c0.id] }) : c0;
        var b = c.origem_item_id || c.item_id; catPorId[c.id] = { item: b, und: c.und, upc: num(c.und_por_caixa) || 0, regiao: c.regiao };
        if (!catBase[b] || c.regiao !== 'SP') catBase[b] = c;
        var g = catReg[c.regiao === 'SP' ? 'SP' : 'RJ']; if (!g[b] || (c.ativo !== false && g[b].ativo === false)) g[b] = c;
      });
      var fechPor = {}; r[8].forEach(function (f) { fechPor[f.loja_slug] = f; });
      var avarias = {}, transf = {}, vistos = {}, devol = {};
      r[5].forEach(function (row) {
        Object.keys(row.dv || {}).forEach(function (k) { (row.dv[k] || []).forEach(function (d) { if (!d || !d.recebida || d.status === 'cancelado' || !d.catalogo_id || vistos['dv' + d.id]) return; vistos['dv' + d.id] = 1; (devol[upN(k)] = devol[upN(k)] || []).push({ catalogo_id: d.catalogo_id, qtd: d.qtd, ts: d.ts }); }); });
        Object.keys(row.av || {}).forEach(function (k) { (row.av[k] || []).forEach(function (a) { (avarias[upN(k)] = avarias[upN(k)] || []).push(a); }); });
        Object.keys(row.tr || {}).forEach(function (k) { (row.tr[k] || []).forEach(function (t) { if (!t || vistos[t.id]) return; vistos[t.id] = 1; [t.origem, t.destino].forEach(function (x) { (transf[upN(x)] = transf[upN(x)] || []).push(t); }); }); });
      });
      return Promise.all(ls.map(function (l) {
        var a = A[l.lojaSlug], f = Fx[l.lojaSlug] && Fx[l.lojaSlug].data <= hoje ? Fx[l.lojaSlug] : null;
        // Semana já fechada: mostra a FOTO gravada no fechamento, não recalcula — corrigir um
        // lançamento depois não muda o que foi fechado.
        if (fechPor[l.lojaSlug]) return doFechamento(l, fechPor[l.lojaSlug]);
        if (!a) return { loja: l, motivo: 'sem a contagem que abre a semana' };
        // Semana aberta: até ONTEM (a venda de hoje só é lançada no fechamento do dia).
        var datas = [a.data].concat(f ? [f.data] : []), ate = f ? addDias(f.data, -1) : addDias(hoje, -1);
        return Promise.all([
          pegarTodos('gn_contagens_pedido?loja_slug=eq.' + l.lojaSlug + '&data_contagem=in.(' + datas.join(',') + ')&select=catalogo_id,atual,data_contagem,criado_em&order=id.asc', 'semCont'),
          pegarTodos('gn_recebimentos?select=id,qtd_recebida,validado_em,chegou_em,gn_provisoes!inner(loja_slug,catalogo_id)&gn_provisoes.loja_slug=eq.' + l.lojaSlug + '&validado_em=gte.' + a.data + 'T00:00:00&validado_em=lt.' + addDias(f ? f.data : hoje, 1) + 'T06:00:00&order=id.asc', 'semRec'),
          // Confirmada depois da janela (validado_em já na semana seguinte), mas a loja respondeu
          // que chegou antes da contagem de segunda: é entrada DESTA semana (chegou_em, Lojas ›
          // Entrega). O corte no validado_em é o fim da janela de cima — nenhuma linha vem duas vezes.
          pegarTodos('gn_recebimentos?select=id,qtd_recebida,validado_em,chegou_em,gn_provisoes!inner(loja_slug,catalogo_id)&gn_provisoes.loja_slug=eq.' + l.lojaSlug + '&chegou_em=gte.' + a.data + '&chegou_em=lte.' + (f ? f.data : hoje) + '&validado_em=gte.' + addDias(f ? f.data : hoje, 1) + 'T06:00:00&order=id.asc', 'semRecDepois'),
          pegarTodos('gn_provisoes?loja_slug=eq.' + l.lojaSlug + '&status=in.(AGUARDANDO,SEM_CONFIRMACAO)&data_entrega=gte.' + a.data + '&data_entrega=lte.' + (f ? f.data : hoje) + '&select=catalogo_id,status,data_entrega&order=id.asc', 'semPend'),
          // Notas do Lojas › Entradas (sem foto) — só usadas pros itens de compra por fora.
          // Complemento: se falhar, o resto calcula e a tela avisa.
          get('rpc/gn_estoque_entradas_lojas?p_loja=' + encodeURIComponent(l.userKey) + '&p_de=' + a.data + '&p_ate=' + (f ? f.data : hoje), 'semEntLojas'),
        ]).then(function (x) {
          if (!x[0] || !x[1] || !x[2] || !x[3]) return { loja: l, A: a, F: f, motivo: 'não deu pra carregar' };
          var res = calcularSemana({
            loja: { slug: l.lojaSlug, userKey: l.userKey }, A: a, F: f, ate: ate, conv: r[1], catPorId: catPorId, catBase: catBase, catReg: catReg[l.regiao === 'SP' ? 'SP' : 'RJ'], fd: r[6], cad: r[3],
            ajustes: r[7].filter(function (j) { return j.loja_slug === l.lojaSlug; }),
            contA: x[0].filter(function (c) { return c.data_contagem === a.data; }), contF: f ? x[0].filter(function (c) { return c.data_contagem === f.data; }) : [],
            rec: x[1].concat(x[2]).map(function (c) { return { catalogo_id: c.gn_provisoes.catalogo_id, qtd: c.qtd_recebida, ts: tsRecebimento(c, x[0], horas[l.lojaSlug]) }; }),
            pend: x[3].map(function (p) { return { catalogo_id: p.catalogo_id, status: p.status, data: String(p.data_entrega).slice(0, 10) }; }),
            rod: (window.GN_BUFFET_FORA || []).indexOf(l.userKey) >= 0 ? [] : (rodRows || []).filter(function (x) { return normLoja(x.loja) === normLoja(l.userKey); }),
            rodEncerradoDesde: rodEnc, rodEncerrado: !!(rodEnc && rodEnc <= ini), rodFalhou: !rodRows,
            vend: r[4].filter(function (v) { return v.loja === l.userKey; }), avarias: avarias[upN(l.userKey)] || [], transf: transf[upN(l.userKey)] || [],
            dev: devol[upN(l.userKey)] || [],
            entLojas: x[4] || [], entLojasFalhou: !x[4],
          });
          return { loja: l, A: a, F: f, res: res };
        });
      })).then(function (porLoja) { return { ini: ini, hoje: hoje, lojas: porLoja, vend: r[4], cad: r[3], fd: r[6] }; });
    });
  }

  // ── Tela ────────────────────────────────────────────────────────────────────────────
  var C = { ok: 'var(--txt-green,#15803d)', warn: 'var(--txt-amber,#b45309)', bad: 'var(--txt-red,#b91c1c)', mut: 'var(--t3,#64748b)', t1: 'var(--t1,#111)', t2: 'var(--t2,#334155)', b1: 'var(--b1,rgba(0,0,0,.1))', fill: 'var(--fill-sutil,rgba(0,0,0,.04))', zebra: 'rgba(127,127,127,.14)' };
  var th = 'text-align:center;padding:5px 6px;font-size:10px;color:' + C.mut + ';font-weight:700;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap';
  var td = 'text-align:center;padding:5px 6px;font-size:11.5px;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap';
  var _est = new WeakMap();
  function chip(on, attr, txt) {
    return '<button type="button" ' + attr + ' style="border:1px solid ' + (on ? 'var(--accent,#2563eb)' : C.b1) + ';background:' + (on ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (on ? '#fff' : C.t2) + ';border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">' + txt + '</button>';
  }
  function lojas() { return (window.GN_LOJAS || []).filter(function (l) { return l.lojaSlug && l.userKey !== 'MAGLIA' && !l.inativa; }); } // inativa: sem cobrança de contagem/fechamento

  // Abre numa vista (ex.: o aviso do Atenção leva ao 📉 Mínimo). Ainda não montado: vale na 1ª vez.
  var _vistaInicial = null;
  function ver(el, vista) { var st = el && _est.get(el); if (!st) { _vistaInicial = vista; return; } st.vista = vista; if (st.d) desenhar(el); }

  function render(el, opts) {
    var st = _est.get(el) || { vista: _vistaInicial || (menu5() ? 'semana' : 'painel'), filtro: 'confirmar', busca: '' };
    st.opts = opts || st.opts || {}; _est.set(el, st);
    el.innerHTML = '<div style="padding:16px;text-align:center;font-size:12px;color:' + C.mut + '">Carregando a base do estoque…</div>';
    return carregar().then(function (d) { st.d = d; desenhar(el); return d; })
      .catch(function (e) { window.gnLogError && window.gnLogError('estoque:render', e); st.d = { erro: true }; desenhar(el); });
  }

  function desenhar(el) {
    var st = _est.get(el), d = st.d;
    var cab = '<div style="font-size:13px;font-weight:800;color:' + C.t1 + '">📦 Estoque</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin:2px 0 8px;line-height:1.45">O estoque teórico da semana (🧮) e a base dele: a contagem de segunda de cada loja, as entregas conferidas, a conversão de cada embalagem pra kg/L/unidade e os nomes de avarias e transferências ligados ao catálogo. O que estiver pendente na base o motor não calcula — não chuta.</div>';
    if (!d || d.erro) { el.innerHTML = cab + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra carregar agora. Troque de aba e volte.</div>'; return; }
    var nConf = d.conv.filter(function (c) { return c.status === 'confirmar'; }).length;
    var nomes = d.vinc.filter(function (v) { return (v.origens || []).some(function (o) { return o !== 'ficha'; }); });
    var nNomes = nomes.filter(function (v) { return v.status === 'conferir' || v.status === 'sem_vinculo'; }).length;
    var semPend = semanaIni(addDias(d.hoje, -7)), nEnt = d.pend.filter(function (p) { return String(p.semana).slice(0, 10) >= (menu5() ? semPend : addDias(semPend, -7)); }).reduce(function (s, p) { return s + (+p.n || 0); }, 0);
    var vistas = [['painel', '📊 Painel'], ['semana', '🧮 Semana'], ['minimo', '📉 Mínimo'], ['fichareal', '⚖️ Ficha × real'], ['vendaprod', '🔎 Venda por produto'], ['rel', '🖨 Relatórios'], ['contagem', '🗓 Contagem da semana'], ['entregas', '🚚 Entregas sem conferência' + (nEnt ? ' (' + nEnt + ')' : '')], ['peso', '🧾 Entrega × Nota'], ['preconota', '💵 Preço da nota'], ['conv', '⚖️ Conversões' + (nConf ? ' (' + nConf + ')' : '')], ['nomes', '🔗 Nomes de avarias/transf.' + (nNomes ? ' (' + nNomes + ')' : '')]];
    var novo = menu5(); if (novo) { if (st.vista === 'painel') st.vista = 'semana'; if (!st.semIni) st.semIni = semanaPassada(d.hoje); }
    var html = novo ? menuHtml(st, { notas: nEnt, cad: nConf + nNomes }) : cab + '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px">' + vistas.map(function (v) { return chip(st.vista === v[0], 'data-est-vista="' + v[0] + '"', v[1]); }).join('') + '</div>';
    html += '<div class="est-corpo' + (novo ? ' e5' : '') + '">' + (novo && st.vista === 'semana' && !st.semLoja ? vSemana5(st, d) : novo && st.vista === 'entregas' ? vEntregas5(d) : st.vista === 'painel' ? vPainel(st) : st.vista === 'preconota' ? '<div class="est-preconota"></div>' : st.vista === 'vendaprod' ? '<div class="est-vendaprod"></div>' : st.vista === 'minimo' ? '<div class="est-minimo"></div>' : st.vista === 'fichareal' ? '<div class="est-fichareal"></div>' : ehRel(st) ? vRel(el, st) : st.vista === 'semana' ? vSemana(el, st) : st.vista === 'contagem' ? vContagem(d) : st.vista === 'entregas' ? vEntregas(d) : st.vista === 'peso' ? '<div class="est-peso"></div>' : st.vista === 'conv' ? vConv(st, d) : vNomes(st, d, nomes)) + '</div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-est-vista]').forEach(function (b) { b.onclick = function () { st.vista = b.getAttribute('data-est-vista'); desenhar(el); }; });
    el.querySelectorAll('[data-est-filtro]').forEach(function (b) { b.onclick = function () { st.filtro = b.getAttribute('data-est-filtro'); desenhar(el); }; });
    var bus = el.querySelector('.est-busca'); if (bus) bus.oninput = function () { st.busca = bus.value; var p = bus.selectionStart; desenhar(el); var n = el.querySelector('.est-busca'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } };
    el.querySelectorAll('[data-sem-nav]').forEach(function (b) { b.onclick = function () { st.semIni = addDias(st.semIni || semanaIni(d.hoje), +b.getAttribute('data-sem-nav')); st.semLoja = null; desenhar(el); }; });
    el.querySelectorAll('[data-sem-loja]').forEach(function (b) { b.onclick = function () { st.semLoja = b.getAttribute('data-sem-loja'); desenhar(el); }; });
    el.querySelectorAll('[data-sem-volta]').forEach(function (b) { b.onclick = function () { st.semLoja = null; desenhar(el); }; });
    el.querySelectorAll('[data-semrel-modo]').forEach(function (b) { b.onclick = function () { st.semRel.modo = b.getAttribute('data-semrel-modo'); desenhar(el); }; });
    var sg = el.querySelector('.semrel-grupo'); if (sg) sg.onchange = function () { st.semRel.grupo = sg.value; desenhar(el); };
    el.querySelectorAll('[data-semrel-acao]').forEach(function (b) {
      b.onclick = function () {
        var ini = st.semIni || semanaIni(d.hoje), S = st.sem && st.sem[ini]; if (!S || S.erro) return;
        var R = montarRelLoja(S, st.semLoja, d.cat, st.semRel.modo, st.semRel.grupo), ac = b.getAttribute('data-semrel-acao'); if (!R) return;
        var op = { titulo: R.titulo, tituloDoc: R.tituloDoc, subtitulo: R.subtitulo, kpis: R.kpis, html: R.html };
        if (ac === 'wpp') window.open('https://wa.me/?text=' + encodeURIComponent(R.texto), '_blank');
        else if (ac === 'pdfwpp' && window.gnRelatorioPDFCompartilhar) window.gnRelatorioPDFCompartilhar(op);
        else if (window.gnRelatorioPDF) window.gnRelatorioPDF(op);
      };
    });
    ligarRel(el, st);
    var emn = el.querySelector('.est-minimo'); if (emn) { if (window.gnEstoqueMinimo) window.gnEstoqueMinimo.painel(emn); else emn.textContent = 'Indisponível (arquivo não carregou).'; }
    var efr = el.querySelector('.est-fichareal'); if (efr) { if (window.gnFichaReal) window.gnFichaReal.painel(efr, { prontas: st.sem }); else efr.textContent = 'Indisponível (arquivo não carregou).'; }
    var evp = el.querySelector('.est-vendaprod'); if (evp) { if (window.gnVendaProduto) window.gnVendaProduto.painel(evp); else evp.textContent = 'Indisponível (arquivo não carregou).'; }
    var epe = el.querySelector('.est-peso'); if (epe) { if (window.gnEntregaPeso) window.gnEntregaPeso.painel(epe, { cores: C, chave: SB_KEY }); else epe.textContent = 'Indisponível (arquivo não carregou).'; }
    var epn = el.querySelector('.est-preconota'); if (epn) { if (window.gnEntregaPreco) window.gnEntregaPreco.painel(epn, { cores: C, chave: SB_KEY }); else epn.textContent = 'Indisponível (arquivo não carregou).'; }
    el.querySelectorAll('[data-pn-loja]').forEach(function (b) { b.onclick = function () { st.vista = 'semana'; st.semLoja = b.getAttribute('data-pn-loja'); desenhar(el); window.scrollTo && el.scrollIntoView && el.scrollIntoView({ block: 'start' }); }; });
    if (novo) ligar5(el, st);
    if (st.vista === 'semana' || st.vista === 'painel') {
      var ini = st.semIni || semanaIni(d.hoje); st.sem = st.sem || {};
      if (!st.sem[ini] && !st.semCarregando) {
        st.semCarregando = ini;
        carregarSemana(ini).then(function (S) { st.sem[ini] = S || { erro: true }; }).catch(function (e) { window.gnLogError && window.gnLogError('estoque:semana', e); st.sem[ini] = { erro: true }; })
          .then(function () { st.semCarregando = null; if (el.isConnected !== false && st.vista !== 'vendaprod') desenhar(el); });   // não redesenha por cima de quem está digitando na busca
      }
    }
    el.querySelectorAll('[data-conv-salvar]').forEach(function (b) { b.onclick = function () { salvarConv(el, b); }; });
    el.querySelectorAll('[data-nome-salvar]').forEach(function (b) { b.onclick = function () { salvarNome(el, b); }; });
    el.querySelectorAll('[data-aj-salvar]').forEach(function (b) { b.onclick = function () { salvarAjuste(el, b); }; });
    el.querySelectorAll('[data-fech-salvar]').forEach(function (b) { b.onclick = function () { salvarFechamento(el, b); }; });
  }

  function wrap(t) { return '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%">' + t + '</table></div>'; }

  // Hora em que a loja disse que contou, embaixo da data. Meio-dia em diante em amarelo: a loja já
  // estava vendendo, e o que saiu antes da contagem não está nela.
  function horaCel(em, data) {
    if (!em) return '';
    var t = new Date(em); if (isNaN(t)) return '';
    var br = new Date(t.getTime() - 3 * 3600000), hm = String(br.getUTCHours()).padStart(2, '0') + ':' + String(br.getUTCMinutes()).padStart(2, '0'), ontem = br.toISOString().slice(0, 10) < data, tarde = !ontem && br.getUTCHours() >= 12;
    return '<div class="est-hora" style="font-size:10px;font-weight:600;color:' + (tarde ? C.warn : C.mut) + '"' + (tarde ? ' title="contada com a loja aberta: o que vendeu antes não está na contagem"' : '') + '>' + (ontem ? 'na véspera, ao fechar' : 'contou às ' + hm) + '</div>';
  }

  function vContagem(d) {
    var semanas = []; for (var i = 4; i >= 0; i--) semanas.push(addDias(semanaIni(d.hoje), -7 * i));
    var of = {}; semanas.forEach(function (s) { of[s] = contagemOficial(d.contagens, s); });
    var hojeDia = (new Date(d.hoje + 'T12:00:00').getDay() + 6) % 7;
    var linhas = lojas().map(function (l) {
      return '<tr><td style="' + td + ';text-align:left;font-weight:700">' + esc(l.display) + '</td>' + semanas.map(function (s, ix) {
        var o = of[s][l.lojaSlug];
        if (o) return '<td style="' + td + ';color:' + (o.atrasada ? C.warn : C.ok) + ';font-weight:700" title="' + o.itens + ' itens' + (o.feriado ? ' · segunda foi feriado (' + esc(o.feriado) + ')' : '') + '">' + (o.atrasada ? '⚠ ' : '✓ ') + o.dia + ' ' + dm(o.data) + (o.feriado ? ' 🎌' : '') + horaCel(((d.horas || {})[l.lojaSlug] || {})[o.data], o.data) + '</td>';
        var emCurso = ix === semanas.length - 1 && hojeDia <= 2;
        return '<td style="' + td + ';color:' + (emCurso ? C.mut : C.bad) + ';font-weight:700">' + (emCurso ? 'aguardando' : '✗ sem') + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">A contagem que já existe (app Lojas, junto do pedido) fecha a semana anterior e abre a seguinte. Conta como a da semana o primeiro dia de seg a qua com pelo menos ' + CONTAGEM_MIN + ' itens; ⚠ = feita na terça ou quarta (atrasada); 🎌 = terça depois de segunda-feriado (o estoquista não trabalha no feriado — não é atraso). Sem a contagem, aquela semana não fecha. Embaixo da data, a hora em que a loja respondeu que contou (amarelo = meio-dia em diante, já vendendo).</div>' +
      wrap('<tr><th style="' + th + ';text-align:left">Loja</th>' + semanas.map(function (s) { return '<th style="' + th + '">' + dm(s) + '</th>'; }).join('') + '</tr>' + linhas);
  }

  function vEntregas(d) {
    var semanas = {}; d.pend.forEach(function (p) { semanas[String(p.semana).slice(0, 10)] = 1; });
    var ss = Object.keys(semanas).sort().slice(-4);
    if (!ss.length) return '<div style="font-size:12px;color:' + C.ok + '">✓ Nenhuma entrega sem conferência nas últimas semanas.</div>';
    var por = {}; d.pend.forEach(function (p) { var k = p.loja_slug + '|' + String(p.semana).slice(0, 10); var o = por[k] = por[k] || { n: 0, v: 0 }; o.n += +p.n || 0; o.v += +p.valor || 0; });
    var linhas = lojas().map(function (l) {
      return '<tr><td style="' + td + ';text-align:left;font-weight:700">' + esc(l.display) + '</td>' + ss.map(function (s) {
        var o = por[l.lojaSlug + '|' + s];
        return '<td style="' + td + ';color:' + (o ? C.bad : C.ok) + ';font-weight:700">' + (o ? o.n + ' · R$ ' + Math.round(o.v).toLocaleString('pt-BR') : '✓') + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">Entrega prevista que ficou "aguardando" ou "sem confirmação" no recebimento (app Lojas › Entrega). O que chegou e não foi conferido não entra no estoque teórico — vira divergência falsa na contagem seguinte. Por semana da entrega: quantidade · valor previsto.</div>' +
      wrap('<tr><th style="' + th + ';text-align:left">Loja</th>' + ss.map(function (s) { return '<th style="' + th + '">sem. ' + dm(s) + '</th>'; }).join('') + '</tr>' + linhas);
  }

  function vConv(st, d) {
    var b = String(st.busca || '').trim().toUpperCase();
    var lista = d.conv.filter(function (c) {
      var p = d.cat[c.item_id]; if (!p) return false;
      if (b && String(p.produto).toUpperCase().indexOf(b) < 0) return false;
      return st.filtro === 'todas' || c.status === st.filtro;
    }).sort(function (a, z) { return String((d.cat[a.item_id] || {}).produto).localeCompare(String((d.cat[z.item_id] || {}).produto)); });
    var pode = st.opts.podeEditar && st.opts.podeEditar();
    var filtros = [['confirmar', 'A confirmar'], ['auto', 'Deduzidas'], ['confirmado', 'Confirmadas'], ['sem_controle', 'Utilidades'], ['todas', 'Todas']];
    return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">Quanto vale 1 embalagem do catálogo (como vem no pedido e na nota) e 1 unidade contada na segunda, em kg, litro ou unidade — a mesma unidade das fichas. "Deduzidas" saíram do nome e do cadastro (ex.: saco 20 kg = 20 kg; caixa c/ 12 = 12 un, contada em unidades). ' + (pode ? 'Corrija e salve: fica confirmada, com o histórico.' : 'Só o mestre corrige.') + '</div>' +
      '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + filtros.map(function (f) { return chip(st.filtro === f[0], 'data-est-filtro="' + f[0] + '"', f[1]); }).join('') + '</div>' +
      '<input class="est-busca" value="' + esc(st.busca) + '" placeholder="🔎 Procurar item" style="width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid ' + C.b1 + ';border-radius:8px;margin-bottom:6px;background:transparent;color:inherit">' +
      (lista.length ? lista.map(function (c) {
        var p = d.cat[c.item_id], cor = c.status === 'confirmar' ? C.bad : c.status === 'confirmado' ? C.ok : C.mut;
        var ed = pode ? '<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:5px">' +
          '<label style="font-size:10px;color:' + C.mut + '">base <select class="cv-b">' + ['kg', 'l', 'un'].map(function (x) { return '<option' + (c.base === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
          '<label style="font-size:10px;color:' + C.mut + '">1 ' + esc((p.und || '').toLowerCase()) + ' do pedido = <input class="cv-c" value="' + esc(String(c.por_und_catalogo).replace('.', ',')) + '" inputmode="decimal" style="width:64px"></label>' +
          '<label style="font-size:10px;color:' + C.mut + '">1 contada = <input class="cv-n" value="' + esc(String(c.por_und_contagem).replace('.', ',')) + '" inputmode="decimal" style="width:64px"></label>' +
          '<button type="button" data-conv-salvar="' + c.item_id + '" style="border:0;background:var(--accent,#2563eb);color:#fff;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer">Salvar</button></div>' : '';
        return '<div class="est-conv" data-item="' + c.item_id + '" style="border-top:1px solid ' + C.b1 + ';padding:7px 0"><div style="font-size:12px;font-weight:700;color:' + C.t1 + '">' + esc(p.produto) + ' <span style="font-weight:600;color:' + C.mut + '">· ' + esc(p.und) + (p.und_por_caixa ? ' (' + q(p.und_por_caixa) + '/cx)' : '') + '</span></div>' +
          '<div style="font-size:10.5px;color:' + C.t2 + '">1 ' + esc((p.und || '').toLowerCase()) + ' = <b>' + q(c.por_und_catalogo) + ' ' + c.base + '</b> · 1 contada = <b>' + q(c.por_und_contagem) + ' ' + c.base + '</b> <span style="color:' + cor + ';font-weight:700">· ' + ({ auto: 'deduzida', confirmar: 'a confirmar', confirmado: 'confirmada', sem_controle: 'utilidade' })[c.status] + '</span></div>' +
          (c.obs ? '<div style="font-size:10.5px;color:' + C.warn + '">' + esc(c.obs) + '</div>' : '') + ed + '</div>';
      }).join('') : '<div style="font-size:12px;color:' + C.ok + '">✓ Nada nesse filtro.</div>');
  }

  function vNomes(st, d, nomes) {
    var pode = st.opts.podeEditar && st.opts.podeEditar();
    var f = ['auto', 'todas'].indexOf(st.filtro) >= 0 ? st.filtro : 'confirmar';
    var lista = nomes.filter(function (v) { return f === 'todas' || (f === 'auto' ? (v.status === 'auto' || v.status === 'confirmado') : (v.status === 'conferir' || v.status === 'sem_vinculo')); })
      .sort(function (a, z) { return (a.status === 'sem_vinculo' ? 0 : 1) - (z.status === 'sem_vinculo' ? 0 : 1) || a.insumo.localeCompare(z.insumo); });
    var filtros = [['confirmar', 'A conferir'], ['auto', 'Ligados'], ['todas', 'Todos']];
    var dl = '<datalist id="est-cat-dl">' + d.catLista.map(function (c) { return '<option value="' + c.item_id + ' · ' + esc(c.produto) + '">'; }).join('') + '</datalist>';
    return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">Nomes digitados nas avarias e transferências (app Lojas), ligados ao item do catálogo — ou à ficha de produção, quando é coisa pronta (arroz cozido, base da nata). Fator = quanto do item do catálogo vai em 1 da quantidade digitada (dose de 50 ml = 0,05 L; caneca de chopp = 0,35 L). É a mesma tabela dos ingredientes das fichas: corrigir aqui vale pros dois.</div>' +
      '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + filtros.map(function (x) { return chip(f === x[0], 'data-est-filtro="' + x[0] + '"', x[1]); }).join('') + '</div>' + dl +
      (lista.length ? lista.map(function (v) {
        var alvo = v.tipo === 'catalogo' && d.cat[v.item_id] ? d.cat[v.item_id].produto + (+v.fator !== 1 ? ' × ' + q(v.fator) : '') : v.tipo === 'subficha' && v.ficha ? 'ficha ' + String(v.ficha).padStart(3, '0') : '— sem vínculo';
        var cor = v.status === 'sem_vinculo' ? C.bad : v.status === 'conferir' ? C.warn : C.ok;
        var ed = pode ? '<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:5px">' +
          '<input class="nm-cat" list="est-cat-dl" placeholder="item do catálogo" value="' + (v.tipo === 'catalogo' && v.item_id ? esc(v.item_id + ' · ' + ((d.cat[v.item_id] || {}).produto || '')) : '') + '" style="flex:1 1 180px;min-width:0">' +
          '<label style="font-size:10px;color:' + C.mut + '">ou ficha <input class="nm-ficha" value="' + (v.tipo === 'subficha' && v.ficha ? v.ficha : '') + '" inputmode="numeric" style="width:48px"></label>' +
          '<label style="font-size:10px;color:' + C.mut + '">fator <input class="nm-fator" value="' + esc(String(v.fator == null ? 1 : v.fator).replace('.', ',')) + '" inputmode="decimal" style="width:56px"></label>' +
          '<button type="button" data-nome-salvar="' + esc(v.insumo) + '" style="border:0;background:var(--accent,#2563eb);color:#fff;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer">Salvar</button></div>' : '';
        return '<div class="est-nome" data-insumo="' + esc(v.insumo) + '" style="border-top:1px solid ' + C.b1 + ';padding:7px 0"><div style="font-size:12px;font-weight:700;color:' + C.t1 + '">' + esc(v.insumo) + ' <span style="font-weight:600;color:' + C.mut + ';font-size:10.5px">· ' + (v.origens || []).filter(function (o) { return o !== 'ficha'; }).join(', ') + '</span></div>' +
          '<div style="font-size:10.5px;color:' + cor + ';font-weight:700">→ ' + esc(alvo) + (v.obs ? ' <span style="font-weight:600;color:' + C.mut + '">(' + esc(v.obs) + ')</span>' : '') + '</div>' + ed + '</div>';
      }).join('') : '<div style="font-size:12px;color:' + C.ok + '">✓ Nada pendente.</div>');
  }

  // ── Vista "🧮 Semana" (Etapa C): o motor rodando, por loja e por item ────────────────
  function rs(v) { return v == null ? '—' : (v < -0.5 ? '−' : '') + 'R$ ' + Math.abs(Math.round(v)).toLocaleString('pt-BR'); }
  function f1(v) { return v == null ? '—' : (Math.abs(v) < 0.05 ? '0' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })); }
  var MOTIVOS = { semConv: 'sem conversão da embalagem', convConfirmar: 'conversão a confirmar', convSP: 'embalagem de SP diferente da do Rio', unidade: 'a ficha usa outra unidade', semContA: 'não estava na contagem que abriu', semContF: 'não estava na contagem que fechou' };
  function navSemana(st) {
    var atual = semanaIni(st.d.hoje), ini = st.semIni || atual;
    return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">' +
      '<button type="button" data-sem-nav="-7" ' + (ini <= INICIO_MOTOR ? 'disabled' : '') + ' style="border:1px solid ' + C.b1 + ';background:transparent;border-radius:8px;padding:3px 10px;cursor:pointer;color:inherit">‹</button>' +
      '<div style="font-size:12px;font-weight:800;color:' + C.t1 + '">Semana de ' + dm(ini) + ' a ' + dm(addDias(ini, 6)) + '</div>' +
      '<button type="button" data-sem-nav="7" ' + (ini >= atual ? 'disabled' : '') + ' style="border:1px solid ' + C.b1 + ';background:transparent;border-radius:8px;padding:3px 10px;cursor:pointer;color:inherit">›</button></div>';
  }
  function vSemana(el, st, soTabela) {
    var ini = st.semIni || semanaIni(st.d.hoje), nav = navSemana(st);
    var expl = '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">Teórico = contagem que abriu + entradas conferidas ± transferências − avarias − consumo (vendas lançadas × ficha). Com a contagem da segunda seguinte, a semana fecha: contado − teórico = diferença. A contagem é antes de abrir, então as vendas do dia da contagem já são da semana nova. O teórico é calculado das fontes (corrigir um lançamento corrige a conta) até o mestre fechar a semana da loja (🔒): aí fica gravada a foto, com os valores em R$ pelo custo do catálogo da região daquela semana.</div>';
    var S = st.sem && st.sem[ini];
    if (!S) return nav + expl + '<div style="padding:12px;text-align:center;font-size:12px;color:' + C.mut + '">Calculando a semana das lojas…</div>';
    if (S.erro) return nav + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra calcular agora. Troque de aba e volte.</div>';
    if (st.semLoja) return nav + vSemanaLoja(S, st.semLoja, st);
    var tot = { est: 0, dif: 0, nDif: 0 };
    var linhas = S.lojas.map(function (x) {
      var nome = '<td style="' + td + ';text-align:left;font-weight:700">' + esc(x.loja.display) + '</td>';
      if (!x.res) return '<tr>' + nome + '<td colspan="8" style="' + td + ';text-align:left;color:' + C.bad + ';font-weight:700">✗ ' + esc(x.motivo) + '</td></tr>';
      var r = x.res, R = r.resumo, nd = Math.max(0, (new Date(r.fimVendas + 'T12:00:00') - new Date(x.A.data + 'T12:00:00')) / 864e5 + 1) - (r.diasFech || 0);
      var vEst = R.vEstoqueF != null ? R.vEstoqueF : R.vEstoqueA, vDif = r.fechada && R.vFalta != null ? R.vFalta + R.vSobra : null;
      tot.est += vEst || 0; if (vDif != null) { tot.dif += vDif; tot.nDif++; }
      var ab = (x.fechamento ? '🔒 ' : '') + (x.A.atrasada ? '<span style="color:' + C.warn + '">⚠ ' : x.A.feriado ? '<span style="color:' + C.ok + '">🎌 ' : '<span style="color:' + C.ok + '">✓ ') + x.A.dia + ' ' + dm(x.A.data) + '</span>' + (x.F ? ' → ' + dm(x.F.data) : '');
      return '<tr data-sem-loja="' + x.loja.lojaSlug + '" style="cursor:pointer">' + nome + '<td style="' + td + '">' + ab + '</td>' +
        '<td style="' + td + ';color:' + (r.faltamDias.length ? C.bad : C.ok) + ';font-weight:700">' + r.diasVenda.length + '/' + nd + '</td>' +
        '<td style="' + td + ';font-weight:700">' + R.calculados + '</td><td style="' + td + ';color:' + (R.pendentes ? C.warn : C.ok) + '">' + R.pendentes + '</td>' +
        '<td style="' + td + ';color:' + C.mut + '">' + R.naoContados + '</td><td style="' + td + ';color:' + (R.entPend ? C.bad : C.ok) + '">' + (R.entPend || '✓') + '</td>' +
        '<td style="' + td + '">' + rs(vEst) + '</td><td style="' + td + ';font-weight:800;color:' + (vDif == null ? C.mut : vDif < -0.5 ? C.bad : C.ok) + '">' + rs(vDif) + '</td></tr>';
    }).join('');
    var totLinha = '<tr><td style="' + td + ';text-align:left;font-weight:800">Rede</td><td colspan="6" style="' + td + '"></td><td style="' + td + ';font-weight:800">' + rs(tot.est) + '</td><td style="' + td + ';font-weight:800;color:' + (tot.nDif ? (tot.dif < -0.5 ? C.bad : C.ok) : C.mut) + '">' + (tot.nDif ? rs(tot.dif) : '—') + '</td></tr>';
    var tabela = wrap('<tr><th style="' + th + ';text-align:left">Loja</th><th style="' + th + '">Contagem</th><th style="' + th + '" title="dias com o Vendidos lançado">Vendas</th><th style="' + th + '">Itens calc.</th><th style="' + th + '">Pendentes</th><th style="' + th + '" title="a ficha usa, mas a loja não conta na segunda">Não contados</th><th style="' + th + '" title="entregas sem conferência na semana">Entregas s/ conf.</th><th style="' + th + '" title="estoque contado × custo do catálogo (o da contagem que fechou, ou o da que abriu)">Estoque R$</th><th style="' + th + '" title="faltas + sobras dos itens calculados, pelo custo do catálogo">Dif. R$</th></tr>' + linhas + totLinha);
    if (soTabela) return tabela;
    var algumaAberta = S.lojas.some(function (x) { return x.res && !x.res.fechada; });
    return nav + expl + (algumaAberta ? '<div style="font-size:11px;color:' + C.warn + ';margin-bottom:6px;font-weight:700">Semana em andamento: teórico até ontem; a diferença só sai com a contagem da segunda seguinte.</div>' : '') +
      tabela +
      '<div style="font-size:10px;color:' + C.mut + ';margin-top:4px">R$ pelo custo do catálogo da região da loja (o mesmo das fichas). Item sem custo ou com conversão a confirmar fica fora da soma — a loja mostra quantos.</div>' +
      '<div style="font-size:10px;color:' + C.mut + ';margin-top:4px">Toque na loja pra ver item por item.</div>';
  }
  // ── Menu de 5 (01/01/2027, pente fino pedido pelo dono: "funcional e direto, sem repetição") ──
  // Eram 12 botões, e a mesma semana aparecia em três deles (📊 Painel, 🧮 Semana, 🖨 Relatórios).
  // Agora são 5 partes; o que era tela própria virou sub-opção ou linha que abre. Nenhuma conta
  // nova: os números saem do mesmo carregarSemana, e as telas de dentro são as de sempre.
  //   🧮 Semana   = Painel + Semana + Contagem da semana + Relatório do estoque
  //   🧾 Notas    = Entregas sem conferência + Entrega × Nota + Preço da nota + Relatórios › Preços
  //   📒 Fichas   = Ficha × real + Relatórios › Fichas      ⚙️ Cadastro = Conversões + Nomes
  //   🔎 Venda por produto mora em Operação › 🧾 Vendidos (é venda, não estoque). Em 02/01/2027 ganhou um
  //   botão na Semana, a pedido do dono ("não estou achando"): é a MESMA pesquisa, com a mesma escolha.
  // gn_est_menu = 'antigo' volta aos 12 botões (é o padrão das suítes antigas, tests/_env.js).
  // Abre na SEMANA PASSADA, a última que já tem a contagem dos dois lados: na semana em andamento
  // a falta ainda não existe e a tela abria toda em "—".
  // Teste: tests/e2e/e2e_estoque_menu5.js
  var QUAL_REL = { rel: 'estoque', relfichas: 'fichas', precos: 'precos' };
  var PARTES = [['semana', '🧮', 'Semana', [['semana'], ['rel'], ['vendaprod']]], ['minimo', '📉', 'Mínimo', [['minimo']]],
    ['notas', '🧾', 'Notas', [['entregas', 'Sem confirmar'], ['peso', 'Peso da nota'], ['preconota', 'Preço da nota'], ['precos', 'Preço no mês']]],
    ['fichas', '📒', 'Fichas', [['fichareal', 'Ficha × real'], ['relfichas', 'O que falta nas fichas']]],
    ['cad', '⚙️', 'Cadastro', [['conv', 'Conversões'], ['nomes', 'Nomes']]]];
  function menu5() { try { return localStorage.getItem('gn_est_menu') !== 'antigo'; } catch (e) { return true; } }
  function ehRel(st) { return !!QUAL_REL[st.vista]; }
  function semanaPassada(hoje) { var p = addDias(semanaIni(hoje), -7); return p < INICIO_MOTOR ? INICIO_MOTOR : p; }
  function parteDe(vista) { return PARTES.filter(function (p) { return p[3].some(function (s) { return s[0] === vista; }); })[0] || PARTES[0]; }
  function estilo5() {
    if (document.getElementById('est-5-css')) return;
    var t = document.createElement('style'); t.id = 'est-5-css';
    var bot = 'border:0;background:var(--s2);color:var(--t1,#111);font-family:inherit;cursor:pointer;box-shadow:var(--pa-sobe,0 3px 0 rgba(0,0,0,.10)),inset 0 0 0 1px var(--b2,rgba(0,0,0,.1))', cx = 'background:var(--s2);border-radius:18px;box-shadow:inset 0 0 0 1px var(--b2,rgba(0,0,0,.1))';
    t.textContent = '.e5-menu{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:2px 0 12px}' +
      '.e5-menu button{' + bot + ';color:var(--t2,#334155);min-height:60px;border-radius:16px;font-weight:800;font-size:11.5px;line-height:1.2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;position:relative;padding:0 2px;min-width:0}' +
      '.e5-menu button>span{font-size:19px}.e5-menu button.on{background:var(--cor,#FACC15);color:#1A1D23}.e5-menu button:active{transform:translateY(2px)}' +
      '.e5-menu i{position:absolute;top:-5px;right:-2px;background:#C81E1E;color:#fff;font-style:normal;font-size:11px;font-weight:800;border-radius:99px;padding:1px 6px}' +
      '.e5-sub{display:flex;gap:4px;padding:4px;border-radius:14px;background:var(--fill-sutil,rgba(0,0,0,.05));margin-bottom:12px}' +
      '.e5-sub button{flex:1;min-width:0;min-height:44px;border:0;border-radius:11px;background:none;font-family:inherit;font-weight:800;font-size:12px;line-height:1.2;color:var(--t3,#64748b);cursor:pointer;padding:4px 2px}' +
      '.e5-sub button.on{background:var(--s1,#fff);color:var(--t1,#111);box-shadow:0 1px 3px rgba(0,0,0,.18)}' +
      '.e5-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}.e5-nav button{' + bot + ';width:44px;height:44px;border-radius:50%;font-size:20px;flex:none}.e5-nav button:disabled{opacity:.35;cursor:default}' +
      '.e5-nav div{text-align:center;font-size:14.5px;font-weight:800;color:var(--t1,#111)}.e5-nav small{display:block;font-size:12px;font-weight:700;color:var(--t3,#64748b)}' +
      '.e5-g{' + cx + ';padding:14px 16px;margin-bottom:12px}.e5-r{font-size:13px;font-weight:700;color:var(--t2,#334155)}.e5-n{font-size:34px;font-weight:900;letter-spacing:-1px;line-height:1.15;color:var(--t1,#111)}.e5-s{font-size:12px;font-weight:600;color:var(--t3,#64748b);line-height:1.4}' +
      '.e5-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px;border-top:1px solid var(--b2,rgba(0,0,0,.1));padding-top:10px}.e5-3 b{display:block;font-size:15px;color:var(--t1,#111);white-space:nowrap}' +
      '.e5-t{font-size:13px;font-weight:800;color:var(--t2,#334155);margin:4px 2px 6px}.e5-lista{' + cx + ';padding:2px 14px;margin-bottom:12px}' +
      '.e5-l{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;border:0;border-top:1px solid var(--b2,rgba(0,0,0,.1));background:none;color:inherit;font-family:inherit;text-align:left;padding:7px 0}button.e5-l{cursor:pointer}.e5-l:first-child{border-top:0}' +
      '.e5-l>span:first-child{flex:1;min-width:0}.e5-l b{display:block;font-size:14.5px;color:var(--t1,#111)}.e5-v{font-size:15px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}.e5-l em{font-style:normal;color:var(--t3,#64748b);font-size:18px}' +
      '.e5-bt{' + bot + ';width:100%;min-height:50px;border-radius:99px;font-weight:800;font-size:14px;margin:0 0 12px}' +
      '.e5-f{' + bot + ';width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:52px;border-radius:16px;padding:0 14px;margin-bottom:8px;font-size:13.5px;font-weight:800;text-align:left}.e5-f span{font-size:12px;font-weight:700;color:var(--t3,#64748b);text-align:right}' +
      '.e5-vp{margin-bottom:12px}.e5-dentro{margin:0 0 12px}.e5-como{margin-bottom:10px;font-size:12px;color:var(--t3,#64748b)}.e5-como summary{cursor:pointer;font-weight:800;min-height:32px;display:flex;align-items:center}' +
      '@media (min-width:1100px){.e5-menu,.e5-vp{max-width:620px}.e5-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}.e5-sub{max-width:620px}}';
    document.head.appendChild(t);
  }
  function menuHtml(st, n) {
    estilo5();
    var eu = parteDe(st.vista); st.ult = st.ult || {}; st.ult[eu[0]] = eu[0] === 'semana' ? 'semana' : st.vista;
    var h = '<div class="e5-menu">' + PARTES.map(function (p) {
      return '<button type="button" data-e5-parte="' + p[0] + '" class="' + (p === eu ? 'on' : '') + '"' + (p === eu ? ' aria-current="true"' : '') + '><span aria-hidden="true">' + p[1] + '</span>' + p[2] + (n[p[0]] ? '<i>' + n[p[0]] + '</i>' : '') + '</button>';
    }).join('') + '</div>';
    if (st.vista === 'rel' || st.vista === 'vendaprod') return h + '<button type="button" class="e5-bt" data-est-vista="semana">‹ Voltar para a semana</button>';
    if (st.vista === 'semana' && !st.semLoja) h += '<button type="button" class="e5-f e5-vp" data-est-vista="vendaprod">🔎 Venda por produto<span>quanto saiu de cada item ›</span></button>';
    return h + (eu[3].length > 1 && eu[3][0][1] ? '<div class="e5-sub">' + eu[3].map(function (s) { return '<button type="button" data-est-vista="' + s[0] + '" class="' + (s[0] === st.vista ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' : '');
  }
  function ligar5(el, st) {
    el.querySelectorAll('[data-e5-parte]').forEach(function (b) {
      b.onclick = function () { var p = b.getAttribute('data-e5-parte'); st.semLoja = null; st.vista = (st.ult || {})[p] || PARTES.filter(function (x) { return x[0] === p; })[0][3][0][0]; desenhar(el); };
    });
    // Abrir uma loja lá de baixo da lista começa pelo alto dela, abaixo do cabeçalho fixo.
    el.querySelectorAll('.e5-l[data-sem-loja], [data-pn-loja]').forEach(function (b) { b.onclick = function () { st.vista = 'semana'; st.semLoja = b.getAttribute('data-sem-loja') || b.getAttribute('data-pn-loja'); desenhar(el); el.style.scrollMarginTop = '140px'; if (el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }; });
    el.querySelectorAll('[data-e5-dobra]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-e5-dobra'); st.dob = st.dob || {}; st.dob[k] = !st.dob[k]; desenhar(el); }; });
    // O parágrafo que explica cada tela continua lá, a um toque: o número vem primeiro.
    if (['conv', 'nomes', 'rel', 'relfichas', 'precos'].indexOf(st.vista) >= 0) {
      var c = el.querySelector('.est-corpo'), ex = c && Array.prototype.filter.call(c.children, function (x) { return x.tagName === 'DIV' && /font-size: ?10\.5px/.test(x.getAttribute('style') || '') && x.textContent.length > 120; })[0];
      if (ex) { var dt = document.createElement('details'); dt.className = 'e5-como'; dt.innerHTML = '<summary>ⓘ Como funciona</summary>'; ex.replaceWith(dt); dt.appendChild(ex); }
    }
  }
  function vSemana5(st, d) {
    var ini = st.semIni, atual = semanaIni(d.hoje), S = st.sem && st.sem[ini];
    var nav = '<div class="e5-nav"><button type="button" data-sem-nav="-7" aria-label="Semana anterior"' + (ini <= INICIO_MOTOR ? ' disabled' : '') + '>‹</button><div>' + dm(ini) + ' a ' + dm(addDias(ini, 6)) + '<small>' + (ini === atual ? 'semana em andamento' : ini === addDias(atual, -7) ? 'semana passada' : 'semana de ' + ini.slice(0, 4)) + '</small></div><button type="button" data-sem-nav="7" aria-label="Semana seguinte"' + (ini >= atual ? ' disabled' : '') + '>›</button></div>';
    if (!S) return nav + '<div class="e5-g e5-s" style="text-align:center">Calculando a semana das lojas…</div>';
    if (S.erro) return nav + '<div class="e5-g e5-s" style="color:' + C.bad + '">' + (S.antes ? 'O estoque teórico começa na semana de ' + dm(INICIO_MOTOR) + '.' : 'Não deu pra calcular agora. Troque de aba e volte.') + '</div>';
    var L = S.lojas.filter(function (x) { return x.res; }), fech = L.filter(function (x) { return x.res.fechada && x.res.resumo.vFalta != null; }), cf = conferir(S);
    var soma = function (a, k) { var n = 0, v = 0; a.forEach(function (x) { var r = x.res.resumo[k]; if (r != null) { v += r; n++; } }); return n ? v : null; };
    var falta = soma(fech, 'vFalta'), sobra = soma(fech, 'vSobra'), est = null;
    L.forEach(function (x) { var R = x.res.resumo, v = R.vEstoqueF != null ? R.vEstoqueF : R.vEstoqueA; if (v != null) est = (est || 0) + v; });
    var DIA = { ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta' }, pl = function (n, um, muitos) { return n + ' ' + (n === 1 ? um : muitos); };
    var grande = '<div class="e5-g e5-falta"><div class="e5-r">Faltou no estoque da rede</div><div class="e5-n" style="color:' + (falta == null ? C.mut : falta < -0.5 ? C.bad : C.ok) + '">' + rs(falta) + '</div>' +
      '<div class="e5-s">' + (fech.length ? fech.length + ' de ' + S.lojas.length + ' lojas com as duas contagens' + (sobra > 0.5 ? ' · sobrou ' + rs(sobra).replace('R$ ', 'R$\u00a0') : '') : 'A falta sai com a contagem de ' + dm(addDias(ini, 7)) + '.') + '</div>' +
      '<div class="e5-3">' + [['vEnt', 'entrou'], ['vCons', 'saiu (fichas)']].map(function (k) { return '<div><b>' + rs(soma(L, k[0])) + '</b><span class="e5-s">' + k[1] + '</span></div>'; }).join('') + '<div><b>' + rs(est) + '</b><span class="e5-s">em estoque</span></div></div></div>';
    var peso = function (x) { return !x.res ? 2e12 : x.res.fechada && x.res.resumo.vFalta != null ? x.res.resumo.vFalta : 1e12; };
    var linhas = S.lojas.slice().sort(function (a, z) { return peso(a) - peso(z); }).map(function (x) {
      var av = [], r = x.res, v;
      if (!r) av.push(esc(x.motivo));
      else {
        if (r.resumo.entPend) av.push(pl(r.resumo.entPend, 'entrega', 'entregas') + ' sem confirmar');
        if (r.faltamDias.length) av.push(pl(r.faltamDias.length, 'dia', 'dias') + ' sem Vendidos');
        if (x.A.atrasada) av.push('contou na ' + (DIA[x.A.dia] || x.A.dia));
        if ((cf[x.loja.lojaSlug] || []).length && !x.fechamento) av.push(cf[x.loja.lojaSlug].length + ' para conferir');
      }
      var f = r && r.fechada ? r.resumo.vFalta : null;
      v = f == null ? '<span class="e5-v" style="font-size:12px;color:' + (r ? C.mut : C.bad) + '">' + (!r ? '—' : ini === atual ? 'aberta' : 'falta contar') + '</span>' : '<span class="e5-v" style="color:' + (f < -0.5 ? C.bad : C.ok) + '">' + rs(f) + '</span>';
      return '<button type="button" class="e5-l" data-sem-loja="' + x.loja.lojaSlug + '"><span><b>' + (x.fechamento ? '🔒 ' : '') + esc(x.loja.display) + '</b><span class="e5-s"' + (av.length ? ' style="color:' + C.warn + ';font-weight:800"' : '') + '>' + (av.length ? av.join(' · ') : 'contagem no dia, tudo confirmado') + '</span></span>' + v + '<em aria-hidden="true">›</em></button>';
    }).join('');
    // Lançamento que não pode ser: avaria de uma loja passando de um quarto do que ela consumiu na
    // semana (26/12/2026, Bangu: 700 "barris" de chopp = R$ 443 mil, quase certo 700 ml).
    var vAv = soma(L, 'vAv') || 0, esquisita = L.filter(function (x) { var R = x.res.resumo; return R.vAv > 1000 && R.vAv > 0.25 * (R.vCons || 0); }).map(function (x) { return x.loja.display; });
    var P = null, partes = function () { return P || (estiloPainel(), P = vPainel(st, true)); }, g = function (h) { return '<div class="est-g">' + h + '</div>'; };
    var dobras = [['itens', 'Itens que mais saíram e faltaram', '5 de cada', function () { return g(partes().tops); }],
      ['cruz', 'Entrou × saiu, por loja', 'gráfico', function () { return g(partes().ce); }],
      ['div', 'Faltou × sobrou, por loja', 'gráfico', function () { return g(partes().div); }],
      ['perdas', 'Perdas (avarias)', esquisita.length ? '<b style="color:' + C.bad + '">' + rs(vAv) + ' · confira ' + esc(esquisita.join(', ')) + '</b>' : rs(vAv), function () { return g(partes().perdas); }],
      ['cont', 'Dia e hora das contagens', '5 semanas', function () { return vContagem(d); }],
      ['tab', 'Conta completa, em tabela', 'todas as lojas', function () { return vSemana(null, st, true) + g(partes().mov); }]].map(function (x) {
      var on = !!(st.dob || {})[x[0]];
      return '<button type="button" class="e5-f" data-e5-dobra="' + x[0] + '" aria-expanded="' + on + '">' + x[1] + '<span>' + x[2] + (on ? ' ▴' : ' ▾') + '</span></button>' + (on ? '<div class="e5-dentro" data-e5-dentro="' + x[0] + '">' + x[3]() + '</div>' : '');
    }).join('');
    return nav + '<div class="e5-cols"><div>' + grande + '<button type="button" class="e5-bt" data-est-vista="rel">📄 Relatório da semana, mês ou trimestre</button>' +
      '<div class="e5-t">Lojas, da maior falta para a menor</div><div class="e5-lista">' + linhas + '</div></div><div>' + dobras + '</div></div>';
  }
  // Entregas sem confirmar: o número do selo (esta semana e a passada), loja a loja, a maior primeiro.
  function vEntregas5(d) {
    var desde = addDias(semanaIni(d.hoje), -7), por = {}, tot = 0, val = 0, velhas = 0;
    d.pend.forEach(function (p) {
      var s = String(p.semana).slice(0, 10), n = +p.n || 0; if (!n) return;
      if (s < desde) { velhas += n; return; }
      var o = por[p.loja_slug] = por[p.loja_slug] || { n: 0, v: 0, s: {} }; o.n += n; o.v += +p.valor || 0; o.s[s] = (o.s[s] || 0) + n; tot += n; val += +p.valor || 0;
    });
    var ls = lojas().filter(function (l) { return por[l.lojaSlug]; }).sort(function (a, z) { return por[z.lojaSlug].v - por[a.lojaSlug].v; });
    return '<div class="e5-g e5-ent"><div class="e5-r">Entregas sem confirmar</div><div class="e5-n" style="color:' + (tot ? C.warn : C.ok) + '">' + tot + '</div><div class="e5-s">' + (tot ? rs(val) + ' previstos, desta semana e da passada. ' : 'Tudo confirmado nesta semana e na passada. ') + 'O que chegou e não foi confirmado no Lojas › Entrega não entra no estoque e aparece como falta que não existe.</div></div>' +
      (ls.length ? '<div class="e5-lista">' + ls.map(function (l) { var o = por[l.lojaSlug]; return '<div class="e5-l"><span><b>' + esc(l.display) + '</b><span class="e5-s">' + Object.keys(o.s).sort().reverse().map(function (s) { return 'semana de ' + dm(s) + ': ' + o.s[s]; }).join(' · ') + '</span></span><span style="text-align:right"><span class="e5-v" style="color:' + C.warn + '">' + o.n + '</span><span class="e5-s" style="display:block">' + rs(o.v) + '</span></span></div>'; }).join('') + '</div>' : '') +
      (velhas ? '<div class="e5-s" style="margin:0 2px 8px">E mais ' + velhas + ' de semanas anteriores, que nunca foram confirmadas.</div>' : '');
  }

  // ── Vista "📊 Painel" (Etapa G): o mockup "Controle Inteligente de Estoque" ─────────
  // Tudo sai do mesmo motor da 🧮 Semana (carregarSemana) — nenhuma conta nova, nenhum dado
  // guardado a mais. O que não dá pra calcular aparece como "—" com o porquê, nunca como 0.
  function estiloPainel() {
    if (document.getElementById('est-g-css')) return;
    var t = document.createElement('style'); t.id = 'est-g-css';
    t.textContent = '.est-g{--es1:#2563eb;--es2:#d97706}:root[data-tema="escuro"] .est-g{--es1:#3b82f6;--es2:#d97706}' +
      '.est-g .pn-card{border:1px solid var(--b1,rgba(0,0,0,.1));border-radius:10px;padding:8px 9px;margin-bottom:8px}' +
      '.est-g .pn-tit{font-size:11.5px;font-weight:800;color:var(--t1,#111);margin-bottom:2px}.est-g .pn-sub{font-size:10px;color:var(--t3,#64748b);margin-bottom:6px;line-height:1.4}' +
      '.est-g .pn-row{display:grid;grid-template-columns:84px 1fr 66px;gap:6px;align-items:center;font-size:11px;padding:2px 0;cursor:pointer}' +
      '.est-g .pn-row:hover{background:var(--fill-sutil,rgba(0,0,0,.04))}.est-g .pn-bar{height:8px;border-radius:0 4px 4px 0;min-width:2px}' +
      '.est-g .pn-nome{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;color:var(--t2,#334155)}.est-g .pn-val{text-align:right;font-variant-numeric:tabular-nums;color:var(--t2,#334155);white-space:nowrap}';
    document.head.appendChild(t);
  }
  function vPainel(st, partes) {
    estiloPainel();
    var ini = st.semIni || semanaIni(st.d.hoje), nav = navSemana(st), S = st.sem && st.sem[ini];
    if (!S) return nav + '<div style="padding:12px;text-align:center;font-size:12px;color:' + C.mut + '">Calculando a semana das lojas…</div>';
    if (S.erro) return nav + '<div style="font-size:12px;color:' + C.bad + '">' + (S.antes ? 'O motor começa na semana de ' + dm(INICIO_MOTOR) + ' (antes disso o Vendidos não tinha todos os pratos).' : 'Não deu pra calcular agora. Troque de aba e volte.') + '</div>';
    var L = S.lojas.filter(function (x) { return x.res; }), sem = S.lojas.filter(function (x) { return !x.res; });
    var fech = L.filter(function (x) { return x.res.fechada; });
    var tot = function (lista, k) { var n = 0, v = 0; lista.forEach(function (x) { var y = x.res.resumo[k]; if (y != null) { v += y; n++; } }); return n ? v : null; };
    var vEst = L.reduce(function (s, x) { var R = x.res.resumo, v = R.vEstoqueF != null ? R.vEstoqueF : R.vEstoqueA; return s + (v || 0); }, 0);
    var nV = tot(L, 'nVendido') || 0, nSF = tot(L, 'vendSemFicha') || 0;
    var calc = tot(L, 'calculados') || 0, pend = tot(L, 'pendentes') || 0;
    var dif = fech.length ? tot(fech, 'vFalta') + tot(fech, 'vSobra') : null;
    var tile = function (rot, val, sub, cor) { return '<div style="flex:1 1 104px;border:1px solid ' + C.b1 + ';border-radius:10px;padding:6px 8px"><div style="font-size:9.5px;font-weight:700;color:' + C.mut + '">' + rot + '</div><div style="font-size:15px;font-weight:800;color:' + (cor || C.t1) + ';font-variant-numeric:tabular-nums">' + val + '</div>' + (sub ? '<div style="font-size:9.5px;color:' + C.mut + ';line-height:1.3">' + sub + '</div>' : '') + '</div>'; };
    var pct = function (a, b) { return b ? Math.round(100 * a / b) + '%' : '—'; };
    var kpis = '<div class="pn-kpis" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">' +
      tile('Estoque', rs(vEst), L.length + ' de ' + S.lojas.length + ' lojas · pela contagem') +
      tile('Entradas', rs(tot(L, 'vEnt')), 'entregas conferidas') +
      tile('Consumo teórico', rs(tot(L, 'vCons')), 'vendas × ficha (itens calculados)') +
      tile('Perdas (avarias)', rs(tot(L, 'vAv')), 'lançadas no app Lojas', (tot(L, 'vAv') || 0) > 0.5 ? C.warn : null) +
      tile('Divergência', dif == null ? '—' : rs(dif), dif == null ? 'sai com a contagem de ' + dm(addDias(ini, 7)) : fech.length + ' loja(s) fechada(s)', dif == null ? C.mut : dif < -0.5 ? C.bad : C.ok) +
      tile('Cobertura das fichas', pct(nV - nSF, nV), 'das vendas têm ficha · ' + pct(calc, calc + pend) + ' dos itens calculados') + '</div>';
    // Barras por loja (R$). Escala comum a todos os gráficos do mesmo tipo.
    var linhaBar = function (x, barras, val) {
      return '<div class="pn-row" data-pn-loja="' + x.loja.lojaSlug + '" title="' + esc(x.loja.display) + ' — toque pra ver item por item"><div class="pn-nome">' + esc(x.loja.display) + '</div><div>' + barras + '</div><div class="pn-val">' + val + '</div></div>';
    };
    var maxCE = Math.max.apply(null, [1].concat(L.map(function (x) { return Math.max(x.res.resumo.vCons || 0, x.res.resumo.vEntCalc || 0); })));
    var bar = function (v, max, cor, tit) { return '<div class="pn-bar" title="' + esc(tit) + '" style="width:' + Math.max(0, Math.min(100, 100 * (v || 0) / max)) + '%;background:' + cor + (v > 0.5 ? '' : ';min-width:0') + '"></div>'; };
    var legenda = '<div style="display:flex;gap:12px;font-size:10px;color:' + C.t2 + ';margin-bottom:4px"><span><span style="display:inline-block;width:10px;height:8px;border-radius:2px;background:var(--es1);margin-right:4px"></span>Consumo teórico</span><span><span style="display:inline-block;width:10px;height:8px;border-radius:2px;background:var(--es2);margin-right:4px"></span>Entradas</span></div>';
    var ce = '<div class="pn-card pn-ce"><div class="pn-tit">Consumo × Entradas (R$)</div><div class="pn-sub">Só os itens calculados (os mesmos nos dois lados, pra comparar igual). Entrada bem acima do consumo semana após semana = estoque crescendo; abaixo = estoque baixando.</div>' + legenda +
      L.slice().sort(function (a, z) { return (z.res.resumo.vCons || 0) - (a.res.resumo.vCons || 0); }).map(function (x) {
        var R = x.res.resumo;
        return linhaBar(x, bar(R.vCons, maxCE, 'var(--es1)', 'Consumo ' + rs(R.vCons)) + '<div style="height:2px"></div>' + bar(R.vEntCalc, maxCE, 'var(--es2)', 'Entradas ' + rs(R.vEntCalc)), rs(R.vCons) + '<br><span style="color:' + C.mut + '">' + rs(R.vEntCalc) + '</span>');
      }).join('') + '</div>';
    // Divergência por loja: faltas (vermelho, à esquerda) e sobras (âmbar, à direita) do zero.
    var maxD = Math.max.apply(null, [1].concat(fech.map(function (x) { return Math.max(-(x.res.resumo.vFalta || 0), x.res.resumo.vSobra || 0); })));
    var div = '<div class="pn-card pn-div"><div class="pn-tit">Divergência por loja (R$)</div><div class="pn-sub">Contado − teórico, só nas lojas com a contagem que fecha. <span style="color:' + C.bad + ';font-weight:700">◀ falta</span> · <span style="color:' + C.warn + ';font-weight:700">sobra ▶</span></div>' +
      L.map(function (x) {
        var R = x.res.resumo;
        if (!x.res.fechada) return linhaBar(x, '<div style="font-size:10px;color:' + C.mut + '">aberta — fecha com a contagem de ' + dm(addDias(ini, 7)) + '</div>', '—');
        var f = -(R.vFalta || 0), so = R.vSobra || 0;
        return linhaBar(x, '<div style="display:grid;grid-template-columns:1fr 1fr;gap:2px"><div style="display:flex;justify-content:flex-end"><div title="Faltas ' + rs(-f) + '" style="height:8px;border-radius:4px 0 0 4px;width:' + (100 * f / maxD) + '%;background:' + C.bad + '"></div></div><div><div class="pn-bar" title="Sobras ' + rs(so) + '" style="width:' + (100 * so / maxD) + '%;background:' + C.warn + '"></div></div></div>',
          '<span style="color:' + (f > 0.5 ? C.bad : C.t2) + '">' + rs(-f) + '</span>' + (so > 0.5 ? '<br><span style="color:' + C.warn + '">+' + rs(so) + '</span>' : ''));
      }).join('') + '</div>';
    var maxP = Math.max.apply(null, [1].concat(L.map(function (x) { return x.res.resumo.vAv || 0; })));
    var perdas = '<div class="pn-card pn-perdas"><div class="pn-tit">Perdas — avarias (R$)</div><div class="pn-sub">Avarias lançadas no app Lojas com o nome ligado ao catálogo. As sem vínculo não têm valor — estão na 🧮 Semana de cada loja.</div>' +
      L.slice().sort(function (a, z) { return (z.res.resumo.vAv || 0) - (a.res.resumo.vAv || 0); }).map(function (x) { var v = x.res.resumo.vAv || 0; return linhaBar(x, bar(v, maxP, 'var(--es1)', 'Avarias ' + rs(v)), rs(v) + ' <span style="color:' + C.mut + '">· ' + (x.res.resumo.nAv != null ? x.res.resumo.nAv : '—') + '</span>'); }).join('') + '</div>';
    // Top 5 insumos (rede): por consumo e, com lojas fechadas, por divergência.
    var ag = {};
    L.forEach(function (x) { x.res.itens.forEach(function (i) { if (!i.v || !i.calculado || !i.coberto) return; var o = ag[i.item_id] = ag[i.item_id] || { produto: i.produto, base: i.base, q: 0, v: 0, d: 0, nd: 0 }; o.q += i.cons || 0; o.v += i.v.cons || 0; if (i.v.dif != null) { o.d += i.v.dif; o.nd++; } }); });
    var lista = Object.keys(ag).map(function (k) { return ag[k]; });
    var top = function (arr, fv, fq) { return arr.length ? '<ol style="margin:0;padding-left:18px;font-size:11px;color:' + C.t2 + ';line-height:1.6">' + arr.map(function (o) { return '<li><b>' + esc(o.produto) + '</b> <span style="float:right;font-variant-numeric:tabular-nums">' + fv(o) + '</span>' + (fq ? '<span style="color:' + C.mut + '"> ' + fq(o) + '</span>' : '') + '</li>'; }).join('') + '</ol>' : '<div style="font-size:11px;color:' + C.mut + '">Sem itens calculados.</div>'; };
    var topC = lista.slice().sort(function (a, z) { return z.v - a.v; }).slice(0, 5);
    var topD = lista.filter(function (o) { return o.nd && Math.abs(o.d) > 0.5; }).sort(function (a, z) { return a.d - z.d; }).slice(0, 5);
    var tops = '<div class="pn-card pn-top"><div class="pn-tit">Top 5 insumos — consumo (R$)</div><div class="pn-sub">Rede, vendas × ficha.</div>' + top(topC, function (o) { return rs(o.v); }, function (o) { return f1(o.q) + ' ' + (o.base || ''); }) +
      '<div class="pn-tit" style="margin-top:8px">Top 5 insumos — maior falta (R$)</div>' + (fech.length ? top(topD, function (o) { return '<span style="color:' + (o.d < 0 ? C.bad : C.warn) + '">' + rs(o.d) + '</span>'; }) : '<div style="font-size:11px;color:' + C.mut + '">Sai com a contagem de ' + dm(addDias(ini, 7)) + '.</div>') + '</div>';
    // Fechamento da semana, loja a loja.
    var stt = function (x) {
      if (!x.res) return ['✗', C.bad, x.motivo];
      if (x.fechamento) return ['🔒', C.ok, 'fechada por ' + x.fechamento.fechado_por];
      if (x.res.fechada) return ['✅', C.warn, 'pronta pra fechar (contagem de ' + dm(x.F.data) + ')'];
      return ['⏳', C.mut, 'aberta — teórico até ' + dm(x.res.fimVendas)];
    };
    var cf = conferir(S);
    var fch = '<div class="pn-card pn-fech"><div class="pn-tit">Fechamento da semana</div><div class="pn-sub">🔒 fechada (foto gravada) · ✅ já tem a contagem que fecha — falta o mestre fechar · ⏳ aberta · ✗ não abriu.</div>' +
      S.lojas.map(function (x) {
        var s2 = stt(x), r = x.res, av = [];
        if (r) { if (r.faltamDias.length) av.push(r.faltamDias.length + ' dia(s) sem Vendidos'); if (r.resumo.pendentes) av.push(r.resumo.pendentes + ' pendente(s)'); if (r.resumo.entPend) av.push(r.resumo.entPend + ' entrega(s) s/ conf.'); if ((cf[x.loja.lojaSlug] || []).length) av.push('🔎 ' + cf[x.loja.lojaSlug].length + ' na conferência'); }
        return '<div class="pn-row" data-pn-loja="' + x.loja.lojaSlug + '" style="grid-template-columns:84px 1fr"><div class="pn-nome">' + esc(x.loja.display) + '</div><div style="font-size:10.5px;color:' + s2[1] + ';font-weight:700">' + s2[0] + ' ' + esc(s2[2]) + (av.length ? '<span style="color:' + C.bad + ';font-weight:600"> · ' + av.join(' · ') + '</span>' : '') + '</div></div>';
      }).join('') + '</div>';
    // Movimentações (quantos lançamentos na semana).
    var m = function (x, k) { var v = x.res.resumo[k]; return v == null ? '—' : v; };
    var mov = '<div class="pn-card pn-mov"><div class="pn-tit">Movimentações da semana</div><div class="pn-sub">Quantos lançamentos entraram na conta de cada loja.</div>' +
      wrap('<tr><th style="' + th + ';text-align:left">Loja</th><th style="' + th + '">Entregas</th><th style="' + th + '" title="entregas sem conferência">S/ conf.</th><th style="' + th + '">Transf.</th><th style="' + th + '">Avarias</th><th style="' + th + '">Ajustes</th></tr>' +
        L.map(function (x) { var R = x.res.resumo; return '<tr data-pn-loja="' + x.loja.lojaSlug + '" style="cursor:pointer"><td style="' + td + ';text-align:left;font-weight:700">' + esc(x.loja.display) + '</td><td style="' + td + '">' + m(x, 'nEnt') + '</td><td style="' + td + ';color:' + (R.entPend ? C.bad : C.ok) + '">' + (R.entPend || '✓') + '</td><td style="' + td + '">' + m(x, 'nTr') + '</td><td style="' + td + '">' + m(x, 'nAv') + '</td><td style="' + td + '">' + m(x, 'nAj') + '</td></tr>'; }).join('')) + '</div>';
    var aviso = sem.length ? '<div style="font-size:10.5px;color:' + C.bad + ';margin-bottom:6px;font-weight:700">Fora dos números (sem a contagem que abre): ' + sem.map(function (x) { return esc(x.loja.display); }).join(', ') + '.</div>' : '';
    var semR = L.reduce(function (s, x) { return s + (x.res.resumo.semCustoEstoque || 0); }, 0);
    if (partes) return { ce: ce, div: div, perdas: perdas, tops: tops, mov: mov };
    return '<div class="est-g">' + nav + aviso + kpis +
      (semR ? '<div style="font-size:10px;color:' + C.mut + ';margin:-2px 0 8px">R$ pelo custo do catálogo da região de cada loja. Fora do R$: utilidades e ' + semR + ' item(ns) contados sem custo ou com conversão a confirmar (somando as lojas).</div>' : '') +
      ce + div + perdas + tops + fch + mov + '<div style="font-size:10px;color:' + C.mut + '">Toque numa loja pra abrir item por item na 🧮 Semana.</div></div>';
  }

  // ── Vista "🖨 Relatórios" (Etapa H) ─────────────────────────────────────────────────
  // O mesmo motor, juntado por período. A unidade do estoque é a SEMANA (a contagem de
  // segunda fecha uma e abre a outra), então Mês e Trimestre são as semanas que COMEÇAM
  // dentro deles — o relatório diz isso. Dia não existe aqui: entre duas contagens não há
  // estoque contado pra comparar. Semana já fechada (🔒) entra pela foto gravada.
  var MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var TRI_ANCORA = 2026 * 12 + 8;   // Set/2026 abre um trimestre da rede (Set–Nov, Dez–Fev…), igual ao Painel
  function periodoRel(r, hoje) {
    var atual = semanaIni(hoje), de, ate, label;
    if (r.tipo === 'semana') { de = addDias(atual, 7 * (r.off || 0)); ate = de; label = 'Semana de ' + dm(de) + ' a ' + dm(addDias(de, 6)) + '/' + de.slice(0, 4); }
    else if (r.tipo === 'mes' || r.tipo === 'tri') {
      var h = new Date(hoje + 'T12:00:00'), abs = h.getFullYear() * 12 + h.getMonth();
      var ini = r.tipo === 'mes' ? abs + (r.off || 0) : TRI_ANCORA + (Math.floor((abs - TRI_ANCORA) / 3) + (r.off || 0)) * 3, n = r.tipo === 'mes' ? 1 : 3;
      var y0 = Math.floor(ini / 12), m0 = ini % 12, y1 = Math.floor((ini + n - 1) / 12), m1 = (ini + n - 1) % 12;
      de = y0 + '-' + String(m0 + 1).padStart(2, '0') + '-01';
      ate = addDias((Math.floor((ini + n) / 12)) + '-' + String((ini + n) % 12 + 1).padStart(2, '0') + '-01', -1);
      label = r.tipo === 'mes' ? MESES[m0] + '/' + y0 : MESES[m0] + (y0 !== y1 ? '/' + y0 : '') + '–' + MESES[m1] + '/' + y1;
    } else { de = r.de || atual; ate = r.ate || hoje; if (ate < de) { var t = de; de = ate; ate = t; } label = dm(de) + '/' + de.slice(0, 4) + ' a ' + dm(ate) + '/' + ate.slice(0, 4); }
    // Semanas cuja SEGUNDA cai no período, do início do motor até a semana atual.
    var ss = [], s0 = semanaIni(de); if (s0 < de) s0 = addDias(s0, 7);
    if (r.tipo === 'semana') s0 = de;
    for (var w = s0; w <= ate && w <= atual; w = addDias(w, 7)) if (w >= INICIO_MOTOR) ss.push(w);
    return { label: label, de: de, ate: ate, semanas: ss, antes: semanaIni(de) < INICIO_MOTOR, futura: s0 > atual ? s0 : null };
  }
  function vRel(el, st) {
    var r = st.rel = st.rel || { tipo: 'semana', off: menu5() ? -1 : 0, loja: '', qual: 'estoque' };
    if (menu5()) r.qual = QUAL_REL[st.vista] || 'estoque';   // no menu de 5 cada relatório mora na parte dele
    var P = periodoRel(r, st.d.hoje);
    var tipos = [['semana', 'Semana'], ['mes', 'Mês'], ['tri', 'Trimestre'], ['livre', 'Livre']];
    var cab = (menu5() ? '' : '<div class="rel-qual" style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + [['estoque', '📦 Estoque'], ['fichas', '📋 Fichas'], ['precos', '💲 Preços']].map(function (q) { return chip((r.qual || 'estoque') === q[0], 'data-rel-qual="' + q[0] + '"', q[1]); }).join('') + '</div>') +
      '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + tipos.map(function (t) { return chip(r.tipo === t[0], 'data-rel-tipo="' + t[0] + '"', t[1]); }).join('') + '</div>' +
      (r.tipo === 'livre' ? '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px;font-size:11px;color:' + C.mut + '">de <input type="date" class="rel-de" value="' + P.de + '" style="' + inp + '"> até <input type="date" class="rel-ate" value="' + P.ate + '" style="' + inp + '"></div>'
        : '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><button type="button" data-rel-nav="-1" style="border:1px solid ' + C.b1 + ';background:transparent;border-radius:8px;padding:3px 10px;cursor:pointer;color:inherit">‹</button><div class="rel-periodo" style="font-size:12px;font-weight:800;color:' + C.t1 + '">' + esc(P.label) + '</div><button type="button" data-rel-nav="1" ' + ((r.off || 0) >= 0 ? 'disabled' : '') + ' style="border:1px solid ' + C.b1 + ';background:transparent;border-radius:8px;padding:3px 10px;cursor:pointer;color:inherit' + ((r.off || 0) >= 0 ? ';opacity:.35;cursor:default' : '') + '">›</button></div>') +
      '<select class="rel-loja" style="' + inp + ';width:100%;margin-bottom:6px"><option value="">Rede — todas as lojas</option>' + lojas().map(function (l) { return '<option value="' + l.lojaSlug + '"' + (r.loja === l.lojaSlug ? ' selected' : '') + '>' + esc(l.display) + '</option>'; }).join('') + '</select>';
    var btns = '<div class="rel-botoes" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
      '<button type="button" data-rel-acao="wpp" style="background:rgba(37,211,102,.12);border:1px solid rgba(37,211,102,.3);border-radius:6px;padding:5px 10px;color:var(--txt-green,#15803d);font-size:11px;font-weight:700;cursor:pointer;font-family:inherit">📲 WhatsApp</button>' +
      '<button type="button" data-rel-acao="pdf" style="background:rgba(192,57,43,.12);border:1px solid rgba(192,57,43,.3);border-radius:6px;padding:5px 10px;color:var(--txt-red,#b91c1c);font-size:11px;font-weight:700;cursor:pointer;font-family:inherit">📄 PDF</button>' +
      '<button type="button" data-rel-acao="pdfwpp" title="Enviar PDF pelo WhatsApp" style="background:rgba(37,211,102,.12);border:1px solid rgba(37,211,102,.3);border-radius:6px;padding:5px 10px;color:var(--txt-green,#15803d);font-size:11px;font-weight:700;cursor:pointer;font-family:inherit">📄📲 PDF no Whats</button></div>';
    if (r.qual === 'precos') return vPrecos(el, st, r, cab, btns);
    var expl = '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">O estoque fecha por semana (contagem de segunda a segunda). Mês e trimestre juntam as semanas que <b>começam</b> neles; não há relatório por dia — entre duas contagens não existe estoque contado pra comparar.</div>';
    if (!P.semanas.length) return cab + expl + '<div class="rel-vazio" style="font-size:12px;color:' + C.mut + '">Nenhuma semana do motor nesse período' + (P.futura ? ' ainda — a primeira começa em ' + dm(P.futura) : P.antes ? ' (o motor começa na semana de ' + dm(INICIO_MOTOR) + ')' : '') + '.</div>';
    var falta = P.semanas.filter(function (w) { return !st.sem[w]; });
    if (falta.length) {
      if (!st.relCarregando) {
        st.relCarregando = true;
        falta.reduce(function (pr, w) { return pr.then(function () { return carregarSemana(w).then(function (S) { st.sem[w] = S || { erro: true }; }, function () { st.sem[w] = { erro: true }; }); }); }, Promise.resolve())
          .then(function () { st.relCarregando = false; if (el.isConnected !== false && ehRel(st)) desenhar(el); });
      }
      return cab + expl + '<div style="padding:12px;text-align:center;font-size:12px;color:' + C.mut + '">Calculando ' + P.semanas.length + ' semana(s)…</div>';
    }
    var R = (r.qual === 'fichas' ? montarRelFichas : montarRel)(st, P, r.loja);
    return cab + btns + expl + '<div class="rel-previa" style="border:1px solid ' + C.b1 + ';border-radius:10px;padding:8px;font-size:11px;line-height:1.5;white-space:pre-wrap;color:' + C.t2 + '">' + esc(R.texto) + '</div>';
  }
  // 💲 Preços (08/12/2026, gn-custo-merc.js): o preço pago na Entrega, período × o anterior
  // do mesmo tamanho (semana × semana anterior, mês × mês anterior…). Tem período próprio
  // (o do estoque é "semanas que começam no período"; aqui mês é mês do dia da compra) e não
  // depende do motor — tem dado desde agosto.
  function vPrecos(el, st, r, cab, btns) {
    var M = window.gnCustoMerc;
    if (!M) return cab + '<div style="font-size:12px;color:' + C.bad + '">Preços indisponíveis (arquivo não carregou).</div>';
    var P = M.periodos(r, st.d.hoje);
    // A linha do período mostra o período DOS PREÇOS (mês do dia da compra, semana × anterior).
    cab = cab.replace(/<div class="rel-periodo"([^>]*)>[^<]*<\/div>/, '<div class="rel-periodo"$1>' + esc(P.B.label) + ' <span style="font-weight:600;color:' + C.mut + '">× ' + esc(P.A.label) + '</span></div>');
    var expl = '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">Preço pago na <b>Entrega</b> (valor ÷ quantidade), cada loja contra ela mesma, ' + (r.tipo === 'semana' ? 'semana × semana anterior' : r.tipo === 'mes' ? 'mês × mês anterior (pelo dia em que chegou)' : r.tipo === 'tri' ? 'trimestre × trimestre anterior' : 'período × as mesmas semanas logo antes') + '. <b>Efeito preço</b> = quanto a mais (ou a menos) se pagou pelo que se comprou agora só por causa do preço.</div>';
    if (P.futuro) return cab + expl + '<div class="rel-vazio" style="font-size:12px;color:' + C.mut + '">Período ainda não começou.</div>';
    var k = P.busca.de + '|' + P.busca.ate; st.precos = st.precos || {};
    var D = st.precos[k];
    if (!D) {
      if (st.precosCarregando !== k) {
        st.precosCarregando = k;
        M.carregar(P.busca.de, P.busca.ate).then(function (x) { st.precos[k] = x; }, function (e) { window.gnLogError && window.gnLogError('estoque:precos', e); st.precos[k] = { erro: true }; })
          .then(function () { st.precosCarregando = null; if (el.isConnected !== false && ehRel(st)) desenhar(el); });
      }
      return cab + expl + '<div style="padding:12px;text-align:center;font-size:12px;color:' + C.mut + '">Carregando as entregas…</div>';
    }
    if (D.erro) return cab + expl + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra carregar os preços agora. <button type="button" data-precos-recarregar style="border:1px solid ' + C.b1 + ';background:transparent;border-radius:7px;padding:2px 8px;cursor:pointer;color:inherit;font-size:11px">Tentar de novo</button></div>';
    var grupos = {}; Object.keys(D.itens).forEach(function (i) { grupos[D.itens[i].grupo] = 1; });
    var gsel = '<select class="rel-grupo" style="' + inp + ';width:100%;margin-bottom:6px"><option value="">Todos os grupos</option>' + Object.keys(grupos).sort().map(function (g) { return '<option value="' + esc(g) + '"' + (r.grupo === g ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select>';
    var R = M.montar(D, P, { loja: r.loja, grupo: r.grupo });
    return cab + gsel + btns + expl + '<div class="rel-precos">' + M.tela(R, { loja: r.loja, grupo: r.grupo }) + '</div>';
  }
  function relDe(st) {
    var r = st.rel;
    if (r.qual === 'precos') { var M = window.gnCustoMerc, P = M.periodos(r, st.d.hoje), D = (st.precos || {})[P.busca.de + '|' + P.busca.ate]; return D && !D.erro ? M.montar(D, P, { loja: r.loja, grupo: r.grupo }) : null; }
    return (r.qual === 'fichas' ? montarRelFichas : montarRel)(st, periodoRel(r, st.d.hoje), r.loja);
  }
  // Junta as semanas do período → {titulo, sub, texto (WhatsApp/prévia), kpis, html (PDF)}.
  function montarRel(st, P, slug) {
    var Ws = P.semanas.map(function (w) { return { ini: w, S: st.sem[w] }; });
    var nomeL = slug ? (lojas().filter(function (l) { return l.lojaSlug === slug; })[0] || {}).display : 'Rede';
    var linhasL = function (S) { return (S.lojas || []).filter(function (x) { return !slug || x.loja.lojaSlug === slug; }); };
    var agg = { est: 0, ent: 0, entC: 0, cons: 0, av: 0, dif: 0, nDif: 0, nFech: 0, nCong: 0, nLoj: 0 }, porLoja = {}, porItem = {}, porSem = [];
    Ws.forEach(function (W) {
      var sw = { ini: W.ini, ent: 0, cons: 0, av: 0, dif: null, fech: 0, total: 0, erro: !!(W.S && W.S.erro) };
      if (!W.S || W.S.erro) { porSem.push(sw); return; }
      linhasL(W.S).forEach(function (x) {
        var pl = porLoja[x.loja.lojaSlug] = porLoja[x.loja.lojaSlug] || { nome: x.loja.display, sem: {}, ent: 0, entC: 0, cons: 0, av: 0, dif: 0, nDif: 0, semC: 0 };
        sw.total++;
        if (!x.res) { pl.sem[W.ini] = { motivo: x.motivo }; pl.semC++; return; }
        var Rr = x.res.resumo, d = x.res.fechada && Rr.vFalta != null ? Rr.vFalta + Rr.vSobra : null;
        pl.sem[W.ini] = { dif: d, fechada: x.res.fechada, cong: !!x.fechamento, aberta: !x.res.fechada };
        pl.ent += Rr.vEnt || 0; pl.entC += Rr.vEntCalc || 0; pl.cons += Rr.vCons || 0; pl.av += Rr.vAv || 0;
        sw.ent += Rr.vEnt || 0; sw.cons += Rr.vCons || 0; sw.av += Rr.vAv || 0;
        if (d != null) { pl.dif += d; pl.nDif++; sw.dif = (sw.dif || 0) + d; sw.fech++; agg.nFech++; }
        if (x.fechamento) agg.nCong++;
        x.res.itens.forEach(function (i) {
          if (!i.v || !i.calculado || !i.coberto) return;
          var o = porItem[i.item_id] = porItem[i.item_id] || { produto: i.produto, base: i.base, q: 0, v: 0, d: 0, qd: 0, nd: 0 };
          o.q += i.cons || 0; o.v += i.v.cons || 0; if (i.v.dif != null) { o.d += i.v.dif; o.qd += i.dif || 0; o.nd++; }
        });
      });
      // Estoque: o da última semana do período (o retrato mais recente, não a soma).
      porSem.push(sw);
    });
    var ultima = Ws[Ws.length - 1];
    if (ultima.S && !ultima.S.erro) linhasL(ultima.S).forEach(function (x) { if (x.res) { var Rr = x.res.resumo; agg.est += (Rr.vEstoqueF != null ? Rr.vEstoqueF : Rr.vEstoqueA) || 0; agg.nLoj++; } });
    Object.keys(porLoja).forEach(function (k) { var p = porLoja[k]; agg.ent += p.ent; agg.entC += p.entC; agg.cons += p.cons; agg.av += p.av; if (p.nDif) { agg.dif += p.dif; agg.nDif++; } });
    var itens = Object.keys(porItem).map(function (k) { return porItem[k]; });
    var topC = itens.slice().sort(function (a, z) { return z.v - a.v; }).slice(0, 5);
    var topF = itens.filter(function (o) { return o.nd && o.d < -0.5; }).sort(function (a, z) { return a.d - z.d; }).slice(0, slug ? 10 : 5);
    var rank = Object.keys(porLoja).map(function (k) { return porLoja[k]; }).sort(function (a, z) { return (a.nDif ? a.dif : 1e12) - (z.nDif ? z.dif : 1e12) || z.cons - a.cons; });
    var titulo = 'Estoque — ' + nomeL, sub = P.label + ' · ' + Ws.length + ' semana(s) · gerado em ' + (window.gnPdfAgora ? window.gnPdfAgora() : '');
    var difTxt = agg.nFech ? rs(agg.dif) : '—';
    // Texto (WhatsApp e prévia).
    var T = ['📦 *Estoque — ' + nomeL + '*', P.label + (Ws.length > 1 ? ' (' + Ws.length + ' semanas que começam no período)' : /^Semana/.test(P.label) ? '' : ' (só a semana de ' + dm(Ws[0].ini) + ')'), '',
      'Estoque (contagem mais recente): ' + rs(agg.est) + (slug ? '' : ' · ' + agg.nLoj + ' loja(s)'),
      'Consumo teórico: ' + rs(agg.cons) + ' × entradas dos mesmos itens: ' + rs(agg.entC),
      'Entradas (todos os itens com custo): ' + rs(agg.ent) + ' · Perdas (avarias): ' + rs(agg.av),
      'Divergência: ' + difTxt + (agg.nFech ? ' (' + agg.nFech + ' fechamento(s) de loja-semana)' : ' — sai com a contagem que fecha')];
    if (Ws.length > 1) { T.push('', 'Semana a semana:'); porSem.forEach(function (sw) { T.push('  ' + dm(sw.ini) + ': ' + (sw.erro ? 'não carregou' : 'entradas ' + rs(sw.ent) + ' · consumo ' + rs(sw.cons) + ' · divergência ' + (sw.dif == null ? '—' : rs(sw.dif)) + (sw.total ? ' (' + sw.fech + '/' + sw.total + ' fechadas)' : ''))); }); }
    if (!slug) {
      T.push('', agg.nFech ? 'Lojas (maior falta primeiro):' : 'Lojas (sem contagem que fecha ainda — por consumo):');
      rank.forEach(function (p, i) { T.push('  ' + (i + 1) + '. ' + p.nome + ': ' + (p.nDif ? 'divergência ' + rs(p.dif) + ' · ' : '') + (p.semC && !p.cons && !p.ent ? 'sem a contagem que abre' : 'consumo ' + rs(p.cons) + ' × entradas ' + rs(p.entC) + (p.semC ? ' · ' + p.semC + ' semana(s) sem contagem' : ''))); });
    }
    else { var p0 = rank[0]; if (p0 && p0.semC) T.push('', p0.semC + ' semana(s) sem a contagem que abre.'); }
    if (topC.length) { T.push('', 'Top consumo:'); topC.forEach(function (o, i) { T.push('  ' + (i + 1) + '. ' + o.produto + ' — ' + rs(o.v) + ' (' + f1(o.q) + ' ' + (o.base || '') + ')'); }); }
    if (topF.length) { T.push('', 'Maior falta:'); topF.forEach(function (o, i) { T.push('  ' + (i + 1) + '. ' + o.produto + ' — ' + rs(o.d) + ' (' + f1(o.qd) + ' ' + (o.base || '') + ')'); }); }
    T.push('', 'R$ pelo custo do catálogo da região. Utilidades e itens sem custo/conversão ficam fora.');
    // PDF: tabelas.
    var E = window.gnPdfEsc || esc, tdp = 'padding:6px 8px;border-bottom:1px solid #eee;font-size:9pt;text-align:right;white-space:nowrap', tdl = tdp.replace('text-align:right', 'text-align:left');
    var cor = function (v) { return v == null ? '#888' : v < -0.5 ? '#b91c1c' : '#15803d'; };
    var html = '';
    if (Ws.length > 1) html += '<h2 class="sec">Semana a semana</h2><table><thead><tr><th style="text-align:left">Semana</th><th>Entradas</th><th>Consumo</th><th>Perdas</th><th>Divergência</th><th>Fechadas</th></tr></thead><tbody>' +
      porSem.map(function (sw) { return '<tr><td style="' + tdl + '">' + dm(sw.ini) + '</td>' + (sw.erro ? '<td style="' + tdp + '" colspan="5">não carregou</td>' : '<td style="' + tdp + '">' + rs(sw.ent) + '</td><td style="' + tdp + '">' + rs(sw.cons) + '</td><td style="' + tdp + '">' + rs(sw.av) + '</td><td style="' + tdp + ';color:' + cor(sw.dif) + ';font-weight:700">' + (sw.dif == null ? '—' : rs(sw.dif)) + '</td><td style="' + tdp + '">' + sw.fech + '/' + sw.total + '</td>') + '</tr>'; }).join('') + '</tbody></table>';
    if (!slug) html += '<h2 class="sec">Lojas — ' + (agg.nFech ? 'maior falta primeiro' : 'por consumo (sem contagem que fecha ainda)') + '</h2><table><thead><tr><th style="text-align:left">#</th><th style="text-align:left">Loja</th><th>Entradas*</th><th>Consumo</th><th>Perdas</th><th>Divergência</th>' + (Ws.length > 1 ? '' : '<th>Situação</th>') + '</tr></thead><tbody>' +
      rank.map(function (p, i) {
        var s1 = Ws.length === 1 ? p.sem[Ws[0].ini] || {} : null;
        var sit = s1 ? (s1.motivo ? '✗ ' + s1.motivo : s1.cong ? '🔒 fechada' : s1.fechada ? '✅ pronta pra fechar' : '⏳ aberta') : null;
        return '<tr><td style="' + tdl + '">' + (i + 1) + '</td><td style="' + tdl + ';font-weight:700">' + E(p.nome) + '</td><td style="' + tdp + '">' + rs(p.entC) + '</td><td style="' + tdp + '">' + rs(p.cons) + '</td><td style="' + tdp + '">' + rs(p.av) + '</td><td style="' + tdp + ';color:' + cor(p.nDif ? p.dif : null) + ';font-weight:700">' + (p.nDif ? rs(p.dif) : '—') + '</td>' + (sit ? '<td style="' + tdp + '">' + E(sit) + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table>';
    if (slug && Ws.length === 1) {
      var x1 = linhasL(Ws[0].S)[0];
      if (x1 && x1.res) {
        var its = x1.res.itens.filter(function (i) { return i.calculado && i.coberto; }).sort(function (a, z) { return x1.res.fechada ? ((a.v && a.v.dif) || 0) - ((z.v && z.v.dif) || 0) : ((z.v && z.v.cons) || 0) - ((a.v && a.v.cons) || 0); });
        html += '<h2 class="sec">Item por item' + (x1.fechamento ? ' — foto do fechamento (' + E(x1.fechamento.fechado_por) + ')' : '') + '</h2><table><thead><tr><th style="text-align:left">Item</th><th>Inicial</th><th>Entradas</th><th>Consumo</th><th>Teórico</th>' + (x1.res.fechada ? '<th>Contado</th><th>Dif.</th><th>Dif. R$</th>' : '') + '</tr></thead><tbody>' +
          its.map(function (i) { return '<tr><td style="' + tdl + ';white-space:normal">' + E(i.produto) + ' <span style="color:#888">' + E(i.base || '') + '</span></td><td style="' + tdp + '">' + f1(i.ini) + '</td><td style="' + tdp + '">' + f1(i.ent) + '</td><td style="' + tdp + '">' + f1(i.cons) + '</td><td style="' + tdp + '">' + f1(i.teo) + '</td>' + (x1.res.fechada ? '<td style="' + tdp + '">' + f1(i.fim) + '</td><td style="' + tdp + ';color:' + cor(i.dif) + '">' + f1(i.dif) + '</td><td style="' + tdp + ';color:' + cor(i.v && i.v.dif) + ';font-weight:700">' + (i.v ? rs(i.v.dif) : '—') + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table>';
        var pend = x1.res.itens.filter(function (i) { return !i.calculado && !i.naoContado; });
        if (pend.length) html += '<div class="sec">Pendentes — o motor não calcula (' + pend.length + '):</div><div class="det">' + pend.map(function (i) { return E(i.produto) + ' (' + Object.keys(i.motivos).map(function (m) { return MOTIVOS[m] || m; }).join(', ') + ')'; }).join(' · ') + '</div>';
      } else if (x1) html += '<div class="lin">' + E(x1.loja.display + ': ' + x1.motivo) + '</div>';
    }
    var lista = function (tit, arr, fv) { return arr.length ? '<h2 class="sec">' + tit + '</h2><table><thead><tr><th style="text-align:left">#</th><th style="text-align:left">Insumo</th><th>R$</th><th>Qtd</th></tr></thead><tbody>' + arr.map(function (o, i) { return '<tr><td style="' + tdl + '">' + (i + 1) + '</td><td style="' + tdl + ';white-space:normal">' + E(o.produto) + '</td>' + fv(o) + '</tr>'; }).join('') + '</tbody></table>' : ''; };
    html += lista('Top 5 — consumo', topC, function (o) { return '<td style="' + tdp + '">' + rs(o.v) + '</td><td style="' + tdp + '">' + f1(o.q) + ' ' + E(o.base || '') + '</td>'; });
    html += lista('Maior falta', topF, function (o) { return '<td style="' + tdp + ';color:#b91c1c;font-weight:700">' + rs(o.d) + '</td><td style="' + tdp + '">' + f1(o.qd) + ' ' + E(o.base || '') + '</td>'; });
    html += '<div class="det">' + (Ws.length > 1 ? 'Período: semanas que começam entre ' + dm(P.de) + ' e ' + dm(P.ate) + '. ' : '') + (slug ? '' : '*Entradas dos mesmos itens que o consumo calcula, pra comparar lado a lado. ') + 'Estoque = a contagem mais recente do período. R$ pelo custo do catálogo da região da loja; utilidades e itens sem custo ou com conversão a confirmar ficam fora. Divergência só de semanas com a contagem que fecha.</div>';
    return { titulo: titulo, tituloDoc: titulo + ' — ' + P.label, subtitulo: sub, texto: T.join('\n'),
      kpis: [{ label: 'Estoque', valor: rs(agg.est), sub: 'contagem mais recente' }, { label: 'Consumo teórico', valor: rs(agg.cons), sub: 'entradas dos mesmos itens ' + rs(agg.entC) }, { label: 'Divergência', valor: difTxt, sub: agg.nFech ? agg.nFech + ' loja-semana(s) fechada(s)' : 'sem contagem que fecha ainda' }],
      html: html, agg: agg, porSem: porSem, rank: rank, topC: topC, topF: topF };
  }
  // Relatório 📋 Fichas: o que falta nas fichas pra o consumo teórico ficar completo. Mesma
  // base do 📊 Painel (cobertura = vendidos com ficha ÷ vendidos; itens calculados ÷
  // calculados + pendentes), somada nas semanas do período. Semana 🔒 vem da foto gravada.
  function montarRelFichas(st, P, slug) {
    var Ws = P.semanas.map(function (w) { return { ini: w, S: st.sem[w] }; });
    var nomeL = slug ? (lojas().filter(function (l) { return l.lojaSlug === slug; })[0] || {}).display : 'Rede';
    var nV = 0, nSF = 0, calc = 0, pend = 0, sf = {}, ing = {}, pe = {}, nc = {}, porLoja = {}, nLS = 0, semC = [];
    Ws.forEach(function (W) {
      if (!W.S || W.S.erro) return;
      (W.S.lojas || []).filter(function (x) { return !slug || x.loja.lojaSlug === slug; }).forEach(function (x) {
        var nm = x.loja.display, pl = porLoja[nm] = porLoja[nm] || { nome: nm, nV: 0, nSF: 0, calc: 0, pend: 0, sem: 0 };
        if (!x.res) { pl.sem++; if (semC.indexOf(nm) < 0) semC.push(nm); return; }
        var r = x.res, R = r.resumo || {};
        nLS++; nV += R.nVendido || 0; nSF += R.vendSemFicha || 0; calc += R.calculados || 0; pend += R.pendentes || 0;
        pl.nV += R.nVendido || 0; pl.nSF += R.vendSemFicha || 0; pl.calc += R.calculados || 0; pl.pend += R.pendentes || 0;
        (r.semFicha || []).forEach(function (p) { var o = sf[p.nome] = sf[p.nome] || { nome: p.nome, q: 0, lojas: {} }; o.q += +p.q || 0; o.lojas[nm] = 1; });
        Object.keys((r.naoCalc || {}).vendas || {}).forEach(function (k) { if (!(r.naoCalc.vendas[k] > 0)) return; var o = ing[k] = ing[k] || { nome: k, lojas: {} }; o.lojas[nm] = 1; });
        (r.itens || []).forEach(function (i) {
          if (!i.calculado && !i.naoContado) { var o = pe[i.item_id] = pe[i.item_id] || { nome: i.produto, motivos: {}, lojas: {} }; Object.keys(i.motivos || {}).forEach(function (m) { o.motivos[m] = 1; }); o.lojas[nm] = 1; }
          if (i.naoContado && i.cons > 0) { var c = nc[i.item_id] = nc[i.item_id] || { nome: i.produto, base: i.base, q: 0, v: 0, lojas: {} }; c.q += i.cons; c.v += (i.v && i.v.cons) || 0; c.lojas[nm] = 1; }
        });
      });
    });
    var pct = function (a, b) { return b ? Math.round(100 * a / b) + '%' : '—'; };
    var nl = function (o) { return Object.keys(o.lojas).length; };
    var SF = Object.keys(sf).map(function (k) { return sf[k]; }).sort(function (a, z) { return z.q - a.q; });
    var ING = Object.keys(ing).map(function (k) { return ing[k]; }).sort(function (a, z) { return nl(z) - nl(a) || a.nome.localeCompare(z.nome, 'pt-BR'); });
    var PE = Object.keys(pe).map(function (k) { return pe[k]; }).sort(function (a, z) { return nl(z) - nl(a) || a.nome.localeCompare(z.nome, 'pt-BR'); });
    var NC = Object.keys(nc).map(function (k) { return nc[k]; }).sort(function (a, z) { return z.v - a.v; });
    var mot = function (o) { return Object.keys(o.motivos).map(function (m) { return MOTIVOS[m] || m; }).join(', '); };
    var emL = function (o) { return slug ? '' : ' · ' + nl(o) + ' loja(s)'; };
    var titulo = 'Fichas — ' + nomeL, sub = P.label + ' · ' + Ws.length + ' semana(s) · gerado em ' + (window.gnPdfAgora ? window.gnPdfAgora() : '');
    var T = ['📋 *Fichas — ' + nomeL + '*', P.label + (Ws.length > 1 ? ' (' + Ws.length + ' semanas que começam no período)' : /^Semana/.test(P.label) ? '' : ' (só a semana de ' + dm(Ws[0].ini) + ')'), '',
      'Vendidos com ficha: ' + pct(nV - nSF, nV) + ' (' + (nV - nSF) + ' de ' + nV + ')',
      'Itens do estoque calculados: ' + pct(calc, calc + pend) + ' (' + calc + ' de ' + (calc + pend) + (slug ? '' : ', somando as lojas') + ')'];
    if (semC.length) T.push('Sem a contagem que abre (fora daqui): ' + semC.join(', '));
    T.push('', SF.length ? 'Vendidos SEM ficha — não descontam nada do estoque:' : 'Todos os vendidos têm ficha.');
    SF.slice(0, 15).forEach(function (o, i) { T.push('  ' + (i + 1) + '. ' + o.nome + ' — ' + o.q + emL(o)); });
    if (SF.length > 15) T.push('  … e mais ' + (SF.length - 15));
    if (ING.length) { T.push('', 'Ingredientes de ficha sem vínculo com o catálogo (ligue em 📋 Fichas):'); T.push('  ' + ING.slice(0, 20).map(function (o) { return o.nome; }).join(' · ') + (ING.length > 20 ? ' … e mais ' + (ING.length - 20) : '')); }
    if (PE.length) { T.push('', 'Itens que o motor não calcula (' + PE.length + '):'); PE.slice(0, 10).forEach(function (o) { T.push('  • ' + o.nome + ' — ' + mot(o) + emL(o)); }); if (PE.length > 10) T.push('  … e mais ' + (PE.length - 10)); }
    T.push('', 'Vendido sem ficha fica fora do consumo teórico: no fechamento ele aparece como sobra, não é sobra.');
    var E = window.gnPdfEsc || esc, tdp = 'padding:6px 8px;border-bottom:1px solid #eee;font-size:9pt;text-align:right;white-space:nowrap', tdl = tdp.replace('text-align:right', 'text-align:left') + ';white-space:normal';
    var html = '';
    if (!slug) {
      var PL = Object.keys(porLoja).map(function (k) { return porLoja[k]; }).sort(function (a, z) { return (z.nV ? z.nSF / z.nV : -1) - (a.nV ? a.nSF / a.nV : -1); });
      html += '<h2 class="sec">Lojas — mais vendido sem ficha primeiro</h2><table><thead><tr><th style="text-align:left">Loja</th><th>Vendidos</th><th>Sem ficha</th><th>% com ficha</th><th>Itens calc.</th><th>Pendentes</th></tr></thead><tbody>' +
        PL.map(function (o) { return '<tr><td style="' + tdl + ';font-weight:700">' + E(o.nome) + '</td>' + (o.nV || o.calc || o.pend ? '<td style="' + tdp + '">' + o.nV + '</td><td style="' + tdp + ';color:' + (o.nSF ? '#b91c1c' : '#15803d') + ';font-weight:700">' + o.nSF + '</td><td style="' + tdp + '">' + pct(o.nV - o.nSF, o.nV) + '</td><td style="' + tdp + '">' + pct(o.calc, o.calc + o.pend) + '</td><td style="' + tdp + '">' + o.pend + '</td>' : '<td style="' + tdp + ';color:#888" colspan="5">sem a contagem que abre</td>') + '</tr>'; }).join('') + '</tbody></table>';
    }
    html += '<h2 class="sec">Vendidos sem ficha (' + SF.length + ')</h2>' + (SF.length ? '<table><thead><tr><th style="text-align:left">#</th><th style="text-align:left">Item do cardápio</th><th>Vendidos</th><th>% do total</th>' + (slug ? '' : '<th>Lojas</th>') + '</tr></thead><tbody>' +
      SF.map(function (o, i) { return '<tr><td style="' + tdl + '">' + (i + 1) + '</td><td style="' + tdl + '">' + E(o.nome) + '</td><td style="' + tdp + ';font-weight:700">' + o.q + '</td><td style="' + tdp + '">' + pct(o.q, nV) + '</td>' + (slug ? '' : '<td style="' + tdp + '">' + nl(o) + '</td>') + '</tr>'; }).join('') + '</tbody></table>' : '<div class="det">Todos os vendidos do período têm ficha.</div>');
    if (ING.length) html += '<h2 class="sec">Ingredientes de ficha sem vínculo com o catálogo (' + ING.length + ')</h2><div class="det">A ficha existe, mas o ingrediente não está ligado a um item do catálogo — o consumo dele não chega no estoque. Ligue em Painel › 📋 Fichas.</div><table><thead><tr><th style="text-align:left">Ingrediente</th>' + (slug ? '' : '<th>Lojas</th>') + '</tr></thead><tbody>' +
      ING.map(function (o) { return '<tr><td style="' + tdl + '">' + E(o.nome) + '</td>' + (slug ? '' : '<td style="' + tdp + '">' + nl(o) + '</td>') + '</tr>'; }).join('') + '</tbody></table>';
    if (PE.length) html += '<h2 class="sec">Itens que o motor não calcula (' + PE.length + ')</h2><table><thead><tr><th style="text-align:left">Item</th><th style="text-align:left">Motivo</th>' + (slug ? '' : '<th>Lojas</th>') + '</tr></thead><tbody>' +
      PE.map(function (o) { return '<tr><td style="' + tdl + '">' + E(o.nome) + '</td><td style="' + tdl + '">' + E(mot(o)) + '</td>' + (slug ? '' : '<td style="' + tdp + '">' + nl(o) + '</td>') + '</tr>'; }).join('') + '</tbody></table>';
    if (NC.length) html += '<h2 class="sec">A ficha usa, mas a loja não conta na segunda (' + NC.length + ')</h2><div class="det">Não é erro: só não dá pra fechar a diferença. Consumo teórico do período: ' + NC.slice(0, 15).map(function (o) { return E(o.nome) + ' ' + f1(o.q) + ' ' + E(o.base || '') + (o.v ? ' (' + rs(o.v) + ')' : ''); }).join(' · ') + (NC.length > 15 ? ' … e mais ' + (NC.length - 15) : '') + '.</div>';
    html += '<div class="det">Vendidos = soma das quantidades lançadas no Vendidos nas semanas do período' + (slug ? '' : ', em ' + nLS + ' loja-semana(s)') + '. Vendido sem ficha não entra no consumo teórico: no fechamento ele aparece como sobra, e não é.</div>';
    return { titulo: titulo, tituloDoc: titulo + ' — ' + P.label, subtitulo: sub, texto: T.join('\n'),
      kpis: [{ label: 'Vendidos com ficha', valor: pct(nV - nSF, nV), sub: (nV - nSF) + ' de ' + nV }, { label: 'Sem ficha', valor: String(SF.length), sub: nSF + ' vendido(s)' }, { label: 'Itens calculados', valor: pct(calc, calc + pend), sub: pend + ' pendente(s)' }],
      html: html, sf: SF, ing: ING, pe: PE, nV: nV, nSF: nSF };
  }

  function ligarRel(el, st) {
    el.querySelectorAll('[data-rel-qual]').forEach(function (b) { b.onclick = function () { st.rel.qual = b.getAttribute('data-rel-qual'); desenhar(el); }; });
    el.querySelectorAll('[data-rel-tipo]').forEach(function (b) { b.onclick = function () { st.rel.tipo = b.getAttribute('data-rel-tipo'); st.rel.off = 0; desenhar(el); }; });
    el.querySelectorAll('[data-rel-nav]').forEach(function (b) { b.onclick = function () { st.rel.off = (st.rel.off || 0) + (+b.getAttribute('data-rel-nav')); desenhar(el); }; });
    var lj = el.querySelector('.rel-loja'); if (lj) lj.onchange = function () { st.rel.loja = lj.value; desenhar(el); };
    var gr = el.querySelector('.rel-grupo'); if (gr) gr.onchange = function () { st.rel.grupo = gr.value; desenhar(el); };
    el.querySelectorAll('[data-precos-recarregar]').forEach(function (b) { b.onclick = function () { st.precos = {}; desenhar(el); }; });
    var de = el.querySelector('.rel-de'), ate = el.querySelector('.rel-ate');
    // O que aparece no campo é sempre o que vale: início depois do fim puxa o fim junto (e vice-versa).
    if (de) de.onchange = function () { if (!de.value) return; st.rel.de = de.value; st.rel.ate = ate.value < de.value ? de.value : ate.value; desenhar(el); };
    if (ate) ate.onchange = function () { if (!ate.value) return; st.rel.ate = ate.value; st.rel.de = de.value > ate.value ? ate.value : de.value; desenhar(el); };
    el.querySelectorAll('[data-rel-acao]').forEach(function (b) {
      b.onclick = function () {
        var R = relDe(st), ac = b.getAttribute('data-rel-acao'); if (!R) return;
        var op = { titulo: R.titulo, tituloDoc: R.tituloDoc, subtitulo: R.subtitulo, kpis: R.kpis, html: R.html };
        if (ac === 'wpp') window.open('https://wa.me/?text=' + encodeURIComponent(R.texto), '_blank');
        else if (ac === 'pdfwpp' && window.gnRelatorioPDFCompartilhar) window.gnRelatorioPDFCompartilhar(op);
        else if (window.gnRelatorioPDF) window.gnRelatorioPDF(op);
      };
    });
  }

  // ── Conferência (Etapa I) ─────────────────────────────────────────────────────────
  // A validação loja a loja de 03/12 com dados reais achou erro que nenhuma conta pega
  // sozinha: utilidade com conversão 1:1 (guardanapo contado por unidade e vendido por caixa
  // de 2 mil = R$ 3,2 mi de "estoque"), 200 fardos de bandeja onde as outras lojas contam 1,
  // 105 entregas sem quantidade. Esta conferência repete aquilo toda semana e aponta ONDE
  // olhar — não corrige nada e não bloqueia o fechamento.
  var CONF = { RAZAO: 6, RAZAO_SEM_CUSTO: 10, MIN_LOJAS: 4, MIN_RS: 300, DOMINA: 0.25, DOMINA_MIN: 5000, NEG_RS: 20, SEM_FICHA: 0.05 };
  function mediana(a) { a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function conferir(S) {
    var L = (S.lojas || []).filter(function (x) { return x.res && !x.fechamento; }), por = {}, out = {};
    // Contagens de cada item em cada loja (a que abre e, se houver, a que fecha).
    ['ini', 'fim'].forEach(function (k) {
      por[k] = {};
      L.forEach(function (x) { x.res.itens.forEach(function (i) { if ((k === 'ini' ? i.contA : i.contF) && i[k] > 0) (por[k][i.item_id] = por[k][i.item_id] || {})[x.loja.lojaSlug] = i[k]; }); });
    });
    L.forEach(function (x) {
      var r = x.res, R = r.resumo, a = [], slug = x.loja.lojaSlug;
      ['ini', 'fim'].forEach(function (k) {
        if (k === 'fim' && !r.fechada) return;
        r.itens.forEach(function (i) {
          var q = i[k]; if (!(q > 0)) return;
          var outras = Object.keys(por[k][i.item_id] || {}).filter(function (s2) { return s2 !== slug; }).map(function (s2) { return por[k][i.item_id][s2]; });
          if (outras.length < CONF.MIN_LOJAS) return;
          var m = mediana(outras), razao = m > 0 ? q / m : 0, val = i.custo != null ? q * i.custo : null;
          if (razao >= (val == null ? CONF.RAZAO_SEM_CUSTO : CONF.RAZAO) && (val == null || val >= CONF.MIN_RS))
            a.push({ tipo: 'contagem', item_id: i.item_id, peso: val || 0, txt: '<b>' + esc(i.produto) + '</b>: ' + f1(q) + ' ' + esc(i.base || '') + ' na contagem ' + (k === 'ini' ? 'que abre' : 'que fecha') + ' — as outras lojas contam ~' + f1(m) + (val != null ? ' (vale ' + rs(val) + ')' : '') + '. Contou em caixa/fardo em vez de unidade, ou ao contrário?' });
        });
      });
      if (R.vEstoqueA > CONF.DOMINA_MIN) r.itens.forEach(function (i) {
        if (i.contA && i.v && i.v.ini > CONF.DOMINA * R.vEstoqueA && !a.some(function (o) { return o.item_id === i.item_id; }))
          a.push({ tipo: 'domina', item_id: i.item_id, peso: i.v.ini, txt: '<b>' + esc(i.produto) + '</b> vale ' + rs(i.v.ini) + ' = ' + Math.round(100 * i.v.ini / R.vEstoqueA) + '% do estoque da loja (' + f1(i.ini) + ' ' + esc(i.base || '') + ' × R$ ' + i.custo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '). Confira a conversão em ⚖️ Conversões.' });
      });
      r.itens.filter(function (i) { return i.calculado && i.coberto && i.teo < -0.05 && (i.custo != null ? -i.teo * i.custo >= CONF.NEG_RS : i.teo < -1); })
        .sort(function (p, q) { return p.teo * (p.custo || 1) - q.teo * (q.custo || 1); }).slice(0, 5)
        .forEach(function (i) { a.push({ tipo: 'negativo', item_id: i.item_id, peso: i.custo != null ? -i.teo * i.custo : 0, txt: '<b>' + esc(i.produto) + '</b>: teórico ' + f1(i.teo) + ' ' + esc(i.base || '') + ' — vendeu ' + f1(i.cons) + ' com ' + f1(i.ini) + ' contado(s) e ' + f1(i.ent) + ' de entrada. Falta entrega conferida, contagem ou a ficha está alta.' }); });
      if (R.nEnt > 0 && !(R.vEnt > 0) && !r.itens.some(function (i) { return i.ent > 0; }))
        a.push({ tipo: 'entregas', peso: 0, txt: R.nEnt + ' entrega(s) conferida(s) na semana, todas com quantidade 0 — nada entrou no estoque. Confira o recebimento no app Lojas.' });
      if (R.nVendido > 0 && R.vendSemFicha / R.nVendido >= CONF.SEM_FICHA) {
        var top = r.semFicha.slice().sort(function (p, q) { return q.q - p.q; }).slice(0, 3);
        a.push({ tipo: 'semFicha', peso: 0, txt: R.vendSemFicha + ' de ' + R.nVendido + ' vendidos (' + Math.round(100 * R.vendSemFicha / R.nVendido) + '%) sem ficha — não descontam nada do estoque: ' + top.map(function (p) { return esc(p.nome) + ' (' + p.q + ')'; }).join(', ') + '. Cadastre em 📋 Fichas.' });
      }
      out[slug] = a;
    });
    return out;
  }
  function vConferencia(lista) {
    if (!lista || !lista.length) return '<div class="est-conf" style="margin-top:8px;font-size:11px;color:' + C.ok + ';font-weight:700">🔎 Conferência: nada fora do padrão.</div>';
    return '<div class="est-conf" style="margin-top:8px;border:1px solid ' + C.warn + ';border-radius:8px;padding:6px 8px"><div style="font-size:11.5px;font-weight:800;color:' + C.warn + ';margin-bottom:3px">🔎 Conferência — ' + lista.length + ' ponto(s) pra olhar antes de fechar</div>' +
      '<ul style="margin:0;padding-left:16px;font-size:11px;color:' + C.t2 + ';line-height:1.5">' + lista.map(function (o) { return '<li data-conf-tipo="' + o.tipo + '">' + o.txt + '</li>'; }).join('') + '</ul></div>';
  }

  // ── Relatório da loja na 🧮 Semana (10/12/2026) ────────────────────────────────────
  // "Precisava da quantidade em estoque dos petiscos": por loja, completo (a tabela da tela)
  // ou só o saldo. Saldo = o CONTADO quando a semana fechou; com a semana aberta, o TEÓRICO
  // até ontem (contagem que abriu + entradas ± transf. − avarias − consumo pelas fichas).
  // Item que o motor não calcula não ganha número inventado: sai à parte, com o que foi
  // contado na abertura. Filtro por grupo do catálogo (PETISCOS, BEBIDAS…). Só leitura.
  function grupoDo(cat, id) { var c = (cat || {})[id]; return (c && c.grupo) || 'SEM GRUPO'; }
  function montarRelLoja(S, slug, cat, modo, grupo) {
    var x = (S.lojas || []).filter(function (y) { return y.loja.lojaSlug === slug; })[0];
    if (!x || !x.res) return null;
    var r = x.res, fech = r.fechada, saldo = modo !== 'completo';
    var w0 = S.ini || x.A.data, sem = 'Semana de ' + dm(w0) + ' a ' + dm(addDias(w0, 6));
    var quando = fech ? 'contado na contagem de ' + dm(x.F.data) : 'teórico até ' + dm(r.fimVendas) + ' (semana aberta)';
    var itens = r.itens.filter(function (i) { return !i.naoContado && (!grupo || grupoDo(cat, i.item_id) === grupo); });
    // semBaixa: semana aberta e nenhuma ficha baixa o item — o "teórico" seria contagem +
    // entradas sem descontar venda nenhuma. Não vira saldo: sai à parte com os dois números.
    var ok = [], semCalc = [], semBaixa = [];
    itens.forEach(function (i) {
      var g = grupoDo(cat, i.item_id);
      if (i.calculado && !fech && !i.coberto) semBaixa.push({ i: i, g: g });
      else if (i.calculado) ok.push({ i: i, g: g, q: fech ? i.fim : i.teo });
      // Sem conversão confiável a quantidade contada em base não existe (maionese "a confirmar"
      // viraria 0 kg): aí só o motivo.
      else { var mo = i.motivos || {}; semCalc.push({ i: i, g: g, ini: mo.semContA || mo.semConv || mo.convConfirmar || mo.convSP ? null : i.ini }); }
    });
    var ordem = function (a, z) { return a.g.localeCompare(z.g, 'pt-BR') || String(a.i.produto).localeCompare(String(z.i.produto), 'pt-BR', { sensitivity: 'base' }); };
    ok.sort(ordem); semCalc.sort(ordem); semBaixa.sort(ordem);
    var entTxt = function (i) { var e = i.ent + i.trIn - i.trOut - i.av + i.aj, u = i.base ? ' ' + i.base : ''; return 'contado ' + f1(i.ini) + u + ' em ' + dm(x.A.data) + (Math.abs(e) >= 0.05 ? (e > 0 ? ' · entrou ' : ' · saiu ') + f1(Math.abs(e)) + u : ''); };
    var und = function (i) { return i.base || ''; };
    var nome = x.loja.display, gTxt = grupo ? ' · ' + grupo : '';
    var titulo = (saldo ? 'Saldo em estoque — ' : 'Estoque da semana — ') + nome + gTxt;
    // Texto (WhatsApp)
    var T = ['📦 *' + titulo + '*', sem + ' · ' + quando, ''];
    var gAtual = null;
    ok.forEach(function (o) {
      if (o.g !== gAtual) { gAtual = o.g; T.push('*' + o.g + '*'); }
      var i = o.i;
      if (saldo) T.push('• ' + i.produto + ': ' + f1(o.q) + ' ' + und(i) + (o.q < -0.05 ? ' ⚠ negativo' : ''));
      else T.push('• ' + i.produto + ' (' + und(i) + '): inicial ' + f1(i.ini) + ' · entradas ' + f1(i.ent) + ((i.trIn - i.trOut) ? ' · transf. ' + f1(i.trIn - i.trOut) : '') + (i.av ? ' · avarias −' + f1(i.av) : '') + (i.aj ? ' · ajuste ' + f1(i.aj) : '') + ' · consumo ' + f1(i.cons) + ' · teórico ' + f1(i.teo) + (fech ? ' · contado ' + f1(i.fim) + (i.dif != null ? ' · dif. ' + (i.dif > 0 ? '+' : '') + f1(i.dif) : '') : ''));
    });
    if (!ok.length) T.push('Nenhum item calculado' + (grupo ? ' em ' + grupo : '') + '.');
    if (semCalc.length) {
      T.push('', '_Sem saldo calculado (' + semCalc.length + ')_');
      semCalc.forEach(function (o) { T.push('• ' + o.i.produto + ': ' + (o.ini != null ? 'contado ' + f1(o.ini) + ' ' + und(o.i) + ' em ' + dm(x.A.data) : 'sem número') + ' — ' + Object.keys(o.i.motivos || {}).map(function (m) { return MOTIVOS[m] || m; }).join(', ')); });
    }
    if (semBaixa.length) {
      T.push('', '_Sem baixa pelas fichas (' + semBaixa.length + ') — as vendas não descontam; vale a contagem de ' + dm(x.A.data) + ':_');
      semBaixa.forEach(function (o) { T.push('• ' + o.i.produto + ': ' + entTxt(o.i)); });
    }
    // PDF
    var E = window.gnPdfEsc || esc, tdp = 'padding:5px 7px;border-bottom:1px solid #eee;font-size:9pt;text-align:right;white-space:nowrap', tdl = tdp.replace('text-align:right', 'text-align:left') + ';white-space:normal';
    var cols = saldo ? ['Saldo', 'Unid.'] : ['Inicial', 'Entradas', 'Transf.', 'Avarias', 'Consumo', 'Teórico'].concat(fech ? ['Contado', 'Dif.'] : []).concat(['Unid.']);
    var html = '', g2 = null, abriu = false;
    ok.forEach(function (o) {
      var i = o.i;
      if (o.g !== g2) { if (abriu) html += '</tbody></table>'; g2 = o.g; abriu = true; html += '<h2 class="sec">' + E(o.g) + '</h2><table><thead><tr><th style="text-align:left">Item</th>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>'; }
      var cel = function (v, extra) { return '<td style="' + tdp + (extra || '') + '">' + v + '</td>'; };
      html += '<tr><td style="' + tdl + '">' + E(i.produto) + '</td>' + (saldo
        ? cel(f1(o.q), ';font-weight:700' + (o.q < -0.05 ? ';color:#b91c1c' : '')) + cel(E(und(i)))
        : cel(f1(i.ini)) + cel(f1(i.ent)) + cel((i.trIn - i.trOut) ? f1(i.trIn - i.trOut) : '—') + cel(i.av ? '−' + f1(i.av) : '—') + cel(f1(i.cons)) + cel(f1(i.teo), ';font-weight:700') +
          (fech ? cel(f1(i.fim)) + cel(i.dif == null ? '—' : (i.dif > 0 ? '+' : '') + f1(i.dif), ';font-weight:700;color:' + (i.dif == null || Math.abs(i.dif) < 0.05 ? '#15803d' : i.dif < 0 ? '#b91c1c' : '#b45309')) : '') + cel(E(und(i)))) + '</tr>';
    });
    if (abriu) html += '</tbody></table>';
    if (!ok.length) html += '<div class="lin">Nenhum item calculado' + (grupo ? ' em ' + E(grupo) : '') + '.</div>';
    if (semBaixa.length) html += '<h2 class="sec">Sem baixa pelas fichas (' + semBaixa.length + ')</h2><div class="det">As vendas não descontam destes itens (nenhuma ficha ligada a eles), então não há saldo teórico — vale a contagem de ' + dm(x.A.data) + ' e o que entrou depois.<br>' + semBaixa.map(function (o) { return '<b>' + E(o.i.produto) + '</b>: ' + E(entTxt(o.i)); }).join('<br>') + '</div>';
    if (semCalc.length) html += '<h2 class="sec">Sem saldo calculado (' + semCalc.length + ')</h2><div class="det">' + semCalc.map(function (o) { return '<b>' + E(o.i.produto) + '</b>: ' + (o.ini != null ? 'contado ' + f1(o.ini) + ' ' + E(und(o.i)) + ' em ' + dm(x.A.data) : 'sem número') + ' — ' + E(Object.keys(o.i.motivos || {}).map(function (m) { return MOTIVOS[m] || m; }).join(', ')); }).join('<br>') + '</div>';
    html += '<div class="det">' + (fech ? 'Saldo = o que a loja contou na contagem de ' + dm(x.F.data) + '.' : 'Saldo teórico = contagem de ' + dm(x.A.data) + ' + entradas conferidas ± transferências − avarias − consumo (vendas lançadas × ficha), até ' + dm(r.fimVendas) + '. A venda de hoje entra amanhã.') +
      ' Itens que a loja não conta na segunda ficam fora.</div>';
    var neg = ok.filter(function (o) { return o.q < -0.05; }).length;
    return { titulo: titulo, tituloDoc: titulo + ' — ' + sem, subtitulo: sem + ' · ' + quando + ' · gerado em ' + (window.gnPdfAgora ? window.gnPdfAgora() : ''),
      texto: T.join('\n'), html: html, ok: ok, semCalc: semCalc, semBaixa: semBaixa,
      kpis: [{ label: 'Itens com saldo', valor: String(ok.length), sub: grupo || 'todas as categorias' }, { label: 'Sem baixa pelas fichas', valor: String(semBaixa.length), sub: 'só contagem + entradas' }, { label: 'Sem saldo calculado', valor: String(semCalc.length) }].concat(neg ? [{ label: 'Saldo negativo', valor: String(neg), sub: 'entrega sem conferência ou ficha errada' }] : []) };
  }
  function vRelLoja(S, slug, st) {
    var x = (S.lojas || []).filter(function (y) { return y.loja.lojaSlug === slug; })[0];
    if (!x || !x.res) return '';
    var R = st.semRel = st.semRel || { modo: 'saldo', grupo: '' };
    var gs = {}; x.res.itens.forEach(function (i) { if (!i.naoContado) gs[grupoDo(st.d.cat, i.item_id)] = 1; });
    var inp = 'border:1px solid ' + C.b1 + ';border-radius:6px;padding:4px 6px;font-size:11px;background:transparent;color:inherit;font-family:inherit';
    var bt = function (ac, txt, cor, fundo, tit) { return '<button type="button" data-semrel-acao="' + ac + '"' + (tit ? ' title="' + tit + '"' : '') + ' style="background:' + fundo + ';border:1px solid ' + fundo.replace('.12', '.3') + ';border-radius:6px;padding:5px 10px;color:' + cor + ';font-size:11px;font-weight:700;cursor:pointer;font-family:inherit">' + txt + '</button>'; };
    return '<div class="est-rel-loja" style="border:1px solid ' + C.b1 + ';border-radius:10px;padding:8px 9px;margin-bottom:8px">' +
      '<div style="font-size:11.5px;font-weight:800;color:' + C.t1 + ';margin-bottom:5px">🖨 Relatório desta loja</div>' +
      '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + chip(R.modo === 'saldo', 'data-semrel-modo="saldo"', '📦 Só saldo em estoque') + chip(R.modo === 'completo', 'data-semrel-modo="completo"', '📋 Completo') + '</div>' +
      '<select class="semrel-grupo" style="' + inp + ';width:100%;margin-bottom:6px"><option value="">Todas as categorias</option>' + Object.keys(gs).sort().map(function (g) { return '<option value="' + esc(g) + '"' + (R.grupo === g ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' + bt('wpp', '📲 WhatsApp', 'var(--txt-green,#15803d)', 'rgba(37,211,102,.12)') + bt('pdf', '📄 PDF', 'var(--txt-red,#b91c1c)', 'rgba(192,57,43,.12)') + bt('pdfwpp', '📄📲 PDF no Whats', 'var(--txt-green,#15803d)', 'rgba(37,211,102,.12)', 'Enviar PDF pelo WhatsApp') + '</div>' +
      '<div style="font-size:10px;color:' + C.mut + ';margin-top:5px;line-height:1.4">' + (x.res.fechada ? 'Saldo = o contado na contagem de ' + dm(x.F.data) + '.' : 'Semana aberta: saldo = teórico até ' + dm(x.res.fimVendas) + ' (não é contagem).') + '</div></div>';
  }
  function vSemanaLoja(S, slug, st) {
    var x = S.lojas.filter(function (y) { return y.loja.lojaSlug === slug; })[0];
    var volta = '<button type="button" data-sem-volta style="border:0;background:none;color:var(--accent,#2563eb);font-weight:700;font-size:12px;cursor:pointer;padding:0;margin-bottom:6px">‹ todas as lojas</button>';
    if (!x || !x.res) return volta + '<div style="font-size:12px;color:' + C.bad + '">' + esc(x ? x.loja.display + ': ' + x.motivo : 'loja') + '</div>';
    var r = x.res, fech = r.fechada, R = r.resumo || {}, pode = !!(st && st.opts && st.opts.podeEditar && st.opts.podeEditar());
    var conf = x.fechamento ? null : (conferir(S)[slug] || []);
    var quando = function (t) { var d = new Date(t); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    var banner = x.fechamento ? '<div class="est-congelada" style="border:1px solid ' + C.b1 + ';background:' + C.fill + ';border-radius:8px;padding:7px 9px;margin-bottom:8px;font-size:11px;color:' + C.t2 + ';line-height:1.45">🔒 <b>Semana fechada</b> em ' + quando(x.fechamento.fechado_em) + ' por <b>' + esc(x.fechamento.fechado_por) + '</b>. Os números abaixo são a foto daquele momento — corrigir um lançamento agora não muda esta semana.</div>' : '';
    var kpi = function (rot, v, cor) { return '<div style="flex:1 1 92px;border:1px solid ' + C.b1 + ';border-radius:8px;padding:5px 7px"><div style="font-size:9.5px;color:' + C.mut + ';font-weight:700">' + rot + '</div><div style="font-size:12.5px;font-weight:800;color:' + (cor || C.t1) + '">' + rs(v) + '</div></div>'; };
    var kpis = '<div class="est-kpis" style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">' + kpi('Estoque inicial', R.vEstoqueA) + kpi('Entradas', R.vEnt) + kpi('Consumo (fichas)', R.vCons) + kpi('Avarias', R.vAv) +
      (fech ? kpi('Estoque final', R.vEstoqueF) + kpi('Faltas', R.vFalta, R.vFalta < -0.5 ? C.bad : C.ok) + kpi('Sobras', R.vSobra, R.vSobra > 0.5 ? C.warn : C.ok) : '') + '</div>' +
      ((R.semCustoEstoque || R.semCustoCalc) ? '<div style="font-size:10px;color:' + C.warn + ';margin-bottom:6px">Fora do R$ por falta de custo/conversão: ' + (R.semCustoEstoque || 0) + ' item(ns) contados' + (R.semCustoCalc ? ', ' + R.semCustoCalc + ' calculado(s)' : '') + '.</div>' : '');
    var cab = banner + '<div style="font-size:13px;font-weight:800;color:' + C.t1 + '">' + esc(x.loja.display) + '</div><div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px">Abriu na contagem de ' + dm(x.A.data) + (x.A.feriado ? ' (segunda foi feriado)' : x.A.atrasada ? ' (atrasada)' : '') + (fech ? ' · fechou na de ' + dm(x.F.data) : ' · aberta — teórico até ' + dm(r.fimVendas)) + ' · vendas lançadas em ' + r.diasVenda.length + ' dia(s)' + (r.faltamDias.length ? ' · <b style="color:' + C.bad + '">sem Vendidos em ' + r.faltamDias.map(dm).join(', ') + '</b> (o consumo desses dias não entra)' : '') + '</div>';
    var calc = r.itens.filter(function (i) { return i.calculado && i.coberto; });
    var dep = (!fech && r.lancadoDepois) || [];
    var hojeBox = dep.length ? '<div class="est-lancado-hoje" style="border:1px dashed ' + C.b1 + ';border-radius:8px;padding:6px 9px;margin-bottom:8px;font-size:11px;color:' + C.t2 + ';line-height:1.5">' +
      '<div style="font-weight:800;color:' + C.t1 + '">🕒 Lançado hoje — entra na conta amanhã (' + dep.length + ')</div>' +
      '<div style="font-size:10px;color:' + C.mut + ';margin-bottom:2px">O teórico vai até ' + dm(r.fimVendas) + ': a venda de hoje só é lançada no fechamento do dia, então o que foi registrado hoje entra junto com ela.</div>' +
      dep.map(function (d) { var t = new Date(d.ts); return '<div>' + (isNaN(t) ? '' : '<span style="color:' + C.mut + '">' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + '</span> ') + esc(d.tipo) + ': <b>' + esc(d.nome) + '</b> ' + (d.qtd == null ? '' : Number(d.qtd).toLocaleString('pt-BR', { maximumFractionDigits: 3 })) + ' ' + esc(String(d.und || '').toLowerCase()) + '</div>'; }).join('') + '</div>' : '';
    // Ordem alfabética, aberta ou fechada (04/12/2026: "colocar em ordem alfabética os itens").
    calc.sort(function (a, z) { return String(a.produto).localeCompare(String(z.produto), 'pt-BR', { sensitivity: 'base' }); });
    var temAj = r.itens.some(function (i) { return i.aj; });
    var t = wrap('<tr><th style="' + th + ';text-align:left">Item</th><th style="' + th + '">Inicial</th><th style="' + th + '">Entradas</th><th style="' + th + '">Transf.</th><th style="' + th + '">Avarias</th>' + (temAj ? '<th style="' + th + '" title="ajuste autorizado pelo mestre, com motivo">Ajuste</th>' : '') + '<th style="' + th + '">Consumo</th><th style="' + th + '">Teórico</th>' + (fech ? '<th style="' + th + '">Contado</th><th style="' + th + '">Diferença</th><th style="' + th + '">Dif. R$</th>' : '') + '</tr>' +
      calc.map(function (i, n) {
        var tr = i.trIn - i.trOut, dif = fech ? i.dif : null;
        // Uma linha sim, outra não, num tom mais forte: o olho segue do item até o último número.
        return '<tr class="est-lin' + (n % 2 ? ' est-zebra' : '') + '"' + (n % 2 ? ' style="background:' + C.zebra + '"' : '') + '><td style="' + td + ';text-align:left;max-width:180px;overflow:hidden;text-overflow:ellipsis">' + esc(i.produto) + ' <span style="color:' + C.mut + '">' + i.base + '</span>' + (i.entPend ? ' <span title="entregas sem conferência" style="color:' + C.bad + '">🚚' + i.entPend + '</span>' : '') + '</td>' +
          '<td style="' + td + '">' + f1(i.ini) + '</td><td style="' + td + '">' + f1(i.ent) + '</td><td style="' + td + '">' + (tr ? (tr > 0 ? '+' : '') + f1(tr) : '—') + '</td><td style="' + td + '">' + (i.av ? '−' + f1(i.av) : '—') + '</td>' +
          (temAj ? '<td style="' + td + ';color:' + (i.aj ? C.warn : C.mut) + ';font-weight:700">' + (i.aj ? (i.aj > 0 ? '+' : '') + f1(i.aj) : '—') + '</td>' : '') +
          '<td style="' + td + '">' + f1(i.cons) + '</td><td style="' + td + ';font-weight:700;color:' + (i.teo < -0.05 ? C.bad : C.t1) + '">' + f1(i.teo) + '</td>' +
          (fech ? '<td style="' + td + '">' + f1(i.fim) + '</td><td style="' + td + ';font-weight:800;color:' + (Math.abs(dif) < 0.05 ? C.ok : dif < 0 ? C.bad : C.warn) + '">' + (dif > 0 ? '+' : '') + f1(dif) + '</td><td style="' + td + ';font-weight:700;color:' + (i.v && i.v.dif < -0.5 ? C.bad : C.t2) + '">' + (i.v ? rs(i.v.dif) : '<span title="sem custo no catálogo">—</span>') + '</td>' : '') + '</tr>';
      }).join(''));
    var neg = calc.filter(function (i) { return i.teo < -0.05; }).length;
    var sec = function (tit, corpo, cor) { return corpo ? '<div style="margin-top:10px"><div style="font-size:11.5px;font-weight:800;color:' + (cor || C.t1) + ';margin-bottom:3px">' + tit + '</div><div style="font-size:11px;color:' + C.t2 + ';line-height:1.5">' + corpo + '</div></div>' : ''; };
    var pend = r.itens.filter(function (i) { return !i.calculado && !i.naoContado; });
    var semCons = r.itens.filter(function (i) { return i.calculado && !i.coberto; });
    var nao = r.itens.filter(function (i) { return i.naoContado && i.cons > 0; });
    var ing = Object.keys(r.naoCalc.vendas || {}).filter(function (k) { return r.naoCalc.vendas[k] > 0; }).sort();
    var outrosNomes = Object.keys(r.naoCalc.avarias || {}).concat(Object.keys(r.naoCalc.transf || {}));
    var ajs = []; r.itens.forEach(function (i) { (i.ajustes || []).forEach(function (a) { ajs.push(Object.assign({ produto: i.produto, base: i.base }, a, { qtd: num(a.qtd) })); }); });
    return volta + cab + kpis + vRelLoja(S, slug, st) + hojeBox + (conf ? vConferencia(conf) : '') +
      '<div style="font-size:11.5px;font-weight:800;color:' + C.t1 + ';margin:4px 0">✅ Calculados (' + calc.length + ') — em ordem alfabética</div>' +
      (neg ? '<div style="font-size:10.5px;color:' + C.bad + ';margin-bottom:4px">' + neg + ' item(ns) com teórico negativo: saiu mais do que tinha — quase sempre entrega sem conferência ou ficha errada, não furo.</div>' : '') +
      (calc.length ? t : '<div style="font-size:12px;color:' + C.mut + '">Nenhum item calculado.</div>') +
      sec('⚠️ Pendentes — o motor não calcula (' + pend.length + ')', pend.map(function (i) { return '<b>' + esc(i.produto) + '</b>: ' + Object.keys(i.motivos).map(function (m) { return MOTIVOS[m] || m; }).join(', '); }).join(' · '), C.warn) +
      sec('🥬 A ficha usa, mas a loja não conta na segunda (' + nao.length + ') — consumo teórico da semana', nao.map(function (i) { return esc(i.produto) + ' ' + f1(i.cons) + ' ' + (i.base || ''); }).join(' · '), C.mut) +
      sec('💲 Só no custo, fora do estoque (' + Object.keys(r.foraEstoque || {}).length + ') — a ficha usa, mas não baixa nenhum item contado', Object.keys(r.foraEstoque || {}).sort().map(function (k) { return esc(k) + ' ' + f1(r.foraEstoque[k]); }).join(' · '), C.mut) +
      sec('🍽️ Vendidos sem ficha (' + r.semFicha.length + ') — não entram no consumo', r.semFicha.map(function (p) { return esc(p.nome) + ' (' + p.q + ')'; }).join(' · '), C.mut) +
      sec('🔗 Ingredientes das fichas sem vínculo com o catálogo (' + ing.length + ') — ligue em 📋 Fichas', ing.map(esc).join(' · '), C.mut) +
      sec('🔗 Avarias/transferências com nome sem vínculo (' + outrosNomes.length + ')', outrosNomes.map(esc).join(' · '), C.mut) +
      sec('📦 Com contagem e entrada, sem consumo pelas fichas (' + semCons.length + ')', semCons.map(function (i) { return esc(i.produto); }).join(' · ') + (semCons.length ? '<div style="color:' + C.mut + '">Aqui só dá a saída real (inicial + entradas − contado), sem teórico pra comparar.</div>' : ''), C.mut) +
      rodLinha(r) +
      (r.trSemConf ? sec('🔁 Transferências sem confirmação das duas lojas: ' + r.trSemConf, 'Entraram na conta mesmo assim (foram registradas).', C.warn) : '') +
      vPorFora(r) +
      sec('✍️ Ajustes autorizados (' + ajs.length + ')', ajs.map(function (a) { return '<b>' + esc(a.produto) + '</b> ' + (a.qtd > 0 ? '+' : '') + f1(a.qtd) + ' ' + esc(a.base || '') + ' — “' + esc(a.motivo) + '” · ' + esc(a.autorizado_por) + (a.criado_em ? ' em ' + quando(a.criado_em) : ''); }).join('<br>'), C.warn) +
      (x.fechamento || !pode ? '' : formAjuste(r, st) + (fech ? formFechar(x, r, st, conf) : '<div style="font-size:10.5px;color:' + C.mut + ';margin-top:10px">🔒 O fechamento fica disponível quando sair a contagem da segunda seguinte.</div>'));
  }
  // Compra por fora: as notas do Lojas › Entradas que entraram, e o item marcado que não teve
  // nota nenhuma na semana (com consumo) — a loja comprou e não lançou, ou não comprou.
  function vPorFora(r) {
    var ids = r.porFora || []; if (!ids.length) return '';
    var lis = (r.entLojas || []).map(function (x) { return '<b>' + esc(x.produto) + '</b> +' + f1(x.qtd) + ' ' + esc(x.base) + ' — nota ' + esc(x.nf || 's/ nº') + ' de ' + dm(x.data); });
    var sem = r.itens.filter(function (i) { return ids.indexOf(i.item_id) >= 0 && !i.entLojas && i.cons > 0; }).map(function (i) { return '<b>' + esc(i.produto) + '</b>: nenhuma nota lançada no Lojas › Entradas nesta semana'; });
    var corpo = (r.entLojasFalhou ? '<div style="color:' + C.bad + ';font-weight:700">Não deu pra ler o Lojas › Entradas — a compra por fora ficou sem entrada.</div>' : '') + lis.concat(sem).join('<br>');
    return corpo ? '<div class="est-porfora" style="margin-top:10px"><div style="font-size:11.5px;font-weight:800;color:' + C.t1 + ';margin-bottom:3px">🧾 Compra por fora — entrada pelo Lojas › Entradas (' + lis.length + ')</div><div style="font-size:11px;color:' + C.t2 + ';line-height:1.5">' + corpo + '</div></div>' : '';
  }
  // Rodízio na carne de sol (gn-rodizio.js) — o que entrou no consumo e se está travado.
  function rodLinha(r) {
    var R = r.rodizio; if (!R) return '';
    var trava = R.encerradoDesde ? ' 🔒 Encerrado desde ' + dm(R.encerradoDesde) + ': rodízio lançado desse dia em diante não desconta.' : '';
    if (R.falhou) return '<div class="est-rod" style="font-size:10.5px;color:' + C.warn + ';margin:8px 0 4px">🍖 Não deu pra carregar os rodízios — a carne de sol ficou sem o consumo do rodízio.</div>';
    if (!R.n && !R.encerradoDesde) return '';
    return '<div class="est-rod" style="font-size:10.5px;color:' + C.t2 + ';margin:8px 0 4px;line-height:1.45">🍖 <b>Rodízio:</b> ' + R.n + ' rodízio' + (R.n === 1 ? '' : 's') + ' × ' + (RODIZIO_KG * 1000) + ' g = ' + f1(R.kg) + ' kg de carne de sol pronta' + (R.n ? ' (entra no consumo pela ficha, com a perda da salga)' : '') + '.' + trava + '</div>';
  }
  var inp = 'padding:5px 7px;border:1px solid ' + C.b1 + ';border-radius:7px;background:transparent;color:inherit;font-size:12px;box-sizing:border-box';
  function campoSenha(st) {
    return '<input class="est-nome-aut" value="' + esc((st.opts.quem && st.opts.quem()) || '') + '" placeholder="nome do mestre" autocomplete="username" style="' + inp + ';flex:1 1 130px;min-width:0">' +
      '<input class="est-senha-aut" type="password" placeholder="senha" autocomplete="current-password" style="' + inp + ';flex:1 1 100px;min-width:0">';
  }
  function formAjuste(r, st) {
    var ops = r.itens.filter(function (i) { return i.base; }).map(function (i) { return '<option value="' + i.item_id + '">' + esc(i.produto) + ' (' + i.base + ')</option>'; }).join('');
    return '<div class="est-aj" style="margin-top:12px;border-top:1px solid ' + C.b1 + ';padding-top:8px"><div style="font-size:11.5px;font-weight:800;color:' + C.t1 + '">± Ajuste autorizado</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin:2px 0 5px;line-height:1.45">Quantidade na unidade do item (+ entra, − sai). Não mexe na contagem nem em nada lançado: entra no teórico como linha à parte, com o motivo e o nome de quem autorizou. Errou? Faça outro ajuste ao contrário — os dois ficam registrados.</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:5px">' +
      '<select class="aj-item" style="' + inp + ';flex:1 1 100%;min-width:0">' + ops + '</select>' +
      '<input class="aj-qtd" inputmode="decimal" placeholder="qtd (ex.: −2,5)" style="' + inp + ';flex:0 1 110px;min-width:0">' +
      '<input class="aj-motivo" placeholder="motivo (obrigatório)" style="' + inp + ';flex:1 1 160px;min-width:0">' + campoSenha(st) +
      '<button type="button" data-aj-salvar style="border:0;background:var(--accent,#2563eb);color:#fff;border-radius:8px;padding:5px 12px;font-size:11.5px;font-weight:700;cursor:pointer">Registrar ajuste</button></div></div>';
  }
  function formFechar(x, r, st, conf) {
    var av = [];
    if (r.faltamDias.length) av.push('sem Vendidos em ' + r.faltamDias.map(dm).join(', '));
    if (r.resumo.pendentes) av.push(r.resumo.pendentes + ' item(ns) pendente(s) sem cálculo');
    if (r.resumo.entPend) av.push(r.resumo.entPend + ' entrega(s) sem conferência');
    if (conf && conf.length) av.push(conf.length + ' ponto(s) da 🔎 Conferência (lá em cima)');
    return '<div class="est-fech" style="margin-top:12px;border-top:1px solid ' + C.b1 + ';padding-top:8px"><div style="font-size:11.5px;font-weight:800;color:' + C.t1 + '">🔒 Fechar a semana de ' + esc(x.loja.display) + '</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin:2px 0 5px;line-height:1.45">Grava a foto desta tela (itens, diferenças e R$). Depois de fechada não aceita ajuste nem muda se alguém corrigir um lançamento — é o histórico.</div>' +
      (av.length ? '<div class="est-fech-aviso" style="font-size:10.5px;color:' + C.bad + ';font-weight:700;margin-bottom:5px">Atenção: ' + av.join(' · ') + '. Se fechar assim, fica gravado assim.</div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:5px">' + campoSenha(st) +
      '<button type="button" data-fech-salvar="' + x.loja.lojaSlug + '" style="border:0;background:' + C.t1 + ';color:var(--bg,#fff);border-radius:8px;padding:5px 12px;font-size:11.5px;font-weight:700;cursor:pointer">Fechar semana</button></div></div>';
  }
  function ajErro(e) { return (e && e.message) || 'conexão'; }
  function salvarAjuste(el, btn) {
    var st = _est.get(el), ini = st.semIni || semanaIni(st.d.hoje), box = btn.closest('.est-aj');
    var qtd = num(String(box.querySelector('.aj-qtd').value).replace(/[−–]/g, '-')), mot = box.querySelector('.aj-motivo').value.trim();
    var nome = box.querySelector('.est-nome-aut').value.trim(), senha = box.querySelector('.est-senha-aut').value;
    if (!qtd) { alert('Informe a quantidade do ajuste (diferente de zero).'); return; }
    if (mot.length < 5) { alert('Escreva o motivo do ajuste.'); return; }
    if (!nome || !senha) { alert('Nome e senha do mestre.'); return; }
    btn.disabled = true; btn.textContent = 'Registrando…';
    rpc('gn_estoque_ajuste_registrar', { p_nome: nome, p_senha: senha, p_loja: st.semLoja, p_semana: ini, p_item: +box.querySelector('.aj-item').value, p_qtd: qtd, p_motivo: mot })
      .then(function () { delete st.sem[ini]; desenhar(el); })
      .catch(function (e) { btn.disabled = false; btn.textContent = 'Registrar ajuste'; alert('Não registrou: ' + ajErro(e)); });
  }
  function salvarFechamento(el, btn) {
    var st = _est.get(el), ini = st.semIni || semanaIni(st.d.hoje), S = st.sem[ini], slug = btn.getAttribute('data-fech-salvar');
    var x = S && S.lojas.filter(function (y) { return y.loja.lojaSlug === slug; })[0], box = btn.closest('.est-fech');
    if (!x || !x.res || !x.F || x.fechamento) return;
    var nome = box.querySelector('.est-nome-aut').value.trim(), senha = box.querySelector('.est-senha-aut').value;
    if (!nome || !senha) { alert('Nome e senha do mestre.'); return; }
    if (!confirm('Fechar a semana de ' + x.loja.display + ' (' + dm(ini) + ')? Depois não dá pra mudar.')) return;
    var foto = fotoSemana(x.res);
    btn.disabled = true; btn.textContent = 'Fechando…';
    rpc('gn_estoque_fechar', { p_nome: nome, p_senha: senha, p_loja: slug, p_semana: ini, p_abre: x.A.data, p_fecha: x.F.data, p_resumo: foto.resumo, p_itens: foto.itens, p_pendencias: foto.pendencias })
      .then(function () { delete st.sem[ini]; desenhar(el); })
      .catch(function (e) { btn.disabled = false; btn.textContent = 'Fechar semana'; alert('Não fechou: ' + ajErro(e)); });
  }

  function salvarConv(el, btn) {
    var st = _est.get(el), id = +btn.getAttribute('data-conv-salvar'), box = btn.closest('.est-conv');
    var c = num(box.querySelector('.cv-c').value), n = num(box.querySelector('.cv-n').value);
    if (!(c > 0) || !(n > 0)) { alert('Informe as duas quantidades (maiores que zero).'); return; }
    btn.disabled = true; btn.textContent = 'Salvando…';
    rpc('gn_estoque_conversao_salvar', { p_item_id: id, p_dados: { base: box.querySelector('.cv-b').value, por_und_catalogo: c, por_und_contagem: n, status: 'confirmado', obs: null }, p_por: (st.opts.quem && st.opts.quem()) || '' })
      .then(function (r) { st.d.conv = st.d.conv.map(function (x) { return x.item_id === id ? r : x; }); desenhar(el); })
      .catch(function (e) { window.gnLogError && window.gnLogError('estoque:conv', e); btn.disabled = false; btn.textContent = 'Salvar'; alert('Não gravou: ' + (e.message || 'conexão')); });
  }
  function salvarNome(el, btn) {
    var st = _est.get(el), insumo = btn.getAttribute('data-nome-salvar'), box = btn.closest('.est-nome');
    var item = parseInt(String(box.querySelector('.nm-cat').value).split('·')[0], 10), ficha = parseInt(box.querySelector('.nm-ficha').value, 10), fator = num(box.querySelector('.nm-fator').value);
    var dados = isFinite(ficha) && ficha > 0 ? { tipo: 'subficha', ficha: ficha, item_id: null, fator: fator || 1, status: 'confirmado', obs: null }
      : isFinite(item) && item > 0 ? { tipo: 'catalogo', item_id: item, ficha: null, fator: fator || 1, status: 'confirmado', obs: null }
      : null;
    if (!dados) { alert('Escolha o item do catálogo ou informe o número da ficha.'); return; }
    if (dados.tipo === 'catalogo' && !st.d.cat[item]) { alert('Esse item não está no catálogo ativo.'); return; }
    btn.disabled = true; btn.textContent = 'Salvando…';
    rpc('gn_ficha_vinculo_salvar', { p_insumo: insumo, p_dados: dados, p_por: (st.opts.quem && st.opts.quem()) || '' })
      .then(function (r) { st.d.vinc = st.d.vinc.map(function (x) { return x.insumo === insumo ? Object.assign({}, x, r) : x; }); desenhar(el); })
      .catch(function (e) { window.gnLogError && window.gnLogError('estoque:nome', e); btn.disabled = false; btn.textContent = 'Salvar'; alert('Não gravou: ' + (e.message || 'conexão')); });
  }

  window.gnEstoque = { _tsRecebimento: tsRecebimento, _horasPorLoja: horasPorLoja, lojas: lojas, CONTAGEM_MIN: CONTAGEM_MIN, semanaIni: semanaIni, contagemOficial: contagemOficial, converter: converter, carregar: carregar, render: render, ver: ver, calcularSemana: calcularSemana, carregarSemana: carregarSemana, fotoSemana: fotoSemana, conferir: conferir, periodoRel: periodoRel, montarRel: montarRel, montarRelFichas: montarRelFichas, montarRelLoja: montarRelLoja, expandirFicha: expandirFicha, consumoVenda: consumoVenda, feriadoDaLoja: feriadoDaLoja };
})();
