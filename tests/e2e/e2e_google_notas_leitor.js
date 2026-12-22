// ⭐ Notas do Google: leitura do resumo colado pelo mestre (22/12/2026). Sem navegador:
// gn-google-leitor.js é função pura. Os textos são INVENTADOS, no mesmo formato do resumo que o dono
// recebe no WhatsApp (o repositório é público: nunca pôr um resumo real aqui).
//
// O que esta suíte cobra: loja, nota, total e novas de cada linha; assunto solto antes/depois não
// vira dado; avaliação de dia anterior ("ontem 2★") sai com a data certa; crítica à gerência já
// vem "só mestre"; nome de cliente não passa; loja estranha nunca é adivinhada.
// Contraprova: no origin/main o arquivo não existe e a suíte para na 1ª linha.
const CAMINHOS = require('../_env');
let L; try { L = require(CAMINHOS.pub('gn-google-leitor.js')); } catch (e) { console.log('FALHOU: gn-google-leitor.js não existe'); console.log('\n0 OK, 1 falhou'); process.exit(1); }
let ok = 0, falhou = 0;
const c = (n, x, e) => { console.log((x ? 'OK: ' : 'FALHOU: ') + n); x ? ok++ : falhou++; if (!x) console.log('      ' + JSON.stringify(e === undefined ? null : e).slice(0, 500)); };
const H = '2026-12-22', g = k => r.lojas.find(x => x.loja === k), res = x => [x.loja, x.nota, x.total, x.novas].join(':');
let r = L.ler(`✅ Capítulo 12 pronto, indo pro 13!

E aqui o resumo das avaliações do Google, conferência de hoje (22/12):

⭐ *Norte Shopping — 4,1 · 210* (+3)
- 5★ elogiando a música
- 1★: cliente diz que foi maltratado por um gerente
- 1★: sábado, dois pratos em ~40 min com a casa vazia, gerente impôs +30 min pra trocar (elogio à Fulana na mesma avaliação)

⭐ *São Gonçalo — 4,2 · 325* (sem novidade hoje; ontem 2★ criticando a comida)
⭐ *Boulevard — 4,4 · 491* (sem novidade)
⭐ *Bangu — 4,7 · 1.249* (sem novidade, melhor nota da rede)
⭐ *Caxias — 4,5 · 465* (sem novidade hoje; fim de semana teve 2★ sábado e 1★ domingo)

Notas sem mudança nas 5 lojas. O ponto de atenção é o Norte: as duas de 1★ falam da gerência.`, H);
c('data do resumo', r.data === H, r.data);
c('5 lojas com nota, total e novas', r.lojas.map(res).join('|') === 'NORTE SHOPPING:4.1:210:3|SÃO GONÇALO:4.2:325:0|BOULEVARD:4.4:491:0|BANGU:4.7:1249:0|CAXIAS:4.5:465:0', r.lojas.map(res));
let p = g('NORTE SHOPPING').pontos;
c('Norte: estrelas e texto', p.map(x => x.e).join() === '5,1,1' && p[0].texto === 'Elogiando a música' && /^Sábado, dois pratos.*mesma avaliação\)$/.test(p[2].texto), p);
c('crítica à gerência já vem só mestre, elogio não', p.map(x => x.so).join() === 'false,true,true', p);
c('"ontem 2★" = dia anterior', JSON.stringify(g('SÃO GONÇALO').pontos.map(x => [x.e, x.data, x.texto, x.so])) === '[[2,"2026-12-21","Criticando a comida",false]]', g('SÃO GONÇALO').pontos);
c('"sábado"/"domingo" = os últimos', JSON.stringify(g('CAXIAS').pontos.map(x => [x.e, x.data, x.texto])) === '[[2,"2026-12-19",""],[1,"2026-12-20",""]]', g('CAXIAS').pontos);
c('fecho vira recado geral, não ponto da última loja', /^Notas sem mudança.*gerência\.$/.test(r.geral) && g('CAXIAS').pontos.length === 2, r.geral);
c('o que não foi usado volta à vista', r.fora.length === 2 && /Capítulo 12/.test(r.fora[0]) && r.fora[1] === 'melhor nota da rede', r.fora);
r = L.ler(`Avaliações do Google - 23/12/2026

⭐ *Norte Shopping — 4,0 · 213* (+3)
- 23/12 · 1★ · esperou 50 minutos pela mesa
- 22/12 · 2★ · prato frio e gerente não resolveu
⭐ *Caxias* (não consegui ver)
⭐ *Rancho — 4,4 · 812* (sem novidade)
⭐ *Nova América — 4,1 · 1.204* (sem novidade)
⭐ *Loja da Dutra — 4,3 · 377* (+1)
- 22/12 · 5★ · baião de dois delicioso
⭐ *Maglia — 4,6 · 298* (sem novidade)
Ponto de atenção: Norte caiu 0,1.`, '2026-12-23');
c('formato pedido: lojas certas, Rancho incluída', r.lojas.map(res).join('|') === 'NORTE SHOPPING:4:213:3|CAXIAS:::|RANCHO:4.4:812:0|NOVA AMERICA:4.1:1204:0|MAGLIA:4.6:298:0', r.lojas.map(res));
c('data de cada avaliação', g('NORTE SHOPPING').pontos.map(x => x.data + ' ' + x.e + ' ' + x.so).join('|') === '2026-12-23 1 false|2026-12-22 2 true', g('NORTE SHOPPING').pontos);
c('"não consegui ver" não vira erro nem nota', g('CAXIAS').naoViu && g('CAXIAS').nota === null && !L.conferir(g('CAXIAS'), null).length, g('CAXIAS'));
c('loja estranha não é adivinhada', r.estranhos.length === 1 && r.estranhos[0].loja === null && r.estranhos[0].total === 377 && r.estranhos[0].pontos.length === 1, r.estranhos);
c('recado geral sem linha em branco antes', /^Ponto de atenção: Norte/.test(r.geral), r.geral);
// variações
r=L.ler(`Bom dia! Resumo de 21/12:\n1. NORTE SHOPPING\nNota: 4,3\nAvaliações: 3.001 avaliações\nNovas: 1\nAvaliação nova: 3 estrelas - João: atendimento lento\nPontos de atenção:\n- fila na porta\n- som alto\n\n2. Boulevard\nNota: 4,5\nNenhuma nova`,H);
c('f2',r.lojas.map(x=>x.loja+x.nota+x.novas).join()==='NORTE SHOPPING4.31,BOULEVARD4.50'&&r.data==='2026-12-21',r);
c('f2 pontos',g('NORTE SHOPPING').total===3001&&g('NORTE SHOPPING').pontos.map(x=>x.texto).join('|')==='Atendimento lento|Fila na porta|Som alto',g('NORTE SHOPPING'));
r=L.ler(`*Bangu*: 4,2 ⭐ (2.184 avaliações) · 2 novas\n- ★★ Marcos: "Esperei 40 minutos"\n- ★★★★★ Ana: "Maravilhosa"\n⚠️ Atenção: demora no almoço\n\nGigante Nordestino Nova Iguaçu - 4.4 - 1.020 avaliações - sem novas\nMaglia Nova Iguaçu: 4,6\nCampo Grande: 4,0`,H);
c('f1',r.lojas.map(x=>[x.loja,x.nota,x.total,x.novas].join(':')).join('|')==='BANGU:4.2:2184:2|RANCHO:4.4:1020:0|MAGLIA:4.6::'&&r.fechadas.length===1,r);
c('f1 pontos sem nome de cliente',g('BANGU').pontos.map(x=>x.e+x.texto).join('|')==='2Esperei 40 minutos|5Maravilhosa|nullDemora no almoço',g('BANGU').pontos);
r=L.ler(`Caxias: 4,1\n- ★★ "melhor ir na de Bangu, aqui demora"\n- 1★: em Bangu é melhor`,H);c('cita outra',r.lojas.length===1&&r.lojas[0].pontos.length===2,r);
r=L.ler(`Caxias: 4,1\nCaxias: 4,0`,H);c('repetida',r.lojas.length===1&&r.lojas[0].nota===4&&r.repetidas.length===1,r);
c('vazio',L.ler('',H).lojas.length===0);r=L.ler('Oi, tudo bem?\nfeliz natal',H);c('papo',r.lojas.length===0&&r.fora.length===2,r);
r=L.ler(`Avaliações do Google 22/12\n⭐ Bangu — 4,6 · 1.649 (+1)\n- 1★ · gerente grosseiro\n\nVou almoçar, até mais!`,H);c('papo no fim vai pro geral, não pra loja',/almoçar/.test(r.geral)&&g('BANGU').pontos.length===1,r);
c('conf',L.conferir({nota:3.4,total:10},{nota:4.4,total:100}).length===2&&L.conferir({nota:4.3},{nota:4.4}).length===0&&L.conferir({nota:null},null)[0]==='Não achei a nota');
c('Nova Iguaçu sozinha = Rancho; Pedreira e Maglia pelo nome', L.ler('Nova Iguaçu: 4,4\nPedreira Nova Iguaçu: 4,3\nMaglia Nova Iguaçu: 4,6', H).lojas.map(x => x.loja).join() === 'RANCHO,PEDREIRA,MAGLIA');
console.log(`\n${ok} OK, ${falhou} falhou`);
process.exit(falhou ? 1 : 0);
