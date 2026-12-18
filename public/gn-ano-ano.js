// ─── 📅 ESTE ANO × ANO PASSADO NA HOME DA LOJA (18/12/2026) ─────────────────────────────
// Pedido do dono: "Na home das lojas, ao lado do card das avaliações do Google, podemos
// colocar o comparativo anual mês a mês, pra saber se crescemos ou não (…). Inclusive ter a
// informação quando for o mês com feriado e data especial como dia das mães, Carnaval, pra
// que possam preparar a equipe adequadamente."
//
// Um quadradinho "Ano × ano passado" em "📈 Como a loja está" (do lado do Google) com o %
// do mês em andamento; tocar abre o card: o mês até agora contra o mesmo pedaço do ano
// passado, as datas especiais deste mês e do próximo (com quanto a loja vendeu nelas no ano
// passado) e os 12 meses lado a lado.
//
// Mesmos números do Painel › Vendas › 📅 Comparativo 2027 (`_c27Calcular`):
//  · venda = salão + delivery do Check-list (rpc gn_venda_mensal / gn_venda_dias);
//  · antes do 1º dia da loja no Check-list (jul/ago de 2026), o que a loja lançou em
//    gn_venda_historico — lançado pela loja vale mais que o Check-list parcial do mês;
//  · datas especiais = gnVendaHist.datasAno (feriados nacionais, Páscoa e o que depende dela
//    calculados, Mães/Pais 2º domingo, locais da cidade da loja), casadas entre os anos pela
//    `chave` (Dia das Mães 10/05/2026 ↔ 09/05/2027);
//  · meta = % do mestre daquele ano (gn_comparativo_pct).
//
// Comparação justa do mês em andamento: do dia 1 até o ÚLTIMO dia com venda lançada este mês
// (D), contra os MESMOS DIAS DA SEMANA do ano passado — 364 dias antes (52 semanas): 01–17/12/2027
// × 02–18/12/2026. Domingo vende ~4× uma terça (Bangu e Itaquera, últimas 12 semanas), então
// comparar dia 1 a 17 com dia 1 a 17 mudava o resultado em dezenas de % só por ter um domingo a
// mais. Data de dia fixo (Natal) que fica dentro de um período e fora do outro vira aviso. Se o
// ano passado só tem o total do mês (a loja lançou o total, antes do Check-list), o pedaço é
// estimado: total × o peso dos dias da semana de 1..D sobre o peso do mês inteiro, com o peso
// de cada dia da semana da própria loja nas últimas 12 semanas — e o card diz que é estimado.
//
// Só lê. Nenhuma tabela nova. As contas são puras (calcular/datasNecessarias) pra teste.
(function () {
  'use strict';

  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DSEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var PERFIL_DIAS = 84;               // 12 semanas pro peso de cada dia da semana
  // Só pra preparar a equipe (não muda nenhuma conta nem a trava de 2026): o que a data
  // arrasta junto. Carnaval é o feriadão inteiro; 12/10 também é Dia das Crianças.
  var NOTA = {
    'Carnaval (Terça)': 'feriadão de sábado à Quarta de Cinzas',
    'N.Sra. Aparecida': 'também Dia das Crianças',
  };

  function p2(n) { return ('0' + n).slice(-2); }
  function iso(y, m, d) { return y + '-' + p2(m) + '-' + p2(d); }
  function diasMes(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function dsem(i) { return new Date(i + 'T12:00:00Z').getUTCDay(); }
  function somaDias(i, n) { var d = new Date(i + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function num(v) { return v == null || v === '' ? null : Number(v); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function vh() { return window.gnVendaHist || null; }
  function datasDoAno(ano, loja) { var v = vh(); return v ? v.datasAno(ano, loja) : []; }

  // Datas que a conta precisa do gn_venda_dias (o rpc devolve todas as lojas desses dias).
  function datasNecessarias(o) {
    var Y = Number(o.hoje.slice(0, 4)), m = Number(o.hoje.slice(5, 7)), set = {};
    for (var d = 1; d <= diasMes(Y, m); d++) set[somaDias(iso(Y, m, d), -364)] = 1;   // mesmos dias da semana, ano passado
    for (var i = 1; i <= PERFIL_DIAS; i++) set[somaDias(o.hoje, -i)] = 1;    // peso dos dias da semana
    datasDoSeletor(Y, m, o.loja).forEach(function (f) { set[f.data] = 1; if (f.ant) set[f.ant] = 1; });
    return Object.keys(set).sort();
  }
  // As datas especiais deste mês e do próximo, cada uma com a do ano anterior (mesma chave).
  function datasDoSeletor(Y, m, loja) {
    var out = [];
    [[Y, m], m === 12 ? [Y + 1, 1] : [Y, m + 1]].forEach(function (ym) {
      var ant = datasDoAno(ym[0] - 1, loja);
      datasDoAno(ym[0], loja).forEach(function (f) {
        if (Number(f.data.slice(5, 7)) !== ym[1]) return;
        var a = ant.filter(function (x) { return x.chave === f.chave; })[0];
        out.push({ data: f.data, nome: f.nome, chave: f.chave, tipo: f.tipo, ant: a ? a.data : null });
      });
    });
    return out;
  }

  // d = { mens, hist, ini, dias, pct } como vêm do banco; o = { chk, loja, hoje }.
  function calcular(d, o) {
    var Y = Number(o.hoje.slice(0, 4)), mAtual = Number(o.hoje.slice(5, 7)), chk = o.chk;
    var por = function (rows, f, filtro) { var r = {}; (rows || []).forEach(function (x) { if (!filtro || filtro(x)) r[f(x)] = x; }); return r; };
    var daLoja = function (x) { return x && x.loja === chk; };
    var mens = por(d.mens, function (x) { return String(x.mes).slice(0, 7); }, daLoja);
    var hist = por(d.hist, function (x) { return x.tipo + '|' + x.ref; }, daLoja);
    var dias = por(d.dias, function (x) { return String(x.data).slice(0, 10); }, daLoja);
    var ini = (d.ini || []).filter(daLoja)[0];
    var primeiro = ini ? String(ini.primeiro).slice(0, 10) : null;
    var pctRow = (d.pct || []).filter(function (x) { return daLoja(x) && Number(x.ano) === Y; })[0];
    var pct = pctRow ? Number(pctRow.pct) : null;

    // Total de um mês qualquer (ano, m): mesma regra do Comparativo 2027.
    function mesTotal(ano, m) {
      var ref = ano + '-' + p2(m), h = hist['mes|' + ref], r = mens[ref];
      var n = diasMes(ano, m), ini1 = ref + '-01', fim = ref + '-' + p2(n);
      if (h && h.fechada) return { v: 0, fonte: 'fechada' };
      if (h && h.valor != null) return { v: Number(h.valor), fonte: 'loja' };
      if (r && primeiro && primeiro <= ini1 && fim < o.hoje) return { v: num(r.total), fonte: 'chk', incompleto: r.dias < n - 2, dias: r.dias };
      if (r) return { v: num(r.total), fonte: 'parcial', incompleto: fim < o.hoje, andando: fim >= o.hoje, dias: r.dias, ultimo: r.ultimo ? String(r.ultimo).slice(0, 10) : null };
      return { v: null, fonte: 'falta' };
    }
    function diaVenda(i) {
      var h = hist['data|' + i];
      if (h && h.fechada) return { v: 0, fonte: 'fechada' };
      if (h && h.valor != null) return { v: Number(h.valor), fonte: 'loja' };
      if (dias[i]) return { v: num(dias[i].total), fonte: 'chk' };
      if (primeiro && i >= primeiro && i < o.hoje) return { v: 0, fonte: 'semvenda' };
      return { v: null, fonte: 'falta' };
    }
    function varPct(a, b) { return a == null || b == null || !(b > 0) ? null : (a / b - 1) * 100; }

    // Datas que mudam de mês entre os dois anos (Páscoa 05/04/2026 → 28/03/2027).
    var dY = datasDoAno(Y, o.loja), dA = datasDoAno(Y - 1, o.loja);
    var mesDe = function (f) { return Number(f.data.slice(5, 7)); };
    function movidas(m) {
      var out = [];
      dY.forEach(function (f) { var a = dA.filter(function (x) { return x.chave === f.chave; })[0];
        if (a && mesDe(f) === m && mesDe(a) !== m) out.push({ nome: f.nome, entrou: true, outro: mesDe(a) }); });
      dA.forEach(function (a) { var f = dY.filter(function (x) { return x.chave === a.chave; })[0];
        if (f && mesDe(a) === m && mesDe(f) !== m) out.push({ nome: a.nome, entrou: false, outro: mesDe(f) }); });
      return out;
    }

    var meses = [], temBase = false;
    for (var m = 1; m <= 12; m++) {
      var b = mesTotal(Y - 1, m), a = mesTotal(Y, m);
      if (b.v != null && b.fonte !== 'parcial') temBase = true;
      var fechado = iso(Y, m, diasMes(Y, m)) < o.hoje;
      meses.push({ m: m, nome: MESES[m - 1], v0: b.v, fonte0: b.fonte, incompleto0: !!b.incompleto,
        v1: m <= mAtual ? a.v : null, fechado1: fechado, atual: m === mAtual,
        varPct: fechado && b.fonte !== 'parcial' ? varPct(a.v, b.v) : null, movidas: movidas(m) });
    }

    // Mês em andamento: até o último dia com venda (D) contra 1..D do ano passado.
    var mtd = null, r1 = mens[Y + '-' + p2(mAtual)];
    var b0 = mesTotal(Y - 1, mAtual);
    if (r1 && r1.ultimo && b0.fonte !== 'fechada') {
      var D = Number(String(r1.ultimo).slice(8, 10)), n0 = diasMes(Y - 1, mAtual);
      var de0 = somaDias(iso(Y, mAtual, 1), -364), ate0 = somaDias(iso(Y, mAtual, D), -364);
      var soma = 0, cont = 0;
      for (var dd = 1; dd <= D; dd++) { var x = dias[somaDias(iso(Y, mAtual, dd), -364)]; if (x) { soma += num(x.total); cont++; } }
      var cobre = primeiro && primeiro <= de0 && cont >= D - 2;
      var base = null, tipo = null, avisos = [];
      if (cobre) {
        base = soma; tipo = 'real';
        // Data de dia fixo dentro de um período e fora do outro (o Natal anda um dia da semana).
        var de1 = iso(Y, mAtual, 1), ate1 = iso(Y, mAtual, D);
        dY.forEach(function (f) { var a = dA.filter(function (z) { return z.chave === f.chave; })[0];
          var den1 = f.data >= de1 && f.data <= ate1, den0 = !!a && a.data >= de0 && a.data <= ate0;
          if (den1 !== den0) avisos.push({ nome: f.nome, so: den1 ? Y : Y - 1 }); });
      } else if (b0.v != null && b0.fonte !== 'parcial') {
        var w = pesos(), tot = 0, ate = 0;
        for (var k = 1; k <= n0; k++) tot += w[dsem(iso(Y - 1, mAtual, k))];
        for (var k2 = 1; k2 <= Math.min(D, n0); k2++) ate += w[dsem(iso(Y, mAtual, k2))];
        base = tot > 0 ? b0.v * ate / tot : null; tipo = 'estimado';
      }
      if (base != null) mtd = { m: mAtual, nome: MESES[mAtual - 1], D: D, v1: num(r1.total), v0: base, tipo: tipo,
        de0: tipo === 'real' ? de0 : null, ate0: tipo === 'real' ? ate0 : null, avisos: avisos,
        varPct: varPct(num(r1.total), base), total0: b0.v };
    }
    // Peso de cada dia da semana: média da loja nas últimas 12 semanas, sem datas especiais.
    function pesos() {
      var esp = {}; dY.concat(dA).forEach(function (f) { esp[f.data] = 1; });
      var s = [0, 0, 0, 0, 0, 0, 0], c = [0, 0, 0, 0, 0, 0, 0];
      for (var i = 1; i <= PERFIL_DIAS; i++) {
        var di = somaDias(o.hoje, -i), x = dias[di];
        if (!x || esp[di]) continue;
        s[dsem(di)] += num(x.total); c[dsem(di)]++;
      }
      if (c.some(function (n) { return n < 2; })) return [1, 1, 1, 1, 1, 1, 1];
      return s.map(function (v, i) { return v / c[i]; });
    }

    // Datas especiais deste mês e do próximo.
    var datas = datasDoSeletor(Y, mAtual, o.loja).map(function (f) {
      var v0 = f.ant ? diaVenda(f.ant) : { v: null, fonte: 'falta' };
      var vezes = null;
      if (f.ant && v0.v > 0) {
        var am = mesTotal(Number(f.ant.slice(0, 4)), Number(f.ant.slice(5, 7)));
        var medio = am.v > 0 && am.fonte !== 'parcial' ? am.v / diasMes(Number(f.ant.slice(0, 4)), Number(f.ant.slice(5, 7))) : null;
        if (medio) vezes = v0.v / medio;
      }
      var passou = f.data < o.hoje, v1 = passou ? diaVenda(f.data) : null;
      return { data: f.data, nome: f.nome, tipo: f.tipo, ant: f.ant, v0: v0.v, fonte0: v0.fonte, vezes: vezes,
        passou: passou, v1: v1 ? v1.v : null, nota: NOTA[f.chave] || '' };
    });

    var cor = null;
    if (mtd && mtd.varPct != null) cor = mtd.varPct < 0 ? 'red' : (pct != null && mtd.varPct < pct ? 'amber' : 'green');
    return { ano: Y, base: Y - 1, mAtual: mAtual, primeiro: primeiro, pct: pct, temBase: temBase, meses: meses, mtd: mtd, datas: datas, cor: cor };
  }

  function fmt(v) {
    if (v == null) return '—';
    var a = Math.abs(v);
    if (a >= 1e6) return 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi';
    if (a >= 1e4) return 'R$ ' + Math.round(v / 1e3).toLocaleString('pt-BR') + ' mil';
    return 'R$ ' + Math.round(v).toLocaleString('pt-BR');
  }
  function pctTxt(p) { return p == null ? '' : (p >= 0 ? '+' : '−') + Math.abs(p).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'; }
  function pctHtml(p) {
    if (p == null) return '';
    return '<span style="font-weight:800;color:' + (p >= 0 ? 'var(--txt-green,#15803d)' : 'var(--txt-red,#b91c1c)') + '">' + pctTxt(p) + '</span>';
  }
  function dm(i) { return i.slice(8, 10) + '/' + i.slice(5, 7); }

  // Quadradinho. null = não aparece (não há nem venda deste ano para mostrar).
  function tileInfo(R) {
    if (!R) return null;
    if (R.mtd && R.mtd.varPct != null)
      return { k: 'anual', rotulo: 'Ano × ano passado', valor: pctTxt(R.mtd.varPct), cor: R.cor,
        detalhe: MES3[R.mtd.m - 1] + ' até dia ' + R.mtd.D + (R.mtd.tipo === 'estimado' ? ' · estimado' : '') };
    var prox = R.datas.filter(function (f) { return !f.passou; })[0];
    if (!R.temBase) return { k: 'anual', rotulo: 'Ano × ano passado', valor: 'jan/' + String(R.ano + 1).slice(2),
      detalhe: prox ? DSEM[dsem(prox.data)] + ' ' + dm(prox.data) + ' · ' + prox.nome : 'começa em janeiro' };
    return { k: 'anual', rotulo: 'Ano × ano passado', valor: '—', detalhe: 'sem venda lançada no mês' };
  }

  function html(R, o) {
    o = o || {};
    var lin = 'border-top:1px solid var(--b1,rgba(0,0,0,.08))';
    var s = '<div class="rede-card anual-card" style="background:var(--s2);border:1px solid var(--b1);border-left:3px solid #0ea5e9;border-radius:18px;padding:14px 16px 10px;margin:0 14px 14px;box-shadow:0 1px 10px rgba(0,0,0,.05)">' +
      '<div style="font-size:12px;font-weight:800;color:var(--t1);margin-bottom:8px">📅 ' + R.ano + ' × ' + R.base + (o.lojaNome ? ' · ' + esc(o.lojaNome) : '') + '</div>';

    // 1. O mês em andamento.
    if (R.mtd) {
      var M = R.mtd;
      s += '<div class="anual-mtd" style="background:var(--fill-sutil);border-radius:12px;padding:10px 12px;margin-bottom:10px">' +
        '<div style="font-size:11px;color:var(--t2)">' + M.nome + ', dias 1 a ' + M.D + '</div>' +
        '<div style="font-size:22px;font-weight:900;margin:2px 0">' + pctHtml(M.varPct) + '</div>' +
        '<div style="font-size:11.5px;color:var(--t1);line-height:1.45">' + R.ano + ': <b>' + fmt(M.v1) + '</b> · ' + R.base + ': <b>' + fmt(M.v0) + '</b>' +
          (M.tipo === 'estimado' ? ' <span style="color:var(--t3)">(estimado)</span>' : '') + '</div>' +
        (M.tipo === 'real' ? '<div style="font-size:10px;color:var(--t3);margin-top:3px;line-height:1.4">' + R.base + ' com os mesmos dias da semana: ' + dm(M.de0) + ' a ' + dm(M.ate0) + '.</div>' : '') +
        (M.tipo === 'estimado' ? '<div style="font-size:10px;color:var(--t3);margin-top:3px;line-height:1.4">De ' + R.base + ' só existe o total do mês (' + fmt(M.total0) + '). O pedaço com os mesmos dias da semana foi estimado pelo peso de cada dia da semana desta loja.</div>' : '') +
        (M.avisos && M.avisos.length ? '<div class="anual-aviso" style="font-size:10px;color:var(--txt-amber,#b45309);margin-top:3px;line-height:1.4">⚠ ' + M.avisos.map(function (a) { return esc(a.nome) + ' só entra em ' + a.so; }).join('; ') + ' — o % deste pedaço fica ' + (M.avisos.every(function (a) { return a.so === R.ano; }) ? 'inflado' : (M.avisos.every(function (a) { return a.so === R.base; }) ? 'puxado para baixo' : 'distorcido')) + ' até virar o mês.</div>' : '') +
        (R.pct != null ? '<div style="font-size:11px;color:var(--t2);margin-top:4px">🎯 Meta de ' + R.ano + ': <b>' + pctTxt(R.pct) + '</b> sobre ' + R.base + (M.varPct != null ? (M.varPct >= R.pct ? ' · ✅ no ritmo' : ' · faltam ' + (R.pct - M.varPct).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' pontos') : '') + '</div>' : '') +
        '</div>';
    } else if (!R.temBase) {
      s += '<div class="anual-sem-base" style="font-size:11.5px;color:var(--t1);line-height:1.5;background:var(--fill-sutil);border-radius:12px;padding:10px 12px;margin-bottom:10px">A comparação começa em <b>janeiro de ' + (R.ano + 1) + '</b>. ' +
        R.ano + ' é o primeiro ano com a venda de todos os meses desta loja no sistema; os números abaixo são o que ' + (R.ano + 1) + ' vai ter que bater.</div>';
    }

    // 2. Datas especiais deste mês e do próximo.
    if (R.datas.length) {
      var ic = { nacional: '🏛️', comercial: '🛍️', estadual: '🗺️', municipal: '🏙️', local: '🏙️' };
      s += '<div style="font-size:10px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:var(--t3);margin:4px 0 4px">Datas especiais · prepare a equipe</div>';
      s += R.datas.map(function (f) {
        var antTxt = '';
        if (f.ant) {
          var quando = DSEM[dsem(f.ant)] + ' ' + dm(f.ant) + '/' + f.ant.slice(0, 4);
          if (f.fonte0 === 'fechada' || f.fonte0 === 'semvenda') antTxt = 'Em ' + quando + ' a loja não abriu.';
          else if (f.v0 != null) antTxt = 'Em ' + quando + ': <b>' + fmt(f.v0) + '</b>' + (f.vezes ? ' · ' + f.vezes.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '× um dia médio do mês' : '');
          else antTxt = '<span style="color:var(--t3)">Sem a venda de ' + quando + '.</span>';
        }
        var res = f.passou && f.v1 != null && f.v0 > 0 ? ' · ' + R.ano + ': <b>' + fmt(f.v1) + '</b> ' + pctHtml((f.v1 / f.v0 - 1) * 100) : '';
        return '<div class="anual-data" data-data="' + f.data + '" style="padding:6px 0;' + lin + ';opacity:' + (f.passou ? '.6' : '1') + '">' +
          '<div style="font-size:11.5px;font-weight:700;color:var(--t1)">' + (ic[f.tipo] || '📅') + ' ' + DSEM[dsem(f.data)] + ' ' + dm(f.data) + ' · ' + esc(f.nome) + '</div>' +
          (f.nota ? '<div style="font-size:10px;color:var(--t2)">' + esc(f.nota) + '</div>' : '') +
          (antTxt || res ? '<div style="font-size:10.5px;color:var(--t2);margin-top:1px">' + antTxt + res + '</div>' : '') + '</div>';
      }).join('');
    }

    // 3. Os 12 meses.
    s += '<div style="font-size:10px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:var(--t3);margin:12px 0 4px">Mês a mês</div>' +
      '<div style="display:grid;grid-template-columns:34px 1fr 1fr 58px;gap:2px 6px;font-size:11px;align-items:baseline">' +
      '<div></div><div style="font-size:9.5px;color:var(--t3);text-align:right">' + R.base + '</div><div style="font-size:9.5px;color:var(--t3);text-align:right">' + R.ano + '</div><div></div>';
    R.meses.forEach(function (x) {
      var v1 = x.v1 == null ? '' : fmt(x.v1) + (x.atual ? '…' : '');
      var v0 = fmt(x.v0) + (x.incompleto0 || x.fonte0 === 'parcial' ? ' ⚠' : '');
      var vp = x.atual && R.mtd ? pctHtml(R.mtd.varPct) : pctHtml(x.varPct);
      s += '<div class="anual-mes" data-m="' + x.m + '" style="font-weight:' + (x.atual ? '900' : '600') + ';color:var(--t1)">' + MES3[x.m - 1] + '</div>' +
        '<div style="text-align:right;color:var(--t2);font-variant-numeric:tabular-nums">' + v0 + '</div>' +
        '<div style="text-align:right;color:var(--t1);font-variant-numeric:tabular-nums;font-weight:' + (x.atual ? '800' : '600') + '">' + v1 + '</div>' +
        '<div style="text-align:right">' + vp + '</div>';
      if (x.movidas.length) s += '<div class="anual-movida" style="grid-column:2 / 5;font-size:9.5px;color:var(--txt-amber,#b45309);margin-bottom:2px">↔ ' +
        x.movidas.map(function (v) { return esc(v.nome) + (v.entrou ? ' caiu neste mês (em ' + R.base + ' foi em ' + MES3[v.outro - 1] + ')' : ' saiu deste mês (em ' + R.ano + ' é em ' + MES3[v.outro - 1] + ')'); }).join('; ') + '</div>';
    });
    s += '</div>';
    var temAviso = R.meses.some(function (x) { return x.incompleto0 || x.fonte0 === 'parcial'; });
    s += '<div style="font-size:9.5px;color:var(--t4);margin-top:8px;line-height:1.4">Venda = salão + delivery do Check-list; antes do Check-list, o total que a loja lançou. ' +
      (temAviso ? '⚠ = mês do ano passado com dias faltando. ' : '') + 'Mês fechado compara o mês inteiro; o mês em andamento (…) compara os mesmos dias da semana.</div></div>';
    return s;
  }

  window.gnAnoAno = { calcular: calcular, datasNecessarias: datasNecessarias, tileInfo: tileInfo, html: html, _fmt: fmt, PERFIL_DIAS: PERFIL_DIAS };
})();
