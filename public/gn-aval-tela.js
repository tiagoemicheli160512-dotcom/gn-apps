/* ── Avaliações no celular: UMA PERGUNTA POR VEZ + FICHA DA PESSOA ────────────────────────
   Pedido do Tiago (26/12/2026), opção A da prévia
   https://claude.ai/artifact/388VnyaRZMCgigE7erbR8o

   Formulário: cada pergunta sozinha na tela; tocar na resposta já leva para a próxima, e o
   resumo no fim deixa tocar em qualquer uma para mudar. Fichas: uma linha por pessoa no lugar
   de "Feitas" e "Relatórios"; tocar abre a nota, a evolução, o melhor ponto, o que melhorar e
   o combinado.

   Aqui só se DESENHA e se decide a próxima tela. Conta da nota, faixa, gravação, travas e
   textos do WhatsApp continuam sendo os do gn-avaliacoes.html / gn-avaliacoes-pesos.js, que
   chegam prontos no `x`. Liga e desliga junto com a "Equipe primeiro" (gn-aval-equipe.js):
   computador, Maglia, sem Escala e gn_av_equipe = 'antigo' ficam com as telas de sempre.
   Teste: tests/e2e/e2e_aval_uma_pergunta.js. */
(function () {
  'use strict';
  if (window.gnAvalTela) return;

  var RESUMO = 14, AUTO = 13, ULTIMA = 12;      // q: 0 dados · 1–2 gerais · 3–12 setor · 13 autoavaliação · 14 resumo
  var P1 = ['Pontualidade e assiduidade', 'Uniforme e apresentação'];
  var FX = { ouro: 'Ouro', padrao: 'Padrão', amarelo: 'Amarelo', vermelho: 'Alerta' };

  // ── Regras puras ─────────────────────────────────────────────────────────────────────────
  // O formulário guarda a etapa de sempre (secao) e, na etapa 1, qual das duas perguntas (sub):
  // virar o celular de lado (tela larga) cai na mesma etapa do formulário antigo.
  function qDe(secao, sub) { return secao <= 0 ? 0 : secao === 1 ? 1 + (sub ? 1 : 0) : secao + 1; }
  function posDe(q) { return q <= 0 ? [0, 0] : q <= 2 ? [1, q - 1] : [q - 1, 0]; }
  function dadosOk(av, hoje) {
    return !(window.gnAvalOQueFalta(av, hoje) || []).some(function (f) { return f.passo === 0; });
  }
  function resposta(av, q) {
    if (q === 1) return av.pontualidade || 0;
    if (q === 2) return av.uniforme || 0;
    if (q <= ULTIMA) return (av.criteriosSetor || [])[q - 3] || 0;
    return av.autoavaliacao || '';
  }
  // A primeira tela que ainda precisa de alguém: dados, pergunta sem resposta, autoavaliação ou resumo.
  function primeira(av, hoje) {
    if (!av.finalizada && !dadosOk(av, hoje)) return 0;
    for (var q = 1; q <= ULTIMA; q++) if (!resposta(av, q)) return q;
    return av.autoavaliacao ? RESUMO : AUTO;
  }

  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function maisNova(a, b) { return String(b.data).localeCompare(String(a.data)) || String(b.id).localeCompare(String(a.id)); }
  // Uma ficha por pessoa: a equipe da Escala (com os nomes antigos dela) e, à parte, quem tem
  // avaliação e não está na Escala da semana. Rascunho não vira ficha.
  function pessoas(montada, avs) {
    var usadas = {}, out = [];
    ((montada && montada.pessoas) || []).forEach(function (p) {
      var f = (p.fechadas || []).slice().sort(maisNova);
      f.forEach(function (a) { usadas[a.id] = 1; });
      if (f.length) out.push({ nome: p.nome, naEquipe: true, fechadas: f });
    });
    var fora = {};
    (avs || []).filter(function (a) { return a && a.finalizada && !usadas[a.id]; }).forEach(function (a) {
      var k = norm(a.colaborador);
      (fora[k] = fora[k] || { nome: a.colaborador || 'Sem nome', naEquipe: false, fechadas: [] }).fechadas.push(a);
    });
    Object.keys(fora).forEach(function (k) { fora[k].fechadas.sort(maisNova); fora[k].nome = fora[k].fechadas[0].colaborador || 'Sem nome'; out.push(fora[k]); });
    return out.sort(function (a, b) { return a.nome.localeCompare(b.nome); });
  }
  // Melhor ponto e o que melhorar: maior e menor resposta; no empate, a pergunta que pesa mais.
  function destaques(av, crits) {
    var w = window.gnAvalPesos(av), l = [];
    for (var q = 1; q <= ULTIMA; q++) { var v = resposta(av, q); if (v) l.push({ t: q <= 2 ? P1[q - 1] : (crits[q - 3] || {}).t || 'Pergunta ' + (q - 2), v: v, w: w[q - 1] || 0 }); }
    if (!l.length) return null;
    var melhor = l.slice().sort(function (a, b) { return b.v - a.v || b.w - a.w; })[0];
    var pior = l.slice().sort(function (a, b) { return a.v - b.v || b.w - a.w; })[0];
    return melhor.v === pior.v ? { iguais: melhor.v } : { melhor: melhor, pior: pior };
  }

  // ── Voltar do celular ────────────────────────────────────────────────────────────────────
  // Dentro do formulário ou da ficha, o voltar anda uma tela em vez de sair do app. Uma entrada
  // só no histórico; ao sair pela tela ela fica, e o próximo voltar passa direto por ela
  // (tirar com history.back() na hora corre contra quem já tocou em outra coisa).
  var dentro = false, aoVoltar = null, marca = false;
  try { marca = !!(history.state && history.state.gnAv); } catch (e) {}
  function historico(ligado, voltar) {
    dentro = !!ligado; aoVoltar = voltar || null;
    if (dentro && !marca) { try { history.pushState({ gnAv: 1 }, ''); marca = true; } catch (e) {} }
  }
  window.addEventListener('popstate', function () {
    if (!marca) return;
    marca = false;
    if (dentro && aoVoltar) aoVoltar();
    else history.back();
  });

  // ── Desenho ──────────────────────────────────────────────────────────────────────────────
  var CSS = [
    '.avt{min-height:100vh;min-height:100dvh;background:var(--bg);color:var(--txt);font-family:"Segoe UI",system-ui,sans-serif;font-size:14px;line-height:1.4}',
    '.avt button,.avt input,.avt select,.avt textarea{font-family:inherit;color:inherit}',
    '.avt-cab{position:sticky;top:0;z-index:100;background:var(--card);border-bottom:1px solid var(--bd);display:flex;align-items:center;gap:10px;padding:10px 12px}',
    '.avt-cab>div{flex:1;min-width:0}.avt-cab b{display:block;font-size:17px;line-height:1.2;overflow-wrap:anywhere}.avt-cab small{font-size:13px;color:var(--mut)}',
    '.avt-vol{width:44px;height:44px;border-radius:50%;border:0;background:var(--surface);font-size:22px;line-height:1;flex:none;cursor:pointer}',
    '.avt-sair{min-height:44px;border-radius:22px;border:0;background:var(--surface);font-weight:700;font-size:14px;padding:0 16px;flex:none;cursor:pointer}',
    '.avt-corpo{padding:14px 14px 120px}',
    '.avt-c{text-align:center}.avt-mu{color:var(--mut)}',
    '.avt-barra{height:8px;border-radius:4px;background:var(--trilho);overflow:hidden;margin:10px 0}.avt-barra i{display:block;height:100%;background:var(--laranja)}',
    '.avt h2{font-size:22px;line-height:1.2;margin:14px 0;text-align:center;font-weight:800}',
    '.avt-nota{display:flex;gap:12px;align-items:center;text-align:left;width:100%;background:var(--card);border:2px solid var(--bd);border-radius:16px;padding:10px 12px;margin-bottom:8px;min-height:64px;cursor:pointer;font-size:14.5px;line-height:1.4}',
    '.avt-nota em{font-style:normal;font-weight:900;font-size:18px;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--surface);flex:none}',
    '.avt-nota.on{border-color:var(--laranja);background:color-mix(in srgb,var(--laranja) 9%,var(--card))}.avt-nota.on em{background:var(--laranja);color:#fff}',
    '.avt-card{background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:14px;margin-bottom:10px}',
    '.avt-card.lista{padding:2px 14px}',
    '.avt-lin{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--bd);padding:11px 0;min-height:56px;cursor:pointer;font-size:14px}',
    '.avt-lin:last-child{border-bottom:0}.avt-lin>span{flex:1;min-width:0}.avt-lin b{display:block;font-size:15px;overflow-wrap:anywhere}.avt-lin small{display:block;font-size:13px;color:var(--mut)}',
    '.avt-lin strong{font-size:21px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.avt-gr{font-size:48px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}',
    '.avt-pe{position:fixed;left:0;right:0;bottom:0;z-index:100;background:var(--card);border-top:1px solid var(--bd);display:flex;gap:10px;padding:10px 12px calc(14px + env(safe-area-inset-bottom,0px))}',
    '.avt-bt{flex:1;min-height:50px;border-radius:25px;border:0;font-weight:800;font-size:15px;padding:0 14px;cursor:pointer;background:var(--laranja);color:#fff!important;box-shadow:0 3px 0 color-mix(in srgb,var(--laranja) 70%,#000)}',
    '.avt-bt:active{transform:translateY(3px);box-shadow:none}.avt-bt.cz{background:var(--surface);color:var(--txt)!important;box-shadow:0 3px 0 var(--bd)}',
    '.avt-bt.vd{background:#15803d;box-shadow:0 3px 0 #0d5a2a}.avt-bt[disabled]{background:var(--surface);color:var(--mut)!important;box-shadow:none;cursor:default;transform:none}',
    '.avt-campo{display:block;margin-bottom:14px}.avt-campo span{display:block;font-weight:700;font-size:14px;margin-bottom:6px}',
    '.avt-campo input,.avt-campo select,.avt textarea,.avt-bus{width:100%;min-height:50px;border:1px solid var(--bd);border-radius:14px;background:var(--card);padding:0 14px;font-size:16px;outline-color:var(--laranja)}',
    '.avt textarea{padding:12px 14px;min-height:104px;line-height:1.45;resize:vertical}',
    '.avt-bus{border-radius:25px;padding:0 18px;margin-bottom:10px}',
    '.avt-chips{display:flex;gap:7px;overflow-x:auto;margin:0 -14px 10px;padding:0 14px 4px;scrollbar-width:none}.avt-chips::-webkit-scrollbar{display:none}',
    '.avt-chips button{flex:none;min-height:44px;border-radius:22px;padding:0 15px;background:var(--card);border:1px solid var(--bd);font-weight:700;font-size:14px;cursor:pointer}.avt-chips .on{background:var(--laranja);border-color:var(--laranja);color:#fff}',
    '.avt-tit{font-weight:800;font-size:15px;margin:16px 4px 8px}',
    '.avt-evo{display:flex;align-items:flex-end;justify-content:center;gap:12px;margin-top:16px}.avt-evo button{flex:1;max-width:76px;border:0;background:none;padding:0;text-align:center;font-size:13px;cursor:pointer;font-weight:700}',
    '.avt-evo i{display:block;border-radius:10px 10px 0 0;background:color-mix(in srgb,var(--laranja) 35%,var(--card));margin:3px 0 5px}.avt-evo .velha i{background:var(--bd)}.avt-evo .on i{background:var(--laranja)}.avt-evo .on.velha i{background:var(--mut)}',
    '.avt-aviso{background:color-mix(in srgb,var(--erro) 9%,var(--card));border:1px solid color-mix(in srgb,var(--erro) 30%,var(--card));border-radius:14px;padding:12px 14px;margin-bottom:12px}',
    // Faixas presas no pé (vendas de 2026, versão nova) sobem para não cobrir os botões daqui.
    'body:has(.avt-pe) #gn-vendahist-faixa,body:has(#av-eq-nova) #gn-vendahist-faixa,body:has(.avt-pe) #gn-deploy-update-banner,body:has(#av-eq-nova) #gn-deploy-update-banner{bottom:calc(88px + env(safe-area-inset-bottom,0px))!important}',
    // …e a página ganha espaço no fim, para a faixa não tapar o último botão.
    'body:has(#gn-vendahist-faixa) .avt-corpo,body:has(#gn-deploy-update-banner) .avt-corpo,body:has(#gn-vendahist-faixa) #av-equipe,body:has(#gn-deploy-update-banner) #av-equipe{padding-bottom:240px!important}',
    '.avt-ok{color:#15803d;font-weight:800}:root[data-tema="escuro"] .avt-ok{color:#4ade80}.avt-ru{color:var(--erro);font-weight:800}'
  ].join('\n');
  function estilo() { if (document.getElementById('avt-css')) return; var s = document.createElement('style'); s.id = 'avt-css'; s.textContent = CSS; document.head.appendChild(s); }

  function cab(x, titulo, sub, voltar, extra) {
    var h = x.h;
    return h('div', { className: 'avt-cab let-cab' },
      h('button', { className: 'avt-vol', id: 'avt-voltar', onClick: voltar, 'aria-label': 'Voltar' }, '\u2039'),
      h('div', null, h('b', null, titulo), h('small', null, sub)), extra || null);
  }
  var timer = null, livreEm = 0, tipoCop = 'ind';

  /* x: { h, av, secao, sub, ir(q), doResumo, setDoResumo, mudar(campos), salvar(final), salvando, sair,
          funcionarios, carregandoNomes, cargos, crits, opcoes, AUTOAV, hoje, loja, nota:{pct,res,pontos,max}, deNovo } */
  function form(x) {
    estilo();
    var h = x.h, av = x.av, q = qDe(x.secao, x.sub);
    function sair() { clearTimeout(timer); timer = null; x.sair(); }
    function ir(n) { clearTimeout(timer); timer = null; x.setDoResumo(false); x.ir(n); window.scrollTo(0, 0); }
    function voltar() {
      if (x.doResumo) return ir(RESUMO);
      if (q <= 0) return sair();
      ir(q - 1);
    }
    // Tocou, marcou, passou. O intervalo curto deixa ver o que foi marcado; a folga depois dele
    // evita que um toque duplo responda também a pergunta seguinte.
    function responder(campos) {
      var agora = performance.now();  // e não a hora do aparelho, que pode ser acertada no meio
      if (agora < livreEm) return;
      livreEm = agora + 480;
      var nova = Object.assign({}, av, campos), volta = x.doResumo;
      x.mudar(campos);
      clearTimeout(timer);
      timer = setTimeout(function () { ir(volta ? RESUMO : q === AUTO ? RESUMO : primeira(nova, x.hoje)); }, 200);
    }
    historico(true, voltar);

    var quem = av.colaborador || 'Nova avaliação';
    var topo = cab(x, quem, [av.cargo || 'sem cargo', av.finalizada ? 'corrigindo a avaliação fechada' : ''].filter(Boolean).join(' · '), voltar,
      q > 0 ? h('button', { className: 'avt-sair', id: 'avt-sair', onClick: sair }, x.rotuloSair || 'Sair') : null);
    var corpo, pe = null;

    if (q === 0) {
      var nomes = av.colaborador && x.funcionarios.indexOf(av.colaborador) < 0 ? [av.colaborador].concat(x.funcionarios) : x.funcionarios;
      var sel = function (rot, id, val, ops, f) { return h('label', { className: 'avt-campo' }, h('span', null, rot),
        h('select', { id: id, value: val || '', onChange: function (e) { f(e.target.value); } }, h('option', { value: '' }, 'Selecionar\u2026'), ops.map(function (o) { return h('option', { key: o, value: o }, o); }))); };
      var inp = function (rot, id, val, tipo, f) { return h('label', { className: 'avt-campo' }, h('span', null, rot), h('input', { id: id, type: tipo, value: val || '', onChange: function (e) { f(e.target.value); } })); };
      var falta0 = window.gnAvalOQueFalta(av, x.hoje).filter(function (f) { return f.passo === 0; });
      corpo = h('div', { className: 'avt-corpo' },
        av.finalizada
          ? h('div', { className: 'avt-card', id: 'avt-fechada' }, h('b', null, av.colaborador || 'Sem nome'), h('div', { className: 'avt-mu' }, x.dataTxt(av.data)),
              h('div', { style: { marginTop: '8px' } }, 'Esta avaliação já foi fechada: aqui você só corrige as respostas. Para avaliar esta pessoa outra vez, use “Avaliar de novo” na ficha dela.'))
          : nomes.length ? sel('Funcionário', 'avt-nome', av.colaborador, nomes, function (v) { x.mudar({ colaborador: v }); })
            : inp(x.carregandoNomes ? 'Funcionário (carregando…)' : 'Nome do funcionário', 'avt-nome', av.colaborador, 'text', function (v) { x.mudar({ colaborador: v }); }),
        !av.finalizada || !av.cargo ? sel('Cargo ou setor', 'avt-cargo', av.cargo, x.cargos, function (v) {
          if (v === av.cargo) return;
          // As dez perguntas são do cargo: trocar apaga o que já foi respondido delas.
          if ((av.criteriosSetor || []).some(Boolean) && !confirm('Trocar o cargo apaga as respostas do setor já dadas. Trocar mesmo assim?')) { x.mudar({}); return; }
          x.mudar({ cargo: v, criteriosSetor: [] });
        }) : null,
        !av.finalizada ? inp('Data da avaliação', 'avt-data', av.data, 'date', function (v) { x.mudar({ data: v }); }) : null,
        inp('Quem está avaliando', 'avt-avaliador', av.avaliador, 'text', function (v) { x.mudar({ avaliador: v }); }),
        h('div', { className: 'avt-mu avt-c' }, 'São 12 perguntas. O que for respondido fica guardado, mesmo se sair no meio.'));
      pe = h('button', { className: 'avt-bt', id: 'avt-comecar', disabled: !av.finalizada && falta0.length > 0, onClick: function () { ir(primeira(av, x.hoje)); } },
        !av.finalizada && falta0.length ? 'Falta: ' + falta0.map(function (f) { return f.txt; }).join(', ') : primeira(av, x.hoje) === RESUMO ? 'Ver o resumo' : resposta(av, 1) ? 'Continuar' : 'Começar');
    } else if (q <= ULTIMA) {
      var crit = q > 2 ? x.crits[q - 3] : null;
      var ops = q === 1 ? x.opcoes.pontualidade : q === 2 ? x.opcoes.uniforme : crit ? crit.o.map(function (o) { return { pts: o.p, texto: o.tx }; }) : [];
      var atual = resposta(av, q);
      corpo = h('div', { className: 'avt-corpo' },
        h('div', { className: 'avt-c avt-mu', id: 'avt-pos' }, 'Pergunta ' + q + ' de ' + ULTIMA),
        h('div', { className: 'avt-barra' }, h('i', { style: { width: Math.round((q - 1) / ULTIMA * 100) + '%' } })),
        crit || q <= 2 ? h('h2', { id: 'avt-pergunta' }, q <= 2 ? P1[q - 1] : crit.t)
          : h('div', { className: 'avt-aviso' }, 'Escolha o cargo primeiro: as perguntas dependem dele. ', h('button', { className: 'avt-bt', style: { marginTop: '10px', width: '100%' }, onClick: function () { ir(0); } }, 'Escolher o cargo')),
        ops.map(function (o) {
          return h('button', { key: o.pts, className: 'avt-nota' + (atual === o.pts ? ' on' : ''), 'data-avt-n': o.pts, 'aria-pressed': atual === o.pts ? 'true' : 'false', onClick: function () {
            if (q === 1) return responder({ pontualidade: o.pts });
            if (q === 2) return responder({ uniforme: o.pts });
            var c = (av.criteriosSetor || []).slice(); c[q - 3] = o.pts; responder({ criteriosSetor: c });
          } }, h('em', null, o.pts), h('span', null, o.texto));
        }));
      if (atual) pe = h('button', { className: 'avt-bt cz', id: 'avt-seguir', onClick: function () { ir(x.doResumo ? RESUMO : q + 1); } }, x.doResumo ? 'Manter assim' : 'Seguir sem mudar');
    } else if (q === AUTO) {
      corpo = h('div', { className: 'avt-corpo' },
        h('div', { className: 'avt-c avt-mu', id: 'avt-pos' }, 'Autoavaliação'),
        h('div', { className: 'avt-barra' }, h('i', { style: { width: '100%' } })),
        h('h2', { id: 'avt-pergunta' }, 'Como o funcionário se avalia?'),
        h('div', { className: 'avt-c avt-mu', style: { marginBottom: '12px' } }, 'Quem responde é o funcionário, antes da conversa. Não entra na nota.'),
        x.AUTOAV.map(function (o) { return h('button', { key: o.key, className: 'avt-nota' + (av.autoavaliacao === o.key ? ' on' : ''), 'data-avt-n': o.key, onClick: function () { responder({ autoavaliacao: o.key }); } },
          h('em', null, o.key), h('span', null, h('b', { style: { display: 'block' } }, o.label), o.texto)); }));
      pe = h('button', { className: 'avt-bt cz', id: 'avt-seguir', onClick: function () { ir(RESUMO); } }, av.autoavaliacao ? 'Seguir sem mudar' : 'Pular');
    } else {
      var falta = window.gnAvalOQueFalta(av, x.hoje), n = x.nota;
      var linha = function (qq, t, v, sub) { return h('button', { key: qq, className: 'avt-lin', 'data-avt-q': qq, onClick: function () { ir(qq); if (qq) x.setDoResumo(true); } },
        h('span', null, h('b', null, t), h('small', null, sub || 'toque para mudar')), h('strong', v ? null : { className: 'avt-ru' }, v || 'falta')); };
      var linhas = []; for (var i = 1; i <= ULTIMA; i++) linhas.push(linha(i, i <= 2 ? P1[i - 1] : (x.crits[i - 3] || {}).t || 'Pergunta ' + (i - 2), resposta(av, i)));
      var auto = x.AUTOAV.filter(function (o) { return o.key === av.autoavaliacao; })[0];
      corpo = h('div', { className: 'avt-corpo' },
        falta.length
          ? h('div', { className: 'avt-aviso', id: 'av-falta', role: 'status' }, h('b', null, falta.length === 1 ? 'Falta 1 coisa para finalizar' : 'Faltam ' + falta.length + ' coisas para finalizar'), h('div', null, falta.map(function (f) { return f.txt; }).join(', ') + '.'))
          : h('div', { className: 'avt-card avt-c', id: 'avt-nota-final' }, h('div', { className: 'avt-gr', style: { color: n.res.cor } }, n.pct + '%'), h('div', { style: { fontWeight: 800, fontSize: '16px', marginTop: '8px' } }, n.res.label), h('div', { className: 'avt-mu' }, n.res.sub)),
        h('label', { className: 'avt-campo' }, h('span', null, 'O que ficou combinado'),
          h('textarea', { id: 'avt-plano', value: av.planoAcao || '', placeholder: 'O que melhorar até a próxima avaliação?', onChange: function (e) { x.mudar({ planoAcao: e.target.value }); } })),
        h('div', { className: 'avt-card lista' }, linhas),
        h('div', { className: 'avt-card lista' },
          linha(AUTO, 'Autoavaliação', av.autoavaliacao || '\u2014', auto ? auto.label.charAt(0) + auto.label.slice(1).toLowerCase() : 'não respondida, não é obrigatória'),
          linha(0, 'Nome, cargo e data', '\u203a', [av.cargo, x.dataTxt(av.data), av.avaliador].filter(Boolean).join(' · '))));
      pe = falta.length
        ? h('button', { className: 'avt-bt', id: 'avt-ir-falta', onClick: function () { ir(primeira(av, x.hoje)); } }, 'Ir para o que falta')
        : h('button', { className: 'avt-bt vd', id: 'avt-finalizar', onClick: function () { x.salvar(true); } }, x.salvando ? 'Salvando\u2026' : av.finalizada ? 'Salvar correção' : 'Finalizar com ' + n.pct + '%');
    }
    return h('div', { className: 'avt', id: 'avt-form', 'data-q': q }, topo, corpo, pe ? h('div', { className: 'avt-pe' }, pe) : null);
  }

  /* Fichas. x: { h, montada, avs, busca, setBusca, filtro, setFiltro, abrir(av), continuar(av), excluir(id), pct(av),
                  resultado(av), faixa(av), dataTxt, relatorio (fn ou null), copiado, falhou, textoRel } */
  function fichas(x) {
    estilo();
    var h = x.h, todas = pessoas(x.montada, x.avs), b = norm(x.busca);
    var vis = todas.filter(function (p) { return (!b || norm(p.nome).indexOf(b) >= 0) && (x.filtro === 'todos' || x.faixa(p.fechadas[0]) === x.filtro); });
    var rasc = x.avs.filter(function (a) { return !a.finalizada && (!b || norm(a.colaborador).indexOf(b) >= 0); });
    var lin = function (p) { var a = p.fechadas[0]; return h('button', { key: p.nome, className: 'avt-lin', 'data-avt-pessoa': p.nome, onClick: function () { x.abrir(a); } },
      h('span', null, h('b', null, p.nome), h('small', null, [a.cargo, x.dataTxt(a.data), FX[x.faixa(a)]].filter(Boolean).join(' · '))),
      h('strong', { style: { color: x.resultado(a).cor } }, Math.round(x.pct(a)) + '%')); };
    var bloco = function (tit, l) { return l.length ? [tit ? h('div', { className: 'avt-tit' }, tit) : null, h('div', { className: 'avt-card lista' }, l.map(lin))] : null; };
    return h('div', { className: 'avt', id: 'av-eq-feitas', style: { minHeight: '0' } }, h('div', { style: { padding: '2px 14px 10px' } },
      h('input', { className: 'avt-bus', id: 'avt-busca', type: 'text', placeholder: 'Buscar pelo nome', 'aria-label': 'Buscar pelo nome', value: x.busca, onChange: function (e) { x.setBusca(e.target.value); } }),
      h('div', { className: 'avt-chips' }, [['todos', 'Todos'], ['ouro', 'Ouro'], ['padrao', 'Padrão'], ['amarelo', 'Amarelo'], ['vermelho', 'Alerta']].map(function (f) {
        return h('button', { key: f[0], 'data-avt-filtro': f[0], className: x.filtro === f[0] ? 'on' : '', 'aria-pressed': x.filtro === f[0] ? 'true' : 'false', onClick: function () { x.setFiltro(f[0]); } }, f[1]); })),
      rasc.length && x.filtro === 'todos' ? [h('div', { className: 'avt-tit' }, 'Começadas e não fechadas'), h('div', { className: 'avt-card lista', id: 'avt-rascunhos' }, rasc.map(function (a) {
        return h('div', { key: a.id, className: 'avt-lin', style: { cursor: 'default', flexWrap: 'wrap' } }, h('span', { style: { flexBasis: '100%' } }, h('b', null, a.colaborador || 'Sem nome'), h('small', null, [a.cargo, x.dataTxt(a.data)].filter(Boolean).join(' · '))),
          h('button', { className: 'avt-sair', onClick: function () { x.excluir(a.id); } }, 'Excluir'),
          h('button', { className: 'avt-sair', style: { background: 'var(--laranja)', color: '#fff' }, onClick: function () { x.continuar(a); } }, 'Continuar')); }))] : null,
      vis.length ? [bloco(rasc.length && x.filtro === 'todos' ? 'Avaliadas' : '', vis.filter(function (p) { return p.naEquipe || !x.montada; })), x.montada ? bloco('Fora da Escala desta semana', vis.filter(function (p) { return !p.naEquipe; })) : null]
        : h('div', { className: 'avt-card avt-c avt-mu' }, todas.length ? 'Ninguém com esse nome ou nessa faixa.' : 'Nenhuma avaliação fechada ainda.'),
      x.relatorio && todas.length ? h('button', { className: 'avt-bt cz', id: 'avt-rel-loja', style: { width: '100%', marginTop: '6px' }, onClick: x.relatorio }, x.copiado ? 'Copiado! Cole no WhatsApp' : 'Copiar o relatório da loja') : null,
      x.falhou ? h('textarea', { readonly: true, value: x.textoRel(), style: { marginTop: '10px' } }) : null));
  }

  /* Ficha. x: { h, av, montada, avs, crits, opcoes, AUTOAV, pct, resultado, faixa, dataTxt, escolher(av), sair, corrigir, excluir,
                 deNovo, copiar(tipo), copiado, falhou, texto(), aberta, setAberta } */
  function ficha(x) {
    estilo();
    var h = x.h, av = x.av;
    var p = pessoas(x.montada, x.avs).filter(function (q) { return q.fechadas.some(function (a) { return a.id === av.id; }); })[0] || { nome: av.colaborador || 'Sem nome', fechadas: [av] };
    var asc = p.fechadas.slice().reverse(), pos = asc.map(function (a) { return a.id; }).indexOf(av.id), ant = pos > 0 ? asc[pos - 1] : null;
    var n = Math.round(x.pct(av)), res = x.resultado(av), dq = destaques(av, x.crits);
    var comp = ant && window.gnAvalComparavel(av, ant), d = comp ? n - Math.round(x.pct(ant)) : 0;
    var mes = function (iso) { return ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+String(iso).slice(5, 7) - 1] + '/' + String(iso).slice(2, 4); };
    var ini = Math.max(0, Math.min(pos - 2, asc.length - 5)), mostra = asc.slice(ini, ini + 5);
    var temVelha = mostra.some(function (a) { return !window.gnAvalRegraAtual(a); }) && mostra.some(window.gnAvalRegraAtual);
    historico(true, x.sair);
    var texto = function (q) { var v = resposta(av, q), l = q === 1 ? x.opcoes.pontualidade : q === 2 ? x.opcoes.uniforme : ((x.crits[q - 3] || {}).o || []).map(function (o) { return { pts: o.p, texto: o.tx }; });
      return ((l.filter(function (o) { return o.pts === v; })[0]) || {}).texto || 'sem resposta'; };
    var qs = []; for (var i = 1; i <= ULTIMA; i++) qs.push(i);
    var auto = x.AUTOAV.filter(function (o) { return o.key === av.autoavaliacao; })[0];
    var bloco = function (rot, val) { return h('div', { style: { marginTop: '10px' } }, h('div', { className: 'avt-mu' }, rot), h('div', { style: { fontWeight: 700, fontSize: '15px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, val)); };
    var acao = function (id, t, f, cor) { return h('button', { className: 'avt-lin', id: id, onClick: f }, h('span', null, h('b', cor ? { className: cor } : null, t)), h('strong', { className: 'avt-mu' }, '\u203a')); };
    return h('div', { className: 'avt', id: 'avt-ficha' },
      cab(x, p.nome, av.cargo || 'sem cargo', x.sair),
      h('div', { className: 'avt-corpo' },
        h('div', { className: 'avt-card avt-c' },
          h('div', { className: 'avt-gr', style: { color: res.cor } }, n + '%'),
          h('div', { style: { fontWeight: 800, fontSize: '16px', marginTop: '8px' } }, res.label),
          h('div', { className: 'avt-mu' }, res.sub),
          h('div', { style: { marginTop: '8px' } }, (pos === asc.length - 1 ? 'Última avaliação, em ' : 'Avaliação de ') + x.dataTxt(av.data)),
          h('div', { id: 'avt-delta', className: comp && d > 0 ? 'avt-ok' : comp && d < 0 ? 'avt-ru' : 'avt-mu' }, !ant ? 'Primeira avaliação' : !comp ? 'A anterior é da regra antiga da nota, não dá para comparar' : d ? (d > 0 ? 'Subiu ' : 'Caiu ') + Math.abs(d) + (Math.abs(d) === 1 ? ' ponto' : ' pontos') : 'Igual à anterior'),
          asc.length > 1 ? h('div', { className: 'avt-evo' }, mostra.map(function (a) { var v = Math.round(x.pct(a)); return h('button', { key: a.id, 'data-avt-av': a.id, className: (a.id === av.id ? 'on' : '') + (window.gnAvalRegraAtual(a) ? '' : ' velha'), 'aria-label': 'Avaliação de ' + x.dataTxt(a.data) + ', ' + v + '%', onClick: function () { x.escolher(a); } },
            v + '%', h('i', { style: { height: Math.max(4, v) + 'px' } }), mes(a.data)); })) : null,
          asc.length > mostra.length ? h('div', { className: 'avt-mu' }, 'Mostrando ' + mostra.length + ' de ' + asc.length + ' avaliações') : null,
          temVelha ? h('div', { className: 'avt-mu', style: { marginTop: '6px' } }, 'Em cinza: regra antiga, que dava notas mais altas.') : null),
        h('div', { className: 'avt-card', id: 'avt-destaques' },
          dq ? dq.iguais ? bloco('Respostas', 'Todas com nota ' + dq.iguais) : [bloco('Melhor ponto', dq.melhor.t + ' (' + dq.melhor.v + ')'), bloco('Precisa melhorar', dq.pior.t + ' (' + dq.pior.v + ')')] : null,
          bloco('Combinado', String(av.planoAcao || '').trim() || 'Nada anotado'),
          auto ? bloco('Como a pessoa se avaliou', auto.label.charAt(0) + auto.label.slice(1).toLowerCase()) : null,
          av.avaliador ? bloco('Quem avaliou', av.avaliador) : null),
        h('div', { className: 'avt-card lista' },
          h('button', { className: 'avt-lin', id: 'avt-ver-resp', 'aria-expanded': x.aberta ? 'true' : 'false', onClick: function () { x.setAberta(!x.aberta); } }, h('span', null, h('b', null, 'As 12 respostas')), h('strong', { className: 'avt-mu' }, x.aberta ? '\u2212' : '+')),
          x.aberta ? qs.map(function (q) { return h('div', { key: q, className: 'avt-lin', 'data-avt-resp': q, style: { cursor: 'default' } }, h('span', null, h('b', null, q <= 2 ? P1[q - 1] : (x.crits[q - 3] || {}).t || 'Pergunta ' + (q - 2)), h('small', null, texto(q))), h('strong', null, resposta(av, q) || '\u2014')); }) : null),
        h('div', { className: 'avt-card lista' },
          acao('avt-corrigir', 'Corrigir uma resposta', x.corrigir),
          asc.length > 1 ? acao('avt-copiar-evo', 'Copiar a evolução para o WhatsApp', function () { tipoCop = 'evo'; x.copiar('evo', asc); }) : null,
          acao('avt-excluir', 'Excluir esta avaliação', x.excluir, 'avt-ru')),
        x.falhou ? h('div', { className: 'avt-card' }, 'Não consegui copiar sozinho. Toque no texto, selecione tudo e copie:', h('textarea', { readonly: true, value: x.texto(tipoCop, asc), style: { marginTop: '8px' } })) : null),
      h('div', { className: 'avt-pe' },
        h('button', { className: 'avt-bt cz', id: 'avt-copiar', onClick: function () { tipoCop = 'ind'; x.copiar('ind', asc); } }, x.copiado ? 'Copiado! Cole lá' : 'WhatsApp'),
        h('button', { className: 'avt-bt', id: 'av-det-novo', onClick: x.deNovo }, 'Avaliar de novo')));
  }

  estilo();
  window.gnAvalTela = { RESUMO: RESUMO, P1: P1, dadosOk: dadosOk, resposta: resposta, parar: function () { clearTimeout(timer); timer = null; }, qDe: qDe, posDe: posDe, primeira: primeira, pessoas: pessoas, destaques: destaques, form: form, fichas: fichas, ficha: ficha, historico: historico };
})();
