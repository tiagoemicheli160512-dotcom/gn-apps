// Vídeo do fechamento da semana, na vertical (WhatsApp). Uso: node gerar.js dados.json recados.json pasta-de-saida [--so-imagens]
// Cada cena = um desenho + uma fala; a cena dura a fala. Nenhuma conta de loja mora aqui: os números vêm do dados.js (Painel).
const fs = require('fs');
const [, , ARQ, REC, OUT, MODO] = process.argv, D = JSON.parse(fs.readFileSync(ARQ)), R = JSON.parse(fs.readFileSync(REC));
const n0 = v => Math.round(v).toLocaleString('pt-BR'), rs = v => 'R$ ' + n0(v), dm = d => d.slice(8, 10) + '/' + d.slice(5, 7);
const DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], sem = d => new Date(d + 'T12:00:00').getDay();
const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
const falaRs = v => { v = Math.round(v); if (v >= 1e6) { const m = Math.floor(v / 1e6), k = Math.round((v % 1e6) / 1e3); return m + (m > 1 ? ' milhões' : ' milhão') + (k ? ' e ' + k + ' mil' : '') + (k ? '' : ' de') + ' reais'; } return v >= 1000 ? Math.round(v / 1000) + ' mil reais' : v + ' reais'; };
const fem = n => { if (n >= 1000 || n < 1) return n0(n); const u = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'], d = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'], c = ['', 'cento', 'duzentas', 'trezentas', 'quatrocentas', 'quinhentas', 'seiscentas', 'setecentas', 'oitocentas', 'novecentas'];
  if (n === 100) return 'cem'; const o = [], x = n % 100; if (n >= 100) o.push(c[Math.floor(n / 100)]); if (x >= 20) { o.push(d[Math.floor(x / 10)]); if (x % 10) o.push(u[x % 10]); } else if (x) o.push(u[x]); return o.join(' e '); };
