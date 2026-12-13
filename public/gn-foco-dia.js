/* ── 🎯 Foco de hoje (12/12/2026) ─────────────────────────────────────────────────────────
   "Quero como próximo passo dar dicas diárias de onde agir na loja, onde está o maior
   problema, e ter umas aulas de como melhorar." — pedido do dono; proposta aprovada em
   12/12 ("Pode começar"), fase 1.

   Uma dica por dia para a gerência de cada loja: UM assunto, com os números da loja, o da
   rede para comparar, uma ação para o turno de hoje e a aula de 2 minutos do assunto
   (gn-aulas.js).

   Fase 1 olha três assuntos, os que já têm dado confiável todo dia:
     s10    — mesas que fecharam sem os 10% (gn_caixa_gorjeta), em % da venda de SALÃO
              (os 10% só existem no salão), contra a mediana da rede;
     cancel — cancelamentos (gn_caixa_cancelamento), em % da venda total, contra a mediana
              da rede, com o motivo que mais apareceu;
     venda  — a venda da semana passada contra a média das 3 anteriores, comparada com o
              quanto a REDE cresceu no mesmo período. Comparar com o mês passado engana:
              medido em 12/12, 01–11/nov teve um dia de fim de semana a mais que 01–11/dez, e
              em dezembro a rede inteira sobe. A loja só está mal se cresce menos que as outras.
   Carne e checklist ficam fora até as contagens se acertarem (decisão da proposta): dica
   errada faz a equipe parar de confiar em todas as outras.

   Como o assunto é escolhido — regra fixa, sem IA, a mesma para as 11 lojas:
     - cada assunto vira um "peso": o quanto a loja está pior que a loja típica da rede.
       s10 e cancel: (% da loja ÷ mediana da rede) − 1, só a partir de 25% acima da mediana.
       venda: (crescimento da rede − crescimento da loja) ÷ 25, só a partir de 8 pontos atrás.
       Com isso "o dobro da mediana" e "25 pontos atrás da rede" pesam igual (1,0).
     - o assunto de maior peso é o foco. Nenhum com peso: o card diz que a semana está
       dentro da rede e sugere a aula do dia.
     - não mostrar o mesmo assunto mais de 3 dias seguidos, a menos que piore: o cálculo é
       refeito para os 10 a 13 dias anteriores com os mesmos dados (nada guardado no aparelho,
       então gerente e sub veem a mesma dica). Depois de 3 dias do mesmo assunto, se ele não
       piorou e há um segundo assunto com peso, o foco do dia é o segundo; depois volta.

   Janela (13/12, pedido do dono: "tem que seguir o mesmo padrão da semana que já temos"):
   a SEMANA PASSADA do app, segunda a domingo — a mesma semana fechada do Fechamento semanal,
   da Nota de Disciplina e das Carnes. Até 12/12 eram os 7 dias até ontem, e o card dizia
   "semana 05/12 a 11/12" (sábado a sexta), que não bate com nenhuma semana do app. Os números
   da semana ficam iguais de segunda a domingo; o assunto do dia ainda pode trocar pela regra
   de repetição. As 3 semanas de comparação da venda também são semanas fechadas, segunda a
   domingo. Sem ao menos 5 dias de venda lançados na semana, a loja fica sem dica — número de
   meia semana mente.

   Este arquivo só calcula e desenha. Quem busca os dados e decide quem vê é a Home
   (_renderFocoDiaHome em gn-home.html). Nada aqui grava no banco.                         */
