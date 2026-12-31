/* ── Check-list › Escala no celular: dia, semana e mês sem cortar nada (31/12/2026) ─────────────
   Pedido do Tiago: sábado e domingo ficavam para fora da tela. Prévia aprovada.
     • Dia: quem trabalha, por função, em ordem de chegada; os 7 dias com quantas pessoas em cada um.
     • Semana: os 7 dias de cada pessoa na largura da tela.   • Mês: o calendário de uma pessoa por vez.
     • ‹ › olha outra semana SEM mudar a semana aberta no Check-list.
   SÓ MOSTRA: nada daqui grava. A folga e o horário continuam se mudando em Equipe. Os botões Diária, Semanal, Mensal,
   o Relatório e os Salários por setor são os de sempre. gn_ck_escala = 'antigo' (padrão das suítes)
   fica como antes. No computador com a central 2027: a semana e o mês de todos numa tabela, e o dia ao lado (gn-chk-pc.js). Teste: tests/e2e/e2e_chk_escala_celular.js. */
(function () {
  'use strict';
  var vista = null, aberta = null, quem = '', comecou = false, ped = 0, salarios = false;
  function id(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function ligado() { try { return localStorage.getItem('gn_ck_escala') !== 'antigo' && (window.matchMedia('(max-width: 767px)').matches || pc()); } catch (e) { return false; } }
  function pc() { return !!(window._chkPc && window._chkPc.on()) && localStorage.getItem('gn_ck_escala') !== 'antigo'; }
  var sel = null;   // computador: o dia mostrado ao lado, { k: semana, d: dia }
  function trab(s) { return ESCALA_PRESENTE_SET.has(s); }
  function st(f, d) { return (f.dias || [])[d] || 'PRESENTE'; }
  function hora(h) { return String(h || ''); }   // inteira: "00:00" encurtado virava "0" e parecia cortado (Tiago, 31/12/2026)
  function doDia(f, d) { var h = (f.horario_dias || [])[d] || {}; return h.entrada && h.saida ? h : null; }
  function nomeSt(s) { return s === 'BANCO DE HORAS' ? 'Banco de horas' : s === 'NÃO TRABALHADO' ? 'Não trabalhado' : s.charAt(0) + s.slice(1).toLowerCase(); }
  function classe(s) { return trab(s) ? 'p' : /^(FALTA|ATESTADO|SUSPENSÃO)$/.test(s) ? 'x' : 'f'; }
  function dois(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.y + '-' + dois(d.m) + '-' + dois(d.d); }
  function fechada(d) { try { return !!(window.gnLojaFechada && window.gnLojaFechada(iso(d), LOJA)); } catch (e) { return false; } }
  function hojeIdx() { return comissoesSemIdx(hojeLocal()); }
  function periodo(w) { return String(w.header).replace(/\s*[—–]\s*/, ' a '); }

  // A semana em vista. A aberta no Check-list vem da tela; outra, da leitura da Escala, sem trocar a data do app.
  async function semana(k) {
    if (k === comissoesWeekIdx) return { funcs: comissoesWD.funcs, salva: true };
    if (!escalaAllData) escalaAllData = await fetchComissoesAllData(comissoesLojaKey());
    var aviso = window._comissoesFeriasCorrigidas, wd = getComissoesWD(escalaAllData, k);
    window._comissoesFeriasCorrigidas = aviso;   // só olhou: não é hora de avisar "férias encerradas"
    return { funcs: wd.funcs, salva: !!escalaAllData[String(k)] };
  }
  function porFuncao(funcs) {
    var g = {}; funcs.forEach(function (f) { var s = String(f.setor || '').trim() || 'Sem função'; (g[s] = g[s] || []).push(f); });
    var ord = COMISSOES_SETORES.filter(function (s) { return g[s]; });
    return ord.concat(Object.keys(g).filter(function (s) { return ord.indexOf(s) < 0; })).map(function (s) { return [s, g[s]]; });
  }
  function nav(texto, nota) {
    return '<div class="es-nav"><button type="button" data-es="-1" aria-label="Anterior">‹</button><b>' + esc(texto) + '</b><button type="button" data-es="1" aria-label="Próxima">›</button></div>' +
      (nota ? '<div class="es-nota">' + nota + '</div>' : '');
  }
  function linhas(l) { return '<div class="es-lista">' + l.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>'; }

  function dia(w, funcs) {
    if (escalaDiaIdx == null) { var h = hojeLocal(); escalaDiaIdx = Math.max(0, w.days.findIndex(function (d) { return iso(d) === h; })); }
    var d = escalaDiaIdx, conta = function (d) { return funcs.filter(function (f) { return trab(st(f, d)); }).length; };
    var html = '<div class="es-dias">' + w.days.map(function (x, i) {
      return '<button type="button" data-dia="' + i + '" aria-pressed="' + (i === d) + '"' + (iso(x) === hojeLocal() ? ' class="hj"' : '') + '>' + x.nome.slice(0, 3) + '<b>' + dois(x.d) + '</b><span>' + (fechada(x) ? '<span title="Loja fechada">🚫</span>' : conta(i) + ' 👤') + '</span></button>';
    }).join('') + '</div>';
    return html + doDiaTodo(w, funcs, d);
  }
  function doDiaTodo(w, funcs, d) {
    var html = '';
    if (fechada(w.days[d])) html += '<div class="es-nota forte">Loja fechada neste dia.</div>';
    porFuncao(funcs).forEach(function (g) {
      var t = g[1].filter(function (f) { return trab(st(f, d)); }).sort(function (a, b) {
        return String((doDia(a, d) || {}).entrada || '99').localeCompare(String((doDia(b, d) || {}).entrada || '99')) || gnCmpNome(a.nome, b.nome);
      });
      html += '<div class="es-g"><span>' + esc(g[0]) + '</span><span>' + t.length + ' de ' + g[1].length + '</span></div>' + (t.length ? linhas(t.map(function (f) {
        var h = doDia(f, d), s = st(f, d);
        // Sem o horário do dia sobra o do contrato, e a tela diz que é o do contrato (banco de horas).
        return [String(f.nome).trim(), (s === 'MEIO TURNO' ? 'meio turno ' : '') + (h ? hora(h.entrada) + '–' + hora(h.saida) : f.horario ? 'contrato ' + f.horario : 'sem horário')];
      })) : '<div class="es-lista"><div class="' + (g[1].length > 1 ? 'ruim' : '') + '"><b>Ninguém neste dia</b></div></div>');
    });
    var fora = funcs.filter(function (f) { return !trab(st(f, d)); }).sort(function (a, b) { return st(a, d).localeCompare(st(b, d)) || gnCmpNome(a.nome, b.nome); });
    if (fora.length) html += '<div class="es-g"><span>Não trabalham neste dia</span><span>' + fora.length + '</span></div>' + linhas(fora.map(function (f) { return [String(f.nome).trim(), nomeSt(st(f, d))]; }));
    return html;
  }
  function semanal(w, funcs) {
    var h0 = hojeLocal();
    return '<div class="es-cab">' + w.days.map(function (d) { return '<span' + (iso(d) === h0 ? ' class="hj"' : '') + '>' + d.nome.slice(0, 3) + '<br>' + dois(d.d) + '</span>'; }).join('') + '</div>' +
      porFuncao(funcs).map(function (g) {
        return '<div class="es-g"><span>' + esc(g[0]) + '</span><span>' + g[1].length + '</span></div>' + g[1].slice().sort(function (a, b) { return gnCmpNome(a.nome, b.nome); }).map(function (f) {
          var hs = _calcHorasSemanais(f);
          return '<div class="es-p"><div><b>' + esc(String(f.nome).trim()) + '</b><span>' + (hs ? esc(hs) : '') + '</span></div><div class="es-7">' + w.days.map(function (x, d) {
            var s = st(f, d), h = doDia(f, d);
            return '<i class="' + classe(s) + '" title="' + esc(nomeSt(s)) + '">' + (trab(s) ? (h ? hora(h.entrada) + '<br>' + hora(h.saida) : '✓') : s === 'FALTA' ? '✕' : COMISSOES_STATUS_ABREV[s] || esc(s.slice(0, 2))) + '</i>';
          }).join('') + '</div></div>';
        }).join('');
      }).join('') + '<div class="es-nota">FG folga · ✕ falta · AT atestado · FE férias · BH banco de horas</div>';
  }
  // ── Computador ──
  function semanaPc(w, funcs, k) {
    var h0 = hojeLocal(), d0 = w.days.findIndex(function (d) { return iso(d) === h0; }), P = window._chkPc;
    return '<div class="p3-t">' + P.dias(w.days, d0, function (x, i) { return { sel: sel && sel.k === k && sel.d === i, n: fechada(x) ? '🚫' : funcs.filter(function (f) { return trab(st(f, i)); }).length, k: k }; }) +
      porFuncao(funcs).map(function (g) {
        return '<div class="p3-g"><span>' + esc(g[0]) + '</span><span>' + g[1].length + '</span></div>' + g[1].slice().sort(function (a, b) { return gnCmpNome(a.nome, b.nome); }).map(function (f) {
          var abre = k === comissoesWeekIdx, hs = _calcHorasSemanais(f), t = abre ? 'button' : 'div';
          return '<' + t + (abre ? ' type="button" data-ficha="' + comissoesWD.funcs.indexOf(f) + '" title="Abrir a ficha em Equipe"' : '') + ' class="p3-r"><span class="p3-n"><b>' + esc(String(f.nome).trim()) + '</b></span>' + P.semana(f, d0) + '<span class="p3-h">' + esc(hs || '') + '</span></' + t + '>';
        }).join('');
      }).join('') + '</div><div class="es-nota" style="margin-top:10px">FG folga · ✕ falta · AT atestado · FE férias · BH banco de horas. Folga e horário se mudam em Equipe.</div>';
  }
  function mesPc(m) {
    if (!m.nomes.length) return '<div class="es-nota">Sem funcionários no mês.</div>';
    var h0 = hojeLocal(), L = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], est = '--n:' + m.dias.length;
    return '<div class="p3-t p3-mes" style="' + est + '"><div class="p3-r p3-cab"><span class="p3-n">Pessoa</span>' + m.dias.map(function (d) {
      return '<button type="button" data-dk="' + d.k + '" data-dd="' + d.i + '" aria-pressed="' + !!(sel && sel.k === d.k && sel.d === d.i) + '"' + (iso(d) === h0 ? ' class="hj"' : '') + ' title="' + dois(d.d) + '/' + dois(d.m) + (fechada(d) ? ', loja fechada' : '') + '">' + L[new Date(d.y, d.m - 1, d.d, 12).getDay()] + '<b>' + d.d + '</b></button>';
    }).join('') + '</div>' + m.nomes.map(function (n) {
      var p = m.pessoas[n];
      return '<div class="p3-r"><span class="p3-n"><b>' + esc(p.nome) + '</b></span>' + m.dias.map(function (d) {
        var s = p.d[d.d]; return '<i class="' + (s ? classe(s) : '') + (iso(d) === h0 ? ' hj' : '') + '" title="' + esc(p.nome + ', ' + dois(d.d) + '/' + dois(d.m) + ': ' + (s ? nomeSt(s) : 'sem escala')) + '">' + (!s ? '–' : s === 'PRESENTE' ? '✓' : s === 'FALTA' ? '✕' : COMISSOES_STATUS_ABREV[s] || esc(s.slice(0, 2))) + '</i>';
      }).join('') + '</div>';
    }).join('') + '</div><div class="es-nota" style="margin-top:10px">✓ trabalha · FG folga · ✕ falta · AT atestado · FE férias · BH banco de horas</div>';
  }
  async function ladoPc(n) {
    var el = id('es-lado'); if (!el) { el = document.createElement('aside'); el.id = 'es-lado'; el.setAttribute('aria-label', 'Quem trabalha no dia'); document.body.appendChild(el); }
    if (!sel) { el.innerHTML = ''; return; }
    var w = COMISSOES_CAL[sel.k], d = w.days[sel.d], fs = _escalaFuncsAtivos((await semana(sel.k)).funcs); if (n !== ped) return;
    var t = fs.filter(function (f) { return trab(st(f, sel.d)); }).length, y = el.scrollTop;
    el.innerHTML = '<h3>' + esc(d.nome) + ', ' + dois(d.d) + '/' + dois(d.m) + (iso(d) === hojeLocal() ? ' · hoje' : '') + '</h3><p class="es-nota">' + t + (t === 1 ? ' trabalha, ' : ' trabalham, ') + (fs.length - t) + ' não</p>' + doDiaTodo(w, fs, sel.d);
    el.scrollTop = y;
  }
  async function dadosMes(w) {
    var dias = [], pessoas = {}, dono = {};   // dono: cada nome já visto → a pessoa
    for (var k = 0; k < COMISSOES_CAL.length; k++) {
      var s = COMISSOES_CAL[k]; if (!s.days.some(function (d) { return d.m === w.month && d.y === w.ano; })) continue;
      var wd = await semana(k);
      var fs = _escalaFuncsAtivos(wd.funcs), usados = {}, atuais = {}, antigos = {};
      var ant = function (f) { return (f._nomesAnteriores || []).map(function (a) { return String(a).trim(); }); };
      fs.forEach(function (f) { atuais[String(f.nome).trim()] = 1; ant(f).forEach(function (a) { antigos[a] = (antigos[a] || 0) + 1; }); });
      // Quem mudou de nome no meio do mês é uma pessoa só. Nome antigo que é de outra pessoa, ou de duas, não junta.
      fs.forEach(function (f) {
        var nome = String(f.nome).trim(), meus = [nome].concat(ant(f).filter(function (a) { return a !== nome && !atuais[a] && antigos[a] === 1; }));
        var n = meus.map(function (x) { return dono[x]; }).find(function (x) { return x && !usados[x]; }) || (pessoas[nome] ? nome + ' ·' : nome);
        usados[n] = 1; meus.forEach(function (x) { if (!dono[x]) dono[x] = n; });
        var p = pessoas[n] = pessoas[n] || { setor: '', horario: '', d: {} }; p.nome = nome;
        p.setor = p.setor || f.setor || ''; p.horario = p.horario || f.horario || '';
        s.days.forEach(function (d, i) { if (d.m === w.month && d.y === w.ano) p.d[d.d] = st(f, i); });
      });
      s.days.forEach(function (d) { if (d.m === w.month && d.y === w.ano) dias.push(Object.assign({ k: k, i: s.days.indexOf(d) }, d)); });
    }
    var nomes = Object.keys(pessoas).sort(function (a, b) { return gnCmpNome(pessoas[a].nome, pessoas[b].nome); });
    return { dias: dias, pessoas: pessoas, dono: dono, nomes: nomes };
  }
  async function mensal(w) {
    var m = await dadosMes(w), dias = m.dias, pessoas = m.pessoas, dono = m.dono, nomes = m.nomes; if (!nomes.length) return '<div class="es-nota">Sem funcionários no mês.</div>';
    if (!pessoas[quem]) quem = dono[quem] || nomes[0];
    var p = pessoas[quem], antes = dias[0].idxSem != null ? dias[0].idxSem : (new Date(dias[0].y, dias[0].m - 1, dias[0].d, 12).getDay() + 6) % 7;
    var t = dias.filter(function (d) { return trab(p.d[d.d] || ''); }).length, conta = {};
    dias.forEach(function (d) { var x = p.d[d.d]; if (x && !trab(x)) conta[x] = (conta[x] || 0) + 1; });
    var hd = _parseHorasHorario(p.horario), h0 = hojeLocal();
    return '<label class="es-quem">Pessoa<select id="es-quem">' + nomes.map(function (n) { return '<option value="' + esc(n) + '"' + (n === quem ? ' selected' : '') + '>' + esc(pessoas[n].nome) + '</option>'; }).join('') + '</select></label>' +
      '<div class="es-p"><div class="es-7 sem">' + ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + Array(antes).fill('<span></span>').join('') +
      dias.map(function (d) { var s = p.d[d.d]; return '<i class="' + (s ? classe(s) : '') + (iso(d) === h0 ? ' hj' : '') + '" title="' + esc(s ? nomeSt(s) : 'sem escala') + '">' + d.d + '<br>' + (!s ? '—' : s === 'PRESENTE' ? '✓' : s === 'FALTA' ? '✕' : COMISSOES_STATUS_ABREV[s] || esc(s.slice(0, 2))) + '</i>'; }).join('') + '</div></div>' +
      '<div class="es-nota forte">' + t + (t === 1 ? ' dia' : ' dias') + ' de trabalho' + Object.keys(conta).map(function (s) { return ' · ' + conta[s] + ' ' + esc(nomeSt(s).toLowerCase() + (conta[s] > 1 && /^(FOLGA|FALTA|ATESTADO)$/.test(s) ? 's' : '')); }).join('') + (hd ? '<br>Cerca de ' + String(Math.round(hd * t)).replace('.', ',') + 'h pelo horário do contrato' : '') + '</div>';
  }

  async function desenhar() {
    var c = id('escala-container'); if (!c) return;
    if (!comissoesWD || comissoesWeekIdx == null) { c.innerHTML = '<div class="es-nota">Selecione uma semana para ver a escala.</div>'; return; }
    if (aberta !== LOJA + '|' + comissoesWeekIdx) { aberta = LOJA + '|' + comissoesWeekIdx; vista = comissoesWeekIdx; escalaDiaIdx = null; sel = null; }
    if (pc() && !sel) { var hj = COMISSOES_CAL[vista].days.findIndex(function (d) { return iso(d) === hojeLocal(); }); sel = { k: vista, d: Math.max(0, hj) }; }
    ['diaria', 'semanal', 'mensal'].forEach(function (m) { if (m !== escalaModo) id('escala-modo-' + m).style.color = 'var(--t1)'; });
    var n = ++ped, w = COMISSOES_CAL[vista], fora = vista !== comissoesWeekIdx, html, rot;
    try {
      if ((escalaModo === 'mensal' || fora) && !escalaAllData) c.innerHTML = '<div class="es-nota">Carregando…</div>';
      if (escalaModo === 'mensal') { rot = w.mesNome + ' de ' + w.ano; html = nav(rot) + (pc() ? mesPc(await dadosMes(w)) : await mensal(w)); }
      else {
        var s = await semana(vista), funcs = _escalaFuncsAtivos(s.funcs), h = hojeIdx();
        rot = periodo(w) + (vista === h ? ' · esta semana' : vista === h + 1 ? ' · a próxima' : vista === h - 1 ? ' · a passada' : '');
        html = nav(rot, (s.salva ? '' : 'Esta semana ainda não foi aberta: é a previsão pela escala de agora. ') + (fora ? '<button type="button" data-es="0">Voltar para ' + esc(periodo(COMISSOES_CAL[comissoesWeekIdx])) + '</button> O relatório é sempre o dessa semana.' : '')) +
          (funcs.length ? (pc() ? semanaPc(w, funcs, vista) : escalaModo === 'diaria' ? dia(w, funcs) : semanal(w, funcs)) : '<div class="es-nota">Nenhum funcionário cadastrado.</div>');
      }
    } catch (e) {
      if (window.gnLogError) window.gnLogError('chk-escala', e);
      html = nav(periodo(w)) + '<div class="es-nota forte">Não deu para ler a escala agora. Confira a internet e toque de novo.</div>';
    }
    if (n !== ped || !ligado()) return;
    c.innerHTML = html;
    if (pc()) try { await ladoPc(n); } catch (e) { if (window.gnLogError) window.gnLogError('chk-escala-lado', e); }
  }
  function andar(n) {
    if (!n) vista = comissoesWeekIdx;
    else if (escalaModo !== 'mensal') vista = Math.min(COMISSOES_CAL.length - 1, Math.max(0, vista + n));
    else { var w = COMISSOES_CAL[vista], k = vista; while (COMISSOES_CAL[k] && COMISSOES_CAL[k].month === w.month && COMISSOES_CAL[k].ano === w.ano) k += n; if (COMISSOES_CAL[k]) vista = k; }
    escalaDiaIdx = vista === hojeIdx() ? null : 0; sel = null;
    desenhar();
  }
  function botaoSalarios() {
    var card = id('card-salarios-setor'), b = id('es-sal'); if (!card) return;
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'es-sal'; card.parentNode.insertBefore(b, card);
      b.addEventListener('click', function () { salarios = !salarios; botaoSalarios(); });
    }
    b.hidden = !card.innerHTML.trim(); b.textContent = '💰 Salários por setor ' + (salarios ? '▴' : '▾'); b.setAttribute('aria-expanded', String(salarios));
    card.classList.toggle('es-fecha', !salarios);
  }

  var css = `
  #es-sal{display:none}
  #es-lado{display:none}
  @media screen and (max-width:767px),screen and (min-width:1100px){
    .es-on .es-some,.es-on #escala-dia-sel,.es-on #card-salarios-setor.es-fecha{display:none!important}
    .es-on #tab-escala [id^="escala-modo-"]{min-height:44px;font-size:14px!important;border-radius:12px!important}
    .es-on #tab-escala .btn-secondary{min-height:44px;font-size:13px!important}
    .es-on #es-sal:not([hidden]){display:block;width:100%;min-height:48px;margin-top:16px;border:1px solid var(--b2);border-radius:12px;background:var(--s2);color:var(--t1);font:700 14.5px inherit;font-family:inherit;cursor:pointer}
    .es-nav{display:flex;align-items:center;justify-content:space-between;background:var(--s2);border:1px solid var(--b2);border-radius:12px;margin:0 0 10px}
    .es-nav button{width:48px;height:46px;border:0;background:none;color:var(--t1);font-size:22px;cursor:pointer}
    .es-nav b{font-size:14.5px;text-align:center}
    .es-nota{font-size:13px;line-height:1.45;color:var(--t2);margin:0 2px 10px}
    .es-nota.forte{font-size:14.5px;font-weight:700;color:var(--t1)}
    .es-nota button{border:0;background:none;color:var(--t1);font:inherit;font-weight:800;text-decoration:underline;padding:8px 0;cursor:pointer}
    .es-dias{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:0 0 6px}
    .es-dias button{min-height:62px;border:1px solid var(--b2);border-radius:12px;background:var(--s2);color:var(--t1);font-family:inherit;font-size:12.5px;line-height:1.3;padding:3px 0;cursor:pointer;min-width:0}
    .es-dias b{display:block;font-size:17px}
    .es-dias span{font-size:11.5px;white-space:nowrap;letter-spacing:-.2px}
    .es-dias .hj{border-color:var(--t1)}
    .es-dias [aria-pressed="true"]{background:var(--gn,#E8580A);border-color:var(--gn,#E8580A);color:#fff}
    .es-g{display:flex;justify-content:space-between;gap:8px;font-size:15px;font-weight:800;color:var(--t1);margin:16px 2px 6px}
    .es-g span + span{font-size:13px;font-weight:600;color:var(--t2)}
    .es-lista{background:var(--s2);border:1px solid var(--b2);border-radius:12px;overflow:hidden}
    .es-lista > div{display:flex;justify-content:space-between;gap:10px;padding:11px 12px;font-size:14.5px;color:var(--t1);line-height:1.3}
    .es-lista > div + div{border-top:1px solid var(--b1,var(--b2))}
    .es-lista span{min-width:0;overflow-wrap:anywhere}
    .es-lista b{text-align:right;flex:none;max-width:62%}
    .es-lista .ruim b{color:var(--txt-red,#b91c1c)}
    .es-cab,.es-7{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
    .es-cab{position:sticky;top:var(--es-top,0px);z-index:2;background:var(--s1,var(--bg));padding:6px 8px;text-align:center;font-size:12.5px;font-weight:700;line-height:1.25;color:var(--t1);border-radius:0 0 10px 10px}
    .es-cab .hj{text-decoration:underline;text-underline-offset:3px}
    .es-p{background:var(--s2);border:1px solid var(--b2);border-radius:12px;padding:8px 7px;margin-bottom:6px}
    .es-p > div:first-child:not(.es-7){display:flex;justify-content:space-between;gap:8px;font-size:14.5px;margin:0 3px 6px;color:var(--t1)}
    .es-p > div > b{min-width:0;overflow-wrap:anywhere}.es-p > div > span{font-size:13px;color:var(--t2);white-space:nowrap}
    .es-7 i,.es-7 span{font-style:normal;text-align:center;font-size:12.5px;font-weight:700;line-height:1.25;letter-spacing:-.3px;color:var(--t1)}
    .es-7 i{display:grid;place-content:center;min-height:38px;border-radius:7px;background:rgba(148,163,184,.12)}
    .es-7 i.p{background:rgba(16,185,129,.16)}.es-7 i.f{background:rgba(6,182,212,.16)}.es-7 i.x{background:rgba(239,68,68,.2)}
    @media (max-width:345px){.es-7{gap:2px}.es-7 i{font-size:11.5px;letter-spacing:-.5px}}
    .es-7 i.hj{box-shadow:inset 0 0 0 2px var(--t1)}
    .es-quem{display:block;font-size:14px;font-weight:600;margin:0 0 10px;color:var(--t1)}
    .es-quem select{display:block;width:100%;height:46px;margin-top:4px;border:1px solid var(--b2);border-radius:10px;background:var(--s2);color:var(--t1);padding:0 12px;font-size:16px;font-family:inherit;box-sizing:border-box}
  }
  @media screen and (min-width:1100px){
    .pc3-escala #es-lado{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--lado);box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--s2);border-left:1px solid var(--b2);padding:18px 16px 24px;z-index:42;scrollbar-width:thin}
    .pc3-escala #cpc-lado{display:none!important}
    #es-lado h3{font-size:20px;font-weight:850;margin:0 0 2px;color:var(--t1);letter-spacing:-.3px}
    #es-lado .es-lista{border:0;border-radius:0;background:none}
    #es-lado .es-lista > div{padding:7px 2px}
    #es-lado .es-g{margin:16px 2px 2px}
    .pc3-escala #escala-modo-diaria,.pc3-escala #tab-escala > div:first-child > div{display:none}
    .pc3-escala #tab-escala > div:first-child{justify-content:flex-end!important;margin-bottom:-44px!important;height:44px}
    .pc3-escala #tab-escala > div:nth-child(2){max-width:320px;margin-bottom:14px!important;position:relative}
    .pc3-escala .es-nav{max-width:520px}
  }`;

  function iniciar() {
    if (window.gnChkEscala || typeof window.renderEscala !== 'function') return;
    window.gnChkEscala = { ligado: ligado };
    var e = document.createElement('style'); e.id = 'gn-chk-escala-css'; e.textContent = css; document.head.appendChild(e);
    ['escala-filtro-btn', 'escala-titulo'].forEach(function (i) { var x = id(i); if (x) x.parentNode.classList.add('es-some'); });
    ['_renderEscalaSemanal', '_renderEscalaDiaria', '_renderEscalaMensal'].forEach(function (n) {
      var o = window[n];
      window[n] = function () { var on = ligado(); document.body.classList.toggle('es-on', on); if (!on) { ped++; return o.apply(this, arguments); } botaoSalarios(); return desenhar(); };
    });
    var r = window.renderEscala;
    window.renderEscala = function () {
      if (ligado() && !comecou) { comecou = true; if (!pc()) escalaModo = 'diaria'; }   // abre no dia de hoje
      var x = r.apply(this, arguments); if (ligado()) botaoSalarios(); return x;
    };
    id('escala-container').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b || !ligado()) return;
      if (b.dataset.ficha) { window._chkPc.ficha(b.dataset.ficha); return; }
      if (b.dataset.dk) { sel = { k: Number(b.dataset.dk), d: Number(b.dataset.dd) }; desenhar(); return; }
      if (b.dataset.es) andar(Number(b.dataset.es)); else if (b.dataset.dia) { escalaDiaIdx = Number(b.dataset.dia); desenhar(); }
    });
    id('escala-container').addEventListener('change', function (ev) { if (ev.target.id === 'es-quem') { quem = ev.target.value; desenhar(); } });
    try { window.matchMedia('(max-width: 767px)').addEventListener('change', function () { if (_activeTab === 'escala') { escalaDiaIdx = null; window.renderEscala(); } }); } catch (x) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
