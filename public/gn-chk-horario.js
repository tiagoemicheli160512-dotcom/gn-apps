/* ── Check-list › Equipe: horário "só esta semana" ou "desta semana em diante" ────────────
   Pedido do Tiago (31/12/2026). Com o 5x2 efetivado as semanas seguintes já estão gravadas; a loja mudava o horário e
   na segunda-feira voltava o do plano (Bangu). Aqui moram a conta de quais dias vão (pura) e a janela; quem grava é o
   banco, por rpc gn_escala_horario_adiante (a Escala de Bangu tem 2,9 MB: não dá para reenviar a cada toque).
   A folga NUNCA muda de dia: o horário entra só no dia trabalhado de cada semana, e o do domingo fica guardado para
   a semana em que a pessoa trabalha no domingo. Teste: tests/e2e/e2e_chk_horario_adiante.js. */
(function () {
  'use strict';
  var TRAB = ['PRESENTE', 'HORISTA', 'JOVEM APRENDIZ', 'MEIO TURNO'];
  var DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  function vale(h) { return !!(h && /^\d\d:\d\d$/.test(h.entrada || '') && /^\d\d:\d\d$/.test(h.saida || '') && h.entrada !== h.saida); }
  function igual(a, b) { return vale(a) && vale(b) && a.entrada === b.entrada && a.saida === b.saida; }
  function so(h) { return vale(h) ? { entrada: h.entrada, saida: h.saida } : null; }
  /* O horário que aparece em cada dia: a semana toda igual = esse em todos (também no dia de folga); senão, o dia que
     a loja mudou e, no resto, o que as próximas semanas já têm. `mexidos` vazio = a loja quer levar a semana como está. */
  function padrao(f, mexidos) {
    var hd = (f && f.horario_dias) || [], rev = (f && f.rev5x2 && f.rev5x2.hd) || [], usados = [], d;
    var trab = function (d) { return TRAB.indexOf(((f && f.dias) || [])[d] || 'PRESENTE') >= 0; };
    for (d = 0; d < 7; d++) if (trab(d) && vale(hd[d])) usados.push(hd[d]);
    var todos = usados.length > 1 && usados.every(function (h) { return igual(h, usados[0]); }) ? usados[0] : null;
    return DIAS.map(function (n, d) {
      var aqui = trab(d) && vale(hd[d]) ? hd[d] : null, mexeu = !mexidos.length || mexidos.indexOf(d) >= 0;
      return { d: d, nome: n, folga: ((f && f.dias) || [])[d] === 'FOLGA', h: so(todos) || (mexeu && so(aqui)) || so(rev[d]) || so(aqui), antes: so(rev[d]) };
    });
  }
  // Só vai o dia que muda alguma coisa nas próximas semanas (sem plano, não dá para saber: vão todos).
  function mudancas(lista, mexidos) {
    var o = {};
    lista.forEach(function (x) { if (vale(x.h) && (mexidos.indexOf(x.d) >= 0 || !igual(x.h, x.antes))) o[x.d] = so(x.h); });
    return o;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  var bd = 'var(--b3,#C7CCD4)', mut = 'var(--t2,#3D4451)';
  function botao(x, forte) { return 'padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;' + (forte ? 'border:0;background:#15803D;color:#fff;' : 'border:1px solid ' + bd + ';background:transparent;color:inherit;') + (x || ''); }
  // Embaixo dos horários, no cartão da pessoa.
  function faixa(i, mudou) {
    if (!mudou) return '<button type="button" data-hor-abrir onclick="_horAdiante(' + i + ')" style="' + botao('width:100%;margin-top:8px;padding:10px;font-size:13px;font-weight:700') + '">📆 Usar estes horários nas próximas semanas</button>';
    return '<div data-hor-faixa style="margin-top:8px;border:1px solid #15803D;border-radius:10px;padding:11px;background:rgba(21,128,61,.09)">' +
      '<div style="font-size:14px;font-weight:800;margin-bottom:3px">Este horário vale até quando?</div>' +
      '<div style="font-size:13px;line-height:1.4;color:' + mut + ';margin-bottom:9px">Já está salvo nesta semana. Na próxima segunda volta o de antes, a não ser que você escolha “em diante”.</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-hor-adiante onclick="_horAdiante(' + i + ')" style="' + botao('flex:1 1 150px', 1) + '">Desta semana em diante</button>' +
      '<button type="button" data-hor-so onclick="_horSoSemana(' + i + ')" style="' + botao('flex:1 1 110px') + '">Só esta semana</button></div></div>';
  }
  /* A janela. `gravar(hd)` devolve '' (deu certo) ou o que dizer; resolve true se gravou. */
  function perguntar(nome, lista, mexidos, gravar) {
    return new Promise(function (resolve) {
      if (document.getElementById('gn-hor')) { resolve(false); return; }
      var ov = document.createElement('div');
      ov.id = 'gn-hor'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'gn-hor-t');
      ov.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:14px';
      var inp = function (d, c, v) { return '<input type="time" data-d="' + d + '" data-c="' + c + '" aria-label="' + (c === 'entrada' ? 'Entrada ' : 'Saída ') + DIAS[d] + '" value="' + esc(v) + '" style="flex:1 1 0;min-width:0;width:0;padding:8px 4px;font-size:15px;text-align:center;border:1px solid ' + bd + ';border-radius:8px;background:var(--s1,#fff);color:inherit;box-sizing:border-box">'; };
      ov.innerHTML = '<div style="background:var(--s2,#fff);color:var(--t1,#1A1D23);border-radius:14px;max-width:430px;width:100%;max-height:calc(100dvh - 28px);overflow:auto;padding:16px;box-sizing:border-box;box-shadow:0 10px 40px rgba(0,0,0,.35)">' +
        '<div id="gn-hor-t" style="font-size:17px;font-weight:800">Horário desta semana em diante</div>' +
        '<div style="font-size:14px;font-weight:700;margin:2px 0 8px;overflow-wrap:anywhere">' + esc(nome) + '</div>' +
        '<div style="font-size:13px;line-height:1.45;color:' + mut + ';margin-bottom:10px"><b>As folgas não mudam de dia.</b> Este horário vale nos dias em que a pessoa trabalha. No domingo em que folgar, continua folga; no que trabalhar, entra o horário do domingo.</div>' +
        lista.map(function (x) {
          return '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><div style="flex:0 0 84px;font-size:13.5px;font-weight:700;line-height:1.2">' + x.nome + (x.folga ? '<div style="font-size:12px;font-weight:600;color:' + mut + '">folga agora</div>' : '') + '</div>' +
            inp(x.d, 'entrada', x.h ? x.h.entrada : '') + '<span style="font-size:13px">às</span>' + inp(x.d, 'saida', x.h ? x.h.saida : '') + '</div>';
        }).join('') +
        '<div data-hor-erro role="alert" style="display:none;font-size:13.5px;font-weight:700;color:var(--txt-red,#B91C1C);margin:8px 0"></div>' +
        '<div style="display:flex;gap:8px;margin-top:12px"><button type="button" data-hor-cancelar style="' + botao('flex:1') + '">Voltar</button><button type="button" data-hor-ok style="' + botao('flex:2', 1) + '">Gravar em diante</button></div></div>';
      document.body.appendChild(ov);
      var fim = false, ocupado = false, erro = ov.querySelector('[data-hor-erro]'), ok = ov.querySelector('[data-hor-ok]');
      var tecla = function (e) { if (e.key === 'Escape' && !ocupado) fechar(false); };
      function fechar(v) { if (fim) return; fim = true; ov.remove(); document.removeEventListener('keydown', tecla); resolve(v); }
      function dizer(t) { erro.textContent = t; erro.style.display = t ? 'block' : 'none'; if (t) erro.scrollIntoView({ block: 'nearest' }); }
      document.addEventListener('keydown', tecla);
      ov.querySelector('[data-hor-cancelar]').addEventListener('click', function () { if (!ocupado) fechar(false); });
      ok.addEventListener('click', function () {
        if (ocupado) return;
        var tocados = mexidos.slice(), ruim = '';
        var nova = lista.map(function (x) {
          var v = function (c) { return ov.querySelector('[data-d="' + x.d + '"][data-c="' + c + '"]').value || ''; };
          var h = { entrada: v('entrada'), saida: v('saida') };
          if ((h.entrada || h.saida) && !vale(h) && !ruim) ruim = x.nome;
          return Object.assign({}, x, { h: h });
        });
        if (ruim) { dizer('Confira o horário de ' + ruim + ': faltou a entrada ou a saída.'); return; }
        var hd = mudancas(nova, tocados);
        if (!Object.keys(hd).length) { dizer('As próximas semanas já estão com este horário.'); return; }
        dizer(''); ocupado = true; ok.textContent = 'Gravando…';
        Promise.resolve(gravar(hd)).catch(function () { return 'Não gravou. Tente de novo.'; }).then(function (e) {
          ocupado = false; ok.textContent = 'Gravar em diante';
          if (e) dizer(e); else fechar(true);
        });
      });
    });
  }
  var api = { padrao: padrao, mudancas: mudancas, faixa: faixa, perguntar: perguntar, vale: vale };
  if (typeof window !== 'undefined') window.gnChkHorario = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