(function (root) {
  'use strict';

  const LIMIAR = {
    s10:    { razao: 1.25, minNotas: 3 },
    cancel: { razao: 1.25, minNotas: 5 },
    venda:  { pontos: 8, escala: 25, minDias: 5, minDiasAnt: 15 },
  };
  const ORDEM_EMPATE = ['s10', 'cancel', 'venda'];
  const DIAS_MESMO_ASSUNTO = 3;

  // Ação e aula por motivo de cancelamento. As categorias são as do app de Caixa.
  const CANCEL_ACAO = {
    'Produto em falta': ['Antes de abrir, confira o que está em falta e avise todo o salão antes do primeiro pedido.', 'pedido'],
    'Erro de lançamento': ['Peça para cada garçom repetir o pedido para o cliente antes de lançar.', 'pedido'],
    'Cliente desistiu': ['Avise o tempo dos pratos ao anotar e volte na mesa se passar do combinado.', 'espera'],
    'Troca de pedido ou produto': ['Ao anotar, confirme ponto, acompanhamento e tamanho com o cliente.', 'pedido'],
    'Problema no produto': ['Confira o primeiro prato de cada praça antes de abrir e resolva reclamação na hora.', 'reclamacao'],
  };
  const CANCEL_ACAO_PADRAO = ['Peça que todo cancelamento venha com o motivo certo, para a loja saber o que corrigir.', 'pedido'];

  // ── datas ──────────────────────────────────────────────────────────────────────────
  const pad = n => String(n).padStart(2, '0');
  function isoDe(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function somaDias(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    return isoDe(new Date(y, m - 1, d + n, 12));
  }
  // Segunda-feira da semana do dia (semana do app: segunda a domingo, CLAUDE.md).
  function segundaDe(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const dow = new Date(y, m - 1, d, 12).getDay();      // 0 = domingo
    return somaDias(iso, dow === 0 ? -6 : 1 - dow);
  }
  function janela(hoje) {
    const seg = segundaDe(hoje);
    const de = somaDias(seg, -7), ate = somaDias(seg, -1);
    return {
      hoje,
      de, ate,                                                  // a semana passada, segunda a domingo
      antDe: somaDias(de, -21), antAte: somaDias(de, -1),       // as 3 semanas fechadas antes dela
      mesDe: ate.slice(0, 8) + '01',                            // o mês do domingo que fechou a semana
    };
  }
  // O que a Home precisa buscar: hoje e até 13 dias anteriores, que a regra de repetição
  // recalcula com os mesmos dados (ver escolher).
  const SIMULA_DIAS = 10;
  const DIAS_OLHAR_ATRAS = SIMULA_DIAS + 3;
  function numDia(iso) { const [y, m, d] = iso.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }
  function periodoBusca(hoje) {
    const j = janela(somaDias(hoje, -DIAS_OLHAR_ATRAS));
    const mes = janela(hoje).mesDe;
    return { fatDe: j.antDe < mes ? j.antDe : mes, fechDe: j.de, ate: janela(hoje).ate };
  }

  function mediana(v) {
    const a = v.filter(x => x != null && isFinite(x)).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  const num = v => parseFloat(v) || 0;
  // Um lançamento sozinho não pode decidir o foco da semana. Medido em 12/12: na Guarulhos,
  // UM cancelamento de R$ 3.188 ("Outro") era 72% do valor da semana e punha a loja em 5,3%
  // contra 1,1% da rede — sem ele, 1,5%. Quando o maior item passa de 40% do total, o peso é
  // calculado sem ele e o card mostra o caso à parte, para alguém conferir.
  const FORA_DA_CURVA = 0.4;
  function semForaDaCurva(itens) {
    const total = itens.reduce((t, x) => t + num(x && x.valor), 0);
    let maior = null;
    itens.forEach(x => { if (!maior || num(x.valor) > num(maior.valor)) maior = x; });
    const isolado = itens.length >= 2 && maior && num(maior.valor) > total * FORA_DA_CURVA ? maior : null;
    return { total, isolado, base: isolado ? total - num(isolado.valor) : total };
  }
  const lista = v => Array.isArray(v) ? v : (v ? [v] : []);

  /* calcular({fatRows, fechRows, metas}, {hoje, lojas, norm, sem10Liberado, cancelLiberado})
     fatRows:  checklist_diario  {loja, data_operacao, venda_salao, venda_delivery}
     fechRows: gn_caixa_fechamento {loja, data, gn_caixa_gorjeta:[{valor,garcom}],
                                    gn_caixa_cancelamento:[{valor,motivo_categoria}]}
     metas:    gn_metas_lojas {loja, meta_mensal}                                         */
  function calcular(dados, opts) {
    const o = opts || {};
    const norm = o.norm || (s => String(s || '').toUpperCase());
    const j = janela(o.hoje);
    const lojas = {};
    (o.lojas || []).forEach(k => {
      lojas[k] = { k, salao: 0, venda: 0, dias: 0, vendaAnt: 0, diasAnt: 0, mtd: 0, meta: 0,
        notas: [], cancels: [], fechs: 0 };
    });
    const diasCom = {}, diasAntCom = {};
    (dados.fatRows || []).forEach(r => {
      const l = lojas[norm(r.loja)], d = r.data_operacao;
      if (!l || !d) return;
      const s = num(r.venda_salao), v = s + num(r.venda_delivery);
      if (d >= j.de && d <= j.ate) {
        l.salao += s; l.venda += v;
        if (v > 0) (diasCom[l.k] = diasCom[l.k] || new Set()).add(d);
      } else if (d >= j.antDe && d <= j.antAte) {
        l.vendaAnt += v;
        if (v > 0) (diasAntCom[l.k] = diasAntCom[l.k] || new Set()).add(d);
      }
      if (d >= j.mesDe && d <= j.ate) l.mtd += v;
    });
    Object.values(lojas).forEach(l => {
      l.dias = diasCom[l.k] ? diasCom[l.k].size : 0;
      l.diasAnt = diasAntCom[l.k] ? diasAntCom[l.k].size : 0;
    });
    (dados.metas || []).forEach(m => { const l = lojas[norm(m.loja)]; if (l) l.meta = num(m.meta_mensal); });
    (dados.fechRows || []).forEach(r => {
      const l = lojas[norm(r.loja)];
      if (!l || !r.data || r.data < j.de || r.data > j.ate) return;
      l.fechs++;
      lista(r.gn_caixa_gorjeta).forEach(n => l.notas.push(n));
      lista(r.gn_caixa_cancelamento).forEach(c => l.cancels.push(c));
    });

    const s10Ok = k => !o.sem10Liberado || o.sem10Liberado(k);
    const cancelOk = k => !o.cancelLiberado || o.cancelLiberado(k);
    const comDados = l => l.dias >= LIMIAR.venda.minDias;

    // ── s10 ──
    Object.values(lojas).forEach(l => {
      const fc = semForaDaCurva(l.notas);
      const valor = fc.total;
      const g = {};
      l.notas.forEach(n => {
        const nome = String((n && n.garcom) || '').trim();
        if (!nome) return;
        g[nome] = g[nome] || { nome, n: 0, valor: 0 };
        g[nome].n++; g[nome].valor += num(n.valor);
      });
      const top = Object.values(g).sort((a, b) => b.valor - a.valor)[0] || null;
      l.s10 = {
        n: l.notas.length, valor, dez: valor * 0.10, isolado: fc.isolado,
        pct: l.salao > 0 && comDados(l) && s10Ok(l.k) ? fc.base / l.salao * 100 : null,
        top: top ? Object.assign({ parte: valor > 0 ? top.valor / valor : 0 }, top) : null,
      };
    });
    // ── cancel ──
    Object.values(lojas).forEach(l => {
      const fc = semForaDaCurva(l.cancels);
      const valor = fc.total;
      const cats = {};
      l.cancels.forEach(c => {
        const nome = (c && c.motivo_categoria) || 'Outro';
        cats[nome] = cats[nome] || { nome, n: 0, valor: 0 };
        cats[nome].n++; cats[nome].valor += num(c.valor);
      });
      // O motivo que mais aparece: por número de casos (é o que se treina), valor desempata.
      // "Outro" só ganha se for o único — ele não diz o que corrigir.
      const ord = Object.values(cats).sort((a, b) => b.n - a.n || b.valor - a.valor);
      const top = ord.find(c => c.nome !== 'Outro') || ord[0] || null;
      l.cancel = {
        n: l.cancels.length, valor, isolado: fc.isolado,
        pct: l.venda > 0 && comDados(l) && cancelOk(l.k) ? fc.base / l.venda * 100 : null,
        top,
      };
    });
    // ── venda ──
    Object.values(lojas).forEach(l => {
      const media = l.vendaAnt / 3;
      const ok = comDados(l) && l.diasAnt >= LIMIAR.venda.minDiasAnt && media > 0;
      // Ritmo da meta: venda do mês até ontem contra a meta proporcional aos dias passados.
      const [y, m, d] = j.ate.split('-').map(Number);
      const diasMes = new Date(y, m, 0).getDate();
      l.vendaInfo = {
        semana: l.venda, media, cresc: ok ? (l.venda / media - 1) * 100 : null,
        ritmoMeta: l.meta > 0 && l.mtd > 0 ? l.mtd / (l.meta * d / diasMes) * 100 : null,
      };
    });

    const ls = Object.values(lojas);
    const rede = {
      s10Med: mediana(ls.map(l => l.s10.pct)),
      cancelMed: mediana(ls.map(l => l.cancel.pct)),
    };
    const cv = ls.filter(l => l.vendaInfo.cresc != null);
    const sS = cv.reduce((t, l) => t + l.vendaInfo.semana, 0), sM = cv.reduce((t, l) => t + l.vendaInfo.media, 0);
    rede.vendaCresc = cv.length >= 3 && sM > 0 ? (sS / sM - 1) * 100 : null;

    // ── pesos ──
    ls.forEach(l => {
      const p = {};
      const s = l.s10;
      if (s.pct != null && rede.s10Med > 0 && s.n >= LIMIAR.s10.minNotas) {
        const r = s.pct / rede.s10Med;
        p.s10 = r >= LIMIAR.s10.razao ? r - 1 : 0;
      } else p.s10 = 0;
      const c = l.cancel;
      if (c.pct != null && rede.cancelMed > 0 && c.n >= LIMIAR.cancel.minNotas) {
        const r = c.pct / rede.cancelMed;
        p.cancel = r >= LIMIAR.cancel.razao ? r - 1 : 0;
      } else p.cancel = 0;
      const v = l.vendaInfo;
      if (v.cresc != null && rede.vendaCresc != null) {
        const atras = rede.vendaCresc - v.cresc;
        p.venda = atras >= LIMIAR.venda.pontos ? atras / LIMIAR.venda.escala : 0;
      } else p.venda = 0;
      l.pesos = p;
      l.semDados = !comDados(l);
    });
    return { janela: j, lojas, rede };
  }

  // Assuntos com peso, do maior para o menor.
  function candidatos(l) {
    if (!l || l.semDados) return [];
    return ORDEM_EMPATE.filter(t => l.pesos[t] > 0)
      .sort((a, b) => (l.pesos[b] - l.pesos[a]) || (ORDEM_EMPATE.indexOf(a) - ORDEM_EMPATE.indexOf(b)));
  }

  /* escolher(dados, opts, loja) → {tema, motivo, l, rede, janela, seguidos}
     tema: 's10' | 'cancel' | 'venda' | 'ok' (nada pesa) | 'semdados'

     Regra de repetição: simula os últimos dias com os mesmos dados, do mais antigo para hoje,
     aplicando a regra a cada dia. Se o assunto principal de hoje foi o MOSTRADO nos 3 dias
     anteriores, não piorou (peso no máximo 10% maior que 3 dias atrás) e há um segundo
     assunto com peso, hoje mostra o segundo. Simular, em vez de só contar, é o que garante
     "no máximo 3 dias seguidos" também numa sequência longa.                               */
  function escolher(dados, opts, loja) {
    const hojeCalc = calcular(dados, opts);
    const l = hojeCalc.lojas[loja];
    const base = { l, rede: hojeCalc.rede, janela: hojeCalc.janela, seguidos: 0, motivo: '' };
    if (!l || l.semDados) return Object.assign(base, { tema: 'semdados' });
    const cand = candidatos(l);
    if (!cand.length) return Object.assign(base, { tema: 'ok' });
    // O começo da simulação é preso ao calendário (dia número múltiplo de 4), não a hoje:
    // começando sempre "10 dias atrás", o dia de hoje cairia sempre na mesma posição do ciclo
    // e a troca nunca chegaria. Assim o ciclo de 3 + 1 anda junto com os dias.
    const n0 = numDia(opts.hoje) - SIMULA_DIAS;
    const atras = SIMULA_DIAS + (((n0 % 4) + 4) % 4);
    const dias = [];
    for (let i = atras; i >= 1; i--) {
      const c = calcular(dados, Object.assign({}, opts, { hoje: somaDias(opts.hoje, -i) })).lojas[loja];
      dias.push({ cand: candidatos(c), pesos: c ? c.pesos : {} });
    }
    dias.push({ cand, pesos: l.pesos });
    const mostrado = [];
    let troca = false;
    dias.forEach((d, i) => {
      troca = false;
      if (!d.cand.length) { mostrado.push(null); return; }
      const prim = d.cand[0];
      const ult = mostrado.slice(-DIAS_MESMO_ASSUNTO);
      const repetiu = ult.length === DIAS_MESMO_ASSUNTO && ult.every(x => x === prim);
      const antes = i >= DIAS_MESMO_ASSUNTO ? dias[i - DIAS_MESMO_ASSUNTO].pesos[prim] : null;
      const piorou = antes != null && d.pesos[prim] > antes * 1.1;
      troca = repetiu && !piorou && !!d.cand[1];
      mostrado.push(troca ? d.cand[1] : prim);
    });
    let seguidos = 0;
    for (let i = mostrado.length - 2; i >= 0 && mostrado[i] === cand[0]; i--) seguidos++;
    base.seguidos = seguidos;
    if (troca) return Object.assign(base, { tema: cand[1], motivo: 'troca', principal: cand[0] });
    return Object.assign(base, { tema: cand[0], segundo: cand[1] || null });
  }

  // ── texto ───────────────────────────────────────────────────────────────────────────
  const fmtPct = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') + '%';
  const fmtBRL = v => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const dm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const sinal = v => (v >= 0 ? '+' : '−') + fmtPct(Math.abs(v)).replace('%', '') + '%';

  /* texto(escolha) → {icone, titulo, linhas[], acao, aula, periodo}
     As linhas são TEXTO puro: quem desenha escapa.                                        */
  function texto(e) {
    const l = e.l, r = e.rede, j = e.janela;
    const periodo = dm(j.de) + ' a ' + dm(j.ate);
    if (e.tema === 'semdados') {
      return { icone: '🎯', titulo: 'Sem números suficientes', periodo,
        linhas: ['A venda da semana passada ainda não está lançada em pelo menos 5 dias. Sem isso a dica sairia errada.'],
        acao: '', aula: null };
    }
    if (e.tema === 'ok') {
      return { icone: '✅', titulo: 'Semana dentro da rede', periodo,
        linhas: ['Mesas sem 10%, cancelamentos e venda da semana passada estão no nível das outras lojas.'],
        acao: 'Mantenha o padrão e use a reunião antes do turno para a aula do dia.',
        aula: null };
    }
    if (e.tema === 's10') {
      const s = l.s10;
      const linhas = [
        'Na semana passada, ' + fmtPct(s.pct) + ' das vendas de salão saíram sem os 10%' + (s.isolado ? ', sem contar a mesa maior' : '') + '. A rede ficou em ' + fmtPct(r.s10Med) + '.',
        'Foram ' + s.n + ' mesa' + (s.n === 1 ? '' : 's') + ', e a equipe deixou de receber ' + fmtBRL(s.dez) + '.',
      ];
      if (s.isolado) linhas.push('Uma mesa sozinha, de ' + fmtBRL(s.isolado.valor) + ', foi ' + Math.round(num(s.isolado.valor) / s.valor * 100) + '% desse valor. Vale conferir o motivo.');
      let falaComQuem = false;
      if (s.top && s.n >= 4 && s.top.parte >= 0.3) {
        linhas.push(s.top.nome + ' teve ' + s.top.n + ' dessas mesas (' + Math.round(s.top.parte * 100) + '% do valor).');
        falaComQuem = true;
      }
      return { icone: '💸', titulo: 'Mesas sem 10%', periodo, linhas,
        acao: 'Na reunião antes do turno, treine como apresentar os 10%' + (falaComQuem ? ' e converse em particular com quem mais teve.' : '.'),
        aula: 'dez' };
    }
    if (e.tema === 'cancel') {
      const c = l.cancel;
      const [acao, aula] = (c.top && CANCEL_ACAO[c.top.nome]) || CANCEL_ACAO_PADRAO;
      const linhas = [
        'Na semana passada foram ' + c.n + ' cancelamentos, ' + fmtBRL(c.valor) + '. ' +
          (c.isolado ? 'Sem contar o maior, são ' : 'São ') + fmtPct(c.pct) + ' da venda. A rede ficou em ' + fmtPct(r.cancelMed) + '.',
      ];
      if (c.isolado) linhas.push('Um cancelamento sozinho, de ' + fmtBRL(c.isolado.valor) + ' (' + (c.isolado.motivo_categoria || 'Outro') + '), foi ' + Math.round(num(c.isolado.valor) / c.valor * 100) + '% do valor. Vale conferir com quem autorizou.');
      if (c.top) linhas.push('O motivo que mais apareceu: ' + c.top.nome + ' (' + c.top.n + ' caso' + (c.top.n === 1 ? '' : 's') + ', ' + fmtBRL(c.top.valor) + ').');
      return { icone: '🧾', titulo: 'Cancelamentos', periodo, linhas, acao, aula };
    }
    // venda
    const v = l.vendaInfo;
    const linhas = [
      'Na semana passada a loja vendeu ' + fmtBRL(v.semana) + ', ' + sinal(v.cresc) + ' contra a média das 3 semanas anteriores.',
      'No mesmo período, a rede ficou em ' + sinal(r.vendaCresc) + '.',
    ];
    if (v.ritmoMeta != null) linhas.push('No mês, a loja está em ' + Math.round(v.ritmoMeta) + '% do ritmo da meta.');
    return { icone: '📈', titulo: 'Venda abaixo da rede', periodo, linhas,
      acao: 'Escolha um item para oferecer em toda mesa hoje (entrada, chopp ou sobremesa) e acompanhe quantos saíram.',
      aula: 'sugestiva' };
  }

  function periodoTexto(hoje) { const j = janela(hoje); return dm(j.de) + ' a ' + dm(j.ate); }

  // Aula sugerida quando não há foco: gira pelos dias, igual para todo mundo.
  function aulaDoDia(hoje) {
    const A = (root.gnAulas && root.gnAulas.lista) || [];
    if (!A.length) return null;
    const [y, m, d] = hoje.split('-').map(Number);
    const n = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    return A[n % A.length].id;
  }

  // ── desenho ─────────────────────────────────────────────────────────────────────────
  function escH(s) {
    if (root.escapeHtml) return root.escapeHtml(String(s == null ? '' : s));
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function aulaTitulo(id) { const a = root.gnAulas && root.gnAulas.porId[id]; return a ? a.titulo : ''; }

  const CAIXA = 'background:var(--s2);border:1px solid var(--b1);border-left:3px solid #E8580A;border-radius:18px;padding:14px 16px;margin:0 14px 14px;box-shadow:0 1px 10px rgba(0,0,0,.05)';

  /* cardHtml(escolha, {hoje, redeLista}) — o card da loja.
     redeLista: [{nome, tema, titulo}] — só para mestre/supervisão (ver as 11 de uma vez).    */
  function cardHtml(e, op) {
    const o = op || {};
    const t = texto(e);
    const aula = t.aula || aulaDoDia(o.hoje || e.janela.hoje);
    const troca = e.motivo === 'troca'
      ? '<div style="font-size:10px;color:var(--t3);margin-top:6px;line-height:1.4">' + escH(texto(Object.assign({}, e, { tema: e.principal })).titulo) +
        ' foi o foco dos últimos ' + e.seguidos + ' dias. Hoje o foco é outro; amanhã ele volta se continuar acima da rede.</div>'
      : '';
    return '<div class="foco-dia" style="' + CAIXA + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">' +
        '<div style="font-size:10px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:#E8580A">🎯 Foco de hoje</div>' +
        '<div style="font-size:9.5px;color:var(--t3);white-space:nowrap">semana ' + escH(t.periodo) + '</div>' +
      '</div>' +
      '<div class="foco-titulo" style="font-size:15px;font-weight:900;color:var(--t1);margin:4px 0 6px">' + t.icone + ' ' + escH(t.titulo) + '</div>' +
      t.linhas.map(x => '<div style="font-size:12px;color:var(--t1);line-height:1.5;margin-bottom:3px">' + escH(x) + '</div>').join('') +
      (t.acao ? '<div class="foco-acao" style="margin-top:8px;background:var(--fill-sutil, rgba(232,88,10,.08));border-radius:12px;padding:9px 11px">' +
        '<div style="font-size:9.5px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--t3);margin-bottom:2px">O que fazer hoje</div>' +
        '<div style="font-size:12.5px;font-weight:700;color:var(--t1);line-height:1.45">' + escH(t.acao) + '</div></div>' : '') +
      troca +
      (aula ? '<button type="button" class="foco-aula-btn" data-aula="' + escH(aula) + '" onclick="gnFocoDia.abrirAula(this.dataset.aula)" ' +
        'style="margin-top:10px;width:100%;text-align:left;background:transparent;border:1px solid var(--b1);border-radius:12px;padding:9px 11px;color:var(--t1);font:inherit;cursor:pointer">' +
        '<span style="font-size:12px;font-weight:800">📚 ' + (t.aula ? 'Aula de 2 minutos' : 'Aula do dia') + ':</span> <span style="font-size:12px">' + escH(aulaTitulo(aula)) + '</span></button>' : '') +
      '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:8px">' +
        '<button type="button" onclick="gnFocoDia.abrirLista()" style="background:none;border:0;padding:0;font:inherit;font-size:10.5px;font-weight:700;color:var(--t2);cursor:pointer;text-decoration:underline">Ver todas as aulas</button>' +
        (o.redeLista ? '<button type="button" onclick="gnFocoDia.alternarRede(this)" style="background:none;border:0;padding:0;font:inherit;font-size:10.5px;font-weight:700;color:var(--t2);cursor:pointer;text-decoration:underline">Foco das lojas</button>' : '') +
      '</div>' +
      (o.redeLista ? redeHtml(o.redeLista, true) : '') +
      '<div style="font-size:9.5px;color:var(--t4, var(--t3));margin-top:8px;line-height:1.4">Escolhido pelos números da semana passada (segunda a domingo), comparando com as outras lojas.</div>' +
    '</div>';
  }

  // Lista "uma linha por loja" — mestre/supervisão, na loja ou em "Todas as lojas".
  function redeHtml(itens, escondida) {
    return '<div class="foco-rede" style="' + (escondida ? 'display:none;' : '') + 'margin-top:10px;border-top:1px solid var(--b1);padding-top:6px">' +
      itens.map(i => '<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid var(--b1);font-size:11.5px">' +
        '<span style="font-weight:800;color:var(--t1)">' + escH(i.nome) + '</span>' +
        '<span style="color:' + (i.tema === 'ok' ? 'var(--txt-green)' : i.tema === 'semdados' ? 'var(--t3)' : 'var(--t1)') + ';text-align:right">' + escH(i.titulo) + '</span></div>').join('') +
      '</div>';
  }
  // Em "Todas as lojas" o card vem RECOLHIDO (12/12/2026, pedido do Tiago: "toma muito
  // espaço sempre aberto. O foco deixar amostra as que precisam de atenção"): mostra só as
  // lojas com assunto (sem 10%, cancelamentos, venda) e uma linha com quantas estão dentro
  // da rede. Tocar no título abre a lista inteira. A escolha fica no aparelho.
  const CHAVE_ABERTO = 'gn_foco_rede_aberto';
  function redeAberto() { try { return localStorage.getItem(CHAVE_ABERTO) === '1'; } catch (e) { return false; } }
  function linhaRede(i) {
    return '<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid var(--b1);font-size:11.5px">' +
      '<span style="font-weight:800;color:var(--t1)">' + escH(i.nome) + '</span>' +
      '<span style="color:' + (i.tema === 'ok' ? 'var(--txt-green)' : i.tema === 'semdados' ? 'var(--t3)' : 'var(--t1)') + ';text-align:right">' + escH(i.titulo) + '</span></div>';
  }
  function redeCardHtml(itens, periodo) {
    const aberto = redeAberto();
    const atencao = itens.filter(i => i.tema !== 'ok');
    const nOk = itens.length - atencao.length;
    const btnLink = 'background:none;border:0;padding:0;font:inherit;font-size:10.5px;font-weight:700;color:var(--t2);cursor:pointer;text-decoration:underline';
    const resumo = atencao.length
      ? '<div style="margin-top:8px;border-top:1px solid var(--b1);padding-top:2px">' + atencao.map(linhaRede).join('') + '</div>' +
        (nOk ? '<div style="font-size:10.5px;color:var(--txt-green);font-weight:700;margin-top:7px">✅ ' + nOk + ' loja' + (nOk === 1 ? '' : 's') + ' dentro da rede</div>' : '')
      : '<div style="font-size:11.5px;color:var(--txt-green);font-weight:700;margin-top:8px">✅ As ' + itens.length + ' lojas estão dentro da rede</div>';
    return '<div class="foco-dia foco-dia-rede' + (aberto ? ' aberto' : '') + '" style="' + CAIXA + '">' +
      '<div class="foco-rede-cab" role="button" tabindex="0" aria-expanded="' + aberto + '" onclick="gnFocoDia.alternarRedeCard(this)" style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer">' +
        '<div style="font-size:10px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:#E8580A">🎯 Foco de hoje nas lojas</div>' +
        '<div style="display:flex;align-items:center;gap:6px;font-size:9.5px;color:var(--t3);white-space:nowrap">semana ' + escH(periodo) +
          '<span class="foco-rede-seta" style="font-size:14px;color:var(--t3);display:inline-block;transform:rotate(' + (aberto ? 90 : 0) + 'deg)">›</span></div></div>' +
      '<div class="foco-rede-resumo" style="' + (aberto ? 'display:none' : '') + '">' + resumo +
        '<div style="margin-top:8px"><button type="button" onclick="gnFocoDia.alternarRedeCard(this)" style="' + btnLink + '">Ver as ' + itens.length + ' lojas</button></div></div>' +
      '<div class="foco-rede-tudo" style="' + (aberto ? '' : 'display:none') + '">' +
        '<div style="font-size:10.5px;color:var(--t3);margin:4px 0 2px">O assunto que cada loja vê hoje na Home. Abra a loja para ver os números e a ação.</div>' +
        redeHtml(itens, false) +
        '<div style="margin-top:8px;display:flex;gap:16px"><button type="button" onclick="gnFocoDia.abrirLista()" style="' + btnLink + '">Ver todas as aulas</button>' +
        '<button type="button" onclick="gnFocoDia.alternarRedeCard(this)" style="' + btnLink + '">Recolher</button></div>' +
      '</div>' +
    '</div>';
  }
  // Abre/recolhe sem redesenhar a Home (a tela não pula) e guarda a escolha.
  function alternarRedeCard(el) {
    const card = el && el.closest ? el.closest('.foco-dia-rede') : null;
    if (!card) return;
    const aberto = !card.classList.contains('aberto');
    card.classList.toggle('aberto', aberto);
    const r = card.querySelector('.foco-rede-resumo'), t = card.querySelector('.foco-rede-tudo');
    if (r) r.style.display = aberto ? 'none' : '';
    if (t) t.style.display = aberto ? '' : 'none';
    const seta = card.querySelector('.foco-rede-seta'); if (seta) seta.style.transform = 'rotate(' + (aberto ? 90 : 0) + 'deg)';
    const cab = card.querySelector('.foco-rede-cab'); if (cab) cab.setAttribute('aria-expanded', String(aberto));
    try { localStorage.setItem(CHAVE_ABERTO, aberto ? '1' : '0'); } catch (e) {}
  }
  function alternarRede(btn) {
    const card = btn && btn.closest ? btn.closest('.foco-dia') : null;
    const r = card && card.querySelector('.foco-rede');
    if (r) r.style.display = r.style.display === 'none' ? '' : 'none';
  }
  // Rótulo curto do foco de uma loja, pra lista da rede.
  function rotulo(e) {
    const t = texto(e);
    if (e.tema === 's10') return '💸 Sem 10%: ' + fmtPct(e.l.s10.pct);
    if (e.tema === 'cancel') return '🧾 Cancelamentos: ' + e.l.cancel.n;
    if (e.tema === 'venda') return '📈 Venda ' + sinal(e.l.vendaInfo.cresc) + ' (rede ' + sinal(e.rede.vendaCresc) + ')';
    return t.icone + ' ' + t.titulo;
  }

  // ── aulas (folha que sobe de baixo) ─────────────────────────────────────────────────
  const FOLHA_ID = 'gn-aula-folha';
  function fechar() { const f = document.getElementById(FOLHA_ID); if (f) f.remove(); }
  function folha(conteudo) {
    fechar();
    const f = document.createElement('div');
    f.id = FOLHA_ID;
    f.setAttribute('role', 'dialog');
    f.setAttribute('aria-modal', 'true');
    f.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center';
    f.innerHTML = '<div class="gn-aula-caixa" style="background:var(--s1, var(--s2));color:var(--t1);width:100%;max-width:560px;max-height:88vh;overflow:auto;border-radius:20px 20px 0 0;padding:18px 18px 22px;box-shadow:0 -4px 24px rgba(0,0,0,.2)">' + conteudo + '</div>';
    f.addEventListener('click', ev => { if (ev.target === f) fechar(); });
    document.body.appendChild(f);
    return f;
  }
  const BTN = 'font:inherit;font-size:13px;font-weight:800;border-radius:12px;padding:10px 14px;cursor:pointer;';
  function topo(titulo, sub) {
    return '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px">' +
      '<div><div style="font-size:10px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:#E8580A">' + escH(sub) + '</div>' +
      '<div style="font-size:16px;font-weight:900;margin-top:2px">' + escH(titulo) + '</div></div>' +
      '<button type="button" class="gn-aula-fechar" onclick="gnFocoDia.fecharAula()" aria-label="Fechar" style="' + BTN + 'background:transparent;border:1px solid var(--b1);color:var(--t1);padding:6px 10px">✕</button></div>';
  }

  function abrirLista() {
    const A = (root.gnAulas && root.gnAulas.lista) || [];
    folha(topo('Aulas de 2 minutos', 'GN · treinamento') +
      A.map(a => '<button type="button" data-aula="' + escH(a.id) + '" onclick="gnFocoDia.abrirAula(this.dataset.aula)" style="' + BTN +
        'display:block;width:100%;text-align:left;background:var(--s2);border:1px solid var(--b1);color:var(--t1);margin-bottom:8px">📚 ' + escH(a.titulo) + '</button>').join(''));
  }

  function abrirAula(id, passo) {
    const a = root.gnAulas && root.gnAulas.porId[id];
    if (!a) return;
    const p = Math.max(0, Math.min(passo || 0, a.telas.length));   // a última "tela" é a pergunta
    const total = a.telas.length + 1;
    const bolinhas = '<div style="display:flex;gap:4px;margin:0 0 12px">' +
      Array.from({ length: total }, (_, i) => '<span style="flex:1;height:4px;border-radius:2px;background:' + (i <= p ? '#E8580A' : 'var(--b1)') + '"></span>').join('') + '</div>';
    let corpo;
    if (p < a.telas.length) {
      const t = a.telas[p];
      corpo = '<div style="font-size:13px;font-weight:900;margin-bottom:6px">' + escH(t.titulo) + '</div>' +
        (t.texto ? '<div style="font-size:14px;line-height:1.55">' + escH(t.texto) + '</div>' : '') +
        (t.itens ? '<ol style="margin:0;padding-left:20px">' + t.itens.map(x => '<li style="font-size:14px;line-height:1.55;margin-bottom:6px">' + escH(x) + '</li>').join('') + '</ol>' : '');
    } else {
      corpo = '<div style="font-size:13px;font-weight:900;margin-bottom:8px">Pergunta rápida</div>' +
        '<div style="font-size:14px;line-height:1.5;margin-bottom:10px">' + escH(a.pergunta.texto) + '</div>' +
        a.pergunta.opcoes.map((op, i) => '<button type="button" class="gn-aula-opcao" data-i="' + i + '" onclick="gnFocoDia.responder(\'' + escH(a.id) + '\',' + i + ')" style="' + BTN +
          'display:block;width:100%;text-align:left;font-weight:700;background:var(--s2);border:1px solid var(--b1);color:var(--t1);margin-bottom:8px">' + escH(op.t) + '</button>').join('') +
        '<div class="gn-aula-resposta" aria-live="polite"></div>';
    }
    const nav = '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px">' +
      (p > 0 ? '<button type="button" onclick="gnFocoDia.abrirAula(\'' + escH(a.id) + '\',' + (p - 1) + ')" style="' + BTN + 'background:transparent;border:1px solid var(--b1);color:var(--t1)">Voltar</button>' : '<span></span>') +
      (p < a.telas.length ? '<button type="button" class="gn-aula-proxima" onclick="gnFocoDia.abrirAula(\'' + escH(a.id) + '\',' + (p + 1) + ')" style="' + BTN + 'background:#E8580A;border:0;color:#fff">Próxima</button>'
        : '<button type="button" onclick="gnFocoDia.fecharAula()" style="' + BTN + 'background:transparent;border:1px solid var(--b1);color:var(--t1)">Fechar</button>') +
      '</div>';
    folha(topo(a.titulo, 'Aula · ' + (p + 1) + ' de ' + total) + bolinhas + corpo + nav);
  }

  function responder(id, i) {
    const a = root.gnAulas && root.gnAulas.porId[id];
    const f = document.getElementById(FOLHA_ID);
    if (!a || !f) return;
    const op = a.pergunta.opcoes[i];
    f.querySelectorAll('.gn-aula-opcao').forEach(b => {
      const k = +b.dataset.i, o2 = a.pergunta.opcoes[k];
      b.disabled = true;
      if (o2.certo) b.style.borderColor = 'var(--txt-green)';
      else if (k === i) b.style.borderColor = 'var(--txt-red)';
    });
    const r = f.querySelector('.gn-aula-resposta');
    if (r) r.innerHTML = '<div style="margin-top:4px;padding:10px 12px;border-radius:12px;background:var(--s2);border:1px solid ' + (op.certo ? 'var(--txt-green)' : 'var(--txt-red)') + '">' +
      '<div style="font-size:12px;font-weight:900;color:' + (op.certo ? 'var(--txt-green)' : 'var(--txt-red)') + '">' + (op.certo ? 'Certo!' : 'Não é a melhor') + '</div>' +
      '<div style="font-size:13px;line-height:1.5;margin-top:2px">' + escH(op.porque) + '</div></div>';
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') fechar(); });
  }

  root.gnFocoDia = {
    LIMIAR, janela, periodoBusca, periodoTexto, somaDias, calcular, candidatos, escolher, texto, aulaDoDia,
    cardHtml, redeCardHtml, rotulo, alternarRede, alternarRedeCard, abrirAula, abrirLista, responder, fecharAula: fechar,
  };
})(typeof window !== 'undefined' ? window : globalThis);
