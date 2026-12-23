// 23/12/2026 — auditoria com internet lenta: digitar 5 e corrigir pra 8 deixava 8 na tela e 5 no
// banco. Agora vai um envio por vez em cada item × loja, sempre com o último número.
const C = require('../_env');
const { chromium } = require('playwright');
const LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 400)); };
const js = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
const dorme = ms => new Promise(z => setTimeout(z, ms));
const cl = x => JSON.parse(JSON.stringify(x));
(async()=>{const b=await chromium.launch({executablePath:C.CHROMIUM});const ctx=await b.newContext({viewport:{width:1280,height:900}});await C.fixarRelogio(ctx,'2026-12-14T16:00:00');
let itens={},plano=[],dGet=0;
await ctx.route('**/cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'application/javascript',body:LIB}));
await ctx.route('**/rest/v1/**',async r=>{const q=r.request(),u=q.url(),m=q.method();
 if(/gn_pedido_itens/.test(u)){if(m==='GET'){const f=Object.values(cl(itens));await dorme(dGet);return js(r,f).catch(()=>{});}
  if(m==='POST'){const x=q.postDataJSON();const pl=plano.shift()||{d:0};if(pl.falha){await dorme(pl.d);return r.abort().catch(()=>{});}await dorme(pl.d);const k=x.catalogo_id+'|'+x.loja_slug;itens[k]={id:'i'+k,...(itens[k]||{}),...x};return js(r,{id:'i'+k},201).catch(()=>{});}}
 return js(r,[]);});
const p=await ctx.newPage();const erros=[];p.on('pageerror',e=>erros.push(String(e.message||e)));await p.goto('file://'+(process.env.ARQ_PEDIDOS || C.pub('gn-pedidos.html')));await p.waitForFunction(()=>{try{return typeof salvarItem==='function'&&S}catch(e){return false}},null,{timeout:25000});await p.waitForTimeout(3000);
const montar=()=>{itens={};plano=[];dGet=0;return p.evaluate(()=>{localStorage.removeItem('gn_ped_pend_p1');S.catalogo=[{id:'c1',produto:'X',fornecedor:'F',grupo:'G',ativo:true,custo:10}];S.lojas=[{slug_pedido:'bangu',nome_display:'Bangu'}];S.lojaAtiva='bangu';S.pedidoAtual={id:'p1',status:'RASCUNHO'};S.pedidoItens={};S.fornecedoresConfirmados=new Set();S.fornecedoresReabertos=new Set();});};
const q=(v)=>p.evaluate(v=>{(window.__p=window.__p||[]).push(_executarSalvarQtd('c1','bangu',10,v));},v);const fim=()=>p.evaluate(async()=>{await Promise.all(window.__p||[]);window.__p=[];});
const bq=()=>(itens['c1|bangu']||{}).qtd_pedida;const tq=()=>p.evaluate(()=>S.pedidoItens.c1?.bangu?.qtd);
await montar();plano=[{d:900},{d:50}];await q('5');await dorme(100);await q('8');await fim();check('Pedidos: duas quantidades seguidas e a 1ª chega depois da 2ª',bq()===8,{banco:bq(),tela:await tq()});
await montar();plano=[{d:900,falha:1},{d:50}];await q('5');await dorme(100);await q('8');await fim();const antes=bq();await p.evaluate(()=>flushPendingItems(false));check('Pedidos: a 1ª falha por lentidão depois de a 2ª salvar; a fila reenvia a antiga',bq()===8,{antesDaFila:antes,banco:bq(),tela:await tq()});
await montar();plano=[{d:0,falha:1}];await q('5');await fim();plano=[{d:900},{d:50}];await p.evaluate(()=>{window.__f=flushPendingItems(false)});await dorme(150);await q('8');await fim();await p.evaluate(()=>window.__f);check('Pedidos: corrigir a quantidade enquanto a fila reenvia a antiga',bq()===8,{banco:bq(),tela:await tq()});
await montar();itens={'c1|bangu':{id:'i',catalogo_id:'c1',loja_slug:'bangu',qtd_pedida:5,pedido_id:'p1'}};dGet=900;await p.evaluate(()=>{window.__c=carregarItensPedido()});await dorme(150);await q('8');await fim();await p.evaluate(()=>window.__c);check('Pedidos: quantidade digitada durante a recarga da tela — banco',bq()===8,bq());check('Pedidos: idem — tela',await tq()===8,await tq());
await montar();plano=[{d:0,falha:1}];await q('5');await fim();await p.evaluate(()=>flushPendingItems(false));check('Pedidos: quantidade sem internet sobe depois',bq()===5,bq());

await montar();plano=[{d:500}];await q('1');await dorme(80);await q('2');await q('3');await q('4');await fim();check('quatro números em seguida: fica o último',bq()===4&&await tq()===4,bq());
await montar();plano=[{d:100,falha:1},{d:0,falha:1}];await q('5');await dorme(20);await q('9');await fim();const fl=await p.evaluate(()=>_ppLoad());await p.evaluate(()=>flushPendingItems(false));check('sem internet nas duas: a fila guarda só o último e sobe ele',fl.c1.bangu.qtd===9&&bq()===9,{fl,b:bq()});
await montar();plano=[{d:0,falha:1}];await q('5');await fim();itens={'c1|bangu':{id:'i',catalogo_id:'c1',loja_slug:'bangu',qtd_pedida:2,pedido_id:'p1'}};await p.evaluate(()=>carregarItensPedido());check('recarregar com o número ainda na fila: a tela mantém o digitado',await tq()===5,await tq());
await montar();itens={'c1|bangu':{id:'i',catalogo_id:'c1',loja_slug:'bangu',qtd_pedida:7,pedido_id:'p1'}};await p.evaluate(()=>carregarItensPedido());check('sem nada digitado, vale o banco',await tq()===7,await tq());

check('sem erro de JavaScript', erros.length === 0, erros);
console.log(`\n${ok} OK, ${falhou} falhou`);await b.close();process.exit(falhou?1:0);})().catch(e=>{console.log('ERRO',e);process.exit(1)});