const Mai = t => t[0].toUpperCase() + t.slice(1), num = v => typeof v === 'number' ? v : parseFloat(String(v || 0).includes(',') ? String(v).replace(/\./g, '').replace(',', '.') : v) || 0;
// ── contas de apresentação
const L = D.lojas.filter(l => l.cons && l.fat > 0), total = L.reduce((t, l) => t + l.fat, 0), meta = L.reduce((t, l) => t + l.meta, 0);
const porDia = {}, deliv = {}; D.vendas.forEach(([, d, s, e]) => { porDia[d] = (porDia[d] || 0) + num(s) + num(e); deliv[d] = (deliv[d] || 0) + num(e); });
const at = [...D.range.dates].sort(), an = [...D.ant.dates].sort(), fech = new Set(D.fechados);
if (Math.abs(at.reduce((t, d) => t + (porDia[d] || 0), 0) - total) > 1) throw new Error('soma dos dias diferente da soma das lojas');
const fora = i => fech.has(at[i]) || fech.has(an[i]) || /-12-(24|31)$/.test(at[i]) || /-12-(24|31)$/.test(an[i]);
const bloco = is => { const ok = is.filter(i => !fora(i)), a = ok.reduce((t, i) => t + (porDia[at[i]] || 0), 0), b = ok.reduce((t, i) => t + (porDia[an[i]] || 0), 0); return { a, b, pct: b ? Math.round((a / b - 1) * 100) : null, ok }; };
const ini = bloco([0, 1, 2]), fim = bloco([4, 5, 6]), mais = p => p >= 0 ? p + '% a mais' : -p + '% a menos', sin = p => (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p) + '%';
const barra = (nome, val, larg, cor, i, marca) => `<div class="li" style="--i:${i}"><div class="lt"><b>${nome}</b><span>${val}</span></div><div class="tr"><i style="width:${Math.max(2, Math.min(100, larg))}%;background:${cor}"></i>${marca ? `<u style="left:${marca}%"></u>` : ''}</div></div>`;
const OK = '#6ee7a8', AT = '#fbbf24', RU = '#f87171', NE = '#8ea0bd';
const topo = (t, s) => `<header><h1>${t}</h1>${s ? `<p>${s}</p>` : ''}</header>`, cenas = [], cena = (id, html, fala) => cenas.push({ id, html, fala });
const per = `${dm(at[0])} a ${dm(at[6])}`, falaDia = d => { const M = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']; return +d.slice(8, 10) + ' de ' + M[+d.slice(5, 7) - 1]; };
const fechNaSem = at.filter(d => fech.has(d));

cena('capa', `<div class="capa"><small>GIGANTE NORDESTINO</small><h1>Fechamento da semana</h1><strong>${per}</strong><p>${L.length} lojas${fechNaSem.length ? ` · ${fechNaSem.map(dm).join(' e ')} fechado` : ''}</p></div>`,
  `Fechamento da semana, de ${falaDia(at[0])} a ${falaDia(at[6])}. ${R.abertura || ''}`);

{ const mx = Math.max(...at.map(d => porDia[d] || 0)), melhor = at.reduce((a, d) => (porDia[d] || 0) > (porDia[a] || 0) ? d : a);
  cena('venda', topo('💰 Venda da rede') + `<div class="gr">${rs(total)}</div><p class="sub">${Math.round(total / meta * 100)}% da meta da semana (${rs(meta)})</p>
  <div class="cols">${at.map((d, i) => `<div class="co${d === melhor ? ' me' : ''}" style="--i:${i}"><em>${porDia[d] ? n0(porDia[d] / 1000) + ' mil' : 'fech.'}</em><i style="height:${Math.round((porDia[d] || 0) / mx * 560)}px"></i><b>${DIA[sem(d)]}</b><small>${dm(d)}</small></div>`).join('')}</div>`,
  `A rede vendeu ${falaRs(total)}, ${Math.round(total / meta * 100)} por cento da meta da semana${fechNaSem.length ? ', com um dia a menos de loja aberta' : ''}. O melhor dia foi ${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][sem(melhor)]}, com ${falaRs(porDia[melhor])}.`); }

if (ini.pct !== null && fim.pct !== null) { const nd = is => lista(is.map(i => DIA[sem(at[i])]));
  const cx = (t, b, i) => `<div class="cx" style="--i:${i}"><small>${t}</small><strong style="color:${b.pct >= 0 ? OK : RU}">${sin(b.pct)}</strong><p>${rs(b.a)}<br><span>semana anterior: ${rs(b.b)}</span></p></div>`;
  cena('compara', topo('📈 Contra a semana anterior', 'Só os dias em que abriu normal nas duas semanas') + cx('Começo da semana · ' + nd(ini.ok), ini, 0) + cx('Fim de semana · ' + nd(fim.ok), fim, 2),
  `Comparando só os dias iguais: no começo da semana, vendemos ${mais(ini.pct).replace('%', ' por cento')}. No fim de semana, ${mais(fim.pct).replace('%', ' por cento')} que na semana anterior. ${R.comparacao || ''}`); }

{ const m = L.map(l => ({ ...l, p: l.meta ? l.fat / l.meta * 100 : 0 })).sort((a, b) => b.p - a.p), bat = m.filter(l => l.p >= 100), qs = m.filter(l => l.p < 100 && l.p >= 95), mx = Math.max(125, m[0].p);
  cena('metas', topo('🎯 Venda × meta, loja por loja', 'O traço branco é a meta da semana') + m.map((l, i) => barra(l.nome, `${rs(l.fat)} · <b>${Math.floor(l.p)}%</b>`, l.p / mx * 100, l.p >= 100 ? OK : l.p >= 70 ? AT : RU, i, 100 / mx * 100)).join(''),
  (bat.length ? `${lista(bat.map(l => l.nome))} ${bat.length > 1 ? 'passaram' : 'passou'} da meta. ${bat[0].nome} foi a melhor, com ${Math.floor(bat[0].p)} por cento. ` : `Nenhuma loja passou da meta. A mais perto foi ${m[0].nome}, com ${Math.floor(m[0].p)} por cento. `) + (qs.length ? `${lista(qs.map(l => l.nome))} ${qs.length > 1 ? 'ficaram' : 'ficou'} bem perto. ` : '') + `Mais longe da meta: ${lista(m.slice(-2).reverse().map(l => l.nome))}.`); }

{ const NM = { 'BAIAO DE DOIS P2': 'Baião de Dois para 2', 'BAIAO DE DOIS P4': 'Baião de Dois para 4', 'BAIAO EXECUTIVO': 'Baião Executivo', 'PASTEL CAMARAO CATUP': 'Pastel de Camarão com Catupiry', 'BOI DE SOL': 'Boi de Sol', 'BAIAO DE DOIS COM PICANHA P2': 'Baião com Picanha para 2', 'CHAPA MISTAO': 'Chapa Mistão', 'BAIAO PARA UM (350G)': 'Baião para Um', 'CHURRASCO MISTO 2': 'Churrasco Misto para 2', 'PASTEL DE CAMARAO': 'Pastel de Camarão', 'PORCAO TORRESMO': 'Porção de Torresmo' };
  const bon = s => NM[s.toUpperCase()] || s.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase()), pr = D.itens.filter(i => i.grupo === 'prato' || i.grupo === 'cardapio').slice(0, 5), ch = D.itens.filter(i => i.grupo === 'chopp').reduce((t, i) => t + i.q, 0);
  const co = D.itens.filter(i => i.grupo === 'coca').reduce((t, i) => t + i.q, 0), dv = at.reduce((t, d) => t + (deliv[d] || 0), 0);
  cena('vendidos', topo('🍽️ O que mais saiu', 'Pratos vendidos na semana') + pr.map((i, k) => barra(`${k + 1}. ${bon(i.nome)}`, n0(i.q), i.q / pr[0].q * 100, AT, k)).join('') + `<div class="tres"><div><strong>${n0(ch)}</strong><small>chopes</small></div><div><strong>${n0(co)}</strong><small>Coca-Colas</small></div><div><strong>${(dv / total * 100).toFixed(1).replace('.', ',')}%</strong><small>da venda no delivery</small></div></div>`,
  `O prato que mais saiu foi ${bon(pr[0].nome)}, com ${pr[0].q} pedidos, seguido de ${lista(pr.slice(1, 3).map(i => bon(i.nome)))}. Foram ${n0(ch)} chopes, e o delivery fez ${(dv / total * 100).toFixed(1).replace('.', ' vírgula ').replace(' vírgula 0', '')} por cento da venda.`); }

