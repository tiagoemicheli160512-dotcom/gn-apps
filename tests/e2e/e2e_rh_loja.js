// 👥 RH da loja (13/12/2026) — parte 1, só leitura: faltas, atestados, suspensões, avaliação e
// experiência por funcionário, num botão da Home (gn-rh-loja.js).
//
// O que este teste mede:
//   1. a REGRA (calcular), com uma Escala montada: conta só as 8 semanas e só até hoje; atestado
//      em dias seguidos é UMA ocasião; quem saiu da loja (lápide _removidoEm) não aparece; nome
//      trocado (_nomesAnteriores) soma no nome de hoje; "pede atenção" pelos 4 motivos e na ordem
//      do peso; avaliação pela mesma conta do app Avaliações; aviso de Escala sem marcação;
//   2. o BOTÃO e a TELA na Home: quem vê (gerente/sub da loja, mestre na loja escolhida), quem não
//      vê (outros cargos, Maglia, mestre em "Todas as lojas"); a consulta pede só as 8 semanas e
//      não grava nada; nome vindo do banco não vira HTML; o atestado não mostra motivo nem foto;
//      a ficha abre ao tocar; cabe no celular.
//
//   3. PARTE 2, ocorrências (atraso e o que a gerência fez): entram na regra (3 atrasos pedem
//      atenção; quem pede atenção sem ação registrada é marcado); a tela não pede senha sozinha;
//      lê e grava só pelas funções com crachá (gnRpcCracha, aqui trocado); o formulário confere
//      as mesmas regras da função do banco; salvar e apagar redesenham com a ficha aberta.
//   5. VISÃO DA REDE: só mestre/supervisor em "Todas as lojas"; uma linha por loja que opera (sem
//      inativa, sem Maglia), na ordem de quem mais pede atenção; tocar abre a loja e "← Lojas" volta.
//
// Contraprova: no origin/main não existe gn-rh-loja.js — a suíte para em "a Home carregou".
//
// A parte 1 roda também sem navegador: RH_SO_LOGICA=1 node tests/e2e/e2e_rh_loja.js
const CAMINHOS = require('../_env');
const path = require('path');

let ok = 0, falhou = 0;
const check = (n, c, extra) => {
  console.log((c ? 'OK: ' : 'FALHOU: ') + n);
  if (!c && extra) console.log('      ' + extra);
  c ? ok++ : falhou++;
};

const HOJE = '2026-12-10';   // quinta da semana de índice 48 (07/12–13/12): sexta a domingo ainda não contam

// Escala montada pelas semanas (índice do COMISSOES_CAL). P = presente, F = falta, A = atestado,
// S = suspensão, L = folga, J = justificativa.
function ESCALA() {
  const D = { P: 'PRESENTE', F: 'FALTA', A: 'ATESTADO', S: 'SUSPENSÃO', L: 'FOLGA', J: 'JUSTIFICATIVA' };
  const dias = s => s.split('').map(c => D[c]);
  const f = (nome, s, extra) => Object.assign({ nome, setor: 'Salão', tipo: 'CLT / MENSALISTA', dias: dias(s) }, extra || {});
  const semana = (funcs) => ({ funcs });
  const base = n => [
    f('Ana Faltosa', 'PPPPPLL'), f('Bia Atestado', 'PPPPPLL'), f('Caio Suspenso', 'PPPPPLL'),
    f('Duda Tranquila', 'PPPPPLL'), f('Edu Novo Nome', 'PPPPPLL', n >= 47 ? { _nomesAnteriores: ['Edu Velho'] } : {}),
  ];
  const all = {};
  // Índice 40 (12/10) está FORA da janela (8 semanas = 41..48): falta dela não conta.
  all['40'] = semana([f('Ana Faltosa', 'FFFFFLL'), f('Duda Tranquila', 'FFFPPLL')]);
  for (let i = 41; i <= 48; i++) all[String(i)] = semana(base(i));
  // Ana: 1 falta na 43, 1 na 46, 1 na 49 (quarta) → 3 em 8 semanas. A falta de sábado da 49 é
  // futura (hoje é quinta) e não conta.
  all['42'].funcs[0].dias = dias('FPPPPLL');
  all['45'].funcs[0].dias = dias('PPFPPLL');
  all['48'].funcs[0].dias = dias('PPFPPFL');
  // Bia: atestado de 3 dias seguidos atravessando a semana (domingo 22/11 + seg e ter 23–24/11)
  // = 1 vez; e mais 2 vezes avulsas → 3 ocasiões, 5 dias.
  all['43'].funcs[1].dias = dias('PPPPPLA');
  all['44'].funcs[1].dias = dias('AAPPPLL');
  all['46'].funcs[1].dias = dias('PAPPPLL');
  all['47'].funcs[1].dias = dias('PPPAPLL');
  // Caio: 2 dias de suspensão seguidos (1 vez) + foto de ADVERTÊNCIA e ATESTADO na Escala.
  all['46'].funcs[2].dias = dias('PPSSPLL');
  all['46'].funcs[2].docs = { ADVERTENCIA: 'data:image/jpeg;base64,AAAA', ATESTADO: 'data:image/jpeg;base64,BBBB' };
  // Edu tinha outro nome até a 47 e faltou 2× nas últimas 2 semanas com o nome antigo e o novo.
  for (let i = 41; i <= 46; i++) all[String(i)].funcs[4].nome = 'Edu Velho';
  all['47'].funcs[4].dias = dias('PFPPPLL');
  all['46'].funcs[4].dias = dias('PPPPPLL');
  all['48'].funcs[4].dias = dias('FPPPPLL');
  // Quem saiu: lápide anônima na semana atual (não aparece), e um demitido que só existe até a 46.
  all['45'].funcs.push(f('Fred Saiu', 'FFFFFLL'));
  all['48'].funcs.push({ id: 9, nome: '', dias: dias('PPPPPPP'), _removidoEm: 1, _removidoNome: 'Gil Lapide' });
  return all;
}
const AVALIACOES = [
  { colaborador: 'Duda Tranquila', finalizada: true, data: '2026-08-01', cargo: 'Garçom', planoAcao: 'Treinar <b>vinho</b>' },
  { colaborador: 'duda tranquilá', finalizada: true, data: '2026-11-20', cargo: 'Garçom', planoAcao: 'Melhorar a <img src=x onerror=alert(1)> pontualidade' },
  { colaborador: 'Duda Tranquila', finalizada: false, data: '2026-12-01', cargo: 'Garçom' },
  { colaborador: 'Caio Suspenso', finalizada: true, data: '2026-12-02', cargo: 'Garçom', planoAcao: '' },
];
// No node a nota vem de funções fixas; no navegador, das do app Avaliações (gnAvalPct/Faixa).
const AVAL_FIXA = { pct: av => (/Caio/.test(av.colaborador) ? 30 : 75), faixa: av => (/Caio/.test(av.colaborador) ? 'vermelho' : 'padrao') };

