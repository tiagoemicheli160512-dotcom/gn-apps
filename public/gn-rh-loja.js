/* ── 👥 RH da loja (13/12/2026) ───────────────────────────────────────────────────────────
   "Quero olhar um pouco mais para os funcionários, principalmente hoje que a gente já tem as
   informações de falta, de atestado [...] colocar uma abazinha só RH dentro do home das lojas
   [...] quais funcionários têm dado mais problema na loja, o que a gerente tem feito." — pedido
   do dono; proposta aprovada em 13/12 ("Começar a parte 1").

   PARTE 1 = SÓ LEITURA. Nada aqui grava no banco. Junta, por funcionário, o que a loja já lança:
     - Escala (gn_comissoes.all_data[semana].funcs[].dias): FALTA, ATESTADO, SUSPENSÃO,
       JUSTIFICATIVA por dia, nas últimas 8 semanas (a de hoje conta só até hoje);
     - documentos com foto lançados na Escala (funcs[].docs): só o TIPO e a semana de
       ADVERTÊNCIA, SUSPENSÃO e DEMISSÃO — a foto não é baixada pra esta tela;
     - a última avaliação finalizada do app Avaliações (gn_avaliacoes_colab), com o plano de
       ação que a gerente escreveu nela; nota e faixa pelas MESMAS contas do app
       (gn-avaliacoes-pesos.js: gnAvalPct / gnAvalFaixa);
     - a experiência de 45/90 dias (inicio_contrato, aval_exp_45/90).
   Atestado aparece só como DIAS e VEZES. Motivo, CID e a foto do atestado ficam fora de
   propósito: é dado de saúde e a gerente não precisa disso pra agir.

   Quem vê (decisão da proposta): gerente e sub-gerente, só a própria loja; mestre e
   supervisor, a loja que estiverem olhando (escolhem no seletor). Maglia fora (CLAUDE.md:
   pedido não citou a Maglia).

   "Pede atenção" — regra fixa, a mesma pras 11 lojas, mostrada na tela junto do nome:
     - 3 faltas ou mais nas 8 semanas, ou 2 ou mais nas últimas 2 semanas;
     - qualquer suspensão (dia de SUSPENSÃO na Escala);
     - atestado em 3 ocasiões diferentes ou mais (dias seguidos contam como uma);
     - última avaliação na faixa vermelha.
   A ordem é por peso: falta 3, suspensão 4, ocasião de atestado 1, avaliação vermelha 3.

   PARTE 2 (ainda não feita, precisa de tabela nova): registrar atraso e o que a gerente fez
   (conversa, advertência, elogio). Por isso a ficha diz que atraso ainda não é registrado. */