{ const b = D.bandas.lojas.filter(x => x.status === 'positivo' || x.status === 'negativo').sort((a, c) => c.saldo - a.saldo), semC = D.bandas.lojas.filter(x => x.sem.length), nv = D.bandas.lojas.filter(x => x.status === 'naoVeio');
  if (b.length) { const sd = b.reduce((t, x) => t + x.saldo, 0), mx = Math.max(...b.map(x => Math.abs(x.saldo))) || 1, rs2 = v => (v < 0 ? '−' : '+') + rs(Math.abs(v)), neg = b.filter(x => x.saldo < 0);
  cena('bandas', topo('🎵 Bandas', 'Couvert arrecadado menos o cachê') + `<div class="gr" style="color:${sd < 0 ? RU : OK}">${rs2(sd)}</div><p class="sub">saldo da rede no fim de semana</p>` + b.map((x, i) => barra(x.nome, `<b>${rs2(x.saldo)}</b>`, Math.abs(x.saldo) / mx * 100, x.saldo < 0 ? RU : OK, i)).join('') + (nv.length || semC.length ? `<div class="nota">${semC.length ? `<b>Couvert sem lançar:</b> ${lista(semC.map(x => x.nome))}<br>` : ''}${nv.length ? `<b>Sem banda no fim de semana:</b> ${lista(nv.map(x => x.nome))}` : ''}</div>` : ''),
  `Bandas. ${b.length > 1 ? Mai(fem(b.length)) + ' lojas tiveram' : 'Só ' + b[0].nome + ' teve'} banda, e o saldo da rede foi ${sd < 0 ? 'negativo em ' : 'positivo em '}${falaRs(Math.abs(sd))}. ${b[0].saldo > 0 ? `A melhor foi ${b[0].nome}, com ${falaRs(b[0].saldo)}.` : ''} ${neg.length ? `${lista(neg.map(x => x.nome))} ${neg.length > 1 ? 'ficaram' : 'ficou'} no vermelho, ${neg.length > 1 ? 'a maior diferença de ' + falaRs(-neg[neg.length - 1].saldo) : 'em ' + falaRs(-neg[0].saldo)}.` : ''} ${semC.length ? `${lista(semC.map(x => x.nome))} ${semC.length > 1 ? 'precisam' : 'precisa'} lançar o couvert.` : ''}`); } }