function CENARIOS(R, all, aval, hoje, avalFn) {
  const out = [];
  const t = (n, c, x) => out.push([n, !!c, x || '']);
  const r = R.calcular({ allData: all, avaliacoes: aval, hojeISO: hoje, aval: avalFn });
  const P = n => r.pessoas.find(p => p.nome === n);
  t('janela de 8 semanas: índices 41 a 48 (19/10 a 13/12), de 19/10 até hoje', r.janela.idxs.join(',') === '41,42,43,44,45,46,47,48' && r.janela.de === '2026-10-19' && r.janela.ate === hoje, JSON.stringify(r.janela));
  t('a equipe é a da última semana gravada: 5 pessoas (quem saiu e a lápide ficam fora)', r.pessoas.length === 5 && !P('Fred Saiu') && !r.pessoas.some(p => /Gil/.test(p.nome)), r.pessoas.map(p => p.nome).join(','));
  const ana = P('Ana Faltosa');
  t('Ana: 3 faltas (a de 12/10 e a de sábado, que ainda não chegou, não contam)', ana.faltas === 3, ana.faltas);
  t('Ana pede atenção por "3 faltas em 8 semanas"', ana.motivos.join('|') === '3 faltas em 8 semanas', ana.motivos.join('|'));
  const bia = P('Bia Atestado');
  t('Bia: 5 dias de atestado em 3 ocasiões (dias seguidos atravessando a semana = 1)', bia.atestDias === 5 && bia.atestVezes === 3, bia.atestDias + '/' + bia.atestVezes);
  t('Bia pede atenção por "atestado 3 vezes" e o motivo não diz por quê', bia.motivos.join('|') === 'atestado 3 vezes', bia.motivos.join('|'));
  const caio = P('Caio Suspenso');
  t('Caio: 2 dias de suspensão = 1 suspensão', caio.suspDias === 2 && caio.suspVezes === 1, caio.suspDias + '/' + caio.suspVezes);
  t('Caio: advertência lançada na Escala aparece em "o que já foi feito"; o atestado com foto não', caio.acoes.length === 1 && caio.acoes[0].tipo === 'ADVERTENCIA' && caio.acoes[0].semana === '2026-11-23', JSON.stringify(caio.acoes));
  t('Caio pede atenção por suspensão e avaliação vermelha', caio.motivos.join('|') === 'suspensão|avaliação 30%', caio.motivos.join('|'));
  const edu = P('Edu Novo Nome');
  t('Edu: falta com o nome antigo soma no nome de hoje; 2 nas últimas 2 semanas', edu.faltas === 2 && edu.faltasRecentes === 2 && edu.motivos.join('|') === '2 faltas nas últimas 2 semanas', JSON.stringify({ f: edu.faltas, r: edu.faltasRecentes, m: edu.motivos }));
  const duda = P('Duda Tranquila');
  t('Duda não pede atenção (as 3 faltas dela são de 12/10, fora da janela)', duda.faltas === 0 && !duda.motivos.length);
  t('avaliação: a última FINALIZADA, achada sem acento e sem caixa; plano de ação vem junto', duda.aval && duda.aval.data === '2026-11-20' && /pontualidade/.test(duda.aval.plano) && duda.aval.dias === 20, JSON.stringify(duda.aval));
  t('ordem pelo peso: Caio (4+3), Ana (9)… Ana primeiro, depois Caio, Edu, Bia', r.atencao.map(p => p.nome.split(' ')[0]).join(',') === 'Ana,Caio,Edu,Bia', r.atencao.map(p => p.nome + ':' + p.pontos).join(','));
  t('totais da loja: 5 faltas, 5 dias de atestado, 2 de suspensão', r.totais.faltas === 5 && r.totais.atestDias === 5 && r.totais.suspDias === 2, JSON.stringify(r.totais));
  t('avaliados em 90 dias: Duda (20 dias) e Caio (8 dias) = 2', r.totais.avalEmDia === 2, r.totais.avalEmDia);
  t('com faltas marcadas, não avisa Escala sem marcação', !r.totais.semMarcacao);

  t('sem ocorrências lançadas: Caio (advertência com foto na Escala) não é "sem ação"; Ana é', !caio.semAcao && ana.semAcao);

  // Parte 2 — ocorrências.
  const oc = [
    { id: 1, funcionario: 'Duda Tranquila', data: '2026-11-03', tipo: 'atraso', minutos: 15, criado_por_nome: 'Gerente' },
    { id: 2, funcionario: 'duda tranquila', data: '2026-11-20', tipo: 'atraso', minutos: 30 },
    { id: 3, funcionario: 'Duda Tranquila', data: '2026-12-09', tipo: 'atraso', minutos: 10 },
    { id: 4, funcionario: 'Duda Tranquila', data: '2026-10-10', tipo: 'atraso', minutos: 99 },          // antes da janela
    { id: 5, funcionario: 'Duda Tranquila', data: '2026-12-11', tipo: 'atraso', minutos: 99 },          // depois de hoje
    { id: 6, funcionario: 'Ana Faltosa', data: '2026-12-09', tipo: 'conversa', texto: 'Conversei sobre as faltas' },
    { id: 7, funcionario: 'Edu Velho', data: '2026-12-01', tipo: 'elogio', texto: 'Ajudou no fechamento' },
    { id: 8, funcionario: 'Ninguém Daqui', data: '2026-12-01', tipo: 'conversa', texto: 'x' },
    { id: 9, funcionario: 'Ana Faltosa', data: '2026-12-01', tipo: 'inventado', texto: 'x' },
  ];
  const ro = R.calcular({ allData: all, avaliacoes: aval, ocorrencias: oc, hojeISO: hoje, aval: avalFn });
  const PO = n => ro.pessoas.find(p => p.nome === n);
  t('3 atrasos na janela (fora: o de antes de 19/10 e o de depois de hoje), 55 minutos', PO('Duda Tranquila').atrasos === 3 && PO('Duda Tranquila').atrasoMin === 55, PO('Duda Tranquila').atrasos + '/' + PO('Duda Tranquila').atrasoMin);
  t('3 atrasos pedem atenção', PO('Duda Tranquila').motivos.join('|') === '3 atrasos', PO('Duda Tranquila').motivos.join('|'));
  t('a conversa registrada tira a Ana de "sem ação"', !PO('Ana Faltosa').semAcao && PO('Ana Faltosa').ocorr.length === 1);
  t('elogio não conta como ação: Edu (nome antigo casado) segue "sem ação"', PO('Edu Novo Nome').ocorr.length === 1 && PO('Edu Novo Nome').semAcao);
  t('ocorrência de quem não está na equipe e de tipo inválido ficam fora', ro.pessoas.every(p => !p.ocorr.some(x => x.id === 8 || x.id === 9)));
  t('atrasos e "sem ação" entram nos totais', ro.totais.atrasos === 3 && ro.totais.semAcao === ro.pessoas.filter(p => p.semAcao).length && ro.totais.semAcao >= 2, JSON.stringify(ro.totais));
  t('validar: advertência sem texto é recusada; atraso sem minutos também; data futura e de 61 dias atrás também',
    R.validar({ tipo: 'advertencia_escrita', data: hoje, texto: '' }, hoje) && R.validar({ tipo: 'atraso', data: hoje }, hoje) &&
    R.validar({ tipo: 'conversa', data: '2026-12-11', texto: 'x' }, hoje) && R.validar({ tipo: 'conversa', data: '2026-10-10', texto: 'x' }, hoje) &&
    R.validar({ tipo: 'outro', data: hoje, texto: 'x' }, hoje));
  t('validar: atraso de 20 min sem texto e conversa com texto passam', R.validar({ tipo: 'atraso', data: hoje, minutos: 20 }, hoje) === null && R.validar({ tipo: 'conversa', data: '2026-10-11', texto: 'ok' }, hoje) === null);

  // Loja com 12 pessoas e nada marcado em 8 semanas (Itaquera em 13/12): aviso.
  const limpa = {};
  for (let i = 41; i <= 48; i++) limpa[String(i)] = { funcs: Array.from({ length: 12 }, (_, k) => ({ nome: 'Pessoa ' + k, dias: Array(7).fill('PRESENTE') })) };
  const rl = R.calcular({ allData: limpa, avaliacoes: [], hojeISO: hoje, aval: avalFn });
  t('12 pessoas e nenhuma falta/atestado em 8 semanas: avisa que a Escala pode não estar sendo marcada', rl.totais.semMarcacao && rl.atencao.length === 0);
  t('ninguém avaliado: 0 de 12', rl.totais.avalEmDia === 0 && rl.totais.pessoas === 12);

  // Avaliações feitas com o nome antigo (13/12/2026: Bangu salvou "CAIO", Boulevard "Felipe - garçom").
  const nomesVelhos = { '48': { funcs: [
    { nome: 'CAIO Ferreira', dias: Array(7).fill('PRESENTE') },
    { nome: 'LENILSON FELIPE SOUSA - garçom ', _nomesAnteriores: ['Felipe - garçom'], dias: Array(7).fill('PRESENTE') },
    { nome: 'Rafa Lima - cozinha', dias: Array(7).fill('PRESENTE') },
    { nome: 'Ana Souza', dias: Array(7).fill('PRESENTE') },
    { nome: 'Ana Paula', dias: Array(7).fill('PRESENTE') },
    { nome: 'Bruno Novo', inicio_contrato: '2026-11-01', dias: Array(7).fill('PRESENTE') },
    { nome: 'Zeca Sem Avaliação', dias: Array(7).fill('PRESENTE') },
  ] } };
  const avVelhas = [
    { colaborador: 'CAIO', data: '2026-08-20', finalizada: true },
    { colaborador: 'Felipe  - garçom', data: '2026-08-22', finalizada: true },
    { colaborador: 'Rafa Lima', data: '2026-11-30', finalizada: true },
    { colaborador: 'ANA', data: '2026-09-14', finalizada: true },          // 2 Anas: não casa
    { colaborador: 'BRUNO', data: '2026-09-14', finalizada: true },        // Bruno entrou em 01/11: era outro Bruno
    { colaborador: 'Zeca', data: '2026-11-30', finalizada: false },        // rascunho não conta
  ];
  const rv = R.calcular({ allData: nomesVelhos, avaliacoes: avVelhas, hojeISO: hoje, aval: avalFn });
  const PV = n => rv.pessoas.find(p => p.nome === n);
  t('avaliação só com o primeiro nome casa quando só uma pessoa começa assim ("CAIO" → "CAIO Ferreira")', PV('CAIO Ferreira').aval && PV('CAIO Ferreira').aval.data === '2026-08-20');
  t('nome antigo com " - cargo" e espaço sobrando casa pelo _nomesAnteriores', PV('LENILSON FELIPE SOUSA - garçom').aval && PV('LENILSON FELIPE SOUSA - garçom').aval.data === '2026-08-22');
  t('avaliação sem o " - cozinha" casa com "Rafa Lima - cozinha"', PV('Rafa Lima - cozinha').aval && PV('Rafa Lima - cozinha').aval.data === '2026-11-30');
  t('"ANA" com 2 Anas na equipe não casa com nenhuma', !PV('Ana Souza').aval && !PV('Ana Paula').aval);
  t('"BRUNO" de 14/09 não casa com quem entrou em 01/11', !PV('Bruno Novo').aval);
  t('rascunho não conta como avaliado', !PV('Zeca Sem Avaliação').aval);
  t('já avaliados 3 de 7, e 1 nos últimos 90 dias', rv.totais.avaliados === 3 && rv.totais.avalEmDia === 1 && rv.totais.pessoas === 7, JSON.stringify({ a: rv.totais.avaliados, d: rv.totais.avalEmDia }));
  t('avaliação de agosto (mais de 90 dias) aparece na ficha com o aviso de avaliar de novo', /vale avaliar de novo/.test(R.html(rv, { ocorr: 'ok' })) && /3\/7<\/b><span>já avaliados · 1 nos últimos 90 dias/.test(R.html(rv, { ocorr: 'ok' })));
  t('resumo da rede leva os já avaliados', R.resumoLoja(rv).avaliados === 3);

  // Experiência: começou há 50 dias e a de 45 não foi feita.
  const exp = { '48': { funcs: [{ nome: 'Novata', dias: Array(7).fill('PRESENTE'), inicio_contrato: '2026-10-21', aval_exp_45: null }] } };
  const re = R.calcular({ allData: exp, avaliacoes: [], hojeISO: hoje, aval: avalFn });
  t('experiência: 50 dias desde o início do contrato', re.pessoas[0].exp && re.pessoas[0].exp.dias === 50, JSON.stringify(re.pessoas[0].exp));

  // Rede.
  t('rede: só mestre e supervisor', R.podeVerRede({ cargo: 'mestre' }) && R.podeVerRede({ cargo: 'supervisor' }) && !R.podeVerRede({ cargo: 'gerente' }) && !R.podeVerRede({ cargo: 'compras', loja: 'GERAL', permissoes: { master: true } }));
  const rs = R.resumoLoja(ro);
  t('resumo da loja: pedem atenção, sem ação, faltas, atrasos e avaliados', rs.atencao === ro.atencao.length && rs.semAcao === ro.totais.semAcao && rs.faltas === 5 && rs.atrasos === 3 && rs.avalEmDia === 2 && rs.pessoas === 5, JSON.stringify(rs));
  const ord = R.ordenarRede([{ nome: 'B', res: { atencao: 1, semAcao: 0, faltas: 9 } }, { nome: 'A', res: null }, { nome: 'C', res: { atencao: 3, semAcao: 1, faltas: 1 } }, { nome: 'D', res: { atencao: 1, semAcao: 1, faltas: 0 } }]);
  t('ordem da rede: mais gente pedindo atenção, depois sem ação, depois faltas; loja que não carregou no fim', ord.map(x => x.nome).join('') === 'CDBA', ord.map(x => x.nome).join(''));

  // Relatórios (📲 / 📄 / 📄📲): por pessoa, casos críticos da loja e rede.
  const rp = R.relPessoa(PO('Ana Faltosa'), 'Bangu', ro.janela, true);
  t('relatório da pessoa: nome, loja, período, faltas e o que já foi feito', /Ana Faltosa\* — Bangu/.test(rp.texto) && /19\/10 a 10\/12/.test(rp.texto) && /3 faltas/.test(rp.texto) && /Conversa: Conversei sobre as faltas/.test(rp.texto), rp.texto);
  t('relatório da pessoa: KPIs de faltas, atestado e atrasos; título vira nome de arquivo', rp.kpis.length === 3 && rp.kpis[0].valor === '3' && /RH — Ana Faltosa — Bangu/.test(rp.tituloDoc));
  const rb = R.relPessoa(PO('Bia Atestado'), 'Bangu', ro.janela, true);
  t('atestado no relatório só em dias e vezes, e o aviso "sem motivo"', /atestado 5 dias em 3 vezes/.test(rb.texto) && /sem motivo/.test(rb.html) && !/CID/i.test(rb.texto + rb.html));
  const rx = R.relPessoa({ ...PO('Duda Tranquila'), ocorr: [{ data: '2026-12-01', tipo: 'conversa', texto: '<b>X</b>', por: 'G' }] }, 'Bangu', ro.janela, true);
  t('PDF escapa o que veio do usuário', !/<b>X<\/b>/.test(rx.html) && /&lt;b&gt;X/.test(rx.html) && /Conversa \(G\): <b>X<\/b>/.test(rx.texto), rx.html.slice(0, 300));
  const rc = R.relCriticos(ro, 'Bangu', true);
  t('casos críticos: só quem pede atenção, na ordem da tela, com motivo e última ação', rc.texto.indexOf('Ana Faltosa') > 0 && rc.texto.indexOf('Ana Faltosa') < rc.texto.indexOf('Caio Suspenso') && /Última ação: Conversa em 09\/12/.test(rc.texto) && !/Duda Tranquila/.test(rc.texto.split('\n').slice(0, 3).join('')), rc.texto);
  t('casos críticos: quem não tem ação ganha "Nenhuma ação registrada"', /Edu Novo Nome[\s\S]*?Nenhuma ação registrada/.test(rc.texto));
  const rcSem = R.relCriticos(ro, 'Bangu', false);
  t('sem as ocorrências carregadas, não afirma "nenhuma ação"', !/Nenhuma ação registrada/.test(rcSem.texto + rcSem.html) && /não carregaram/.test(rcSem.texto) && rcSem.kpis[1].valor === '–');
  const rr = R.relRede([
    { nome: 'Bangu', res: R.resumoLoja(ro), criticos: ro.atencao.map(p => ({ nome: p.nome, motivos: p.motivos, semAcao: p.semAcao })) },
    { nome: 'Caxias', res: null, criticos: [] },
  ], ro.janela, true);
  t('rede: uma linha por loja, os casos de cada loja e a que não carregou', /🏪 \*Bangu\*/.test(rr.texto) && /Ana Faltosa: 3 faltas em 8 semanas/.test(rr.texto) && /Caxias\*: não carregou/.test(rr.texto) && /1 de 2 lojas/.test(rr.subtitulo), rr.texto);
  t('rede: totais nos KPIs', rr.kpis[0].valor === String(ro.atencao.length) && /Rede<\/td>/.test(rr.html));

  // Quem vê.
  t('gerente e sub da loja veem', R.podeVer({ cargo: 'gerente' }, 'BANGU') && R.podeVer({ cargo: 'sub_gerente' }, 'BANGU'));
  t('mestre e supervisor veem a loja escolhida', R.podeVer({ cargo: 'mestre', loja: 'GERAL' }, 'PEDREIRA') && R.podeVer({ cargo: 'supervisor', loja: 'GERAL' }, 'PEDREIRA'));
  t('garçom, caixa, compras e RH do escritório não veem', !R.podeVer({ cargo: 'garcom' }, 'BANGU') && !R.podeVer({ cargo: 'caixa' }, 'BANGU') && !R.podeVer({ cargo: 'compras', loja: 'GERAL' }, 'BANGU') && !R.podeVer({ cargo: 'rh', loja: 'GERAL' }, 'BANGU'));
  t('Maglia e "Todas as lojas" (GERAL) não têm a tela', !R.podeVer({ cargo: 'gerente' }, 'MAGLIA') && !R.podeVer({ cargo: 'mestre' }, 'GERAL'));
  return out;
}

