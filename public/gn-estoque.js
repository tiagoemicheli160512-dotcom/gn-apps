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

  function get(url, ctx) { return window.gnFetchJson(SB_URL + '/rest/v1/' + url, H, 'estoque:' + ctx, null); }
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
  function contagemOficial(resumo, ini) {
    var out = {};
    (resumo || []).forEach(function (r) {
      var d = String(r.data_contagem).slice(0, 10), k = DIAS.indexOf(['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'][((new Date(d + 'T12:00:00').getDay()) + 6) % 7]);
      if (d < ini || d > addDias(ini, 2) || k < 0 || (+r.itens || 0) < CONTAGEM_MIN) return;
      var o = out[r.loja_slug];
      if (!o || d < o.data) out[r.loja_slug] = { data: d, dia: DIAS[k], atrasada: k > 0, itens: +r.itens };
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
    ]).then(function (r) {
      if (!r[0] || !r[1] || !r[2] || !r[3]) return { erro: true };
      var cat = {}; r[1].forEach(function (c) { var b = c.origem_item_id || c.item_id; if (!cat[b] || c.regiao === 'RJ') cat[b] = c; });
      return { conv: r[0], cat: cat, catLista: r[1].filter(function (c) { return c.regiao === 'RJ'; }), vinc: r[2], contagens: r[3], pend: r[4] || [], hoje: hoje };
    });
  }

  // ── Tela ────────────────────────────────────────────────────────────────────────────
  var C = { ok: 'var(--txt-green,#15803d)', warn: 'var(--txt-amber,#b45309)', bad: 'var(--txt-red,#b91c1c)', mut: 'var(--t3,#64748b)', t1: 'var(--t1,#111)', t2: 'var(--t2,#334155)', b1: 'var(--b1,rgba(0,0,0,.1))', fill: 'var(--fill-sutil,rgba(0,0,0,.04))' };
  var th = 'text-align:center;padding:5px 6px;font-size:10px;color:' + C.mut + ';font-weight:700;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap';
  var td = 'text-align:center;padding:5px 6px;font-size:11.5px;border-bottom:1px solid ' + C.b1 + ';white-space:nowrap';
  var _est = new WeakMap();
  function chip(on, attr, txt) {
    return '<button type="button" ' + attr + ' style="border:1px solid ' + (on ? 'var(--accent,#2563eb)' : C.b1) + ';background:' + (on ? 'var(--accent,#2563eb)' : 'transparent') + ';color:' + (on ? '#fff' : C.t2) + ';border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">' + txt + '</button>';
  }
  function lojas() { return (window.GN_LOJAS || []).filter(function (l) { return l.lojaSlug && l.userKey !== 'MAGLIA'; }); }

  function render(el, opts) {
    var st = _est.get(el) || { vista: 'contagem', filtro: 'confirmar', busca: '' };
    st.opts = opts || st.opts || {}; _est.set(el, st);
    el.innerHTML = '<div style="padding:16px;text-align:center;font-size:12px;color:' + C.mut + '">Carregando a base do estoque…</div>';
    return carregar().then(function (d) { st.d = d; desenhar(el); return d; })
      .catch(function (e) { window.gnLogError && window.gnLogError('estoque:render', e); st.d = { erro: true }; desenhar(el); });
  }

  function desenhar(el) {
    var st = _est.get(el), d = st.d;
    var cab = '<div style="font-size:13px;font-weight:800;color:' + C.t1 + '">📦 Estoque — base</div>' +
      '<div style="font-size:10.5px;color:' + C.mut + ';margin:2px 0 8px;line-height:1.45">Antes do estoque teórico, a base precisa estar certa: a contagem de segunda de cada loja, as entregas conferidas, a conversão de cada embalagem pra kg/L/unidade e os nomes de avarias e transferências ligados ao catálogo. O que estiver pendente aqui o motor não calcula — não chuta.</div>';
    if (!d || d.erro) { el.innerHTML = cab + '<div style="font-size:12px;color:' + C.bad + '">Não deu pra carregar agora. Troque de aba e volte.</div>'; return; }
    var nConf = d.conv.filter(function (c) { return c.status === 'confirmar'; }).length;
    var nomes = d.vinc.filter(function (v) { return (v.origens || []).some(function (o) { return o !== 'ficha'; }); });
    var nNomes = nomes.filter(function (v) { return v.status === 'conferir' || v.status === 'sem_vinculo'; }).length;
    var semPend = semanaIni(addDias(d.hoje, -7)), nEnt = d.pend.filter(function (p) { return String(p.semana).slice(0, 10) >= addDias(semPend, -7); }).reduce(function (s, p) { return s + (+p.n || 0); }, 0);
    var vistas = [['contagem', '🗓 Contagem da semana'], ['entregas', '🚚 Entregas sem conferência' + (nEnt ? ' (' + nEnt + ')' : '')], ['conv', '⚖️ Conversões' + (nConf ? ' (' + nConf + ')' : '')], ['nomes', '🔗 Nomes de avarias/transf.' + (nNomes ? ' (' + nNomes + ')' : '')]];
    var html = cab + '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px">' + vistas.map(function (v) { return chip(st.vista === v[0], 'data-est-vista="' + v[0] + '"', v[1]); }).join('') + '</div>';
    html += '<div class="est-corpo">' + (st.vista === 'contagem' ? vContagem(d) : st.vista === 'entregas' ? vEntregas(d) : st.vista === 'conv' ? vConv(st, d) : vNomes(st, d, nomes)) + '</div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-est-vista]').forEach(function (b) { b.onclick = function () { st.vista = b.getAttribute('data-est-vista'); desenhar(el); }; });
    el.querySelectorAll('[data-est-filtro]').forEach(function (b) { b.onclick = function () { st.filtro = b.getAttribute('data-est-filtro'); desenhar(el); }; });
    var bus = el.querySelector('.est-busca'); if (bus) bus.oninput = function () { st.busca = bus.value; var p = bus.selectionStart; desenhar(el); var n = el.querySelector('.est-busca'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } };
    el.querySelectorAll('[data-conv-salvar]').forEach(function (b) { b.onclick = function () { salvarConv(el, b); }; });
    el.querySelectorAll('[data-nome-salvar]').forEach(function (b) { b.onclick = function () { salvarNome(el, b); }; });
  }

  function wrap(t) { return '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%">' + t + '</table></div>'; }

  function vContagem(d) {
    var semanas = []; for (var i = 4; i >= 0; i--) semanas.push(addDias(semanaIni(d.hoje), -7 * i));
    var of = {}; semanas.forEach(function (s) { of[s] = contagemOficial(d.contagens, s); });
    var hojeDia = (new Date(d.hoje + 'T12:00:00').getDay() + 6) % 7;
    var linhas = lojas().map(function (l) {
      return '<tr><td style="' + td + ';text-align:left;font-weight:700">' + esc(l.display) + '</td>' + semanas.map(function (s, ix) {
        var o = of[s][l.lojaSlug];
        if (o) return '<td style="' + td + ';color:' + (o.atrasada ? C.warn : C.ok) + ';font-weight:700" title="' + o.itens + ' itens">' + (o.atrasada ? '⚠ ' : '✓ ') + o.dia + ' ' + dm(o.data) + '</td>';
        var emCurso = ix === semanas.length - 1 && hojeDia <= 2;
        return '<td style="' + td + ';color:' + (emCurso ? C.mut : C.bad) + ';font-weight:700">' + (emCurso ? 'aguardando' : '✗ sem') + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div style="font-size:10.5px;color:' + C.mut + ';margin-bottom:6px;line-height:1.45">A contagem que já existe (app Lojas, junto do pedido) fecha a semana anterior e abre a seguinte. Conta como a da semana o primeiro dia de seg a qua com pelo menos ' + CONTAGEM_MIN + ' itens; ⚠ = feita na terça ou quarta (atrasada). Sem a contagem, aquela semana não fecha.</div>' +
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

  window.gnEstoque = { CONTAGEM_MIN: CONTAGEM_MIN, semanaIni: semanaIni, contagemOficial: contagemOficial, converter: converter, carregar: carregar, render: render };
})();
