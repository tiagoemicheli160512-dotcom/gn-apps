/* ☀️ Painel › Equipe › Domingos: quem trabalha o domingo que era de folga, em todas as lojas (27/12/2026).
   Pedido do dono, depois do aviso do domingo: ver numa lista só quem ficou sem a folga, o motivo e quantos
   ficaram sem informar, para o RH conferir o que pode ter que ser pago em dobro.

   QUEM entra sai da ESCALA (_dashComissoesAll, que o Painel já baixa): mulher no 2º domingo trabalhado em
   seguida ou mais, homem no 4º ou mais. Não sai da auditoria: assim aparece também quem ninguém marcou.
   O MOTIVO sai da auditoria do Check-list (DOMINGO_SEM_FOLGA e TROCA_DOMINGO_AUTORIZADA, última de cada
   pessoa naquele domingo). Sem nenhuma das duas = "Sem registro" (a escala já veio assim ou é de antes).
   Só conta domingo TRABALHADO: falta, atestado, férias e folga quebram a sequência. Horista e Maglia fora.
   Loja sem a escala da semana salva aparece como tal, nunca como zero. Só leitura.
   Teste: tests/e2e/e2e_painel_domingos.js. */
(function () {
  'use strict';
  var DOM = 6, TRAB = ['PRESENTE', 'JOVEM APRENDIZ', 'MEIO TURNO'], VALE = 60000;
  var ACOES = ['DOMINGO_SEM_FOLGA', 'TROCA_DOMINGO_AUTORIZADA'];
  var S = { off: 0, aberta: null, reg: {}, lendo: null };
  function esc(s) { return window.escapeHtml(String(s === null || s === undefined ? '' : s)); }
  function norm(s) { return String(s || '').trim().replace(/\s+/g, ' ').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function dm(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }
  function isoDe(d) { return d.y + '-' + ('0' + d.m).slice(-2) + '-' + ('0' + d.d).slice(-2); }

  // ── A conta (pura) ──
  function vivos(all, i) { var w = (all || {})[String(i)]; return w && Array.isArray(w.funcs) ? w.funcs.filter(function (f) { return f && f.nome && String(f.nome).trim() && !f.arquivado; }) : []; }
  function trabalhou(f) { return !!f && Array.isArray(f.dias) && TRAB.indexOf(f.dias[DOM] || 'PRESENTE') >= 0; }
  // {semEscala, semSexo, pessoas:[{nome, setor, sexo, seguidos, piso}]}. piso = a escala acabou antes da sequência.
  function daLoja(all, idx) {
    var hoje = vivos(all, idx); if (!hoje.length) return { semEscala: true, semSexo: 0, pessoas: [] };
    var out = [], semSexo = 0;
    hoje.forEach(function (f) {
      if (/horista/i.test(f.tipo || '') || !trabalhou(f)) return;
      var sexo = String(f.sexo || '').toUpperCase(); if (sexo !== 'F' && sexo !== 'M') { semSexo++; return; }
      var n = 1, piso = false;
      for (var i = idx - 1; i >= 0; i--) {
        var a = vivos(all, i).filter(function (g) { return window.gnFolgas.mesmaPessoa(g, f); });
        if (a.length !== 1) { piso = !vivos(all, i).length; break; }
        if (!trabalhou(a[0])) break;
        n++;
      }
      if (window.gnFolgas.acimaDoLimite(sexo, n)) out.push({ nome: String(f.nome).trim().replace(/\s+/g, ' '), antes: f._nomesAnteriores || [], setor: f.setor || '', sexo: sexo, seguidos: n, piso: piso });
    });
    out.sort(function (a, b) { return b.seguidos - a.seguidos || (a.nome < b.nome ? -1 : 1); });
    return { semEscala: false, semSexo: semSexo, pessoas: out };
  }
  // O registro mais novo de cada pessoa. `regs` vem do mais novo pro mais velho; null = não deu para ler.
  function motivoDe(p, regs) {
    if (!regs) return { tipo: 'erro', txt: 'Motivo não carregado' };
    var nomes = [p.nome].concat(p.antes).map(norm);
    var r = regs.filter(function (x) { return x.detalhes && nomes.indexOf(norm(x.detalhes.nome)) >= 0; })[0];
    if (!r) return { tipo: 'sem', txt: 'Sem registro' };
    var d = r.detalhes;
    if (r.acao === 'TROCA_DOMINGO_AUTORIZADA') return { tipo: 'aut', txt: d.motivo || '', det: d.detalhe || '', quem: r.usuario, lugar: d.lugar || '' };
    return d.motivo && d.motivo !== 'Não informado' ? { tipo: 'mot', txt: d.motivo, quem: r.usuario } : { tipo: 'nao', txt: 'Não informado', quem: r.usuario };
  }
  function montar(rows, lojas, idx, regs, fechada) {
    var tot = { n: 0, mulheres: 0, aut: 0, mot: 0, nao: 0, sem: 0, erro: 0, semSexo: 0 };
    var ls = lojas.map(function (l) {
      var linha = rows.filter(function (r) { return r.loja === l.comKey; })[0];
      if (fechada && fechada(l)) return { l: l, fechada: true, semEscala: false, semSexo: 0, pessoas: [] };
      var d = daLoja(linha && linha.all_data, idx), meus = regs && regs.filter(function (r) { return r.loja === l.chkKey; });
      d.l = l; d.pessoas.forEach(function (p) { p.m = motivoDe(p, regs ? meus : null); tot.n++; tot[p.m.tipo]++; if (p.sexo === 'F') tot.mulheres++; });
      tot.semSexo += d.semSexo;
      return d;
    });
    ls.sort(function (a, b) { return b.pessoas.length - a.pessoas.length || (a.l.display < b.l.display ? -1 : 1); });
    return { lojas: ls, tot: tot };
  }

  // ── A tela ──
  function idxHoje() { var h = _dashIsoLocal(new Date()); return COMISSOES_CAL.findIndex(function (s) { return isoDe(s.days[0]) <= h && h <= isoDe(s.days[6]); }); }
  function semana() { var i = idxHoje() + S.off; return COMISSOES_CAL[i] ? { idx: i, iso: isoDe(COMISSOES_CAL[i].days[DOM]) } : null; }
  function buscar(iso) {
    if (S.lendo === iso) return;
    S.lendo = iso;
    window.gnFetchJson(SB_URL + '/rest/v1/gn_chk_auditoria?acao=in.(' + ACOES.join(',') + ')&' + encodeURIComponent('detalhes->>domingo') + '=eq.' + iso + '&select=loja,usuario,acao,detalhes,criado_em&order=criado_em.desc&limit=1000',
      { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, 'domingos:motivos', null).catch(function () { return null; }).then(function (r) {
      S.reg[iso] = { em: Date.now(), rows: Array.isArray(r) ? r : null };
      if (S.lendo === iso) S.lendo = null;
      if (_dashTab === 'domingos') renderDashboard();
    });
  }
  function atual() {
    var s = semana(); if (!s) return null;
    var c = S.reg[s.iso]; if (!c || Date.now() - c.em > VALE) buscar(s.iso);
    var lojas = LOJAS_LISTA.map(function (k) { return GN_LOJAS.filter(function (l) { return l.userKey === k; })[0]; }).filter(function (l) { return l && l.userKey !== 'MAGLIA' && !l.inativa; });
    var d = montar(_dashComissoesAll, lojas, s.idx, c ? c.rows : null, function (l) { return !!(window.gnLojaFechada && window.gnLojaFechada(s.iso, l.userKey)); });
    d.s = s; d.lendo = !c; d.falhou = !!c && !c.rows; d.previsto = s.iso > _dashIsoLocal(new Date());
    return d;
  }
  var COR = { aut: 'var(--txt-green)', mot: 'var(--t2)', nao: 'var(--txt-red)', sem: 'var(--txt-amber)', erro: 'var(--t3)' };
  function seg(p) { return (p.piso ? 'pelo menos ' : '') + p.seguidos + ' domingos seguidos'; }
  function motTxt(m) {
    return m.tipo === 'aut' ? 'Autorizado por ' + m.quem + ': ' + m.txt + (m.det ? ' (' + m.det + ')' : '') + (m.lugar ? '. Folga no lugar: ' + m.lugar : '')
      : m.tipo === 'mot' ? m.txt + ' (respondeu ' + m.quem + ')' : m.tipo === 'nao' ? 'Não informado (' + m.quem + ' não respondeu)' : m.txt;
  }
  function painel() {
    if (!_dashComissoesAll || !window.gnFolgas) return _skelPanel(4);
    var d = atual(); if (!d) return '';
    var t = d.tot, b = 'min-height:44px;border:1px solid var(--b2);border-radius:10px;background:var(--fill-sutil);color:var(--t1);font-weight:800;font-family:inherit;cursor:pointer;';
    var h = '<div class="dom-nav" style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><button type="button" aria-label="Domingo anterior" onclick="gnDomingos.andar(-1)" style="' + b + 'width:48px;font-size:18px"' + (S.off <= -8 ? ' disabled' : '') + '>‹</button>' +
      '<div style="flex:1;text-align:center"><div style="font-size:15px;font-weight:800;color:var(--t1)">Domingo ' + dm(d.s.iso) + '</div><div style="font-size:11px;color:var(--t3)">' + (d.previsto ? 'Previsto na escala, ainda dá para mudar' : 'Pela escala da loja') + '</div></div>' +
      '<button type="button" aria-label="Próximo domingo" onclick="gnDomingos.andar(1)" style="' + b + 'width:48px;font-size:18px"' + (S.off >= 4 ? ' disabled' : '') + '>›</button></div>';
    var k = function (rot, v, sub, cor) { return '<div class="kpi-tile" style="border-left-color:' + (v ? cor : 'var(--t3)') + ';min-width:0"><div class="kpi-tile-lbl">' + rot + '</div><div class="kpi-tile-val" style="color:' + (v ? cor : 'var(--t1)') + '">' + v + '</div><div class="kpi-tile-sub">' + sub + '</div></div>'; };
    var espera = d.lendo || d.falhou;
    h += '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px">' +
      k('Sem a folga', t.n, t.mulheres + (t.mulheres === 1 ? ' mulher' : ' mulheres') + ' e ' + (t.n - t.mulheres) + (t.n - t.mulheres === 1 ? ' homem' : ' homens'), 'var(--txt-red)') +
      k('Com motivo', espera ? '…' : t.aut + t.mot, t.aut + ' com senha', 'var(--txt-green)') + k('Não informado', espera ? '…' : t.nao, 'viu o aviso e não respondeu', 'var(--txt-red)') + k('Sem registro', espera ? '…' : t.sem, 'ninguém marcou motivo', 'var(--txt-amber)') + '</div>';
    if (d.falhou) h += '<div style="font-size:12px;font-weight:700;color:var(--txt-red);margin-bottom:10px">Não deu para ler os motivos agora. <button type="button" onclick="gnDomingos.denovo()" style="' + b + 'padding:0 12px">Tentar de novo</button></div>';
    h += '<button type="button" onclick="gnDomingos.wpp()"' + (espera ? ' disabled' : '') + ' style="' + b + 'width:100%;margin-bottom:10px;font-size:13px' + (espera ? ';opacity:.5' : '') + '">📲 Mandar no WhatsApp</button>';
    d.lojas.forEach(function (x) {
      var on = S.aberta === x.l.userKey, n = x.pessoas.length, f = x.pessoas.filter(function (p) { return p.m.tipo === 'nao' || p.m.tipo === 'sem'; }).length;
      var sub = x.fechada ? 'Loja fechada neste domingo' : x.semEscala ? 'Sem a escala desta semana salva' : !n ? 'Ninguém acima do limite' : d.falhou ? 'Motivos não carregados' : d.lendo ? 'Lendo os motivos' : f ? f + ' sem motivo' : 'Todos com motivo';
      if (x.semSexo) sub += ' · ' + x.semSexo + ' sem homem ou mulher no cadastro';
      var det = !on ? '' : '<div class="dom-det" style="margin-top:8px;border-top:1px solid var(--b1)">' + (n ? x.pessoas.map(function (p) {
        return '<div class="dom-pes" style="padding:8px 0;border-bottom:1px solid var(--b1)"><div style="font-size:13px;font-weight:800;color:var(--t1);overflow-wrap:anywhere">' + esc(p.nome) + '<span style="font-weight:500;color:var(--t3)"> · ' + esc(p.setor || 'sem setor') + '</span></div>' +
          '<div style="font-size:12px;color:var(--t2)">' + seg(p) + (p.sexo === 'F' ? ' · conferir pagamento em dobro' : '') + '</div><div style="font-size:12px;font-weight:700;color:' + COR[p.m.tipo] + ';overflow-wrap:anywhere">' + esc(motTxt(p.m)) + '</div></div>';
      }).join('') : '<div style="font-size:12px;color:var(--t3);padding-top:8px">' + esc(sub) + '.</div>') + '</div>';
      h += '<div class="dom-loja" data-loja="' + esc(x.l.userKey) + '" onclick="_domToggle(\'' + esc(x.l.userKey) + '\')" style="cursor:pointer;background:var(--s2);border:1px solid var(--b1);border-left:3px solid ' + (x.semEscala ? 'var(--t3)' : n ? (f ? 'var(--txt-red)' : 'var(--txt-amber)') : 'var(--txt-green)') + ';border-radius:12px;padding:10px 14px;margin-bottom:6px">' +
        '<div style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:800;color:var(--t1)">' + esc(x.l.display) + '</div><div class="dom-sub" style="font-size:11px;color:var(--t3)">' + esc(sub) + '</div></div>' +
        '<span class="dom-n" style="font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;color:' + (n ? 'var(--txt-red)' : 'var(--t4)') + '">' + (x.semEscala || x.fechada ? '–' : n) + '</span><span style="color:var(--t4)">' + (on ? '▾' : '›') + '</span></div>' + det + '</div>';
    });
    return h + '<div style="font-size:11px;color:var(--t3);line-height:1.5;margin:10px 2px">Mulher entra a partir do 2º domingo trabalhado em seguida e homem a partir do 4º. "Sem registro" é a escala que já veio assim ou mudança feita antes de 27/12, quando o app começou a perguntar. O domingo a mais da mulher pode ter que ser pago em dobro (CLT, art. 386): confirme com o RH.</div>';
  }
  function texto(d) {
    var t = d.tot, L = ['☀️ *Domingo ' + dm(d.s.iso) + (d.previsto ? ' (previsto)' : '') + '*', t.n + (t.n === 1 ? ' pessoa' : ' pessoas') + ' sem a folga do domingo: ' + (t.aut + t.mot) + ' com motivo, ' + t.nao + ' não informado, ' + t.sem + ' sem registro.'];
    d.lojas.forEach(function (x) {
      if (x.pessoas.length) { L.push('', '*' + x.l.display + '* (' + x.pessoas.length + ')'); x.pessoas.forEach(function (p) { L.push('• ' + p.nome + ': ' + seg(p) + '. ' + motTxt(p.m)); }); }
    });
    var se = d.lojas.filter(function (x) { return x.semEscala; }).map(function (x) { return x.l.display; });
    if (se.length) L.push('', 'Sem a escala da semana salva: ' + se.join(', ') + '.');
    if (t.semSexo) L.push('', t.semSexo + ' sem homem ou mulher no cadastro ficaram fora da conta.');
    if (t.mulheres) L.push('', 'Mulheres da lista: conferir com o RH o pagamento em dobro.');
    return L.join('\n');
  }
  window._domToggle = function (k) { S.aberta = S.aberta === k ? null : k; renderDashboard(); };
  window.gnDomingos = {
    painel: painel, montar: montar, daLoja: daLoja, texto: texto, atual: atual, estado: S,
    andar: function (n) { S.off = Math.max(-8, Math.min(4, S.off + n)); S.aberta = null; renderDashboard(); },
    denovo: function () { S.reg = {}; renderDashboard(); },
    wpp: function () { var d = atual(); if (d && !d.lendo && !d.falhou) window.open('https://wa.me/?text=' + encodeURIComponent(texto(d)), '_blank'); }
  };
})();