const PUB = CAMINHOS.PUBLICO || path.resolve(__dirname, '../../public');
if (process.env.RH_SO_LOGICA) {
  require(path.join(PUB, 'gn-comissoes-calendario.js'));
  globalThis.COMISSOES_CAL = globalThis.COMISSOES_CAL || require('vm').runInThisContext(require('fs').readFileSync(path.join(PUB, 'gn-comissoes-calendario.js'), 'utf8') + ';COMISSOES_CAL');
  require(path.join(PUB, 'gn-rh-loja.js'));
  CENARIOS(globalThis.gnRhLoja, ESCALA(), AVALIACOES, HOJE, AVAL_FIXA).forEach(([n, c, x]) => check(n, c, x));
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
}

const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const gravacoes = [];
  await ctx.route('**/rest/v1/**', r => {
    const m = r.request().method();
    if (m !== 'GET' && /gn_comissoes|gn_avaliacoes_colab/.test(r.request().url())) gravacoes.push(m + ' ' + r.request().url());
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e.message || e)));

  let carregou = false;
  for (let t = 1; t <= 4 && !carregou; t++) {
    await page.goto('file://' + HOME);
    try {
      await page.waitForFunction(() => {
        try { return Array.isArray(LOJAS_TODAS) && typeof abrirRhLoja === 'function' && !!window.gnRhLoja && Array.isArray(window.COMISSOES_CAL); }
        catch (e) { return false; }
      }, { timeout: 20000 });
      carregou = true;
    } catch (e) {}
  }
  check('a Home carregou com o RH da loja', carregou);
  if (!carregou) { await browser.close(); console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(1); }

  // ── 1. A regra, com as contas de avaliação de verdade do app Avaliações ───────────────
  const res = await page.evaluate(({ c, e, a, hoje, fixa }) => {
    const CEN = eval('(' + c + ')'), ESC = eval('(' + e + ')');
    // No navegador a nota é a do app Avaliações; para as asserções de motivo fixamos a de
    // teste (as respostas do cenário não têm critérios), e conferimos a de verdade abaixo.
    return CEN(window.gnRhLoja, ESC(), a, hoje, eval('(' + fixa + ')'));
  }, { c: CENARIOS.toString(), e: ESCALA.toString(), a: AVALIACOES, hoje: HOJE, fixa: '{ pct: av => (/Caio/.test(av.colaborador) ? 30 : 75), faixa: av => (/Caio/.test(av.colaborador) ? "vermelho" : "padrao") }' });
  res.forEach(([n, c, x]) => check(n, c, x));
  const usaApp = await page.evaluate(() => {
    const av = { colaborador: 'X', finalizada: true, data: '2026-12-01', cargo: 'Garçom' };
    const r = gnRhLoja.calcular({ allData: { '48': { funcs: [{ nome: 'X', dias: Array(7).fill('PRESENTE') }] } }, avaliacoes: [av], hojeISO: '2026-12-10' });
    return { pct: r.pessoas[0].aval.pct, faixa: r.pessoas[0].aval.faixa, espPct: Math.round(gnAvalPct(av)), espFaixa: gnAvalFaixa(av) };
  });
  check('sem funções de teste, a nota e a faixa são as do app Avaliações (gnAvalPct/gnAvalFaixa)', usaApp.pct === usaApp.espPct && usaApp.faixa === usaApp.espFaixa, JSON.stringify(usaApp));

  // ── 2. O botão na Home ───────────────────────────────────────────────────────────────
  const modulos = (sess, ml) => page.evaluate(({ sess, ml }) => {
    session = sess; masterLoja = ml || null;
    const isMaster = sess.loja === 'GERAL' || !!(sess.permissoes || {}).master;
    renderModules(sess, isMaster);
    return [...document.querySelectorAll('#mod-list .mod-name')].map(x => x.textContent.trim());
  }, { sess, ml });
  const comPerm = { checklist: true, avaliacoes: true, comissoes: true, lojas: true };
  check('gerente da loja vê o botão "RH da loja"', (await modulos({ loja: 'BANGU', cargo: 'gerente', nome: 'G', permissoes: comPerm })).includes('RH da loja'));
  check('sub-gerente vê', (await modulos({ loja: 'BANGU', cargo: 'sub_gerente', nome: 'S', permissoes: comPerm })).includes('RH da loja'));
  check('estoquista e garçom não veem', !(await modulos({ loja: 'BANGU', cargo: 'estoquista', nome: 'E', permissoes: comPerm })).includes('RH da loja') && !(await modulos({ loja: 'BANGU', cargo: 'garcom', nome: 'X', permissoes: comPerm })).includes('RH da loja'));
  check('gerente da Maglia não vê (regra do CLAUDE.md)', !(await modulos({ loja: 'MAGLIA', cargo: 'gerente', nome: 'M', permissoes: comPerm })).includes('RH da loja'));
  check('mestre dentro de uma loja vê', (await modulos({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } }, 'PEDREIRA')).includes('RH da loja'));
  check('mestre em "Todas as lojas" não vê (escolhe a loja antes)', !(await modulos({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } })).includes('RH da loja'));
  check('compras (conta GERAL) dentro de uma loja não vê', !(await modulos({ loja: 'GERAL', cargo: 'compras', nome: 'C' }, 'PEDREIRA')).includes('RH da loja'));
  const mTodas = await modulos({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } });
  check('mestre em "Todas as lojas" vê "RH das lojas"', mTodas.includes('RH das lojas'), mTodas.join(','));
  check('supervisor em "Todas as lojas" vê', (await modulos({ loja: 'GERAL', cargo: 'supervisor', nome: 'Sup' })).includes('RH das lojas'));
  const mLoja = await modulos({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } }, 'PEDREIRA');
  check('mestre dentro de uma loja não vê a da rede (vê a da loja)', !mLoja.includes('RH das lojas') && mLoja.includes('RH da loja'));
  check('compras e gerente não veem "RH das lojas"', !(await modulos({ loja: 'GERAL', cargo: 'compras', nome: 'C', permissoes: { master: true } })).includes('RH das lojas') && !(await modulos({ loja: 'BANGU', cargo: 'gerente', nome: 'G', permissoes: comPerm })).includes('RH das lojas'));

  // ── 3. A tela ────────────────────────────────────────────────────────────────────────
  const abrir = (sess, ml, dados, rpcCfg) => page.evaluate(async ({ sess, ml, e, a, dados, rpcCfg }) => {
    const ESC = eval('(' + e + ')');
    const all = ESC();
    for (let i = 41; i <= 48; i++) all[String(i)].funcs[0].nome = '<img src=x onerror=alert(1)> Ana';
    const urls = [];
    const orig = window.gnFetchJson;
    window.gnFetchJson = async url => {
      urls.push(url);
      if (dados === 'falha') return null;
      if (/gn_comissoes/.test(url)) { const r = {}; Object.keys(all).forEach(k => { r['s' + k] = all[k]; }); return [r]; }
      if (/gn_avaliacoes_colab/.test(url)) return [{ all_data: a }];
      return [];
    };
    window.__rpc = [];
    window.__ocorr = (rpcCfg && rpcCfg.ocorr) || [];
    const origRpc = window.gnRpcCracha, origDe = window.gnCrachaDe;
    window.gnCrachaDe = () => (rpcCfg && rpcCfg.cracha ? 'tok' : null);
    window.gnRpcCracha = async (fn, args, quem) => {
      window.__rpc.push({ fn, args, quem });
      if (rpcCfg && rpcCfg.falha) return { ok: false, erro: 'HTTP 500' };
      if (fn === 'gn_rh_ocorrencias_listar') return { ok: true, data: window.__ocorr.slice() };
      if (fn === 'gn_rh_ocorrencia_salvar') { window.__ocorr.push({ id: 100 + window.__ocorr.length, funcionario: args.p_funcionario, data: args.p_data, tipo: args.p_tipo, minutos: args.p_minutos, texto: args.p_texto, criado_por_nome: quem.nome, pode_apagar: true }); return { ok: true, data: 100 }; }
      if (fn === 'gn_rh_ocorrencia_apagar') { window.__ocorr = window.__ocorr.filter(o => o.id !== args.p_id); return { ok: true, data: true }; }
      return { ok: false, erro: 'fn?' };
    };
    window.__restaurarRpc = () => { window.gnRpcCracha = origRpc; window.gnCrachaDe = origDe; };
    session = sess; masterLoja = ml || null;
    const D = window.Date, fixo = new D('2026-12-10T15:00:00');
    window.Date = class extends D { constructor(...x) { return x.length ? new D(...x) : new D(fixo); } static now() { return fixo.getTime(); } };
    try { abrirRhLoja(); await new Promise(r => setTimeout(r, 50)); }
    finally { window.gnFetchJson = orig; window.Date = D; }
    const f = document.getElementById('gn-rh-loja');
    return { html: f ? f.innerHTML : null, texto: f ? f.textContent : '', urls, rpc: window.__rpc.slice() };
  }, { sess, ml, e: ESCALA.toString(), a: AVALIACOES, dados, rpcCfg: rpcCfg || null });

  const g = await abrir({ loja: 'BANGU', cargo: 'gerente', nome: 'G' });
  check('a tela abre com o nome da loja e o período', /RH · Bangu/.test(g.texto) && /Últimas 8 semanas · 19\/10 a 10\/12/.test(g.texto), g.texto.slice(0, 200));
  // Na tela a nota é a do app de verdade: as avaliações do cenário não têm respostas, dão 0% e
  // caem na faixa vermelha — por isso a Duda também pede atenção aqui (4 da regra + ela).
  check('mostra "Pede atenção (5)" e os totais', /Pede atenção \(5\)/.test(g.texto) && /avaliação 0%/.test(g.texto) && /5faltas/.test(g.texto.replace(/\s+/g, '')), g.texto.slice(0, 400));
  check('nome vindo do banco não vira HTML', !/<img src=x/.test(g.html) && /&lt;img src=x/.test(g.html));
  check('plano de ação vindo do banco não vira HTML', !/<img src=x onerror=alert\(1\)> pontualidade/.test(g.html) && !/<b>vinho/.test(g.html));
  check('a Escala pedida é só das 8 semanas, não o histórico todo', g.urls.some(u => /gn_comissoes\?loja=eq\.BANGU&select=/.test(u) && /s41%3Aall_data-%3E%2241%22/.test(u) && /s48/.test(u) && !/s40/.test(u) && !/s49/.test(u)), g.urls.join(' '));
  check('as avaliações vêm da loja da sessão (userKey)', g.urls.some(u => /gn_avaliacoes_colab\?loja=eq\.BANGU/.test(u)));
  check('só leitura: nenhuma rpc, nenhuma gravação', g.urls.every(u => !/rpc\//.test(u)) && gravacoes.length === 0, gravacoes.join(' '));
  check('o atestado aparece só como dias: a foto do atestado não é posta na tela', !/BBBB|data:image/.test(g.html));
  check('Caio mostra a advertência lançada na Escala', /Advertência lançada com foto na Escala, semana de 23\/11/.test(g.texto));
  check('sem crachá no aparelho: a tela não pede senha sozinha, nem chama a função, e oferece "Confirmar senha"', g.rpc.length === 0 && /confirme sua senha uma vez/.test(g.texto) && !/Registrar ocorrência/.test(g.texto), JSON.stringify(g.rpc));

  const fichaAbre = await page.evaluate(() => {
    const p = document.querySelector('#gn-rh-loja .rhl-pessoa');
    const fi = p.querySelector('.rhl-ficha');
    const antes = fi.style.display;
    p.querySelector('.rhl-cab').click();
    return { antes, depois: fi.style.display, txt: fi.textContent };
  });
  check('a ficha começa fechada e abre ao tocar no nome', fichaAbre.antes === 'none' && fichaAbre.depois === '' && /Semana a semana/.test(fichaAbre.txt), JSON.stringify(fichaAbre).slice(0, 200));
  const larg = await page.evaluate(() => { const c = document.querySelector('#gn-rh-loja .rhl-caixa'); const r = c.getBoundingClientRect(); return { w: r.width, sw: c.scrollWidth, cw: c.clientWidth }; });
  check('a tela cabe no celular (390 px), sem rolar para o lado', larg.w <= 390 && larg.sw <= larg.cw + 1, JSON.stringify(larg));
  await page.evaluate(() => { document.querySelector('#gn-rh-loja .rhl-fechar').click(); window.__restaurarRpc(); });
  check('e fecha', await page.evaluate(() => !document.getElementById('gn-rh-loja')));

  // ── 4. Parte 2: ocorrências ───────────────────────────────────────────────────────────
  const gerSess = { id: 7, loja: 'BANGU', cargo: 'gerente', nome: 'Gerente Bangu' };
  const ocIni = [{ id: 1, funcionario: 'Bia Atestado', data: '2026-12-02', tipo: 'conversa', texto: 'Pedi o <script>x</script> comprovante', criado_por_nome: 'Gerente Bangu', pode_apagar: true },
                 { id: 2, funcionario: 'Duda Tranquila', data: '2026-12-03', tipo: 'atraso', minutos: 25, criado_por_nome: 'Sub', pode_apagar: false }];
  const o1 = await abrir(gerSess, null, null, { cracha: true, ocorr: ocIni });
  const lis = o1.rpc.find(x => x.fn === 'gn_rh_ocorrencias_listar');
  check('com crachá: lê as ocorrências pela função, da loja e desde o começo da janela', o1.rpc.length === 1 && lis && lis.args.p_loja === 'BANGU' && lis.args.p_desde === '2026-10-19' && lis.quem.usuarioId === 7, JSON.stringify(o1.rpc));
  check('mostra a conversa e o atraso nas fichas, com o texto escapado', /💬 Conversa · 02\/12/.test(o1.texto) && /⏰ Atraso de 25 min · 03\/12/.test(o1.texto) && !/<script>x/.test(o1.html) && /&lt;script&gt;x/.test(o1.html), o1.texto.slice(0, 300));
  check('quem pede atenção sem ação registrada ganha a marca (Ana); Bia tem conversa e não', (() => {
    const blocos = o1.html.split('class="rhl-pessoa"');
    const ana = blocos.find(b => /&lt;img src=x onerror=alert\(1\)&gt; Ana/.test(b)) || '';
    const bia = blocos.find(b => /Bia Atestado/.test(b)) || '';
    return /Nenhuma ação registrada ainda/.test(ana) && !/Nenhuma ação registrada ainda/.test(bia);
  })());
  check('só a ocorrência que a pessoa pode apagar tem o botão', (o1.html.match(/class="rhl-apagar"/g) || []).length === 1);

  const salvar = await page.evaluate(async () => {
    const pes = [...document.querySelectorAll('#gn-rh-loja .rhl-pessoa')].find(p => /Caio Suspenso/.test(p.textContent));
    pes.querySelector('.rhl-cab').click();
    pes.querySelector('.rhl-novo').click();
    const box = pes.querySelector('.rhl-form');
    const vis = box.style.display;
    box.querySelector('.rhl-f-tipo').value = 'advertencia_escrita';
    box.querySelector('.rhl-f-tipo').dispatchEvent(new Event('change'));
    const minEsc = box.querySelector('.rhl-f-minbox').style.display;
    const antes = window.__rpc.length;
    box.querySelector('.rhl-salvar').click();
    await new Promise(r => setTimeout(r, 20));
    const erroVazio = box.querySelector('.rhl-erro').textContent;
    const semChamada = antes === window.__rpc.length;
    box.querySelector('.rhl-f-txt').value = 'Advertência por discussão com cliente. Combinado acompanhar.';
    box.querySelector('.rhl-salvar').click();
    await new Promise(r => setTimeout(r, 80));
    const sv = window.__rpc.find(x => x.fn === 'gn_rh_ocorrencia_salvar');
    const pes2 = [...document.querySelectorAll('#gn-rh-loja .rhl-pessoa')].find(p => /Caio Suspenso/.test(p.textContent));
    return { vis, minEsc, erroVazio, semChamada, sv, fichaAberta: pes2.querySelector('.rhl-ficha').style.display === '',
             txt: pes2.textContent, relistou: window.__rpc.filter(x => x.fn === 'gn_rh_ocorrencias_listar').length };
  });
  check('o formulário abre dentro da ficha; advertência esconde os minutos', salvar.vis === 'block' && salvar.minEsc === 'none', JSON.stringify(salvar).slice(0, 200));
  check('advertência sem texto não vai pro banco e avisa', /Escreva o que aconteceu/.test(salvar.erroVazio) && salvar.semChamada, salvar.erroVazio);
  check('salvar chama a função com loja, nome, data de hoje, tipo e texto (minutos nulos)', salvar.sv && salvar.sv.args.p_loja === 'BANGU' && salvar.sv.args.p_funcionario === 'Caio Suspenso' && salvar.sv.args.p_data === '2026-12-10' && salvar.sv.args.p_tipo === 'advertencia_escrita' && salvar.sv.args.p_minutos === null && /discussão/.test(salvar.sv.args.p_texto), JSON.stringify(salvar.sv));
  check('depois de salvar: lê de novo e a ficha do Caio continua aberta mostrando a advertência', salvar.relistou === 2 && salvar.fichaAberta && /📝 Advertência escrita · 10\/12/.test(salvar.txt), salvar.txt.slice(0, 300));

  const atr = await page.evaluate(async () => {
    const pes = [...document.querySelectorAll('#gn-rh-loja .rhl-pessoa')].find(p => /Duda Tranquila/.test(p.textContent));
    if (pes.querySelector('.rhl-ficha').style.display === 'none') pes.querySelector('.rhl-cab').click();
    pes.querySelector('.rhl-novo').click();
    const box = pes.querySelector('.rhl-form');
    const minVis = box.querySelector('.rhl-f-minbox').style.display;
    box.querySelector('.rhl-salvar').click();
    await new Promise(r => setTimeout(r, 20));
    const erro = box.querySelector('.rhl-erro').textContent;
    box.querySelector('.rhl-f-min').value = '20';
    box.querySelector('.rhl-salvar').click();
    await new Promise(r => setTimeout(r, 80));
    const sv = window.__rpc.filter(x => x.fn === 'gn_rh_ocorrencia_salvar').pop();
    return { minVis, erro, sv };
  });
  check('atraso é o tipo padrão, pede os minutos e aceita sem texto', atr.minVis === '' && /minutos de atraso/.test(atr.erro) && atr.sv && atr.sv.args.p_tipo === 'atraso' && atr.sv.args.p_minutos === 20 && atr.sv.args.p_texto === '', JSON.stringify(atr).slice(0, 300));

  const apg = await page.evaluate(async () => {
    const b = document.querySelector('#gn-rh-loja .rhl-apagar[data-id="1"]');
    b.click();
    const depois1 = { txt: b.textContent, chamou: window.__rpc.some(x => x.fn === 'gn_rh_ocorrencia_apagar') };
    b.click();
    await new Promise(r => setTimeout(r, 80));
    const ap = window.__rpc.find(x => x.fn === 'gn_rh_ocorrencia_apagar');
    return { depois1, ap, some: !/Pedi o/.test(document.getElementById('gn-rh-loja').textContent) };
  });
  check('apagar pede um segundo toque antes de chamar a função', /Toque de novo/.test(apg.depois1.txt) && !apg.depois1.chamou);
  check('no segundo toque apaga (pela função, com o id) e some da ficha', apg.ap && apg.ap.args.p_id === 1 && apg.some, JSON.stringify(apg.ap));
  check('nenhuma gravação direta em tabela', gravacoes.length === 0, gravacoes.join(' '));
  await page.evaluate(() => { gnRhLoja.fechar(); window.__restaurarRpc(); });

  const semCr = await abrir(gerSess, null, null, { cracha: false, ocorr: ocIni });
  const lib = await page.evaluate(async () => {
    window.gnCrachaDe = () => 'tok';
    document.querySelector('#gn-rh-loja .rhl-aviso .rhl-novo').click();
    await new Promise(r => setTimeout(r, 60));
    return { txt: document.getElementById('gn-rh-loja').textContent, rpc: window.__rpc.map(x => x.fn) };
  });
  check('"Confirmar senha" chama a leitura com crachá e mostra as ocorrências', semCr.rpc.length === 0 && lib.rpc.join() === 'gn_rh_ocorrencias_listar' && /⏰ Atraso de 25 min/.test(lib.txt) && /Registrar ocorrência/.test(lib.txt), JSON.stringify(lib.rpc));
  await page.evaluate(() => { gnRhLoja.fechar(); window.__restaurarRpc(); });

  const fal = await abrir(gerSess, null, null, { cracha: true, falha: true });
  check('ocorrências que não carregam: avisa e o resto da tela aparece', /As ocorrências \(atrasos, conversas, advertências\) não carregaram/.test(fal.texto) && /Pede atenção/.test(fal.texto) && !/Registrar ocorrência/.test(fal.texto));
  await page.evaluate(() => { gnRhLoja.fechar(); window.__restaurarRpc(); });

  const m = await abrir({ loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } }, 'NORTE SHOPPING');
  check('mestre na loja escolhida: Escala pela chave da Escala (NORTE) e avaliação pela da loja (NORTE SHOPPING)', m.urls.some(u => /gn_comissoes\?loja=eq\.NORTE&/.test(u)) && m.urls.some(u => /gn_avaliacoes_colab\?loja=eq\.NORTE%20SHOPPING/.test(u)) && /RH · Norte Shopping/.test(m.texto), m.urls.join(' '));
  await page.evaluate(() => gnRhLoja.fechar());

  const nega = await abrir({ loja: 'BANGU', cargo: 'garcom', nome: 'X' });
  check('garçom chamando a função direto não abre nada nem consulta', nega.html === null && nega.urls.length === 0);

  // ── 4b. Relatórios na tela da loja ───────────────────────────────────────────────────
  await abrir(gerSess, null, null, { cracha: true, ocorr: ocIni });
  const rel = await page.evaluate(async () => {
    const chamadas = [];
    const oOpen = window.open, oPdf = window.gnRelatorioPDF, oComp = window.gnRelatorioPDFCompartilhar;
    window.open = (u) => { chamadas.push(['open', u]); return null; };
    window.gnRelatorioPDF = o => chamadas.push(['pdf', o.titulo, o.html.length]);
    window.gnRelatorioPDFCompartilhar = async o => { chamadas.push(['pdfwpp', o.titulo]); };
    try {
      const f = document.getElementById('gn-rh-loja');
      const barraCrit = f.querySelector('.rhl-rel');
      const botoes = [...barraCrit.querySelectorAll('.rhl-rel-btn')].map(b => b.textContent);
      barraCrit.querySelector('[data-rel="wpp"]').click();
      barraCrit.querySelector('[data-rel="pdf"]').click();
      barraCrit.querySelector('[data-rel="pdfwpp"]').click();
      const pessoa = f.querySelector('.rhl-pessoa .rhl-ficha .rhl-rel');
      const nomePessoa = f.querySelector('.rhl-pessoa .rhl-nome').textContent;
      pessoa.querySelector('[data-rel="wpp"]').click();
      pessoa.querySelector('[data-rel="pdf"]').click();
      await new Promise(r => setTimeout(r, 10));
      return { botoes, chamadas, nomePessoa, porPessoa: f.querySelectorAll('.rhl-ficha .rhl-rel').length, pessoas: f.querySelectorAll('.rhl-pessoa').length };
    } finally { window.open = oOpen; window.gnRelatorioPDF = oPdf; window.gnRelatorioPDFCompartilhar = oComp; gnRhLoja.fechar(); window.__restaurarRpc(); }
  });
  check('loja: barra dos casos críticos com 📲 WhatsApp, 📄 PDF e 📄📲 PDF no Whats', rel.botoes.join('|') === '📲 WhatsApp|📄 PDF|📄📲 PDF no Whats', rel.botoes.join('|'));
  check('📲 abre o WhatsApp com o texto dos casos críticos', rel.chamadas[0][0] === 'open' && /^https:\/\/wa\.me\/\?text=/.test(rel.chamadas[0][1]) && /casos que pedem atenção/.test(decodeURIComponent(rel.chamadas[0][1])), JSON.stringify(rel.chamadas[0]));
  check('📄 gera o PDF e 📄📲 compartilha o arquivo', rel.chamadas[1][0] === 'pdf' && rel.chamadas[1][2] > 100 && rel.chamadas[2][0] === 'pdfwpp' && /casos que pedem atenção/.test(rel.chamadas[2][1]), JSON.stringify(rel.chamadas.slice(1, 3)));
  check('cada ficha tem a sua barra de relatório', rel.porPessoa === rel.pessoas && rel.pessoas > 0, rel.porPessoa + '/' + rel.pessoas);
  check('📲 da ficha manda o relatório daquela pessoa', rel.chamadas[3][0] === 'open' && decodeURIComponent(rel.chamadas[3][1]).includes(rel.nomePessoa.replace(/\s+$/, '').slice(0, 8)) && rel.chamadas[4][0] === 'pdf' && /^RH — /.test(rel.chamadas[4][1]), JSON.stringify(rel.chamadas.slice(3)));

  const falha = await abrir({ loja: 'BANGU', cargo: 'gerente', nome: 'G' }, null, 'falha');
  check('consulta que não volta: avisa e não mostra número inventado', /Não deu pra carregar a Escala agora/.test(falha.texto) && !/Pede atenção/.test(falha.texto), falha.texto.slice(0, 200));
  await page.evaluate(() => gnRhLoja.fechar());

  // ── 5. Visão da rede ─────────────────────────────────────────────────────────────────
  const rede = await page.evaluate(async ({ e, a }) => {
    const ESC = eval('(' + e + ')');
    const all = ESC();
    const vazio = {}; for (let i = 41; i <= 48; i++) vazio[String(i)] = { funcs: Array.from({ length: 12 }, (_, k) => ({ nome: 'P' + k, dias: Array(7).fill('PRESENTE') })) };
    const urls = [], rpcs = [];
    const orig = window.gnFetchJson, origRpc = window.gnRpcCracha, origDe = window.gnCrachaDe;
    window.gnFetchJson = async url => {
      urls.push(url);
      if (/gn_comissoes\?loja=eq\.CAXIAS/.test(url)) return null;                  // uma loja falha
      if (/gn_comissoes/.test(url)) { const src = /ITAQUERA/.test(url) ? vazio : all; const r = {}; Object.keys(src).forEach(k => { r['s' + k] = src[k]; }); return [r]; }
      if (/gn_avaliacoes_colab/.test(url)) return [{ all_data: a }];
      return [];
    };
    window.gnCrachaDe = () => null;
    window.gnRpcCracha = async (fn, args) => { rpcs.push(fn + ':' + args.p_loja); return { ok: true, data: [] }; };
    const camp = GN_LOJAS.find(l => l.userKey === 'CAMPO GRANDE'); const inatAntes = camp.inativa; camp.inativa = true;
    session = { id: 1, loja: 'GERAL', cargo: 'mestre', nome: 'Dono', permissoes: { master: true } }; masterLoja = null;
    const D = window.Date, fixo = new D('2026-12-10T15:00:00');
    window.Date = class extends D { constructor(...x) { return x.length ? new D(...x) : new D(fixo); } static now() { return fixo.getTime(); } };
    let txt, lojas, semRpc, aberta, voltou, comCracha;
    try {
      abrirRhRede(); await new Promise(r => setTimeout(r, 120));
      const f = document.getElementById('gn-rh-loja');
      txt = f.textContent; lojas = [...f.querySelectorAll('.rhl-loja')].map(x => x.dataset.loja);
      semRpc = rpcs.length === 0;
      f.querySelector('.rhl-loja[data-loja="PEDREIRA"] .rhl-cab').click(); await new Promise(r => setTimeout(r, 80));
      aberta = document.getElementById('gn-rh-loja').textContent;
      document.querySelector('#gn-rh-loja .rhl-voltar').click(); await new Promise(r => setTimeout(r, 20));
      voltou = document.getElementById('gn-rh-loja').textContent;
      gnRhLoja.fechar();
      window.gnCrachaDe = () => 'tok'; rpcs.length = 0;
      abrirRhRede(); await new Promise(r => setTimeout(r, 120));
      comCracha = { rpcs: rpcs.slice(), txt: document.getElementById('gn-rh-loja').textContent };
      { const ch = []; const oOpen = window.open; window.open = u => { ch.push(u); return null; };
        try { document.querySelector('#gn-rh-loja .rhl-rel [data-rel="wpp"]').click(); } finally { window.open = oOpen; }
        comCracha.wpp = decodeURIComponent(ch[0] || ''); }
      gnRhLoja.fechar();
    } finally { window.gnFetchJson = orig; window.gnRpcCracha = origRpc; window.gnCrachaDe = origDe; window.Date = D; camp.inativa = inatAntes; }
    return { txt, lojas, semRpc, aberta, voltou, comCracha, urls };
  }, { e: ESCALA.toString(), a: AVALIACOES });
  check('a rede abre com o título e o período', /RH das lojas/.test(rede.txt) && /Últimas 8 semanas · 19\/10 a 10\/12/.test(rede.txt), rede.txt.slice(0, 200));
  check('uma linha por loja que opera: sem Maglia e sem a inativa (Campo Grande); Caxias que falhou aparece como "não carregou"', !rede.lojas.includes('MAGLIA') && !rede.lojas.includes('CAMPO GRANDE') && !/Campo Grande/.test(rede.txt) && rede.lojas.length === 9 && /Caxias.{0,5}Não carregou agora/.test(rede.txt) && /9 de 10 lojas/.test(rede.txt), rede.lojas.join(',') + ' | ' + rede.txt.slice(0, 300));
  check('Itaquera (12 pessoas, nada marcado) vem com o aviso de Escala sem marcação e por último entre as que carregaram', /Itaquera[\s\S]{0,200}Nenhuma falta ou atestado marcado na Escala em 8 semanas/.test(rede.txt) && rede.lojas[rede.lojas.length - 1] === 'ITAQUERA', rede.lojas.join(','));
  check('cada loja mostra quantos pedem atenção', /5 pedem atenção/.test(rede.txt));
  check('sem crachá: não chama ocorrências e oferece confirmar a senha', rede.semRpc && /precisam da sua senha uma vez/.test(rede.txt));
  check('tocar na loja abre o RH dela, com "← Lojas"', /RH · Pedreira/.test(rede.aberta) && /← Lojas/.test(rede.aberta) && /Pede atenção/.test(rede.aberta), rede.aberta.slice(0, 200));
  check('"← Lojas" volta pra lista da rede sem baixar de novo', /RH das lojas/.test(rede.voltou) && /Pedreira/.test(rede.voltou));
  // 1 leitura que confere o crachá + 1 por loja que carregou (9; Caxias falhou na Escala e nem chega lá).
  check('com crachá: lê as ocorrências de cada loja pela função e mostra "sem ação registrada"', rede.comCracha.rpcs.filter(x => /gn_rh_ocorrencias_listar/.test(x)).length === 10 && /sem ação registrada/.test(rede.comCracha.txt), rede.comCracha.rpcs.join(','));
  check('rede (Painel de Gestão): 📲 manda uma linha por loja e os casos de cada uma', /RH das lojas — casos que pedem atenção/.test(rede.comCracha.wpp) && /🏪 \*Pedreira\*/.test(rede.comCracha.wpp) && /Caxias\*: não carregou/.test(rede.comCracha.wpp) && /Ana Faltosa: 3 faltas/.test(rede.comCracha.wpp), rede.comCracha.wpp.slice(0, 400));
  check('a rede só lê: nenhuma gravação', gravacoes.length === 0);

  check('nenhum erro de JS', erros.length === 0, erros.join(' | '));
  await ctx.close();
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`);
  process.exit(falhou ? 1 : 0);
})();