{ const c = D.carnes, q = c.ranq, mx = Math.max(60, ...q.map(x => Math.min(100, x.pct)));
  if (q.length) { const pior = q[q.length - 1];
  cena('carnes', topo('🥩 Carnes: o que saiu × o que vendeu', 'Diferença da semana, já sem a perda da salga. Quanto menor, melhor') + q.map((x, i) => barra(`${i + 1}º ${x.nome}`, `<b>${Math.round(x.pct)}%</b>`, x.pct / mx * 100, x.pct <= 20 ? OK : x.pct <= 30 ? AT : RU, i)).join('') + (c.fora.length ? `<div class="nota"><b>Sem resultado:</b> ${c.fora.map(f => f[0]).join(' e ')}</div>` : ''),
  `Carnes. ${q[0].nome} foi a que chegou mais perto do certo, com ${Math.round(q[0].pct)} por cento de diferença${q[1] ? `, e ${q[1].nome} veio logo atrás` : ''}. A maior diferença foi em ${pior.nome}, com ${Math.round(pior.pct)} por cento. ${R.carnes || ''} ${c.fora.length ? lista(c.fora.map(f => f[0])) + (c.fora.length > 1 ? ' ficaram' : ' ficou') + ' sem resultado. ' + (R.carnesFora || '') : ''}`); } }

{ const q = [...D.bloq].sort((a, b) => a.casos - b.casos), tt = q.reduce((t, x) => t + x.casos, 0), ant = q.every(x => x.antes !== undefined) ? q.reduce((t, x) => t + x.antes, 0) : null, tp = {}; q.forEach(x => x.tipos.forEach(([n, c]) => tp[n] = (tp[n] || 0) + c));
  const top = Object.entries(tp).sort((a, b) => b[1] - a[1]).slice(0, 3), mel = ant === null ? null : [...q].sort((a, b) => a.delta - b.delta)[0], limpa = x => x.replace(/^[^A-Za-zÀ-ú]+/, ''), mx = Math.max(...q.map(x => x.casos)) || 1;
  cena('bloqueios', topo('🔒 Bloqueios', 'Vezes em que o app travou por prazo perdido. Quanto menor, melhor') + `<div class="gr">${tt}</div><p class="sub">${ant === null ? 'casos na rede' : `casos na rede · semana anterior: ${ant}`}</p>` + q.map((x, i) => barra(x.nome, `<b>${x.casos}</b>${x.delta === undefined ? '' : ` <em style="color:${x.delta < 0 ? OK : x.delta > 0 ? RU : NE}">${x.delta < 0 ? '▼ ' + -x.delta : x.delta > 0 ? '▲ ' + x.delta : '='}</em>`}`, x.casos / mx * 100, i < 3 ? OK : i >= q.length - 2 ? RU : NE, i)).join(''),
  `Bloqueios. O app travou ${fem(tt)} vezes por prazo perdido${ant === null ? '' : tt === ant ? ', igual à semana anterior' : `, contra ${ant} na semana anterior`}. Quem menos travou: ${lista(q.slice(0, 3).map(x => x.nome))}. Quem mais travou: ${lista(q.slice(-2).reverse().map(x => x.nome))}. ${mel && mel.delta < 0 ? `Quem mais melhorou foi ${mel.nome}, com ${-mel.delta} bloqueios a menos.` : ''} Os maiores motivos: ${lista(top.map(x => limpa(x[0]).toLowerCase()))}.`); }

