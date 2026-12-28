/* ── Manutenção › Relatórios › Compartilhar via WhatsApp ─────────────────────────────────
   Pedido do Tiago (28/12/2026): com todas as lojas a mensagem chegava incompleta e misturava
   utensílio com manutenção. O texto saía inteiro do app (143 chamados, 13.690 letras, 28.690 no
   endereço wa.me); quem corta é o caminho até o WhatsApp, que não diz qual é o limite. Então:
     • Manutenção e Utensílios são assuntos separados, cada um com o seu resumo, loja por loja;
     • o que não cabe com folga numa mensagem vira partes, cortadas entre lojas (nunca no meio de
       um chamado), com "Parte 1 de 3" em cima e embaixo: dá para ver se chegou inteira;
     • utensílio igual da mesma loja soma numa linha só, com a quantidade de cada setor e motivo.
   Cabendo tudo (o comum de uma loja só), vai numa mensagem, direto, como antes.
   montar() é pura: recebe os chamados e devolve as mensagens. Só leitura. As regras (ordem, soma da peça
   igual, loja por loja) valem também para o PDF, gn-manutencao-pdf.js, que as pega em gnManutWpp.regras.
   Teste: tests/e2e/e2e_manut_wpp.js. */
(function () {
  'use strict';
  // Folga de propósito: a loja com mais chamados ia inteira com ~4.500 letras (9.700 no endereço).
  var LETRAS = 3500, ENDERECO = 7500;
  var LOUCA = 'Utensílio / Louça', FIM = '\n\n_Gerado via GN Manutenção_';   // o fim à vista prova que chegou inteira

  function celular() { try { return window.matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } }
  function limpo(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function semMarca(s) { return limpo(s).replace(/[*_~`]/g, ''); }
  function n(q, um, varios) { return q + ' ' + (q === 1 ? um : varios); }
  function cabe(t) { return t.length <= LETRAS && encodeURIComponent(t).length <= ENDERECO; }
  function aberto(m) { return m.status !== 'Resolvido'; }
  function andando(m) { return m.status === 'Em andamento'; }
  function num(q) { return String(Math.round(q * 100) / 100).replace('.', ','); }
  function porLoja(itens) {
    var g = {}; itens.forEach(function (m) { var l = m._loja || 'Sem loja'; (g[l] = g[l] || []).push(m); });
    return Object.keys(g).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).map(function (l) { return { loja: l, itens: g[l] }; });
  }
  function marcas(m) { return (andando(m) ? '🔄 ' : '') + (m.prioridade === 'Urgente' ? '🚨 ' : ''); }

  // Um conserto = um bloco. Urgente primeiro; no resto, a ordem da lista.
  function urgentePrimeiro(itens) {
    var ord = itens.map(function (m, i) { return { m: m, i: i }; });
    ord.sort(function (a, b) { return (b.m.prioridade === 'Urgente') - (a.m.prioridade === 'Urgente') || a.i - b.i; });
    return ord.map(function (x) { return x.m; });
  }
  function linhasConserto(itens) {
    return urgentePrimeiro(itens).map(function (m) {
      var d = limpo(m.descricao), o = limpo(m.observacao);
      return '• ' + marcas(m) + '*' + semMarca(m.tipo || 'Estrutura') + '*' + (m.setor ? ' · ' + limpo(m.setor) : '') +
        '\n' + (d || '⚠️ a loja não descreveu o problema') + (o ? '\n📝 ' + o : '');
    });
  }

  // "Salão 5, Copa/Bar 3"; com um valor só, vai sem número: "Salão".
  function conta(o, total) {
    var ks = Object.keys(o).sort(function (a, b) { return o[b] - o[a]; });
    return ks.length === 1 && o[ks[0]] === total ? ks[0] : ks.map(function (k) { return k + ' ' + num(o[k]); }).join(', ');
  }
  // Louça: mesma peça, mesma situação e mesmo andamento somam. Setor e motivo, com quantas de cada, entre parênteses.
  // → { juntos: [{ m, d, q (peças), n (lançamentos), setor, motivo }], soltos: [lançamento sem peça ou sem quantidade] }
  function juntarLouca(itens) {
    var g = {}, chaves = [], soltos = [];
    itens.forEach(function (m) {
      var q = parseFloat(m.qtd) || 0, d = limpo(m.descricao);
      if (!d || q <= 0) { soltos.push(m); return; }
      var k = [d.toLowerCase(), m.situacao || '', m.status || '', m.prioridade === 'Urgente' ? 'u' : '', limpo(m.observacao)].join('|');
      if (!g[k]) { g[k] = { m: m, d: d, q: 0, n: 0, setor: {}, motivo: {} }; chaves.push(k); }
      var set = limpo(m.setor), mot = limpo(_motivoUtensilio(m)).toLowerCase().replace(/^quebrou (na|no) /, '$1 ');
      g[k].q += q; g[k].n++;
      if (set) g[k].setor[set] = (g[k].setor[set] || 0) + q;
      if (mot) g[k].motivo[mot] = (g[k].motivo[mot] || 0) + q;
    });
    return { soltos: soltos, juntos: chaves.map(function (k) {
      var x = g[k]; return { m: x.m, d: x.d, q: x.q, n: x.n, setor: conta(x.setor, x.q), motivo: conta(x.motivo, x.q) };
    }) };
  }
  function linhasLouca(itens) {
    var j = juntarLouca(itens), linhas = j.juntos.map(function (x) {
      var det = [x.setor, x.motivo].filter(Boolean).join(' · '), ob = limpo(x.m.observacao);
      return '• ' + marcas(x.m) + num(x.q) + ' × ' + x.d + (x.m.situacao ? ', ' + limpo(x.m.situacao).toLowerCase() : '') + (det ? ' (' + det + ')' : '') + (ob ? '\n📝 ' + ob : '');
    });
    j.soltos.forEach(function (m) {
      var q = parseFloat(m.qtd) || 0, d = limpo(m.descricao), o = limpo(m.observacao);
      linhas.push('• ' + marcas(m) + '⚠️ ' + (d || (q > 0 ? num(q) + ' un' : 'Lançamento')) + (m.setor ? ' (' + limpo(m.setor) + ')' : '') +
        ': a loja não informou ' + [d ? '' : 'a peça', q > 0 ? '' : 'a quantidade'].filter(Boolean).join(' nem ') + (o ? '\n📝 ' + o : ''));
    });
    return linhas;
  }

  // Um assunto: cabeça (título e resumo) + um bloco por loja { cab, linhas, junta }.
  function assunto(qual, base, o) {
    var louca = qual === 'louca';
    var meus = base.filter(function (m) { return (m.tipo === LOUCA) === louca; }), ab = meus.filter(aberto);
    var pend = ab.filter(function (m) { return !andando(m); }).length, and = ab.length - pend, res = meus.length - ab.length;
    var pecas = ab.reduce(function (s, m) { return s + (parseFloat(m.qtd) || 0); }, 0);
    var cab = louca ? '🍽️ *UTENSÍLIOS E LOUÇA*' : '🔧 *MANUTENÇÃO*';
    var res1 = ['⏳ Pendentes: *' + pend + '*' + (louca && pecas ? ' (' + num(pecas) + (pecas === 1 ? ' peça' : ' peças') + ')' : '')];
    if (!ab.length) res1 = ['✅ Nada aberto'];
    var urg = ab.filter(function (m) { return m.prioridade === 'Urgente'; }).length;
    if (urg) res1.push('🚨 Urgentes: *' + urg + '*');
    if (and) res1.push('🔄 Em andamento: *' + and + '*');
    if (res) res1.push('✅ Resolvidos (' + o.periodo + '): *' + res + '*');
    if (!louca && ab.length) {
      var tipos = {}; ab.forEach(function (m) { var t = m.tipo || 'Estrutura'; tipos[t] = (tipos[t] || 0) + 1; });
      res1.push(Object.keys(tipos).sort(function (a, b) { return tipos[b] - tipos[a]; }).map(function (t) { return semMarca(t) + ' ' + tipos[t]; }).join(' · '));
    }
    var gs = porLoja(ab), blocos = gs.map(function (g) {
      var linhas = louca ? linhasLouca(g.itens) : linhasConserto(g.itens);
      return { loja: g.loja, cab: '🏪 *' + g.loja.toUpperCase() + '* · ' + n(g.itens.length, louca ? 'lançamento' : 'chamado', louca ? 'lançamentos' : 'chamados'),
        linhas: linhas, junta: louca ? '\n' : '\n\n' };
    });
    // Loja sem nada aberto aparece pelo nome: senão parece que faltou.
    var com = {}; gs.forEach(function (g) { com[g.loja] = 1; });
    var sem = (o.lojas || []).filter(function (l) { return !com[l]; });
    return { qual: qual, emoji: louca ? '🍽️' : '🔧', nome: louca ? 'Utensílios e louça' : 'Manutenção', cab: cab, resumo: res1.join('\n'), blocos: blocos,
      fim: ab.length && sem.length ? '✅ Nada aberto: ' + sem.join(', ') : '', abertos: ab.length };
  }
  function textoBloco(b, linhas, cont) { return b.cab + (cont ? ' (continuação)' : '') + '\n' + linhas.join(b.junta); }

  // Corta o assunto em pedaços que cabem: entre lojas; loja grande demais, entre chamados.
  function pedacos(a, topo) {
    var cabeca = topo + '\n\n' + a.resumo, out = [], atual = { corpo: [], lojas: [] };
    var folga = '\n\n_Parte 88 de 88 · continua na próxima_' + FIM;
    function monta(corpo) { return (out.length ? topo : cabeca) + '\n\n' + corpo.join('\n\n') + folga; }
    function fecha() { if (atual.corpo.length) { out.push(atual); atual = { corpo: [], lojas: [] }; } }
    function poe(t, loja) { atual.corpo.push(t); if (loja && atual.lojas.indexOf(loja) < 0) atual.lojas.push(loja); }
    a.blocos.forEach(function (b) {
      var inteiro = textoBloco(b, b.linhas, false);
      if (cabe(monta(atual.corpo.concat(inteiro)))) { poe(inteiro, b.loja); return; }
      if (atual.corpo.length) { fecha(); if (cabe(monta([inteiro]))) { poe(inteiro, b.loja); return; } }
      var ls = [], cont = false;
      b.linhas.forEach(function (l) {
        if (ls.length && !cabe(monta([textoBloco(b, ls.concat(l), cont)]))) { poe(textoBloco(b, ls, cont), b.loja); fecha(); ls = []; cont = true; }
        ls.push(l);
      });
      if (ls.length) poe(textoBloco(b, ls, cont), b.loja);
    });
    if (a.fim) { if (atual.corpo.length && !cabe(monta(atual.corpo.concat(a.fim)))) fecha(); poe(a.fim); }
    fecha();
    if (!out.length) out.push(atual);
    return out.map(function (p, i) {
      var t = (i ? topo : cabeca) + (p.corpo.length ? '\n\n' + p.corpo.join('\n\n') : '');
      if (out.length > 1) t = t.replace(a.cab, a.cab + ' · Parte ' + (i + 1) + ' de ' + out.length) +
        (i + 1 < out.length ? '\n\n_Parte ' + (i + 1) + ' de ' + out.length + ' · continua na próxima_' : '');
      if (i + 1 === out.length) t += FIM;
      return { qual: a.qual, emoji: a.emoji, titulo: a.nome + (out.length > 1 ? ' · parte ' + (i + 1) + ' de ' + out.length : ''),
        sub: p.lojas.length ? p.lojas.join(', ') : 'Nada aberto', texto: t };
    });
  }

  // o = { loja, periodo, data, lojas } → [{ emoji, titulo, sub, texto }], na ordem de mandar.
  function montar(base, o) {
    var onde = '📅 ' + o.data + ' · ' + o.loja;
    var as = [assunto('conserto', base, o), assunto('louca', base, o)];
    var junto = as.map(function (a, i) {
      return a.cab + (i ? '' : '\n' + onde) + '\n\n' + a.resumo + a.blocos.map(function (b) { return '\n\n' + textoBloco(b, b.linhas, false); }).join('') + (a.fim ? '\n\n' + a.fim : '');
    }).join('\n\n━━━━━━━━━━\n\n') + FIM;
    if (cabe(junto)) return [{ emoji: as[0].emoji, titulo: 'Relatório completo', sub: o.loja, texto: junto }];
    return as.reduce(function (t, a) { return t.concat(pedacos(a, a.cab + '\n' + onde)); }, []);
  }

  function abrirWa(t) { window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); }
  // Fechar o compartilhar sem mandar não abre mais o WhatsApp por trás.
  function enviar(t) {
    if (navigator.share && (!navigator.canShare || navigator.canShare({ text: t }))) {
      return navigator.share({ text: t }).then(function () { return true; }, function (e) { if (e && e.name === 'AbortError') return false; abrirWa(t); return true; });
    }
    abrirWa(t); return Promise.resolve(true);
  }
  function copiar(t) {
    function antigo() {
      var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(a); a.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, antigo);
    return Promise.resolve(antigo());
  }

  var CSS = '#mnw-veu{display:none;position:fixed;inset:0;z-index:320;background:rgba(0,0,0,.45);align-items:flex-end;justify-content:center}#mnw-veu.on{display:flex}' +
    '#mnw-veu .mnw-folha{background:var(--bg);color:var(--txt);width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:14px 14px calc(18px + env(safe-area-inset-bottom,0px));max-height:88vh;overflow-y:auto;box-sizing:border-box}' +
    '#mnw-veu .mnw-cab{display:flex;align-items:flex-start;gap:10px;margin-bottom:12px}#mnw-veu h3{margin:0;font-size:16px}#mnw-veu .mnw-cab p{margin:3px 0 0;font-size:12.5px;color:var(--mut)}' +
    '#mnw-veu .mnw-x{margin-left:auto;min-width:44px;min-height:44px;border:0;border-radius:12px;background:var(--card2);color:var(--txt);font-size:16px;cursor:pointer}' +
    '#mnw-veu .mnw-msg{border:1px solid var(--card2);background:var(--card);border-radius:14px;padding:12px;margin-bottom:10px}#mnw-veu .mnw-msg.foi{border-color:#25D366}' +
    '#mnw-veu .mnw-msg b{display:block;font-size:14.5px}#mnw-veu .mnw-msg small{display:block;font-size:12.5px;color:var(--mut);margin:2px 0 10px;overflow-wrap:anywhere}' +
    '#mnw-veu .mnw-bts{display:flex;gap:8px}#mnw-veu .mnw-bts button{min-height:44px;border-radius:12px;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer}' +
    '#mnw-veu .mnw-env{flex:1;border:0;background:#25D366;color:#0B2E17}#mnw-veu .mnw-cop{border:1px solid var(--card2);background:var(--bg);color:var(--txt);padding:0 14px}' +
    '@media (min-width:768px){#mnw-veu{align-items:center}#mnw-veu .mnw-folha{border-radius:22px}}';
  var msgs = [];
  function fechar() { var v = document.getElementById('mnw-veu'); if (v) v.classList.remove('on'); }
  function marcar(i) {
    var c = document.querySelector('#mnw-veu .mnw-msg[data-i="' + i + '"]'); if (!c) return;
    c.classList.add('foi'); c.querySelector('.mnw-env').textContent = '✓ Aberta · mandar de novo';
  }
  function abrir(lista) {
    msgs = lista;
    var v = document.getElementById('mnw-veu');
    if (!v) {
      var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      v = document.createElement('div'); v.id = 'mnw-veu'; document.body.appendChild(v);
      v.addEventListener('click', function (e) {
        if (e.target === v || e.target.closest('.mnw-x')) { fechar(); return; }
        var c = e.target.closest('.mnw-msg'); if (!c) return;
        var i = +c.dataset.i, m = msgs[i];
        if (e.target.closest('.mnw-env')) enviar(m.texto).then(function (foi) { if (foi) marcar(i); });
        else if (e.target.closest('.mnw-cop')) copiar(m.texto).then(function (ok) { toast(ok ? 'Copiado. É só colar no WhatsApp' : 'Não consegui copiar'); });
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });
      // O voltar do celular fecha a folha, não o app.
      if (window.gnFolha) gnFolha.janela('mnw', v, function () { return v.classList.contains('on'); }, fechar, celular);
    }
    v.innerHTML = '<div class="mnw-folha" role="dialog" aria-modal="true" aria-label="Mandar no WhatsApp"><div class="mnw-cab"><div><h3>Mandar no WhatsApp</h3><p>' +
      'São ' + lista.length + ' mensagens, para nenhuma chegar cortada. Mande uma de cada vez e volte aqui.</p></div><button class="mnw-x" aria-label="Fechar">✕</button></div>' +
      lista.map(function (m, i) {
        return '<div class="mnw-msg" data-i="' + i + '"><b>' + m.emoji + ' ' + esc(m.titulo) + '</b><small>' + esc(m.sub) + '</small><div class="mnw-bts">' +
          '<button class="mnw-env">📤 Mandar</button><button class="mnw-cop">Copiar</button></div></div>';
      }).join('') + '</div>';
    v.classList.add('on');
  }
  function compartilhar(base, o) { var l = montar(base, o); if (l.length === 1) return enviar(l[0].texto); abrir(l); }

  window.gnManutWpp = { montar: montar, compartilhar: compartilhar, LETRAS: LETRAS, ENDERECO: ENDERECO,
    regras: { LOUCA: LOUCA, limpo: limpo, n: n, num: num, aberto: aberto, andando: andando, porLoja: porLoja, urgentePrimeiro: urgentePrimeiro, juntarLouca: juntarLouca } };
})();
