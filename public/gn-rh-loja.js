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

   PARTE 2 (13/12/2026, "Pode seguir para as próximas etapas. E publicar."): OCORRÊNCIAS —
   atraso (com minutos) e o que a gerência fez (conversa, advertência verbal ou escrita,
   suspensão, elogio), com data e texto. Tabela gn_rh_ocorrencias, fechada para a chave pública;
   lê e grava só pelas funções gn_rh_ocorrencias_listar / gn_rh_ocorrencia_salvar /
   gn_rh_ocorrencia_apagar, que conferem o crachá de sessão e a loja (migração
   20261213150000). Sem crachá no aparelho, a tela mostra o resto e um botão que pede a senha
   uma vez (gnRpcCracha). Entram na regra:
     - 3 atrasos ou mais nas 8 semanas também pedem atenção (peso 1 cada);
     - quem pede atenção e não tem nenhuma ação registrada (ocorrência que não seja atraso ou
       elogio, nem advertência/suspensão com foto na Escala) ganha a linha "nenhuma ação
       registrada" — é a pergunta do dono: o que a gerente fez.

   VISÃO DA REDE (13/12/2026, "Pode fazer a visão da rede"): mestre e supervisor em "Todas as
   lojas" ganham "👥 RH das lojas" — uma linha por loja que opera (sem inativas e sem a Maglia):
   quem pede atenção, quantos sem ação registrada, faltas, atrasos, dias de atestado, avaliados
   em 90 dias e o aviso de Escala sem marcação. A mesma regra da tela da loja (calcular), loja a
   loja. Tocar na linha abre o RH daquela loja, com "← Lojas" pra voltar. Só leitura. */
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
  const TIPOS = {
    atraso:              { ico: '⏰', label: 'Atraso' },
    conversa:            { ico: '💬', label: 'Conversa' },
    advertencia_verbal:  { ico: '🗣️', label: 'Advertência verbal' },
    advertencia_escrita: { ico: '📝', label: 'Advertência escrita' },
    suspensao:           { ico: '🚫', label: 'Suspensão' },
    elogio:              { ico: '👏', label: 'Elogio' },
  };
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

  // Rede: só mestre e supervisor (outros cargos GERAL, como compras, não).
  function podeVerRede(sess) {
    const cargo = String(sess && sess.cargo || '').toLowerCase();
    return cargo === 'mestre' || cargo === 'supervisor';
  }

  // Resumo de uma loja a partir do resultado de calcular (null = não carregou).
  function resumoLoja(r) {
    if (!r) return null;
    const t = r.totais;
    return {
      pessoas: t.pessoas, atencao: r.atencao.length, semAcao: t.semAcao || 0, faltas: t.faltas,
      atrasos: t.atrasos || 0, atestDias: t.atestDias, suspDias: t.suspDias, avalEmDia: t.avalEmDia,
      avaliados: t.avaliados || 0,
      semMarcacao: !!t.semMarcacao,
    };
  }
  // Ordem da rede: mais gente pedindo atenção primeiro; depois sem ação; depois faltas.
  function ordenarRede(linhas) {
    return linhas.slice().sort((a, b) => {
      if (!a.res || !b.res) return (a.res ? -1 : 1) - (b.res ? -1 : 1) || a.nome.localeCompare(b.nome, 'pt-BR');
      return b.res.atencao - a.res.atencao || b.res.semAcao - a.res.semAcao || b.res.faltas - a.res.faltas || a.nome.localeCompare(b.nome, 'pt-BR');
    });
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

  // Nome sem o " - cargo" que a Escala às vezes guarda junto ("Felipe - garçom" → "felipe").
  const semCargo = s => norm(s).replace(/\s+-\s+.*$/, '').replace(/\s*-\s*$/, '').trim();

  /* Avaliação → pessoa da equipe de hoje (13/12/2026: lojas avaliaram em set/out com o nome
     daquela época, e a Escala depois trocou para o nome completo). Em ordem:
       1) nome igual ao de hoje ou a um nome antigo guardado na Escala (_nomesAnteriores);
       2) igual sem o " - cargo";
       3) a avaliação tem só o começo do nome ("CAIO" → "Caio Ferreira") e só UMA pessoa
          da equipe começa assim — e essa pessoa não entrou depois da avaliação.
     Na dúvida (2 Caios), não casa: melhor faltar do que pôr a nota de um no outro. */
  function casarAvaliacoes(avaliacoes, pessoas, apelido) {
    const porBase = new Map();
    const bases = [];
    pessoas.forEach((p, chave) => {
      p.nomes.forEach(n => {
        const b = semCargo(n);
        if (!b) return;
        porBase.set(b, porBase.has(b) && porBase.get(b) !== chave ? null : chave);
        bases.push([b, chave]);
      });
    });
    const melhor = new Map();
    (Array.isArray(avaliacoes) ? avaliacoes : []).forEach(a => {
      if (!a || !a.finalizada) return;
      let chave = apelido.get(norm(a.colaborador)) || null;
      const b = semCargo(a.colaborador);
      if (!chave && b) chave = porBase.get(b) || null;
      if (!chave && b) {
        const achou = new Set(bases.filter(([x]) => x.startsWith(b + ' ')).map(([, c]) => c));
        if (achou.size === 1) {
          const c = [...achou][0];
          const ini = String(pessoas.get(c).inicio || '').slice(0, 10);
          const dAv = String(a.data || '').slice(0, 10);
          if (!(/^\d{4}-\d{2}-\d{2}$/.test(ini) && dAv && ini > dAv)) chave = c;
        }
      }
      if (!chave) return;
      const atual = melhor.get(chave);
      if (!atual || String(a.data || '') > String(atual.data || '')) melhor.set(chave, a);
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
          justDias: 0, semanas: [], acoes: [], ocorr: [], atrasos: 0, atrasoMin: 0, _ult: null,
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

    // Ocorrências (parte 2): só as da janela, casadas pelo nome de hoje ou um antigo.
    (Array.isArray(o.ocorrencias) ? o.ocorrencias : []).forEach(oc => {
      const d = String(oc && oc.data || '').slice(0, 10);
      if (!d || d < jan.de || d > hoje || !TIPOS[oc.tipo]) return;
      const chave = apelido.get(norm(oc.funcionario));
      if (!chave) return;
      const p = pessoas.get(chave);
      p.ocorr.push({ id: oc.id, data: d, tipo: oc.tipo, minutos: oc.minutos || null, texto: String(oc.texto || ''),
        por: oc.criado_por_nome || '', podeApagar: !!oc.pode_apagar });
      if (oc.tipo === 'atraso') { p.atrasos++; p.atrasoMin += Number(oc.minutos) || 0; }
    });

    const lista = [];
    let avalEmDia = 0, avaliados = 0;
    const avalDe = casarAvaliacoes(o.avaliacoes, pessoas, apelido);
    pessoas.forEach((p, chaveP) => {
      delete p._ult;
      const av = avalDe.get(chaveP) || null;
      if (av) {
        const dias = av.data ? diasEntre(String(av.data).slice(0, 10), hoje) : null;
        p.aval = {
          data: String(av.data || '').slice(0, 10), dias,
          pct: pct ? Math.round(pct(av)) : null,
          faixa: faixaDe ? faixaDe(av) : null,
          plano: String(av.planoAcao || '').trim(),
          avaliador: av.avaliador || '',
        };
        avaliados++;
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
      if (p.atrasos >= 3) m.push(plural(p.atrasos, 'atraso', 'atrasos'));
      pontos += p.atrasos;
      p.ocorr.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (b.id || 0) - (a.id || 0)));
      p.semAcao = m.length > 0 && !p.acoes.length && !p.ocorr.some(x => x.tipo !== 'atraso' && x.tipo !== 'elogio');
      p.motivos = m;
      p.pontos = pontos;
      p.semanas.reverse();   // mais recente primeiro
      delete p.nomes;
      lista.push(p);
    });
    lista.sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome, 'pt-BR'));

    const tot = lista.reduce((t, p) => {
      t.faltas += p.faltas; t.atestDias += p.atestDias; t.suspDias += p.suspDias; t.atrasos += p.atrasos;
      t.semAcao += p.semAcao ? 1 : 0; return t;
    }, { faltas: 0, atestDias: 0, suspDias: 0, atrasos: 0, semAcao: 0 });

    return {
      janela: jan, pessoas: lista, atencao: lista.filter(p => p.motivos.length),
      totais: Object.assign(tot, {
        pessoas: lista.length, avalEmDia, avaliados, semanasGravadas,
        // 10+ pessoas e nem uma falta ou atestado em 8 semanas: mais provável a Escala não
        // estar sendo marcada do que a equipe não ter faltado (Itaquera, 13/12/2026).
        semMarcacao: lista.length >= 10 && tot.faltas + tot.atestDias + tot.suspDias === 0,
      }),
    };
  }


  // ── Relatórios: 📲 WhatsApp, 📄 PDF e 📄📲 PDF no Whats (13/12/2026) ────────────────────
  // "No app rh da home das lojas ter opção de enviar relatório por funcionário e dos casos
  // mais críticos. Mesmo padrão WhatsApp, pdf e PDF WhatsApp. E também no painel de gestão."
  // Mesmo formato dos outros relatórios da Home: { titulo, tituloDoc, subtitulo, kpis, html,
  // texto } → gnRelatorioPDF / gnRelatorioPDFCompartilhar (gn-lojas-config.js) e wa.me.
  // Atestado só em DIAS e VEZES, sem motivo — igual à tela.
  const pe = v => esc(v);
  function linhaSemanaTxt(sm) {
    const partes = [];
    if (sm.falta) partes.push(plural(sm.falta, 'falta', 'faltas'));
    if (sm.susp) partes.push(plural(sm.susp, 'dia', 'dias') + ' de suspensão');
    if (sm.atest) partes.push(plural(sm.atest, 'dia', 'dias') + ' de atestado');
    if (sm.just) partes.push(plural(sm.just, 'justificativa', 'justificativas'));
    return partes.join(' · ');
  }
  function resumoNumeros(p) {
    const n = [];
    if (p.faltas) n.push(plural(p.faltas, 'falta', 'faltas'));
    if (p.suspVezes) n.push(p.suspVezes === 1 ? '1 suspensão' : p.suspVezes + ' suspensões');
    if (p.atestDias) n.push('atestado ' + plural(p.atestDias, 'dia', 'dias') + (p.atestVezes > 1 ? ' em ' + p.atestVezes + ' vezes' : ''));
    if (p.atrasos) n.push(plural(p.atrasos, 'atraso', 'atrasos') + (p.atrasoMin ? ' (' + p.atrasoMin + ' min)' : ''));
    return n;
  }
  function avalTxt(p) {
    if (!p.aval) return 'ainda não avaliado';
    const f = FAIXA[p.aval.faixa];
    return (f ? f.emoji + ' ' : '') + (p.aval.pct != null ? p.aval.pct + '% · ' : '') + ddmm(p.aval.data) +
      (p.aval.dias != null && p.aval.dias > AVAL_EM_DIA_DIAS ? ' (há ' + p.aval.dias + ' dias)' : '');
  }
  // O que já foi feito, mais recente primeiro: ocorrências (menos atraso) e documentos da Escala.
  function acoesDe(p) {
    const a = (p.ocorr || []).filter(x => x.tipo !== 'atraso').map(x => ({ data: x.data, label: TIPOS[x.tipo].label, texto: x.texto, por: x.por }));
    (p.acoes || []).forEach(x => a.push({ data: x.semana, label: x.label + ' (com foto na Escala)', texto: '', por: '' }));
    return a.sort((x, y) => String(y.data).localeCompare(String(x.data)));
  }
  const periodo = jan => jan ? ddmm(jan.de) + ' a ' + ddmm(jan.ate) : '';
  // Números que o motivo ainda não disse ("4 faltas" já está em "4 faltas em 8 semanas").
  function numerosExtras(p) {
    const m = norm(p.motivos.join(' · '));
    return resumoNumeros(p).filter(n => {
      const base = norm(n.replace(/\s*\(.*\)$/, ''));
      if (/suspens/.test(base) && /suspens/.test(m)) return false;
      return !m.includes(base);
    });
  }

  function relPessoa(p, nomeLoja, jan, ocOk) {
    ocOk = ocOk !== false;
    const T = ['👤 *' + p.nome + '* — ' + nomeLoja, 'RH · últimas 8 semanas (' + periodo(jan) + ')', ''];
    const nums = resumoNumeros(p);
    T.push(nums.length ? nums.join(' · ') : 'Nenhuma falta, atestado, suspensão ou atraso.');
    if (p.motivos.length) T.push('⚠️ Pede atenção: ' + p.motivos.join(' · '));
    if (p.semAcao && ocOk) T.push('Nenhuma ação registrada ainda.');
    T.push('⭐ Avaliação: ' + avalTxt(p));
    if (p.aval && p.aval.plano) T.push('Plano de ação: ' + p.aval.plano);
    if (p.exp) T.push('Experiência: começou em ' + ddmm(p.exp.inicio) + ' (' + p.exp.dias + ' dias)');
    if (p.semanas.length) { T.push('', '*Semana a semana*'); p.semanas.forEach(sm => T.push('• ' + ddmm(sm.ini) + ': ' + linhaSemanaTxt(sm))); }
    const at = (p.ocorr || []).filter(x => x.tipo === 'atraso');
    if (at.length) { T.push('', '*Atrasos*'); at.forEach(x => T.push('• ' + ddmm(x.data) + ': ' + x.minutos + ' min')); }
    const ac = acoesDe(p);
    T.push('', '*O que já foi feito*');
    if (ac.length) ac.forEach(x => T.push('• ' + ddmm(x.data) + ' ' + x.label + (x.por ? ' (' + x.por + ')' : '') + (x.texto ? ': ' + x.texto : '')));
    else T.push(ocOk ? 'Nada registrado nas 8 semanas.' : 'Atrasos e ações não carregaram (falta confirmar a senha neste aparelho).');

    const tab = (cab, linhas) => `<table><thead><tr>${cab.map(c => `<th>${pe(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((c, i) => `<td style="padding:6px 8px;border-bottom:1px solid #eee;${i ? 'text-align:right' : ''}">${pe(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    let h = '';
    if (p.motivos.length) h += `<div class="sec" style="color:#b91c1c">⚠️ Pede atenção: ${pe(p.motivos.join(' · '))}</div>`;
    if (p.semAcao && ocOk) h += '<div class="lin" style="color:#b45309;font-weight:700">Nenhuma ação registrada ainda.</div>';
    h += `<div class="sec">Avaliação</div><div class="lin">${pe(avalTxt(p))}</div>`;
    if (p.aval && p.aval.plano) h += `<div class="det">Plano de ação: ${pe(p.aval.plano)}</div>`;
    if (p.exp) h += `<div class="det">Experiência: começou em ${ddmm(p.exp.inicio)} (${p.exp.dias} dias)</div>`;
    h += '<div class="sec">Semana a semana</div>' + (p.semanas.length
      ? tab(['Semana', 'Faltas', 'Atestado (dias)', 'Suspensão (dias)'], p.semanas.map(sm => [ddmm(sm.ini), sm.falta || '—', sm.atest || '—', sm.susp || '—']))
      : '<div class="lin">Nenhuma falta, atestado ou suspensão nas 8 semanas.</div>');
    if (at.length) h += '<div class="sec">Atrasos</div>' + tab(['Dia', 'Minutos'], at.map(x => [ddmm(x.data), x.minutos]));
    h += '<div class="sec">O que já foi feito</div>' + (ac.length
      ? ac.map(x => `<div class="lin"><b>${ddmm(x.data)} · ${pe(x.label)}</b>${x.por ? ' · ' + pe(x.por) : ''}</div>${x.texto ? `<div class="det">${pe(x.texto)}</div>` : ''}`).join('')
      : `<div class="lin">${ocOk ? 'Nada registrado nas 8 semanas.' : 'Atrasos e ações não carregaram (falta confirmar a senha neste aparelho).'}</div>`);
    h += '<div class="det" style="margin-top:12px">Atestado aparece só em dias, sem motivo.</div>';
    const titulo = 'RH — ' + p.nome;
    return {
      titulo, tituloDoc: titulo + ' — ' + nomeLoja + ' ' + periodo(jan).replace(/\//g, '-'),
      subtitulo: nomeLoja + ' · últimas 8 semanas (' + periodo(jan) + ') · gerado em ' + (G.gnPdfAgora ? G.gnPdfAgora() : ''),
      kpis: [
        { label: 'Faltas', valor: String(p.faltas) },
        { label: 'Atestado', valor: plural(p.atestDias, 'dia', 'dias'), sub: p.atestVezes ? plural(p.atestVezes, 'vez', 'vezes') : '' },
        { label: 'Atrasos', valor: String(p.atrasos || 0), sub: p.suspVezes ? (p.suspVezes === 1 ? '1 suspensão' : p.suspVezes + ' suspensões') : '' },
      ],
      html: h, texto: T.join('\n'),
    };
  }

  function relCriticos(r, nomeLoja, ocOk) {
    ocOk = ocOk !== false;
    const t = r.totais;
    const crit = r.atencao;
    const T = ['⚠️ *RH — casos que pedem atenção — ' + nomeLoja + '*', 'Últimas 8 semanas (' + periodo(r.janela) + ')',
      plural(crit.length, 'pessoa pede', 'pessoas pedem') + ' atenção de ' + t.pessoas + (ocOk && t.semAcao ? ' · ' + t.semAcao + ' sem ação registrada' : ''), ''];
    if (!ocOk) T.splice(3, 0, '(atrasos e ações não carregaram neste aparelho)');
    let h = '';
    if (!crit.length) { T.push('Ninguém pede atenção nas 8 semanas.'); h = '<div class="lin">Ninguém pede atenção nas 8 semanas.</div>'; }
    crit.forEach((p, i) => {
      const ac = acoesDe(p)[0];
      T.push((i + 1) + '. *' + p.nome + '*' + (p.setor ? ' (' + p.setor + ')' : ''));
      T.push('   ' + p.motivos.join(' · '));
      const nums = numerosExtras(p);
      if (nums.length) T.push('   ' + nums.join(' · '));
      T.push('   Avaliação: ' + avalTxt(p));
      T.push('   ' + (ac ? 'Última ação: ' + ac.label + ' em ' + ddmm(ac.data) : ocOk ? '🔴 Nenhuma ação registrada' : 'Ações: não carregaram'));
      T.push('');
      h += `<div style="border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px;margin-bottom:8px;break-inside:avoid;page-break-inside:avoid">
        <div class="sec" style="margin:0">${i + 1}. ${pe(p.nome)}${p.setor ? ` <span style="font-weight:400;color:#888;font-size:9pt">${pe(p.setor)}</span>` : ''}</div>
        <div class="lin" style="color:#b91c1c">${pe(p.motivos.join(' · '))}</div>
        ${nums.length ? `<div class="det">${pe(nums.join(' · '))}</div>` : ''}
        <div class="det">Avaliação: ${pe(avalTxt(p))}</div>
        <div class="lin" style="${ac || !ocOk ? '' : 'color:#b45309;font-weight:700'}">${ac ? 'Última ação: ' + pe(ac.label) + ' em ' + ddmm(ac.data) : ocOk ? 'Nenhuma ação registrada' : 'Ações: não carregaram'}</div>
      </div>`;
    });
    h += '<div class="det" style="margin-top:10px">Pede atenção: 3 faltas ou mais em 8 semanas (ou 2 nas últimas 2), suspensão, atestado em 3 ocasiões, 3 atrasos ou avaliação vermelha. Atestado aparece só em dias, sem motivo.</div>';
    const titulo = 'RH — casos que pedem atenção';
    return {
      titulo, tituloDoc: titulo + ' — ' + nomeLoja + ' ' + periodo(r.janela).replace(/\//g, '-'),
      subtitulo: nomeLoja + ' · últimas 8 semanas (' + periodo(r.janela) + ') · gerado em ' + (G.gnPdfAgora ? G.gnPdfAgora() : ''),
      kpis: [
        { label: 'Pedem atenção', valor: crit.length + ' de ' + t.pessoas },
        { label: 'Sem ação registrada', valor: ocOk ? String(t.semAcao || 0) : '–' },
        { label: 'Faltas', valor: String(t.faltas), sub: 'atestado ' + plural(t.atestDias, 'dia', 'dias') },
      ],
      html: h, texto: T.join('\n').replace(/\n+$/, ''),
    };
  }

  // Rede (Painel de Gestão): uma linha por loja + os casos críticos de cada loja.
  // linhas: [{ nome, res (resumoLoja), criticos: [pessoa] }]
  function relRede(linhas, jan, ocOk) {
    ocOk = ocOk !== false;
    const sa = v => ocOk ? String(v) : '–';
    const ok = linhas.filter(l => l.res);
    const tot = ok.reduce((a, l) => { ['atencao', 'semAcao', 'faltas', 'pessoas', 'avaliados', 'avalEmDia', 'atestDias', 'atrasos'].forEach(k => { a[k] += l.res[k] || 0; }); return a; },
      { atencao: 0, semAcao: 0, faltas: 0, pessoas: 0, avaliados: 0, avalEmDia: 0, atestDias: 0, atrasos: 0 });
    const T = ['👥 *RH das lojas — casos que pedem atenção*', 'Últimas 8 semanas (' + periodo(jan) + ')',
      tot.atencao + ' pedem atenção de ' + tot.pessoas + (ocOk ? ' · ' + tot.semAcao + ' sem ação registrada' : ' · ações não carregaram') + ' · ' + tot.faltas + ' faltas', ''];
    linhas.forEach(l => {
      if (!l.res) { T.push('⬜ *' + l.nome + '*: não carregou'); T.push(''); return; }
      const r = l.res;
      T.push('🏪 *' + l.nome + '*: ' + plural(r.atencao, 'pede', 'pedem') + ' atenção' + (ocOk ? ' · ' + r.semAcao + ' sem ação' : '') + ' · ' + plural(r.faltas, 'falta', 'faltas') + ' · avaliados ' + r.avaliados + '/' + r.pessoas);
      if (r.semMarcacao) T.push('   Nenhuma falta ou atestado marcado na Escala em 8 semanas');
      (l.criticos || []).forEach(p => T.push('   • ' + p.nome + ': ' + p.motivos.join(' · ') + (ocOk && p.semAcao ? ' 🔴 sem ação' : '')));
      T.push('');
    });
    const td = 'padding:6px 8px;border-bottom:1px solid #eee;text-align:right';
    let h = `<table><thead><tr><th>Loja</th><th>Pedem atenção</th><th>Sem ação</th><th>Faltas</th><th>Atestado (dias)</th><th>Avaliados</th></tr></thead><tbody>` +
      linhas.map(l => l.res
        ? `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;font-weight:700">${pe(l.nome)}</td><td style="${td};font-weight:700;color:${l.res.atencao ? '#b91c1c' : '#15803d'}">${l.res.atencao}</td><td style="${td};color:${ocOk && l.res.semAcao ? '#b45309' : '#555'}">${sa(l.res.semAcao)}</td><td style="${td}">${l.res.faltas}</td><td style="${td}">${l.res.atestDias}</td><td style="${td}">${l.res.avaliados}/${l.res.pessoas}</td></tr>`
        : `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;font-weight:700">${pe(l.nome)}</td><td style="${td}" colspan="5">não carregou</td></tr>`).join('') +
      `</tbody><tfoot><tr><td style="padding:6px 8px">Rede</td><td style="${td}">${tot.atencao}</td><td style="${td}">${sa(tot.semAcao)}</td><td style="${td}">${tot.faltas}</td><td style="${td}">${tot.atestDias}</td><td style="${td}">${tot.avaliados}/${tot.pessoas}</td></tr></tfoot></table>`;
    linhas.filter(l => l.res && (l.criticos || []).length).forEach(l => {
      h += `<div class="sec">${pe(l.nome)}</div>` + l.criticos.map(p =>
        `<div class="lin"><b>${pe(p.nome)}</b>: ${pe(p.motivos.join(' · '))}${ocOk && p.semAcao ? ' <span style="color:#b45309;font-weight:700">· sem ação registrada</span>' : ''}</div>`).join('');
    });
    h += '<div class="det" style="margin-top:12px">Mesma regra da tela da loja. Atestado aparece só em dias, sem motivo. Sem as lojas inativas e sem a Maglia.</div>';
    const titulo = 'RH das lojas — casos que pedem atenção';
    return {
      titulo, tituloDoc: 'RH das lojas ' + periodo(jan).replace(/\//g, '-'),
      subtitulo: 'Últimas 8 semanas (' + periodo(jan) + ') · ' + ok.length + ' de ' + linhas.length + ' lojas · gerado em ' + (G.gnPdfAgora ? G.gnPdfAgora() : ''),
      kpis: [
        { label: 'Pedem atenção', valor: String(tot.atencao), sub: 'de ' + tot.pessoas + ' pessoas' },
        { label: 'Sem ação registrada', valor: sa(tot.semAcao) },
        { label: 'Avaliados', valor: tot.avaliados + '/' + tot.pessoas, sub: tot.avalEmDia + ' nos últimos 90 dias' },
      ],
      html: h, texto: T.join('\n').replace(/\n+$/, ''),
    };
  }

  function barraRel(onclickDe, rotulo) {
    const b = (ac, txt, cor, fundo, tit) => `<button type="button" class="rhl-rel-btn" data-rel="${ac}" onclick="${onclickDe(ac)}" ${tit ? `title="${tit}"` : ''} style="background:${fundo};border:1px solid ${fundo.replace('.12', '.3')};color:${cor}">${txt}</button>`;
    return `<div class="rhl-rel"><span>${rotulo}</span>${b('wpp', '📲 WhatsApp', 'var(--txt-green,#15803d)', 'rgba(37,211,102,.12)')}${b('pdf', '📄 PDF', 'var(--txt-red,#b91c1c)', 'rgba(192,57,43,.12)')}${b('pdfwpp', '📄📲 PDF no Whats', 'var(--txt-green,#15803d)', 'rgba(37,211,102,.12)', 'Enviar PDF pelo WhatsApp')}</div>`;
  }
  // Manda o relatório: wpp = texto no WhatsApp; pdf = página pra imprimir/salvar; pdfwpp = arquivo PDF no WhatsApp.
  function mandar(R, ac) {
    if (!R) { alert('Espere a tela terminar de carregar e tente de novo.'); return null; }
    const op = { titulo: R.titulo, tituloDoc: R.tituloDoc, subtitulo: R.subtitulo, kpis: R.kpis, html: R.html };
    if (ac === 'wpp') G.open('https://wa.me/?text=' + encodeURIComponent(R.texto), '_blank');
    else if (ac === 'pdfwpp' && G.gnRelatorioPDFCompartilhar) G.gnRelatorioPDFCompartilhar(op);
    else if (G.gnRelatorioPDF) G.gnRelatorioPDF(op);
    return R;
  }
  function nomeLojaE() { return E ? (E.ctx.nomeLoja || E.ctx.loja) : ''; }
  function relatorio(tipo, ac, i) {
    if (tipo === 'pessoa') { const p = pessoaDe(i); return mandar(p ? relPessoa(p, nomeLojaE(), E.r.janela, E.ocorrStatus === 'ok') : null, ac); }
    if (tipo === 'criticos') return mandar(E && E.r ? relCriticos(E.r, nomeLojaE(), E.ocorrStatus === 'ok') : null, ac);
    if (tipo === 'rede') return mandar(REDE ? relRede(REDE.linhas, REDE.jan, REDE.ocorrStatus === 'ok') : null, ac);
    return null;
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
    if (p.atrasos) c.push(['⏰ ' + plural(p.atrasos, 'atraso', 'atrasos'), '#7c3aed']);
    if (p.aval && p.aval.pct != null) {
      const f = FAIXA[p.aval.faixa] || FAIXA.padrao;
      c.push([f.emoji + ' ' + p.aval.pct + '%', f.cor]);
    }
    return c.map(([t, cor]) => `<span class="rhl-chip" style="color:${cor};border-color:${cor}55">${esc(t)}</span>`).join('');
  }

  function ficha(p, opts) {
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

    linhas.push('<div class="rhl-sub">Ocorrências e o que já foi feito</div>');
    const oc = (p.ocorr || []).map(x => {
      const t = TIPOS[x.tipo];
      const det = x.tipo === 'atraso' ? ` de ${x.minutos} min` : '';
      return `<div class="rhl-lin rhl-oc">${t.ico} <b>${esc(t.label)}${det}</b> · ${ddmm(x.data)}${x.por ? ' · ' + esc(x.por) : ''}` +
        (x.texto ? `<div class="rhl-octxt">${esc(x.texto)}</div>` : '') +
        (x.podeApagar && x.id != null ? `<button class="rhl-apagar" data-id="${Number(x.id)}" onclick="gnRhLoja.apagar(this)">Apagar</button>` : '') + '</div>';
    });
    const docs = p.acoes.map(a => `<div class="rhl-lin">📎 ${esc(a.label)} lançada com foto na Escala, semana de ${ddmm(a.semana)}</div>`);
    if (oc.length || docs.length) linhas.push(oc.join('') + docs.join(''));
    else linhas.push('<div class="rhl-lin rhl-mudo">Nada registrado nas 8 semanas.</div>');
    if (opts && opts.ocorr === 'ok') {
      linhas.push(`<div class="rhl-form" data-i="${opts.i}"></div><button class="rhl-novo" onclick="gnRhLoja.formNovo(${opts.i})">➕ Registrar ocorrência</button>`);
    }
    if (opts && opts.i != null) linhas.push(barraRel(ac => `gnRhLoja.relatorio('pessoa','${ac}',${Number(opts.i)})`, 'Relatório desta pessoa:'));
    return linhas.join('');
  }

  function linhaPessoa(p, i, o) {
    const aberto = o.abertos && o.abertos.has(p.nome);
    return `<div class="rhl-pessoa" data-i="${i}">
      <div class="rhl-cab" onclick="gnRhLoja.alternar(this)">
        <div class="rhl-nome">${esc(p.nome)}<span class="rhl-setor">${esc(p.setor)}</span></div>
        ${p.motivos.length ? `<div class="rhl-motivos">${esc(p.motivos.join(' · '))}</div>` : ''}
        ${p.semAcao && o.ocorr === 'ok' ? '<div class="rhl-semacao">Nenhuma ação registrada ainda</div>' : ''}
        <div class="rhl-chips">${chips(p)}</div>
      </div>
      <div class="rhl-ficha" style="${aberto ? '' : 'display:none'}">${ficha(p, { ocorr: o.ocorr, i })}</div>
    </div>`;
  }

  /* o: { ocorr: 'ok' | 'senha' | 'erro' | 'off', abertos: Set de nomes com a ficha aberta } */
  function html(r, o) {
    o = o || {};
    if (!r) return '<div class="rhl-vazio">Não deu pra montar o calendário das semanas.</div>';
    if (atencaoLigado()) return htmlAtencao(r, o);
    const t = r.totais;
    const idx = new Map(r.pessoas.map((p, i) => [p, i]));
    const outros = r.pessoas.filter(p => !p.motivos.length);
    const barra = o.ocorr === 'senha'
      ? '<div class="rhl-aviso">Para ver e registrar atrasos, conversas e advertências, confirme sua senha uma vez neste aparelho. <button class="rhl-novo" onclick="gnRhLoja.liberarOcorrencias()">🔒 Confirmar senha</button></div>'
      : o.ocorr === 'erro'
        ? '<div class="rhl-aviso">As ocorrências (atrasos, conversas, advertências) não carregaram agora. O resto da tela está certo.</div>'
        : '';
    return `
      <div class="rhl-periodo">Últimas 8 semanas · ${ddmm(r.janela.de)} a ${ddmm(r.janela.ate)}</div>
      <div class="rhl-numeros">
        <div><b>${t.faltas}</b><span>faltas</span></div>
        <div><b>${t.atestDias}</b><span>dias de atestado</span></div>
        <div><b>${t.suspDias}</b><span>dias de suspensão</span></div>
        <div><b>${t.avaliados}/${t.pessoas}</b><span>já avaliados · ${t.avalEmDia} nos últimos 90 dias</span></div>
      </div>
      ${barra}
      ${t.semMarcacao ? `<div class="rhl-aviso">Nenhuma falta, atestado ou suspensão marcada na Escala em 8 semanas, com ${t.pessoas} pessoas. Vale conferir se a Escala está sendo marcada todo dia.</div>` : ''}
      ${!t.pessoas ? '<div class="rhl-vazio">A Escala desta loja não tem ninguém nas últimas 8 semanas.</div>' : ''}
      ${t.pessoas ? `<div class="rhl-titulo">⚠️ Pede atenção (${r.atencao.length})</div>
      ${barraRel(ac => `gnRhLoja.relatorio('criticos','${ac}')`, 'Relatório dos casos críticos:')}
      ${r.atencao.length ? r.atencao.map(p => linhaPessoa(p, idx.get(p), o)).join('') : '<div class="rhl-vazio">Ninguém pede atenção nas 8 semanas.</div>'}
      <details class="rhl-todos"${outros.some(p => o.abertos && o.abertos.has(p.nome)) ? ' open' : ''}><summary>Toda a equipe (${outros.length})</summary>
        ${outros.map(p => linhaPessoa(p, idx.get(p), o)).join('')}
      </details>` : ''}
      <div class="rhl-rodape">Toque no nome pra ver a ficha. Atestado mostra só os dias, sem motivo. Pede atenção: 3 faltas ou mais em 8 semanas (ou 2 nas últimas 2), suspensão, atestado em 3 ocasiões, 3 atrasos ou avaliação vermelha.</div>`;
  }

  /* ── ATENÇÃO PRIMEIRO (layout 2027, escolhido em 22/12/2026) ──────────────────────────
     Entre 3 prévias (atenção primeiro, ficha por pessoa, painel de números) o dono escolheu
     "Atenção primeiro". Prévia: https://claude.ai/artifact/NF577ZpNaKYEytHhu2Z6qJ
     No celular (< 768 px) a folha abre num número grande ("N pessoas pedem atenção" e quantas
     sem nada registrado pela gerência) e numa chave Atenção / Equipe / Números. Cada pessoa
     que pede atenção tem o motivo numa linha e o botão Registrar à vista (abre o formulário de
     sempre dentro da ficha; sem crachá, pede a senha uma vez antes). A regra, as fichas, o
     formulário, os relatórios e quem vê são os mesmos; só muda a arrumação.
     Fica como antes: computador (≥ 768 px), visão da rede e gn_rh_atencao = 'antigo' (padrão
     das suítes, tests/_env.js). Teste: tests/e2e/e2e_rh_atencao.js. */
  const CHAVE_ATENCAO = 'gn_rh_atencao';
  function atencaoLigado() {
    let chave = null;
    try { chave = G.localStorage ? G.localStorage.getItem(CHAVE_ATENCAO) : null; } catch (e) {}
    if (chave === 'antigo') return false;
    try { return !!(G.matchMedia && G.matchMedia('(max-width: 767px)').matches); } catch (e) { return false; }
  }
  function linhaAtencao(p, i, o) {
    const aberto = o.abertos && o.abertos.has(p.nome);
    const podeReg = o.ocorr === 'ok' || o.ocorr === 'senha';
    const acao = o.ocorr === 'ok'
      ? (p.semAcao ? '<div class="rhl-semacao">Nada registrado pela gerência</div>' : '<div class="rhl-comacao">Com ação registrada</div>')
      : '';
    return `<div class="rhl-pessoa rhl-at" data-i="${i}">
      <div class="rhl-atlin">
        <div class="rhl-cab" onclick="gnRhLoja.alternar(this)">
          <div class="rhl-nome">${esc(p.nome)}<span class="rhl-setor">${esc(p.setor)}</span></div>
          <div class="rhl-motivos">${esc(p.motivos.join(' · '))}</div>${acao}
        </div>
        ${podeReg ? `<button type="button" class="rhl-reg" onclick="gnRhLoja.registrar(${i})">Registrar</button>` : ''}
      </div>
      <div class="rhl-ficha" style="${aberto ? '' : 'display:none'}">${ficha(p, { ocorr: o.ocorr, i })}</div>
    </div>`;
  }
  function listaEquipeHtml(r, o) {
    const b = norm(E && E.busca || '');
    const l = r.pessoas.map((p, i) => [p, i]).filter(([p]) => !b || norm(p.nome).indexOf(b) >= 0);
    return l.length ? l.map(([p, i]) => linhaPessoa(p, i, o)).join('') : '<div class="rhl-vazio">Ninguém com esse nome.</div>';
  }
  function htmlAtencao(r, o) {
    const t = r.totais;
    const parte = (E && E.parte) || 'atencao';
    const n = r.atencao.length;
    const sem = r.atencao.filter(p => p.semAcao).length;
    let sub = '';
    if (t.pessoas && o.ocorr === 'ok') {
      if (!n) sub = '<b class="rhl-vd">Ninguém pede atenção nas 8 semanas</b>';
      else if (!sem) sub = '<b class="rhl-vd">Todas com ação registrada</b>';
      else if (sem === n) sub = `<b class="rhl-am">${n === 1 ? 'Sem nada registrado pela gerência' : 'Nenhuma tem nada registrado pela gerência'}</b>`;
      else sub = `<b class="rhl-am">${sem} sem nada registrado pela gerência</b>`;
    } else if (t.pessoas && o.ocorr === 'senha') {
      sub = '<button type="button" class="rhl-novo rhl-senha" onclick="gnRhLoja.liberarOcorrencias()">🔒 Confirmar senha para ver o que já foi registrado</button>';
    } else if (t.pessoas && o.ocorr === 'erro') sub = 'As ocorrências não carregaram agora; o resto está certo.';
    const seg = [['atencao', n, 'Atenção'], ['equipe', t.pessoas, 'Equipe'], ['numeros', t.faltas, 'Números']]
      .map(([k, v, rot]) => `<button type="button" data-rh-parte="${k}" class="${parte === k ? 'on' : ''}" aria-pressed="${parte === k}" onclick="gnRhLoja.parte('${k}')"><i>${v}</i>${rot}</button>`).join('');
    let corpo;
    if (!t.pessoas) corpo = '<div class="rhl-vazio">A Escala desta loja não tem ninguém nas últimas 8 semanas.</div>';
    else if (parte === 'equipe') {
      corpo = `<input type="search" class="rhl-busca" placeholder="Buscar pessoa…" aria-label="Buscar pessoa" value="${esc(E && E.busca || '')}" oninput="gnRhLoja.buscar(this.value)">
        <div class="rhl-lista">${listaEquipeHtml(r, o)}</div>`;
    } else if (parte === 'numeros') {
      corpo = `<div class="rhl-numeros rhl-numeros2">
        <div><b>${t.faltas}</b><span>faltas</span></div>
        <div><b>${t.atestDias}</b><span>dias de atestado</span></div>
        <div><b>${t.suspDias}</b><span>dias de suspensão</span></div>
        <div><b>${t.avaliados}/${t.pessoas}</b><span>já avaliados</span></div></div>
        <div class="rhl-rodape" style="margin-top:2px">${t.avalEmDia} avaliados nos últimos 90 dias${o.ocorr === 'ok' ? ' · ' + plural(t.atrasos, 'atraso registrado', 'atrasos registrados') : ''}. Os números somam as 8 semanas da Escala.</div>`;
    } else {
      corpo = (n ? r.atencao.map(p => linhaAtencao(p, r.pessoas.indexOf(p), o)).join('') : '<div class="rhl-vazio">Ninguém pede atenção nas 8 semanas.</div>') +
        barraRel(ac => `gnRhLoja.relatorio('criticos','${ac}')`, 'Relatório dos casos críticos:') +
        '<div class="rhl-rodape">Toque no nome pra ver a ficha. Atestado mostra só os dias, sem motivo. Pede atenção: 3 faltas ou mais em 8 semanas (ou 2 nas últimas 2), suspensão, atestado em 3 ocasiões, 3 atrasos ou avaliação vermelha.</div>';
    }
    return `
      <div class="rhl-periodo">Últimas 8 semanas · ${ddmm(r.janela.de)} a ${ddmm(r.janela.ate)}</div>
      ${t.pessoas ? `<div class="rhl-hero" id="rhl-hero"><b class="${n ? 'rhl-vm' : 'rhl-vd'}">${n}</b><div class="rhl-hl">${n === 1 ? 'pessoa pede atenção' : 'pessoas pedem atenção'}</div><div class="rhl-hs">${sub}</div></div>` : ''}
      ${t.semMarcacao ? `<div class="rhl-aviso">Nenhuma falta, atestado ou suspensão marcada na Escala em 8 semanas, com ${t.pessoas} pessoas. Vale conferir se a Escala está sendo marcada todo dia.</div>` : ''}
      ${t.pessoas ? `<div class="rhl-seg" id="rhl-seg">${seg}</div>` : ''}
      ${corpo}`;
  }
  function parte(k) { if (!E) return; E.parte = k; redesenhar(); }
  function buscar(v) {
    if (!E) return;
    E.busca = v;
    const l = document.querySelector('#' + ID + ' .rhl-lista');
    if (l && E.r) l.innerHTML = listaEquipeHtml(E.r, { ocorr: E.ocorrStatus, abertos: E.abertos });
  }
  // Registrar à vista: abre a ficha da pessoa com o formulário de sempre. Sem crachá, pede a
  // senha uma vez (o mesmo botão "Confirmar senha" de hoje) e segue se liberou.
  async function registrar(i) {
    if (!E) return;
    if (E.ocorrStatus !== 'ok') {
      await liberarOcorrencias();
      if (!E || E.ocorrStatus !== 'ok') return;
    }
    const p = pessoaDe(i); if (!p) return;
    E.abertos.add(p.nome);
    redesenhar();
    formNovo(i);
    const box = document.querySelector(`#${ID} .rhl-form[data-i="${Number(i)}"]`);
    try { box && box.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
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
    #${ID} .rhl-semacao{font-size:12px;color:#b45309;font-weight:700;margin-top:2px}
    #${ID} .rhl-oc{border-left:3px solid var(--s5,#E1E4E9);padding-left:7px;margin:5px 0}
    #${ID} .rhl-octxt{color:var(--t3,#6B7280);font-size:12px;white-space:pre-wrap}
    #${ID} .rhl-apagar{border:none;background:none;color:#b91c1c;font:inherit;font-size:11.5px;font-weight:700;padding:4px 0;cursor:pointer;min-height:32px}
    #${ID} .rhl-novo{border:1px solid #0284c7;background:#0284c71a;color:var(--t1,#1A1D23);border-radius:9px;padding:9px 12px;font:inherit;font-weight:700;cursor:pointer;margin-top:8px;min-height:44px}
    #${ID} .rhl-form{display:none;background:var(--s1,#F5F6F8);border:1px solid var(--s5,#E1E4E9);border-radius:10px;padding:10px;margin-top:8px}
    #${ID} .rhl-form label{display:block;font-size:12px;font-weight:700;margin:6px 0 3px}
    #${ID} .rhl-form select,#${ID} .rhl-form input,#${ID} .rhl-form textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:8px;border-radius:8px;border:1px solid var(--s5,#E1E4E9);background:var(--s2,#fff);color:var(--t1,#1A1D23)}
    #${ID} .rhl-form textarea{min-height:70px;resize:vertical}
    #${ID} .rhl-form .rhl-botoes{display:flex;gap:8px;margin-top:10px}
    #${ID} .rhl-form .rhl-botoes button{flex:1;min-height:44px;border-radius:9px;border:none;font:inherit;font-weight:800;cursor:pointer}
    #${ID} .rhl-salvar{background:#0284c7;color:#fff}
    #${ID} .rhl-cancelar{background:var(--s4,#EEF1F4);color:var(--t1,#1A1D23)}
    #${ID} .rhl-erro{color:#b91c1c;font-size:12.5px;font-weight:700;margin-top:6px;min-height:1px}
    #${ID} .rhl-rel{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}
    #${ID} .rhl-rel span{font-size:11px;font-weight:700;color:var(--t3,#6B7280)}
    #${ID} .rhl-rel-btn{border-radius:8px;padding:7px 10px;font:inherit;font-size:11.5px;font-weight:700;cursor:pointer;min-height:36px}
    #${ID} .rhl-rodape{font-size:11px;color:var(--t3,#6B7280);margin-top:12px;line-height:1.45}
    #${ID} .rhl-hero{background:var(--s2,#fff);border:1px solid var(--s5,#E1E4E9);border-radius:18px;text-align:center;padding:14px 12px 12px;margin-bottom:10px}
    #${ID} .rhl-hero>b{display:block;font-size:44px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
    #${ID} .rhl-hl{font-size:15px;font-weight:800;margin-top:6px}
    #${ID} .rhl-hs{font-size:12.5px;margin-top:4px;line-height:1.4}
    #${ID} .rhl-vm{color:#b91c1c}#${ID} .rhl-vd{color:#15803d}#${ID} .rhl-am{color:#b45309}
    #${ID} .rhl-senha{margin-top:6px;font-size:12.5px;min-height:40px}
    #${ID} .rhl-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:var(--s4,#EEF1F4);border-radius:999px;padding:4px;margin:0 0 10px}
    #${ID} .rhl-seg button{border:0;background:none;border-radius:999px;min-height:46px;font:inherit;font-weight:800;font-size:12.5px;line-height:1.1;color:var(--t3,#6B7280);cursor:pointer;padding:3px 2px;min-width:0}
    #${ID} .rhl-seg button i{display:block;font-style:normal;font-size:17px;font-weight:900}
    #${ID} .rhl-seg button.on{background:var(--s2,#fff);color:var(--t1,#1A1D23);box-shadow:0 2px 0 var(--s5,#E1E4E9),inset 0 0 0 1.5px #E8580A}
    #${ID} .rhl-atlin{display:flex;align-items:center;gap:8px;padding-right:9px}
    #${ID} .rhl-atlin .rhl-cab{flex:1;min-width:0}
    #${ID} .rhl-reg{flex:none;border:0;border-radius:999px;background:#E8580A;color:#fff;font:inherit;font-weight:800;font-size:13px;min-height:42px;padding:0 14px;cursor:pointer;box-shadow:0 3px 0 #B8430A}
    #${ID} .rhl-reg:active{transform:translateY(2px);box-shadow:none}
    #${ID} .rhl-comacao{font-size:12px;color:#15803d;font-weight:700;margin-top:2px}
    #${ID} .rhl-busca{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;border-radius:12px;border:1px solid var(--s5,#E1E4E9);background:var(--s2,#fff);color:var(--t1,#1A1D23);margin-bottom:8px}
    #${ID} .rhl-numeros2{grid-template-columns:repeat(2,minmax(0,1fr))}
    #${ID} .rhl-numeros2 div{padding:14px 6px}
    #${ID} .rhl-numeros2 b{font-size:30px}
    #${ID} .rhl-numeros2 span{font-size:12px}`;

  function montarFolha(titulo, corpo, voltar) {
    fechar();
    if (!document.getElementById(ID + '-css')) {
      const st = document.createElement('style');
      st.id = ID + '-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    const f = document.createElement('div');
    f.id = ID;
    f.onclick = e => { if (e.target === f) fechar(); };
    f.innerHTML = `<div class="rhl-caixa"><div class="rhl-topo">${voltar ? '<button class="rhl-fechar rhl-voltar" onclick="gnRhLoja.voltarRede()">← Lojas</button>' : ''}<h2>${esc(titulo)}</h2>
      <button class="rhl-fechar" onclick="gnRhLoja.fechar()">Fechar</button></div>
      <div class="rhl-corpo">${corpo}</div></div>`;
    document.body.appendChild(f);
    return f;
  }
  function fechar() { const f = document.getElementById(ID); if (f) f.remove(); E = null; }
  function alternar(cab) {
    const fi = cab && cab.parentNode && cab.parentNode.querySelector('.rhl-ficha');
    if (!fi) return;
    const abrir = fi.style.display === 'none';
    fi.style.display = abrir ? '' : 'none';
    const p = E && E.r && E.r.pessoas[Number(cab.parentNode.dataset.i)];
    if (p) { if (abrir) E.abertos.add(p.nome); else E.abertos.delete(p.nome); }
  }

  /* Estado da tela aberta: o que veio do banco, pra redesenhar depois de gravar sem baixar a
     Escala de novo. */
  let E = null;

  function redesenhar() {
    const corpo = document.querySelector('#' + ID + ' .rhl-corpo');
    if (!corpo || !E) return;
    E.r = calcular({ allData: E.allData, avaliacoes: E.avaliacoes, ocorrencias: E.ocorr || [], hojeISO: E.hojeISO });
    corpo.innerHTML = html(E.r, { ocorr: E.ocorrStatus, abertos: E.abertos }) +
      (E.avalOk ? '' : '<div class="rhl-aviso">As avaliações não carregaram agora; o resto está certo.</div>');
  }

  function quem() { const s = E && E.ctx.sess || {}; return { usuarioId: s.id, nome: s.nome, app: 'gn-home' }; }
  function rpc() { return (E && E.ctx.rpc) || G.gnRpcCracha; }

  // Lê as ocorrências. pedirSenha=false: só tenta se já há crachá no aparelho (abrir a tela
  // nunca pede senha sozinha).
  async function carregarOcorrencias(pedirSenha) {
    const temCracha = E.ctx.temCracha ? E.ctx.temCracha() : !!(G.gnCrachaDe && G.gnCrachaDe(quem().usuarioId));
    if (!pedirSenha && !temCracha) { E.ocorrStatus = 'senha'; return; }
    const f = rpc();
    if (typeof f !== 'function') { E.ocorrStatus = 'off'; return; }
    const res = await f('gn_rh_ocorrencias_listar', { p_loja: E.ctx.loja, p_desde: E.jan.de }, quem());
    if (res && res.ok && Array.isArray(res.data)) { E.ocorr = res.data; E.ocorrStatus = 'ok'; }
    else if (res && res.cancelado) E.ocorrStatus = 'senha';
    else E.ocorrStatus = 'erro';
  }

  async function liberarOcorrencias() {
    if (!E) return;
    await carregarOcorrencias(true);
    redesenhar();
  }

  function pessoaDe(i) { return E && E.r && E.r.pessoas[Number(i)]; }

  function formNovo(i) {
    const p = pessoaDe(i);
    const box = document.querySelector(`#${ID} .rhl-form[data-i="${Number(i)}"]`);
    if (!p || !box) return;
    const min = (() => { const d = new Date(E.hojeISO + 'T12:00:00'); d.setDate(d.getDate() - 60); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); })();
    box.innerHTML = `
      <label>Tipo</label>
      <select class="rhl-f-tipo" onchange="gnRhLoja.formTipo(${Number(i)})">
        ${Object.keys(TIPOS).map(k => `<option value="${k}">${TIPOS[k].ico} ${esc(TIPOS[k].label)}</option>`).join('')}
      </select>
      <label>Data</label>
      <input type="date" class="rhl-f-data" value="${E.hojeISO}" min="${min}" max="${E.hojeISO}">
      <div class="rhl-f-minbox"><label>Minutos de atraso</label>
      <input type="number" inputmode="numeric" class="rhl-f-min" min="1" max="600" placeholder="Ex.: 20"></div>
      <label class="rhl-f-txtlabel">Observação (opcional)</label>
      <textarea class="rhl-f-txt" maxlength="500" placeholder="O que aconteceu e o que foi feito. Não escreva motivo de saúde."></textarea>
      <div class="rhl-erro"></div>
      <div class="rhl-botoes"><button class="rhl-cancelar" onclick="gnRhLoja.formFechar(${Number(i)})">Cancelar</button>
      <button class="rhl-salvar" onclick="gnRhLoja.formSalvar(${Number(i)})">Salvar</button></div>`;
    box.style.display = 'block';
    formTipo(i);
  }
  function formTipo(i) {
    const box = document.querySelector(`#${ID} .rhl-form[data-i="${Number(i)}"]`);
    if (!box) return;
    const atraso = box.querySelector('.rhl-f-tipo').value === 'atraso';
    box.querySelector('.rhl-f-minbox').style.display = atraso ? '' : 'none';
    box.querySelector('.rhl-f-txtlabel').textContent = atraso ? 'Observação (opcional)' : 'O que aconteceu e o que foi feito';
  }
  function formFechar(i) {
    const box = document.querySelector(`#${ID} .rhl-form[data-i="${Number(i)}"]`);
    if (box) { box.style.display = 'none'; box.innerHTML = ''; }
  }
  // Mesmas regras da função do banco, pra avisar antes de mandar.
  function validar(v, hojeISO) {
    if (!TIPOS[v.tipo]) return 'Escolha o tipo.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.data || '')) return 'Escolha a data.';
    if (v.data > hojeISO) return 'A data não pode ser depois de hoje.';
    if (diasEntre(v.data, hojeISO) > 60) return 'A data tem que ser dos últimos 60 dias.';
    if (v.tipo === 'atraso' && !(v.minutos >= 1 && v.minutos <= 600)) return 'Diga quantos minutos de atraso.';
    if (v.tipo !== 'atraso' && !String(v.texto || '').trim()) return 'Escreva o que aconteceu e o que foi feito.';
    if (String(v.texto || '').length > 500) return 'O texto passou de 500 letras.';
    return null;
  }
  async function formSalvar(i) {
    const p = pessoaDe(i);
    const box = document.querySelector(`#${ID} .rhl-form[data-i="${Number(i)}"]`);
    if (!p || !box) return;
    const v = {
      tipo: box.querySelector('.rhl-f-tipo').value,
      data: box.querySelector('.rhl-f-data').value,
      minutos: Math.round(Number(box.querySelector('.rhl-f-min').value)) || null,
      texto: box.querySelector('.rhl-f-txt').value.trim(),
    };
    const erroEl = box.querySelector('.rhl-erro');
    const err = validar(v, E.hojeISO);
    if (err) { erroEl.textContent = err; return; }
    const bt = box.querySelector('.rhl-salvar');
    bt.disabled = true; bt.textContent = 'Salvando…';
    const res = await rpc()('gn_rh_ocorrencia_salvar', {
      p_loja: E.ctx.loja, p_funcionario: p.nome, p_data: v.data, p_tipo: v.tipo,
      p_minutos: v.tipo === 'atraso' ? v.minutos : null, p_texto: v.texto,
    }, quem());
    if (!res || !res.ok) {
      bt.disabled = false; bt.textContent = 'Salvar';
      erroEl.textContent = (res && res.erro) || 'Não salvou. Tente de novo.';
      return;
    }
    E.abertos.add(p.nome);
    await carregarOcorrencias(true);
    redesenhar();
  }
  async function apagar(btn) {
    if (!btn || !E) return;
    if (!btn.dataset.confirmar) { btn.dataset.confirmar = '1'; btn.textContent = 'Toque de novo para apagar'; return; }
    btn.disabled = true;
    const res = await rpc()('gn_rh_ocorrencia_apagar', { p_id: Number(btn.dataset.id) }, quem());
    if (!res || !res.ok) { btn.disabled = false; btn.textContent = (res && res.erro) || 'Não apagou'; return; }
    const p = btn.closest('.rhl-pessoa'); const pe = p && pessoaDe(p.dataset.i);
    if (pe) E.abertos.add(pe.nome);
    await carregarOcorrencias(true);
    redesenhar();
  }

  /* Abre a tela. ctx: { sess, loja (userKey), comKey, nomeLoja, sbUrl, headers, fetchJson, hojeISO,
     rpc? (troca o gnRpcCracha, p/ teste e prévia), temCracha? } */
  async function abrir(ctx) {
    if (!ctx || !podeVer(ctx.sess, ctx.loja)) return null;
    const titulo = '👥 RH · ' + (ctx.nomeLoja || ctx.loja);
    montarFolha(titulo, '<div class="rhl-vazio">Carregando a equipe…</div>', !!ctx.daRede);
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
    E = {
      ctx, jan, hojeISO, allData, abertos: new Set(), ocorr: [], ocorrStatus: 'senha',
      avalOk: Array.isArray(rowsAval),
      avaliacoes: Array.isArray(rowsAval) && rowsAval[0] && Array.isArray(rowsAval[0].all_data) ? rowsAval[0].all_data : [],
    };
    await carregarOcorrencias(false);
    if (!document.getElementById(ID)) return null;
    redesenhar();
    return E.r;
  }

  // ── Visão da rede ─────────────────────────────────────────────────────────────────────
  let REDE = null;   // { ctx, linhas, ocorrStatus } da última vez que a rede foi aberta

  function htmlRede(linhas, o) {
    o = o || {};
    const ok = linhas.filter(l => l.res);
    const tot = ok.reduce((t, l) => { ['atencao', 'semAcao', 'faltas', 'atrasos', 'atestDias', 'pessoas', 'avalEmDia', 'avaliados'].forEach(k => { t[k] += l.res[k]; }); return t; },
      { atencao: 0, semAcao: 0, faltas: 0, atrasos: 0, atestDias: 0, pessoas: 0, avalEmDia: 0, avaliados: 0 });
    const barra = o.ocorr === 'senha'
      ? '<div class="rhl-aviso">Atrasos e "sem ação registrada" precisam da sua senha uma vez neste aparelho. <button class="rhl-novo" onclick="gnRhLoja.liberarRede()">🔒 Confirmar senha</button></div>'
      : o.ocorr === 'erro' ? '<div class="rhl-aviso">As ocorrências (atrasos e ações) não carregaram agora; faltas e atestados estão certos.</div>' : '';
    const linha = l => {
      if (!l.res) return `<div class="rhl-pessoa"><div class="rhl-cab"><div class="rhl-nome">${esc(l.nome)}</div><div class="rhl-motivos">Não carregou agora</div></div></div>`;
      const r = l.res;
      const partes = [];
      if (r.faltas) partes.push(['❌ ' + plural(r.faltas, 'falta', 'faltas'), '#b91c1c']);
      if (r.atrasos) partes.push(['⏰ ' + plural(r.atrasos, 'atraso', 'atrasos'), '#7c3aed']);
      if (r.atestDias) partes.push(['📄 atestado ' + plural(r.atestDias, 'dia', 'dias'), '#b45309']);
      partes.push(['⭐ avaliados ' + r.avaliados + '/' + r.pessoas + ' (' + r.avalEmDia + ' em 90 dias)', r.avaliados * 2 < r.pessoas ? '#b45309' : '#15803d']);
      return `<div class="rhl-pessoa rhl-loja" data-loja="${esc(l.userKey)}"><div class="rhl-cab" onclick="gnRhLoja.abrirDaRede(this.parentNode.dataset.loja)">
        <div class="rhl-nome">${esc(l.nome)}<span class="rhl-setor">${plural(r.pessoas, 'pessoa', 'pessoas')} ›</span></div>
        <div class="rhl-motivos">${r.atencao ? '⚠️ ' + plural(r.atencao, 'pede atenção', 'pedem atenção') : '<span style="color:#15803d">Ninguém pede atenção</span>'}${r.semAcao && o.ocorr === 'ok' ? ' · ' + plural(r.semAcao, 'sem ação registrada', 'sem ação registrada') : ''}</div>
        ${r.semMarcacao ? '<div class="rhl-semacao">Nenhuma falta ou atestado marcado na Escala em 8 semanas</div>' : ''}
        <div class="rhl-chips">${partes.map(([t, c]) => `<span class="rhl-chip" style="color:${c};border-color:${c}55">${esc(t)}</span>`).join('')}</div>
      </div></div>`;
    };
    return `
      <div class="rhl-periodo">Últimas 8 semanas${o.de ? ' · ' + ddmm(o.de) + ' a ' + ddmm(o.ate) : ''} · ${ok.length} de ${linhas.length} lojas</div>
      <div class="rhl-numeros">
        <div><b>${tot.atencao}</b><span>pedem atenção</span></div>
        <div><b>${o.ocorr === 'ok' ? tot.semAcao : '–'}</b><span>sem ação registrada</span></div>
        <div><b>${tot.faltas}</b><span>faltas</span></div>
        <div><b>${tot.avaliados}/${tot.pessoas}</b><span>já avaliados · ${tot.avalEmDia} nos últimos 90 dias</span></div>
      </div>
      ${barra}
      ${ok.length ? barraRel(ac => `gnRhLoja.relatorio('rede','${ac}')`, 'Relatório das lojas:') : ''}
      ${linhas.map(linha).join('')}
      <div class="rhl-rodape">Toque na loja pra ver a equipe. Mesma regra da tela da loja: 3 faltas em 8 semanas (ou 2 nas últimas 2), suspensão, atestado em 3 ocasiões, 3 atrasos ou avaliação vermelha. Sem as lojas inativas e sem a Maglia.</div>`;
  }

  // Lê escala + avaliações (+ ocorrências, se houver crachá) de uma loja e devolve calcular().
  async function carregarLoja(ctx, l, jan, hojeISO, comOcorr) {
    const sel = jan.idxs.map(i => `s${i}:all_data->"${i}"`).join(',');
    const [rowsEsc, rowsAval] = await Promise.all([
      ctx.fetchJson(`${ctx.sbUrl}/rest/v1/gn_comissoes?loja=eq.${encodeURIComponent(l.comKey)}&select=${encodeURIComponent(sel)}`, ctx.headers, 'rhRede:escala', null),
      ctx.fetchJson(`${ctx.sbUrl}/rest/v1/gn_avaliacoes_colab?loja=eq.${encodeURIComponent(l.userKey)}&select=all_data`, ctx.headers, 'rhRede:aval', null),
    ]);
    if (!Array.isArray(rowsEsc)) return { r: null, ocOk: false };
    const r0 = rowsEsc[0] || {};
    const allData = {};
    jan.idxs.forEach(i => { if (r0['s' + i]) allData[String(i)] = r0['s' + i]; });
    let ocorr = [], ocOk = false;
    if (comOcorr) {
      const res = await comOcorr('gn_rh_ocorrencias_listar', { p_loja: l.userKey, p_desde: jan.de });
      if (res && res.ok && Array.isArray(res.data)) { ocorr = res.data; ocOk = true; }
    }
    const avaliacoes = Array.isArray(rowsAval) && rowsAval[0] && Array.isArray(rowsAval[0].all_data) ? rowsAval[0].all_data : [];
    return { r: calcular({ allData, avaliacoes, ocorrencias: ocorr, hojeISO }), ocOk };
  }

  /* ctx: { sess, lojas: [{ userKey, comKey, display }], sbUrl, headers, fetchJson, hojeISO, rpc?, temCracha? } */
  async function abrirRede(ctx, pedirSenha) {
    if (!ctx || !podeVerRede(ctx.sess)) return null;
    montarFolha('👥 RH das lojas', '<div class="rhl-vazio rhl-progresso">Carregando as lojas…</div>');
    const hojeISO = ctx.hojeISO || (() => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); })();
    const jan = janela(G.COMISSOES_CAL || [], hojeISO);
    const corpo = () => document.querySelector('#' + ID + ' .rhl-corpo');
    if (!jan) { corpo().innerHTML = html(null); return null; }
    const s = ctx.sess || {};
    const quemR = { usuarioId: s.id, nome: s.nome, app: 'gn-home' };
    const rpcF = ctx.rpc || G.gnRpcCracha;
    const temCracha = ctx.temCracha ? ctx.temCracha() : !!(G.gnCrachaDe && G.gnCrachaDe(s.id));
    let ocorrStatus = 'senha';
    let comOcorr = null;
    if (typeof rpcF === 'function' && (temCracha || pedirSenha)) {
      // A primeira chamada é a que pode pedir a senha; as outras já usam o crachá guardado.
      const t = await rpcF('gn_rh_ocorrencias_listar', { p_loja: ctx.lojas[0].userKey, p_desde: jan.de }, quemR);
      if (t && t.ok) { ocorrStatus = 'ok'; comOcorr = (fn, a) => rpcF(fn, a, quemR); }
      else ocorrStatus = t && t.cancelado ? 'senha' : 'erro';
    }
    let feitas = 0;
    const linhas = await Promise.all(ctx.lojas.map(async l => {
      let out;
      try { out = await carregarLoja(ctx, l, jan, hojeISO, comOcorr); } catch (e) { out = { r: null, ocOk: false }; }
      feitas++;
      const pg = document.querySelector('#' + ID + ' .rhl-progresso');
      if (pg) pg.textContent = `Carregando as lojas… ${feitas} de ${ctx.lojas.length}`;
      if (comOcorr && !out.ocOk) ocorrStatus = 'erro';
      return { userKey: l.userKey, comKey: l.comKey, nome: l.display || l.userKey, res: resumoLoja(out.r),
        criticos: out.r ? out.r.atencao.map(p => ({ nome: p.nome, motivos: p.motivos, semAcao: !!(p.semAcao && out.ocOk) })) : [] };
    }));
    if (!document.getElementById(ID)) return null;
    REDE = { ctx, linhas: ordenarRede(linhas), ocorrStatus, jan, hojeISO };
    corpo().innerHTML = htmlRede(REDE.linhas, { ocorr: ocorrStatus, de: jan.de, ate: hojeISO });
    return REDE;
  }
  function liberarRede() { if (REDE) abrirRede(REDE.ctx, true); }
  function abrirDaRede(userKey) {
    if (!REDE) return;
    const l = REDE.linhas.find(x => x.userKey === userKey);
    if (!l) return;
    const c = REDE.ctx;
    abrir({ sess: c.sess, loja: l.userKey, comKey: l.comKey, nomeLoja: l.nome, sbUrl: c.sbUrl, headers: c.headers,
      fetchJson: c.fetchJson, hojeISO: c.hojeISO, rpc: c.rpc, temCracha: c.temCracha, daRede: true });
  }
  function voltarRede() {
    if (!REDE) { fechar(); return; }
    const salvo = REDE;
    montarFolha('👥 RH das lojas', '');
    REDE = salvo;
    document.querySelector('#' + ID + ' .rhl-corpo').innerHTML = htmlRede(REDE.linhas, { ocorr: REDE.ocorrStatus, de: REDE.jan.de, ate: REDE.hojeISO });
  }

  G.gnRhLoja = { calcular, casarAvaliacoes, relPessoa, relCriticos, relRede, relatorio, janela, podeVer, html, abrir, fechar, alternar, norm, validar, SEMANAS, TIPOS,
    liberarOcorrencias, formNovo, formTipo, formFechar, formSalvar, apagar, parte, buscar, registrar, atencaoLigado,
    podeVerRede, resumoLoja, ordenarRede, htmlRede, abrirRede, liberarRede, abrirDaRede, voltarRede };
})(typeof window !== 'undefined' ? window : globalThis);
