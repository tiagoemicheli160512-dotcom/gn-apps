// 23/12/2026 — auditoria com internet lenta: o que outro aparelho, o Caixa ou o Lojas gravasse entre
// a leitura e a gravação do Check-list era apagado. Banco de mentira com demora e `rev`.
const C = require('../_env');
const { chromium } = require('playwright');
const LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 400)); };
const js = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
const dorme = ms => new Promise(z => setTimeout(z, ms));
const cl = x => JSON.parse(JSON.stringify(x));
// `rev` do banco: sobe a cada mudança da linha, venha de quem vier (no banco é o trigger gn_rev).
const revs = {};
const rev = (nome, linha) => { const t = JSON.stringify(linha), r = revs[nome] || (revs[nome] = { n: 1, t }); if (r.t !== t) { r.t = t; r.n++; } return r.n; };
const revPedido = u => (u.match(/[?&]rev=eq\.(\d+)/) || [])[1];
// Desde 31/12/2026 só vão as semanas mudadas, por rpc gn_comissoes_gravar.
const aplica = (base, b) => { const n = cl(base); (b.p_tirar || []).forEach(k => delete n[k]); return Object.assign(n, b.p_mudou); };
let conflitos = 0;
(async()=>{const b=await chromium.launch({executablePath:C.CHROMIUM});const ctx=await b.newContext({viewport:{width:390,height:844}});await C.fixarRelogio(ctx,'2026-11-11T15:00:00');
await ctx.addInitScript(()=>{try{localStorage.setItem('gn_chk_page_ver','9999')}catch(e){}});
let T={},d={},com={},visto=null;
await ctx.route('**/cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'application/javascript',body:LIB}));
await ctx.route('**/rest/v1/**',async r=>{const q=r.request(),u=decodeURIComponent(q.url()),m=q.method();const t=(u.match(/v1\/([a-z_0-9]+)/)||[])[1];
 const q0=revPedido(u);const at=(m==='GET'?d[t+':GET']:(d[t+':POST']||d[t+':PATCH']))||0;
 if(/rpc\/gn_comissoes_gravar/.test(u)){const c=cl(q.postDataJSON());await dorme(d['gn_comissoes:PATCH']||0);if(c.p_rev!==rev('com',com)){conflitos++;return js(r,{ok:false,rev:null}).catch(()=>{});}com=aplica(com,c);return js(r,{ok:true,rev:rev('com',com)}).catch(()=>{});}
 if(t==='gn_comissoes'){if(m==='GET'){const f=cl([{all_data:com,rev:rev('com',com)}]);await dorme(at);return js(r,f).catch(()=>{});}if(m==='PATCH'){const c=cl(q.postDataJSON().all_data);await dorme(at);if(q0!==undefined&&+q0!==rev('com',com)){conflitos++;return js(r,[]).catch(()=>{});}com=c;return q0!==undefined?js(r,[{rev:rev('com',com)}]).catch(()=>{}):r.fulfill({status:204,body:''}).catch(()=>{});}}
 if(T[t]!==undefined){if(m==='GET'){const f=T[t]?{...cl(T[t]),rev:rev(t,T[t])}:null;await dorme(at);const um=/pgrst\.object/.test(q.headers().accept||'');return js(r,um?f:(f?[f]:[])).catch(()=>{});}
  let c=q.postDataJSON();if(Array.isArray(c))c=c[0];c=cl(c);if(visto)visto(t,'POST');await dorme(at);if(m==='POST'&&T[t]&&!/on_conflict/.test(u)){conflitos++;return js(r,{code:'23505',message:'duplicate key'},409).catch(()=>{});}if(q0!==undefined&&(!T[t]||+q0!==rev(t,T[t]))){conflitos++;return js(r,[]).catch(()=>{});}T[t]={...(T[t]||{}),...c};return q0!==undefined?js(r,[{rev:rev(t,T[t])}]).catch(()=>{}):r.fulfill({status:204,body:''}).catch(()=>{});}
 return js(r,[]);});
const p=await ctx.newPage();const erros=[];p.on('pageerror',e=>erros.push(String(e.message||e)));await p.goto('file://'+(process.env.ARQ_CHK || C.pub('gn-checklist.html')));
await p.waitForFunction(()=>{try{return typeof saveAll==='function'&&typeof initAllStates==='function'&&typeof SETORES_ABERTURA==='object'&&sb}catch(e){return false}},null,{timeout:25000});
const S0=await p.evaluate(()=>{hideLogin();LOJA='Bangu';state.data='2026-11-11';usuarioLogado={id:1,nome:'T',cargo:'sub_gerente',loja:'BANGU'};showToast=()=>{};return Object.keys(SETORES_ABERTURA)[0];});
const dia=()=>({data_operacao:'2026-11-11',loja:'Bangu',dinheiro_caixa:0,abertura:{},checklist:{},fechamento:{},despesas:[],retiradas:[],entradas_manuais:[],faltas:[],faltas_funcionarios:[],supervisao:{},supervisao_cozinha:{},auditorias_padrao:{},banda:{},vendas:{},venda_salao:0,venda_delivery:0,repique:0,iniciado_em:{},concluido_em:{},manutencao:[]});
const abrir=async()=>{d={};T={checklist_diario:dia(),checklist_carnes:null,gn_lojas:{loja:'BANGU',all_data:{entradasAll:{a:[1]}}}};await p.evaluate(async()=>{state.checklist={};state.abertura={};state.fechamento={};state.despesas=[];state.iniciadoEm={};state.concluidoEm={};initAllStates();stateWeek.semanaInicio=null;await loadSupabaseDay('2026-11-11');});};
const marca=i=>p.evaluate(([s,i])=>{state.abertura[s][i]={...(state.abertura[s][i]||{}),checked:true};delete state.abertura[s][i][MARCA_NAO_VISTO];},[S0,i]);
const salva=()=>p.evaluate(()=>{window.__s=saveAll({silencioso:true})});const fim=()=>p.evaluate(()=>window.__s);
const mk=i=>((T.checklist_diario.abertura[S0]||{})[i]||{}).checked;
await abrir();await marca(0);d['checklist_diario:POST']=900;await salva();await dorme(450);await marca(1);await fim();d={};await salva();await fim();check('Check-list: item marcado durante o envio',mk(0)&&mk(1),[mk(0),mk(1)]);
await abrir();await marca(0);d['checklist_diario:POST']=900;let foi=false;visto=(t,m)=>{if(t==='checklist_diario'&&m==='POST')foi=true};await salva();while(!foi)await dorme(20);visto=null;
T.checklist_diario.abertura={[S0]:{1:{checked:true,naoConforme:false,problema:''}}};T.checklist_diario.despesas=[{id:'z',nome:'Gás',valor:90}];await fim();const l1=[mk(0),mk(1),T.checklist_diario.despesas.length];d={};await salva();await fim();
check('Check-list: outro aparelho salva item e despesa no meio do envio deste',mk(1)&&T.checklist_diario.despesas.length===1,{logoDepois:l1,noFim:[mk(0),mk(1),T.checklist_diario.despesas.length]});
await abrir();await marca(0);d['checklist_diario:POST']=900;foi=false;visto=(t,m)=>{if(t==='checklist_diario'&&m==='POST')foi=true};await salva();while(!foi)await dorme(20);visto=null;Object.assign(T.checklist_diario,{venda_salao:9000,repique:700,dinheiro_caixa:300});await fim();
check('Check-list x Caixa: venda que o Caixa manda no meio do envio',T.checklist_diario.venda_salao===9000&&T.checklist_diario.repique===700,{venda:T.checklist_diario.venda_salao,repique:T.checklist_diario.repique});
// carnes
const carne=async()=>{await abrir();const k=await p.evaluate(()=>{const k=CARNES_DEF[0].key;stateWeek.semanaInicio='2026-11-09';stateWeek.carnes={};CARNES_DEF.forEach(c=>stateWeek.carnes[c.key]={});stateWeek.carnes[k]={inicial:'50',ent_ter:'20'};_carnesLimpos=new Set();return k});T.checklist_carnes={semana_inicio:'2026-11-09',loja:'Bangu',carnes:{[k]:{inicial:'50',ent_ter:'20'}}};delete revs.checklist_carnes;return k;};
let k=await carne();d['checklist_carnes:POST']=900;foi=false;visto=(t,m)=>{if(t==='checklist_carnes'&&m==='POST')foi=true};await salva();while(!foi)await dorme(20);visto=null;
await p.evaluate(k=>{stateWeek.carnes[k].ent_ter='';_marcarCarneLimpo(k,'ent_ter');},k);await fim();d={};await salva();await fim();check('Check-list Carnes: entrada apagada durante o envio continua apagada',!T.checklist_carnes.carnes[k].ent_ter,T.checklist_carnes.carnes[k].ent_ter);
k=await carne();d['checklist_carnes:POST']=900;foi=false;visto=(t,m)=>{if(t==='checklist_carnes'&&m==='POST')foi=true};await salva();while(!foi)await dorme(20);visto=null;await p.evaluate(k=>{stateWeek.carnes[k].ent_qua='33'},k);T.checklist_carnes.carnes[k].ent_qui='44';await fim();const c1=T.checklist_carnes.carnes[k].ent_qui;d={};await salva();await fim();
check('Check-list Carnes: número digitado durante o envio',T.checklist_carnes.carnes[k].ent_qua==='33');check('Check-list Carnes: número de outro aparelho no meio do envio',T.checklist_carnes.carnes[k].ent_qui==='44',{logoDepois:c1,fim:T.checklist_carnes.carnes[k].ent_qui});
// escala
await abrir();const f=(n,i)=>({id:i,nome:n,tipo:'CLT / MENSALISTA',setor:'S',dias:Array(7).fill('PRESENTE')});com={'44':{funcs:[f('ANA',0),f('EDU',1)],brutos:[1,2,0,0,0,0,0],_lastEdit:1}};
await p.evaluate(()=>{comissoesWeekIdx=44;comissoesOpsQueue=[]});d={'gn_comissoes:GET':300,'gn_comissoes:PATCH':900};
await p.evaluate(()=>{comissoesOpsQueue.push(w=>{w.funcs[0]={...w.funcs[0],dias:['FOLGA',...w.funcs[0].dias.slice(1)]};return w});window.__f=flushComissoesOps(true)});await dorme(600);com['44'].brutos[2]=5000;com['44'].funcs[1].dias[3]='FALTA';await p.evaluate(()=>window.__f);
check('Check-list (escala) x Caixa: repique gravado no meio',com['44'].brutos[2]===5000,com['44'].brutos[2]);check('Check-list (escala) x Gorjetas: falta de outra pessoa gravada no meio',com['44'].funcs[1].dias[3]==='FALTA',com['44'].funcs[1].dias[3]);
// utensilios x Lojas
await abrir();d={'gn_lojas:GET':300,'gn_lojas:PATCH':900};await p.evaluate(()=>{window.__u=_utensiliosGravar(o=>({...o,copo:{nome:'copo',saldo:5}}))});await dorme(600);T.gn_lojas.all_data={entradasAll:{a:[1,2]}};await p.evaluate(()=>window.__u);
check('Check-list (utensílios) x Lojas: nota lançada no Lojas no meio',T.gn_lojas.all_data.entradasAll.a.length===2,T.gn_lojas.all_data);

// linha do dia criada por outro aparelho entre a leitura e a gravação
await abrir();await marca(0);T.checklist_diario=null;d['checklist_diario:POST']=600;foi=false;visto=(t,m)=>{if(t==='checklist_diario'&&m==='POST')foi=true};await salva();while(!foi)await dorme(20);visto=null;
T.checklist_diario={...dia(),despesas:[{id:'y',nome:'Gelo',valor:40}]};await fim();
check('Check-list: outro aparelho cria o dia no meio — os dois ficam',mk(0)===true&&T.checklist_diario.despesas.length===1,[mk(0),T.checklist_diario.despesas]);
// manutenção resolvida no app Manutenção no meio do envio
await abrir();T.checklist_diario.manutencao=[{id:'m1',setor:'Salão',descricao:'porta',status:'Pendente'}];await p.evaluate(()=>loadSupabaseDay('2026-11-11'));await marca(0);d['checklist_diario:POST']=900;foi=false;visto=(t,m)=>{if(t==='checklist_diario'&&m==='POST')foi=true};await salva();while(!foi)await dorme(20);visto=null;T.checklist_diario.manutencao=[{id:'m1',setor:'Salão',descricao:'porta',status:'Resolvido'}];await fim();
check('Check-list x Manutenção: conserto resolvido no meio não volta pra pendente',T.checklist_diario.manutencao[0].status==='Resolvido',T.checklist_diario.manutencao);
// mesmo campo corrigido no outro aparelho, depois de já ter sido lido uma vez
k=await carne();T.checklist_carnes.carnes[k].ent_qui='10';d['checklist_carnes:POST']=600;foi=false;visto=(t,m)=>{if(t==='checklist_carnes'&&m==='POST')foi=true};await salva();while(!foi)await dorme(20);visto=null;T.checklist_carnes.carnes[k].ent_qui='12';await fim();
check('Carnes: correção do outro aparelho no meio vale mais que a leitura antiga',T.checklist_carnes.carnes[k].ent_qui==='12',T.checklist_carnes.carnes[k].ent_qui);
// férias/efetivar: leitura, conta e gravação (junta as duas edições)
com={'44':{funcs:[f('ANA',0),f('EDU',1)],brutos:[1,2,0,0,0,0,0],_lastEdit:1},ferias_geral:[{id:'a'}]};d={'gn_comissoes:PATCH':600};
await p.evaluate(async()=>{const ad=await fetchComissoesAllData('BANGU');ad.ferias_geral=[...ad.ferias_geral,{id:'b'}];ad['44'].funcs[0].dias[1]='FÉRIAS';window.__ad=ad;window.__g=patchComissoesAllData('BANGU',ad)});await dorme(250);com['44'].brutos[4]=777;com['44'].funcs[1].dias[2]='FALTA';com.ferias_geral=[{id:'a'},{id:'c'}];await p.evaluate(()=>window.__g);
check('Escala: férias daqui + repique, falta e férias do outro aparelho',com['44'].funcs[0].dias[1]==='FÉRIAS'&&com['44'].brutos[4]===777&&com['44'].funcs[1].dias[2]==='FALTA'&&com.ferias_geral.map(x=>x.id).sort().join()==='a,b,c',com);
check('e a cópia da tela sai igual ao banco',await p.evaluate(()=>window.__ad['44'].brutos[4]===777&&window.__ad.ferias_geral.length===3));
d={};

check('houve conflito de verdade no teste (o banco recusou alguma gravação)', conflitos > 0, conflitos);
check('sem erro de JavaScript', erros.length === 0, erros);
console.log(`\n${ok} OK, ${falhou} falhou`);await b.close();process.exit(falhou?1:0);})().catch(e=>{console.log('ERRO',e);process.exit(1)});
