// 23/12/2026 — auditoria com internet lenta: o repique do Caixa ou a falta do Check-list gravados
// no meio de um envio das Gorjetas eram apagados, e uma recarga atrasada voltava a tela.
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
const mk=(n,i)=>({id:i,nome:n,tipo:'CLT / MENSALISTA',setor:'Salão',turno:'NOITE',horario:'16:00-00:00',dias:Array(7).fill('PRESENTE'),turnos:Array(7).fill(null)});
const T0=Date.parse('2026-11-10T12:00:00Z');
const sem=()=>({'44':{funcs:[mk('ANA',0),mk('EDU',1),mk('BRUNO',2)],brutos:[100,200,0,0,0,0,0],dist:'SIM',saidas:[],_lastEdit:T0},ferias_geral:{x:1}});
(async()=>{const b=await chromium.launch({executablePath:C.CHROMIUM});let semRev=false,srv=sem(),gGet=0,gPatch=0;
const ctx=await b.newContext({viewport:{width:390,height:900}});await C.fixarRelogio(ctx,'2026-11-11T15:00:00');
await ctx.route('**/cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'application/javascript',body:LIB}));
await ctx.route('**/rest/v1/**',async r=>{const u=r.request().url(),m=r.request().method();
 if(/rpc\/gn_comissoes_gravar/.test(u)){const c=cl(r.request().postDataJSON());await dorme(gPatch);if(c.p_rev!==rev('com',srv)){conflitos++;return js(r,{ok:false,rev:null}).catch(()=>{});}srv=aplica(srv,c);return js(r,{ok:true,rev:rev('com',srv)}).catch(()=>{});}
 if(/gn_comissoes\?/.test(u)&&m==='GET'){const f=cl([{all_data:srv,...(semRev?{}:{rev:rev('com',srv)})}]);const d=gGet;await dorme(d);return js(r,f).catch(()=>{});}
 if(/gn_comissoes\?/.test(u)&&m==='PATCH'){const c=cl(r.request().postDataJSON().all_data);await dorme(gPatch);const q=revPedido(u);if(q!==undefined&&+q!==rev('com',srv)){conflitos++;return js(r,[]).catch(()=>{});}srv=c;const n=rev('com',srv);return q!==undefined?js(r,[{rev:n}]).catch(()=>{}):r.fulfill({status:204,body:''}).catch(()=>{});}
 return js(r,[]);});
const p=await ctx.newPage();const erros=[];p.on('pageerror',e=>erros.push(String(e.message||e)));await p.addInitScript(()=>{localStorage.setItem('gn_session_v1',JSON.stringify({id:1,nome:'T',cargo:'sub_gerente',loja:'RANCHO',permissoes:{master:true,comissoes:true},ts:Date.now()}));localStorage.setItem('gn_RANCHO_usuario','"T"');localStorage.setItem('gn_aviso_guia_v1','1');});
await p.goto('file://'+(process.env.ARQ_COM || C.pub('gn-comissoes.html')));
await p.waitForFunction(()=>{try{return LOJA==='RANCHO'&&state.semIdx===44&&((state.allData['44']||{}).funcs||[]).length>0}catch(e){return false}},null,{timeout:25000});
const zera=async()=>{gGet=gPatch=0;await p.evaluate(async()=>{clearTimeout(syncTimer);await _syncNow();});srv=sem();await p.evaluate(async()=>{localStorage.removeItem('gn_RANCHO_baseSync');brutosDirty=new Set();state.allData={};syncPendente=false;await carregarDaNuvem(true);});};
const folga=(i)=>p.evaluate(i=>{const w={...getWD(44)};w.funcs=[...w.funcs];w.funcs[i]={...w.funcs[i],dias:['FOLGA',...w.funcs[i].dias.slice(1)]};setWD(44,w);clearTimeout(syncTimer);window.__s=_syncNow();},i);
const fim=()=>p.evaluate(async()=>{await window.__s;await _syncNow();});
// 1 edicao durante o envio
await zera();gGet=300;gPatch=700;await folga(0);await dorme(500);await folga(1);await fim();
check('Gorjetas: edição feita durante o envio',srv['44'].funcs[0].dias[0]==='FOLGA'&&srv['44'].funcs[1].dias[0]==='FOLGA');
// 2 repique do Caixa grava no banco no meio
await zera();gGet=300;gPatch=900;await folga(0);await dorme(600);srv['44'].brutos[2]=5000;await p.evaluate(()=>window.__s);
const nb=srv['44'].brutos[2];gGet=gPatch=0;await p.evaluate(async()=>{await carregarDaNuvem(true);await _syncNow();});
check('Gorjetas x Caixa: repique do Caixa gravado no meio do envio (R$ 5.000)',srv['44'].brutos[2]===5000,{logoDepois:nb,noFim:srv['44'].brutos[2]});
// 3 Check-list muda escala no meio
await zera();gGet=300;gPatch=900;await folga(0);await dorme(600);srv['44'].funcs[1].dias[3]='FALTA';await p.evaluate(()=>window.__s);gGet=gPatch=0;await p.evaluate(()=>_syncNow());
check('Gorjetas x Check-list: falta lançada no Check-list no meio do envio',srv['44'].funcs[1].dias[3]==='FALTA',srv['44'].funcs[1].dias[3]);
// 4 puxada velha chega depois do envio
await zera();gGet=1500;await p.evaluate(()=>{window.__c=carregarDaNuvem(true)});await dorme(150);gGet=0;gPatch=0;await folga(0);await p.evaluate(()=>window.__s);
await p.evaluate(()=>window.__c);const tela=await p.evaluate(()=>getWD(44).funcs[0].dias[0]);const ban=srv['44'].funcs[0].dias[0];
gGet=0;await p.evaluate(()=>_syncNow());const ban2=srv['44'].funcs[0].dias[0];
check('Gorjetas: puxada antiga que chega atrasada — banco',ban2==='FOLGA',{telaLogoDepois:tela,banco:ban,bancoNoFim:ban2});
check('Gorjetas: puxada antiga — a tela não volta',tela==='FOLGA');
// 5 puxada velha + o mesmo func é editado de novo
await zera();gGet=1500;await p.evaluate(()=>{window.__c=carregarDaNuvem(true)});await dorme(150);gGet=0;await folga(0);await p.evaluate(()=>window.__s);await p.evaluate(()=>window.__c);
await p.evaluate(()=>{const w={...getWD(44)};w.funcs=[...w.funcs];w.funcs[0]={...w.funcs[0],setor:'Bar'};setWD(44,w);clearTimeout(syncTimer);window.__s=_syncNow();});await fim();
check('Gorjetas: puxada antiga e a pessoa mexe de novo no mesmo funcionário',srv['44'].funcs[0].dias[0]==='FOLGA'&&srv['44'].funcs[0].setor==='Bar',{folga:srv['44'].funcs[0].dias[0],setor:srv['44'].funcs[0].setor});

// os dois aparelhos sem parar: cada gravação do outro cai no meio do envio daqui
await zera();gGet=60;gPatch=60;await folga(0);for(let i=0;i<3;i++){await dorme(90);srv['44'].brutos[3]=1000+i;}await p.evaluate(()=>window.__s);
check('três gravações seguidas do Caixa no meio: fica a última e a folga daqui',srv['44'].brutos[3]===1002&&srv['44'].funcs[0].dias[0]==='FOLGA',[srv['44'].brutos[3],srv['44'].funcs[0].dias[0]]);
// banco ainda sem a coluna rev: grava como antes
semRev=true;await zera();await folga(1);await fim();check('linha sem rev: continua gravando',srv['44'].funcs[1].dias[0]==='FOLGA');semRev=false;

check('houve conflito de verdade no teste (o banco recusou alguma gravação)', conflitos > 0, conflitos);
check('sem erro de JavaScript', erros.length === 0, erros);
console.log(`\n${ok} OK, ${falhou} falhou`);await b.close();process.exit(falhou?1:0);})().catch(e=>{console.log('ERRO',e);process.exit(1)});