{ const c = D.cancel, tot = c.lojas.reduce((t, l) => t + l.valor, 0), qt = c.lojas.reduce((t, l) => t + l.n, 0), mt = {}; c.lojas.forEach(l => l.motivos.forEach(([m, v]) => { m = m || 'Sem motivo'; mt[m] = mt[m] || [0, 0]; mt[m][0]++; mt[m][1] += v; }));
  const o = Object.entries(mt).sort((a, b) => b[1][1] - a[1][1]).slice(0, 5), f = mt['Produto em falta'], tl = [...c.lojas].sort((a, b) => b.valor - a.valor).slice(0, 3);
  if (qt) cena('cancel', topo('🧾 Cancelamentos') + `<div class="gr">${rs(tot)}</div><p class="sub">${qt} cancelamentos na rede</p>` + o.map(([m, v], i) => barra(m, `${v[0]} · ${rs(v[1])}`, v[1] / o[0][1][1] * 100, m === 'Produto em falta' ? RU : NE, i)).join('') + `<div class="nota"><b>Lojas com maior valor:</b> ${tl.map(l => `${l.nome} (${rs(l.valor)})`).join(', ')}</div>`,
  `Foram ${qt} cancelamentos, somando cerca de ${falaRs(tot)}. ${f ? `Atenção a este ponto: ${f[0]} foram por produto em falta. São cerca de ${falaRs(f[1])} que o cliente queria comprar e a gente não tinha.` : ''} Os maiores valores foram em ${lista(tl.map(l => l.nome))}.`); }

{ const s = D.sem10, l = [...s.lojas].sort((a, b) => b.dez - a.dez);
  if (l.length) cena('dez', topo('💸 10% que deixou de entrar') + `<div class="gr">${rs(s.dez)}</div><p class="sub">${s.qtd} notas sem os 10%</p>` + l.map((x, i) => barra(x.nome, `${x.n} notas · ${rs(x.dez)}`, x.dez / l[0].dez * 100, i < 3 ? RU : NE, i)).join(''),
  `Dez por cento: ${fem(s.qtd)} notas saíram sem a taxa. ${falaRs(s.dez)} deixaram de entrar, um valor que faz falta para a própria equipe. Os maiores valores foram em ${lista(l.slice(0, 3).map(x => x.nome))}. A loja com o menor valor foi ${l[l.length - 1].nome}.`); }

{ const poucas = D.nf.filter(x => x.rec < 2000).map(x => x.nome), nf = D.nf.filter(x => x.rec >= 2000).map(x => ({ ...x, p: Math.min(100, x.lan / x.rec * 100) })).sort((a, b) => b.p - a.p), falta = nf.filter(x => x.p < 97);
  if (nf.length) cena('notas', topo('📄 Notas fiscais lançadas', 'Valor lançado nas Entradas sobre o que a loja recebeu') + nf.map((x, i) => barra(x.nome, `<b>${Math.floor(x.p)}%</b>${x.p < 97 ? ` · faltam ${rs(x.rec - x.lan)}` : ''}`, x.p, x.p >= 97 ? OK : AT, i)).join('') + (poucas.length ? `<div class="nota"><b>Fora da conta:</b> ${lista(poucas)}, que quase não confirma entrega pelo app</div>` : ''),
  `Notas fiscais. ` + (falta.length ? `${Mai(fem(nf.length - falta.length))} lojas lançaram tudo em valor. Ainda falta lançar ${lista(falta.map(x => `cerca de ${falaRs(x.rec - x.lan)} em ${x.nome}`))}.` : 'Todas as lojas lançaram o que receberam. Parabéns!')); }