(function (G) {
  'use strict';

  const SEMANAS = 8;
  const STATUS = {
    'FALTA':         { cod: 'falta', ico: '❌', label: 'Falta' },
    'ATESTADO':      { cod: 'atest', ico: '📄', label: 'Atestado' },
    'SUSPENSÃO':     { cod: 'susp',  ico: '🚫', label: 'Suspensão' },
    'JUSTIFICATIVA': { cod: 'just',  ico: '📝', label: 'Justificativa' },
  };
  const DOCS_ACAO = { ADVERTENCIA: 'Advertência', SUSPENSAO: 'Suspensão', DEMISSAO: 'Carta de demissão' };
  const CARGOS = ['gerente', 'sub_gerente', 'supervisor', 'mestre'];
  const AVAL_EM_DIA_DIAS = 90;

  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const ddmm = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  function podeVer(sess, loja) {
    if (!sess || !loja || loja === 'GERAL' || loja === 'MAGLIA') return false;
    const cargo = String(sess.cargo || '').toLowerCase();
    return CARGOS.includes(cargo) || !!((sess.permissoes || {}).master);
  }

  // Índices das semanas da janela, a de hoje por último.
  function janela(cal, hojeISO, n) {
    const idxHoje = cal.findIndex(w => (w.days || []).some(d => iso(d.y, d.m, d.d) === hojeISO));
    if (idxHoje < 0) return null;
    const idxs = [];
    for (let i = Math.max(0, idxHoje - (n || SEMANAS) + 1); i <= idxHoje; i++) idxs.push(i);
    const d0 = cal[idxs[0]].days[0];
    return { idxs, idxHoje, de: iso(d0.y, d0.m, d0.d), ate: hojeISO };
  }

  function funcsDaSemana(wd) {
    return (wd && Array.isArray(wd.funcs) ? wd.funcs : [])
      .filter(f => f && !f._removidoEm && !f.arquivado && String(f.nome || '').trim());
  }

  function ultimaAvaliacao(avaliacoes, chaves) {
    let melhor = null;
    (Array.isArray(avaliacoes) ? avaliacoes : []).forEach(a => {
      if (!a || !a.finalizada || !chaves.has(norm(a.colaborador))) return;
      if (!melhor || String(a.data || '') > String(melhor.data || '')) melhor = a;
    });
    return melhor;
  }

  /* Cálculo puro (roda no navegador e no node). Entradas:
       allData     — só as semanas da janela bastam ({ "49": {funcs:[…]}, … });
       avaliacoes  — array do gn_avaliacoes_colab.all_data da loja;
       hojeISO, cal (COMISSOES_CAL), aval: { pct(av), faixa(av) } (as do app Avaliações). */
  function calcular(o) {
    const cal = o.cal || G.COMISSOES_CAL || [];
    const hoje = o.hojeISO;
    const jan = janela(cal, hoje, o.semanas);
    if (!jan) return null;
    const allData = o.allData || {};
    const pct = (o.aval && o.aval.pct) || G.gnAvalPct || null;
    const faixaDe = (o.aval && o.aval.faixa) || G.gnAvalFaixa || null;

    // Quem está na loja hoje: a última semana gravada da janela (semana sem registro
    // próprio herda a anterior no app, então a última gravada é a escala que vale).
    let idxAtual = null;
    for (let k = jan.idxs.length - 1; k >= 0; k--) {
      if (funcsDaSemana(allData[String(jan.idxs[k])]).length) { idxAtual = jan.idxs[k]; break; }
    }
    const pessoas = new Map();    // chave normalizada do nome atual → pessoa
    const apelido = new Map();    // nome antigo/atual normalizado → chave
    if (idxAtual != null) {
      funcsDaSemana(allData[String(idxAtual)]).forEach(f => {
        const chave = norm(f.nome);
        if (pessoas.has(chave)) return;
        const nomes = new Set([chave]);
        (Array.isArray(f._nomesAnteriores) ? f._nomesAnteriores : []).forEach(n => { if (norm(n)) nomes.add(norm(n)); });
        nomes.forEach(n => { if (!apelido.has(n)) apelido.set(n, chave); });
        pessoas.set(chave, {
          nome: String(f.nome).trim(), setor: f.setor || '', tipo: f.tipo || '', nomes,
          inicio: f.inicio_contrato || '', exp45: f.aval_exp_45 || null, exp90: f.aval_exp_90 || null,
          faltas: 0, faltasRecentes: 0, atestDias: 0, atestVezes: 0, suspDias: 0, suspVezes: 0,
          justDias: 0, semanas: [], acoes: [], _ult: null,
        });
      });
    }

    const recentes = new Set(jan.idxs.slice(-2));
    let semanasGravadas = 0;
    jan.idxs.forEach(idx => {
      const wd = allData[String(idx)];
      const funcs = funcsDaSemana(wd);
      if (!funcs.length) {   // semana sem registro: quebra as sequências (não dá pra saber)
        pessoas.forEach(p => { p._ult = null; });
        return;
      }
      semanasGravadas++;
      const dias = (cal[idx].days || []).map(d => iso(d.y, d.m, d.d));
      const vistos = new Set();
      funcs.forEach(f => {
        const chave = apelido.get(norm(f.nome));
        if (!chave || vistos.has(chave)) return;
        vistos.add(chave);
        const p = pessoas.get(chave);
        const sem = { idx, ini: dias[0], falta: 0, atest: 0, susp: 0, just: 0 };
        (Array.isArray(f.dias) ? f.dias : []).forEach((st, i) => {
          if (!dias[i] || dias[i] > hoje) return;
          const s = STATUS[st];
          if (!s) { p._ult = null; return; }
          sem[s.cod]++;
          if (s.cod === 'falta') { p.faltas++; if (recentes.has(idx)) p.faltasRecentes++; }
          else if (s.cod === 'atest') { p.atestDias++; if (p._ult !== 'atest') p.atestVezes++; }
          else if (s.cod === 'susp') { p.suspDias++; if (p._ult !== 'susp') p.suspVezes++; }
          else if (s.cod === 'just') p.justDias++;
          p._ult = s.cod;
        });
        if (sem.falta || sem.atest || sem.susp || sem.just) p.semanas.push(sem);
        const docs = f.docs && typeof f.docs === 'object' ? f.docs : {};
        Object.keys(DOCS_ACAO).forEach(t => { if (docs[t]) p.acoes.push({ tipo: t, label: DOCS_ACAO[t], semana: dias[0] }); });
      });
      // Quem não apareceu nesta semana também quebra a sequência.
      pessoas.forEach((p, k) => { if (!vistos.has(k)) p._ult = null; });
    });

    const lista = [];
    let avalEmDia = 0;
    pessoas.forEach(p => {
      delete p._ult;
      const av = ultimaAvaliacao(o.avaliacoes, p.nomes);
      if (av) {
        const dias = av.data ? diasEntre(String(av.data).slice(0, 10), hoje) : null;
        p.aval = {
          data: String(av.data || '').slice(0, 10), dias,
          pct: pct ? Math.round(pct(av)) : null,
          faixa: faixaDe ? faixaDe(av) : null,
          plano: String(av.planoAcao || '').trim(),
          avaliador: av.avaliador || '',
        };
        if (dias != null && dias <= AVAL_EM_DIA_DIAS) avalEmDia++;
      } else p.aval = null;

      if (p.inicio && /^\d{4}-\d{2}-\d{2}/.test(p.inicio)) {
        const d = diasEntre(p.inicio.slice(0, 10), hoje);
        if (d >= 0 && d <= 100) p.exp = { dias: d, inicio: p.inicio.slice(0, 10) };
      }

      const m = [];
      let pontos = p.faltas * 3 + p.suspVezes * 4 + p.atestVezes;
      if (p.faltas >= 3) m.push(plural(p.faltas, 'falta', 'faltas') + ' em 8 semanas');
      else if (p.faltasRecentes >= 2) m.push(plural(p.faltasRecentes, 'falta', 'faltas') + ' nas últimas 2 semanas');
      if (p.suspVezes) m.push(p.suspVezes === 1 ? 'suspensão' : p.suspVezes + ' suspensões');
      if (p.atestVezes >= 3) m.push('atestado ' + p.atestVezes + ' vezes');
      if (p.aval && p.aval.faixa === 'vermelho') { m.push('avaliação ' + (p.aval.pct != null ? p.aval.pct + '%' : 'vermelha')); pontos += 3; }
      p.motivos = m;
      p.pontos = pontos;
      p.semanas.reverse();   // mais recente primeiro
      delete p.nomes;
      lista.push(p);
    });
    lista.sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome, 'pt-BR'));

    const tot = lista.reduce((t, p) => {
      t.faltas += p.faltas; t.atestDias += p.atestDias; t.suspDias += p.suspDias; return t;
    }, { faltas: 0, atestDias: 0, suspDias: 0 });

    return {
      janela: jan, pessoas: lista, atencao: lista.filter(p => p.motivos.length),
      totais: Object.assign(tot, {
        pessoas: lista.length, avalEmDia, semanasGravadas,
        // 10+ pessoas e nem uma falta ou atestado em 8 semanas: mais provável a Escala não
        // estar sendo marcada do que a equipe não ter faltado (Itaquera, 13/12/2026).
        semMarcacao: lista.length >= 10 && tot.faltas + tot.atestDias + tot.suspDias === 0,
      }),
    };
  }

  // ── Tela ──────────────────────────────────────────────────────────────────────────────
  const FAIXA = {
    ouro:     { emoji: '🥇', cor: '#B8860B' },
    padrao:   { emoji: '✅', cor: '#15803d' },
    amarelo:  { emoji: '⚠️', cor: '#b45309' },
    vermelho: { emoji: '🔴', cor: '#b91c1c' },
  };
  const ID = 'gn-rh-loja';

  function chips(p) {
    const c = [];
    if (p.faltas) c.push(['❌ ' + plural(p.faltas, 'falta', 'faltas'), '#b91c1c']);
    if (p.suspVezes) c.push(['🚫 ' + (p.suspVezes === 1 ? 'suspensão' : p.suspVezes + ' suspensões'), '#c2410c']);
    if (p.atestDias) c.push(['📄 atestado ' + plural(p.atestDias, 'dia', 'dias'), '#b45309']);
    if (p.aval && p.aval.pct != null) {
      const f = FAIXA[p.aval.faixa] || FAIXA.padrao;
      c.push([f.emoji + ' ' + p.aval.pct + '%', f.cor]);
    }
    return c.map(([t, cor]) => `<span class="rhl-chip" style="color:${cor};border-color:${cor}55">${esc(t)}</span>`).join('');
  }

  function ficha(p) {
    const linhas = [];
    if (p.semanas.length) {
      linhas.push('<div class="rhl-sub">Semana a semana</div>' + p.semanas.map(s => {
        const partes = [];
        if (s.falta) partes.push('❌ ' + plural(s.falta, 'falta', 'faltas'));
        if (s.susp) partes.push('🚫 ' + plural(s.susp, 'dia', 'dias') + ' de suspensão');
        if (s.atest) partes.push('📄 ' + plural(s.atest, 'dia', 'dias') + ' de atestado');
        if (s.just) partes.push('📝 ' + plural(s.just, 'justificativa', 'justificativas'));
        return `<div class="rhl-lin"><b>${ddmm(s.ini)}</b> ${partes.join(' · ')}</div>`;
      }).join(''));
    } else linhas.push('<div class="rhl-lin">Nenhuma falta, atestado ou suspensão nas 8 semanas.</div>');

    linhas.push('<div class="rhl-sub">Última avaliação</div>');
    if (p.aval) {
      const f = FAIXA[p.aval.faixa] || null;
      const velha = p.aval.dias != null && p.aval.dias > AVAL_EM_DIA_DIAS;
      linhas.push(`<div class="rhl-lin">${f ? f.emoji + ' ' : ''}${p.aval.pct != null ? '<b>' + p.aval.pct + '%</b> · ' : ''}${ddmm(p.aval.data)}${p.aval.avaliador ? ' · por ' + esc(p.aval.avaliador) : ''}${velha ? ` <span class="rhl-alerta">há ${p.aval.dias} dias, vale avaliar de novo</span>` : ''}</div>`);
      linhas.push(p.aval.plano
        ? `<div class="rhl-lin"><b>Plano de ação combinado:</b> ${esc(p.aval.plano)}</div>`
        : '<div class="rhl-lin rhl-mudo">A avaliação não tem plano de ação escrito.</div>');
    } else linhas.push('<div class="rhl-lin rhl-mudo">Ainda não foi avaliado no app Avaliações.</div>');

    if (p.exp) {
      const e45 = p.exp45 ? `✅ ${esc(p.exp45.decisao || 'feita')}` : (p.exp.dias >= 40 ? '<span class="rhl-alerta">pendente</span>' : 'ainda não');
      const e90 = p.exp90 ? `✅ ${esc(p.exp90.decisao || 'feita')}` : (p.exp.dias >= 85 ? '<span class="rhl-alerta">pendente</span>' : 'ainda não');
      linhas.push(`<div class="rhl-sub">Experiência</div><div class="rhl-lin">Começou em ${ddmm(p.exp.inicio)} (${p.exp.dias} dias) · 45 dias: ${e45} · 90 dias: ${e90}</div>`);
    }

    linhas.push('<div class="rhl-sub">O que já foi feito</div>');
    linhas.push(p.acoes.length
      ? p.acoes.map(a => `<div class="rhl-lin">📎 ${esc(a.label)} lançada na Escala, semana de ${ddmm(a.semana)}</div>`).join('')
      : '<div class="rhl-lin rhl-mudo">Nenhuma advertência ou suspensão lançada com foto na Escala.</div>');
    linhas.push('<div class="rhl-lin rhl-mudo">Atraso e conversas ainda não são registrados no sistema.</div>');
    return linhas.join('');
  }

  function linhaPessoa(p, i, lista) {
    return `<div class="rhl-pessoa" data-rhl="${lista}-${i}">
      <div class="rhl-cab" onclick="gnRhLoja.alternar(this)">
        <div class="rhl-nome">${esc(p.nome)}<span class="rhl-setor">${esc(p.setor)}</span></div>
        ${p.motivos.length ? `<div class="rhl-motivos">${esc(p.motivos.join(' · '))}</div>` : ''}
        <div class="rhl-chips">${chips(p)}</div>
      </div>
      <div class="rhl-ficha" style="display:none">${ficha(p)}</div>
    </div>`;
  }

  function html(r, nomeLoja) {
    if (!r) return '<div class="rhl-vazio">Não deu pra montar o calendário das semanas.</div>';
    const t = r.totais;
    const outros = r.pessoas.filter(p => !p.motivos.length);
    return `
      <div class="rhl-periodo">Últimas 8 semanas · ${ddmm(r.janela.de)} a ${ddmm(r.janela.ate)}</div>
      <div class="rhl-numeros">
        <div><b>${t.faltas}</b><span>faltas</span></div>
        <div><b>${t.atestDias}</b><span>dias de atestado</span></div>
        <div><b>${t.suspDias}</b><span>dias de suspensão</span></div>
        <div><b>${t.avalEmDia}/${t.pessoas}</b><span>avaliados em 90 dias</span></div>
      </div>
      ${t.semMarcacao ? `<div class="rhl-aviso">Nenhuma falta, atestado ou suspensão marcada na Escala em 8 semanas, com ${t.pessoas} pessoas. Vale conferir se a Escala está sendo marcada todo dia.</div>` : ''}
      ${!t.pessoas ? '<div class="rhl-vazio">A Escala desta loja não tem ninguém nas últimas 8 semanas.</div>' : ''}
      ${t.pessoas ? `<div class="rhl-titulo">⚠️ Pede atenção (${r.atencao.length})</div>
      ${r.atencao.length ? r.atencao.map((p, i) => linhaPessoa(p, i, 'a')).join('') : '<div class="rhl-vazio">Ninguém pede atenção nas 8 semanas.</div>'}
      <details class="rhl-todos"><summary>Toda a equipe (${outros.length})</summary>
        ${outros.map((p, i) => linhaPessoa(p, i, 't')).join('')}
      </details>` : ''}
      <div class="rhl-rodape">Toque no nome pra ver a ficha. Atestado mostra só os dias, sem motivo. Pede atenção: 3 faltas ou mais em 8 semanas (ou 2 nas últimas 2), suspensão, atestado em 3 ocasiões ou avaliação vermelha.</div>`;
  }

  const CSS = `
    #${ID}{position:fixed;inset:0;z-index:99990;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
    #${ID} .rhl-caixa{background:var(--s1,#F5F6F8);color:var(--t1,#1A1D23);width:100%;max-width:560px;max-height:92vh;overflow-y:auto;border-radius:16px 16px 0 0;padding:16px 14px 28px;box-sizing:border-box}
    #${ID} .rhl-topo{display:flex;align-items:center;gap:8px;margin-bottom:4px}
    #${ID} .rhl-topo h2{font-size:17px;margin:0;flex:1}
    #${ID} .rhl-fechar{border:none;background:var(--s4,#EEF1F4);color:var(--t1,#1A1D23);border-radius:8px;padding:6px 12px;font:inherit;font-weight:700;cursor:pointer}
    #${ID} .rhl-periodo{font-size:12px;color:var(--t3,#6B7280);margin-bottom:10px}
    #${ID} .rhl-numeros{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px}
    #${ID} .rhl-numeros div{background:var(--s2,#fff);border:1px solid var(--s5,#E1E4E9);border-radius:10px;padding:8px 4px;text-align:center}
    #${ID} .rhl-numeros b{display:block;font-size:18px}
    #${ID} .rhl-numeros span{display:block;font-size:10px;color:var(--t3,#6B7280);line-height:1.2}
    #${ID} .rhl-aviso{background:rgba(180,83,9,.1);border:1px solid rgba(180,83,9,.35);color:var(--t1,#1A1D23);border-radius:10px;padding:9px 11px;font-size:12.5px;margin-bottom:12px;line-height:1.45}
    #${ID} .rhl-titulo{font-size:13px;font-weight:800;margin:6px 0 8px}
    #${ID} .rhl-pessoa{background:var(--s2,#fff);border:1px solid var(--s5,#E1E4E9);border-radius:10px;margin-bottom:6px;overflow:hidden}
    #${ID} .rhl-cab{padding:9px 11px;cursor:pointer}
    #${ID} .rhl-nome{font-weight:700;font-size:14px;overflow-wrap:anywhere}
    #${ID} .rhl-setor{font-weight:400;font-size:11px;color:var(--t3,#6B7280);margin-left:6px}
    #${ID} .rhl-motivos{font-size:12px;color:#b91c1c;margin-top:2px}
    #${ID} .rhl-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}
    #${ID} .rhl-chip{font-size:11px;font-weight:700;border:1px solid;border-radius:999px;padding:1px 7px}
    #${ID} .rhl-ficha{padding:2px 11px 10px;border-top:1px solid var(--s5,#E1E4E9)}
    #${ID} .rhl-sub{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--t3,#6B7280);margin:9px 0 3px}
    #${ID} .rhl-lin{font-size:12.5px;line-height:1.45;margin:2px 0;overflow-wrap:anywhere}
    #${ID} .rhl-mudo{color:var(--t3,#6B7280)}
    #${ID} .rhl-alerta{color:#b45309;font-weight:700}
    #${ID} .rhl-todos{margin-top:10px}
    #${ID} .rhl-todos summary{cursor:pointer;font-size:13px;font-weight:800;margin-bottom:8px}
    #${ID} .rhl-vazio{font-size:12.5px;color:var(--t3,#6B7280);padding:6px 2px}
    #${ID} .rhl-rodape{font-size:11px;color:var(--t3,#6B7280);margin-top:12px;line-height:1.45}`;

  function montarFolha(titulo, corpo) {
    fechar();
    if (!document.getElementById(ID + '-css')) {
      const st = document.createElement('style');
      st.id = ID + '-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    const f = document.createElement('div');
    f.id = ID;
    f.onclick = e => { if (e.target === f) fechar(); };
    f.innerHTML = `<div class="rhl-caixa"><div class="rhl-topo"><h2>${esc(titulo)}</h2>
      <button class="rhl-fechar" onclick="gnRhLoja.fechar()">Fechar</button></div>
      <div class="rhl-corpo">${corpo}</div></div>`;
    document.body.appendChild(f);
    return f;
  }
  function fechar() { const f = document.getElementById(ID); if (f) f.remove(); }
  function alternar(cab) {
    const fi = cab && cab.parentNode && cab.parentNode.querySelector('.rhl-ficha');
    if (fi) fi.style.display = fi.style.display === 'none' ? '' : 'none';
  }

  /* Abre a tela. ctx: { sess, loja (userKey), comKey, nomeLoja, sbUrl, headers, fetchJson, hojeISO } */
  async function abrir(ctx) {
    if (!ctx || !podeVer(ctx.sess, ctx.loja)) return null;
    const titulo = '👥 RH · ' + (ctx.nomeLoja || ctx.loja);
    montarFolha(titulo, '<div class="rhl-vazio">Carregando a equipe…</div>');
    const hojeISO = ctx.hojeISO || (() => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); })();
    const jan = janela(G.COMISSOES_CAL || [], hojeISO);
    const corpo = () => document.querySelector('#' + ID + ' .rhl-corpo');
    if (!jan) { if (corpo()) corpo().innerHTML = html(null); return null; }
    // Só as 8 semanas da janela, não o histórico inteiro da loja.
    const sel = jan.idxs.map(i => `s${i}:all_data->"${i}"`).join(',');
    const [rowsEsc, rowsAval] = await Promise.all([
      ctx.fetchJson(`${ctx.sbUrl}/rest/v1/gn_comissoes?loja=eq.${encodeURIComponent(ctx.comKey)}&select=${encodeURIComponent(sel)}`, ctx.headers, 'rhLoja:escala', null),
      ctx.fetchJson(`${ctx.sbUrl}/rest/v1/gn_avaliacoes_colab?loja=eq.${encodeURIComponent(ctx.loja)}&select=all_data`, ctx.headers, 'rhLoja:aval', null),
    ]);
    if (!document.getElementById(ID)) return null;   // fechou enquanto carregava
    if (!Array.isArray(rowsEsc)) {
      corpo().innerHTML = '<div class="rhl-vazio">Não deu pra carregar a Escala agora. Feche e abra de novo em instantes.</div>';
      return null;
    }
    const r0 = rowsEsc[0] || {};
    const allData = {};
    jan.idxs.forEach(i => { if (r0['s' + i]) allData[String(i)] = r0['s' + i]; });
    const avaliacoes = Array.isArray(rowsAval) && rowsAval[0] && Array.isArray(rowsAval[0].all_data) ? rowsAval[0].all_data : [];
    const r = calcular({ allData, avaliacoes, hojeISO });
    corpo().innerHTML = html(r, ctx.nomeLoja) +
      (Array.isArray(rowsAval) ? '' : '<div class="rhl-aviso">As avaliações não carregaram agora; o resto está certo.</div>');
    return r;
  }

  G.gnRhLoja = { calcular, janela, podeVer, html, abrir, fechar, alternar, norm, SEMANAS };
})(typeof window !== 'undefined' ? window : globalThis);