{ const fat = Object.fromEntries(L.map(l => [l.nome, l.fat])), pc = (v, k) => v / fat[k] * 100, V = o => Object.fromEntries(o.map(x => [x.nome, x]));
  const cn = V(D.cancel.lojas), dz = V(D.sem10.lojas), menor = m => L.map(l => [l.nome, pc((m[l.nome] || {}).valor || 0, l.nome)]).sort((a, b) => a[1] - b[1])[0], f2 = v => v.toFixed(1).replace('.', ',') + '%';
  const mt = L.filter(l => l.meta).sort((a, b) => b.fat / b.meta - a.fat / a.meta)[0], bl = [...D.bloq].sort((a, b) => a.casos - b.casos)[0], bd = D.bandas.lojas.filter(x => x.status === 'positivo').sort((a, b) => b.saldo - a.saldo)[0], c0 = menor(cn), d0 = menor(dz), k0 = D.carnes.ranq[0];
  const ds = [['🎯', 'Meta', mt.nome, Math.floor(mt.fat / mt.meta * 100) + '% da meta', 'na meta'], k0 && ['🥩', 'Carnes', k0.nome, Math.round(k0.pct) + '% de diferença', 'nas carnes'], ['🔒', 'Bloqueios', bl.nome, bl.casos + (bl.casos === 1 ? ' caso' : ' casos'), 'nos prazos'], ['💸', '10% cobrado', d0[0], f2(d0[1]) + ' da venda sem a taxa', 'nos dez por cento'], ['🧾', 'Cancelamentos', c0[0], f2(c0[1]) + ' da venda', 'nos cancelamentos'], bd && ['🎵', 'Bandas', bd.nome, '+' + rs(bd.saldo), 'nas bandas']].filter(Boolean);
  const pl = {}; ds.forEach(x => (pl[x[2]] = pl[x[2]] || []).push(x[4]));
  cena('destaques', topo('🏆 Destaques da semana') + ds.map((x, i) => `<div class="dq" style="--i:${i}"><i>${x[0]}</i><div><small>${x[1]}</small><b>${x[2]}</b></div><span>${x[3]}</span></div>`).join(''),
  `Os destaques da semana: ${lista(Object.entries(pl).map(([k, v]) => `${k}, ${lista(v)}`)).replace(/, ([^,]+), ([^,]+), /g, ', $1, $2, ')}. Parabéns a essas equipes!`); }

cena('fim', topo('📌 Para esta semana') + `<ol>${R.semana.map((x, i) => `<li style="--i:${i}"><b>${i + 1}</b><span>${x.tela}</span></li>`).join('')}</ol>`, `Para esta semana. ${R.semana.map(x => x.fala || x.tela).join(' ')} ${R.fecho || 'Boa semana a todos!'}`);

const ORDEM = ['capa', 'venda', 'compara', 'metas', 'vendidos', 'bandas', 'carnes', 'bloqueios', 'dez', 'cancel', 'notas', 'destaques', 'fim'];
cenas.sort((a, b) => ORDEM.indexOf(a.id) - ORDEM.indexOf(b.id));
require('./motor')({ cenas, OUT, soImagens: MODO === '--so-imagens', cab: 'Fechamento da semana · ' + per,
  nome: `Fechamento da semana ${dm(at[0]).replace('/', '-')} a ${dm(at[6]).replace('/', '-')}.mp4` }).catch(e => { console.error(e); process.exit(1); });
