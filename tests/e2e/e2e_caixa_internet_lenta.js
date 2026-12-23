// 23/12/2026 — auditoria com internet lenta. Nova Iguaçu 04/11/2026: 7 comprovantes entraram duas
// vezes (R$ 3.987,28) porque a fila sem internet reenviou o que o banco já tinha gravado.
// Banco de mentira com demora e queda (antes / depois de gravar): nada dobra, nada some.
const C = require('../_env');
const { chromium } = require('playwright');
const LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 400)); };
const js = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
const dorme = ms => new Promise(z => setTimeout(z, ms));
const cl = x => JSON.parse(JSON.stringify(x));
(async()=>{const b=await chromium.launch({executablePath:C.CHROMIUM});
const ctx=await b.newContext({viewport:{width:390,height:900}});let T,dGet=0,dPost=0,cairPost='',n=0;
const novo=()=>{T={gn_caixa_fechamento:[{id:'f1',loja:'BANGU',data:'2026-12-14',turno:'NOITE',status:'ABERTO',operador:'T',suprimento_inicial:700,repique:0,conferencia_loja:{}}],gn_caixa_comprovante:[],gn_caixa_despesa:[],gn_caixa_suprimento:[],gn_caixa_gorjeta:[],gn_caixa_cancelamento:[],gn_caixa_transferencia:[]};};novo();
await ctx.route('**/rest/v1/**',async r=>{const q=r.request(),u=q.url(),m=q.method();const t=(u.match(/v1\/([a-z_0-9]+)/)||[])[1];
 if(!T[t])return js(r,[]);
 if(m==='GET'){const f=cl(T[t]);await dorme(dGet);return js(r,f).catch(()=>{});}
 const body=q.postData()?JSON.parse(q.postData()):{};
 if(m==='POST'){if(cairPost==='antes')return r.abort();const row={id:body.id||('srv-'+(++n)),...body};
  if(T[t].some(x=>x.id===row.id))return js(r,{code:'23505'},409);
  T[t].push(row);if(cairPost==='depois')return r.abort();await dorme(dPost);return js(r,[row],201).catch(()=>{});}
 if(m==='PATCH'){if(cairPost==='antes')return r.abort();await dorme(dPost);const id=(u.match(/id=eq\.([^&]+)/)||[])[1];T[t].forEach(x=>{if(x.id===id)Object.assign(x,body)});return r.fulfill({status:204,body:''}).catch(()=>{});}
 if(m==='DELETE'){if(cairPost==='antes')return r.abort();await dorme(dPost);const id=(u.match(/id=eq\.([^&]+)/)||[])[1];T[t]=T[t].filter(x=>x.id!==id);return r.fulfill({status:204,body:''}).catch(()=>{});}
 return r.fulfill({status:204,body:''});});
const p=await ctx.newPage();const erros=[];p.on('pageerror',e=>erros.push(String(e.message||e)));await p.goto('file://'+(process.env.ARQ_CAIXA || C.pub('gn-caixa.html')));
await p.waitForFunction(()=>{try{return typeof renderTudo==='function'&&typeof confirmarBand==='function'&&S}catch(e){return false}},null,{timeout:20000});
const montar=()=>{novo();dGet=dPost=0;cairPost='';return p.evaluate(f=>{localStorage.removeItem('gn_cx_pend_f1');S.user={nome:'T',cargo:'gerente'};S.loja='BANGU';S.turnoSel='NOITE';S.modoConsulta=false;S.fech=f;S.comprovantes=[];S.saidas=[];S.supr=[];S.notas10=[];S.cancel=[];S.transf=[];document.getElementById('app').classList.remove('hidden');renderTudo();},cl(T.gn_caixa_fechamento[0]));};
const lanca=v=>p.evaluate(v=>{S.bandAtiva='Pix';document.getElementById('modalVal').value=v;window.__l=confirmarBand();},v);
const tela=()=>p.evaluate(()=>S.comprovantes.map(x=>[x.valor,!!x._pendente]));
await montar();dGet=1200;await p.evaluate(()=>{window.__r=refreshCaixaVivo()});await dorme(200);dGet=0;await lanca('100,00');await p.evaluate(()=>window.__l);await p.evaluate(()=>window.__r);
let t=await tela();check('Caixa: lançamento durante a atualização automática — banco',T.gn_caixa_comprovante.length===1);check('Caixa: idem — continua na tela',t.length===1,t);
await montar();cairPost='antes';await lanca('100,00');await p.evaluate(()=>window.__l);cairPost='';const fila=await p.evaluate(()=>_pfLoad().length);
await p.evaluate(()=>refreshCaixaVivo());t=await tela();check('Caixa: comprovante guardado sem internet continua na tela na atualização de 30 s',t.length===1,{naFila:fila,tela:t});
await p.evaluate(()=>flushPending());check('Caixa: idem — sobe quando a internet volta',T.gn_caixa_comprovante.length===1,T.gn_caixa_comprovante.length);
await montar();cairPost='depois';await lanca('100,00');await p.evaluate(()=>window.__l);cairPost='';await p.evaluate(()=>flushPending());
check('Caixa: internet cai DEPOIS de o banco gravar, antes da resposta — sem duplicar',T.gn_caixa_comprovante.length===1,{linhasNoBanco:T.gn_caixa_comprovante.length});
await montar();cairPost='antes';await lanca('100,00');await p.evaluate(()=>window.__l);cairPost='';dPost=600;await p.evaluate(async()=>{const a=flushPending();const c=flushPending();await Promise.all([a,c]);});
check('Caixa: dois reenvios da fila ao mesmo tempo (Salvar + volta da internet)',T.gn_caixa_comprovante.length===1,{linhas:T.gn_caixa_comprovante.length});
await montar();cairPost='antes';await lanca('100,00');await p.evaluate(()=>window.__l);cairPost='';dPost=900;await p.evaluate(()=>{window.__f=flushPending()});await dorme(200);cairPost='antes';await lanca('55,00');await p.evaluate(()=>window.__l);await p.evaluate(()=>window.__f);cairPost='';dPost=0;await p.evaluate(()=>flushPending());
check('Caixa: lançamento entra na fila enquanto ela é reenviada',T.gn_caixa_comprovante.length===2,T.gn_caixa_comprovante.map(x=>x.valor));
await montar();T.gn_caixa_fechamento[0].conferencia_loja={Pix:500};await p.evaluate(()=>salvarEsperadoLoja('300','Elo'));
check('Caixa: dois aparelhos anotando a conferência de bandeiras diferentes',T.gn_caixa_fechamento[0].conferencia_loja.Pix===500,T.gn_caixa_fechamento[0].conferencia_loja);

// excluir um lançamento que a fila está mandando agora
await p.evaluate(()=>{window.confirm=()=>true;});
await montar();cairPost='antes';await lanca('70,00');await p.evaluate(()=>window.__l);cairPost='';dPost=700;await p.evaluate(()=>{window.__f=flushPending()});await dorme(200);
await p.evaluate(()=>excluir('gn_caixa_comprovante',S.comprovantes[0].id,'comprovantes'));await p.evaluate(()=>window.__f);await dorme(100);await p.evaluate(()=>flushPending());
check('excluir enquanto a fila manda: não sobra no banco nem na tela',T.gn_caixa_comprovante.length===0&&(await tela()).length===0,{b:T.gn_caixa_comprovante,t:await tela()});
// resposta perdida: a tela não mostra dobrado
await montar();cairPost='depois';await lanca('80,00');await p.evaluate(()=>window.__l);cairPost='';await p.evaluate(()=>refreshCaixaVivo());t=await tela();
check('resposta perdida: a atualização resolve a fila e mostra uma vez só',t.length===1&&t[0][1]===false&&T.gn_caixa_comprovante.length===1,{t,b:T.gn_caixa_comprovante});
// fila antiga, de antes do id nascer no aparelho
await montar();await p.evaluate(()=>{const u=uuid();localStorage.setItem('gn_cx_pend_f1',JSON.stringify([{tempId:u,tabela:'gn_caixa_despesa',method:'POST',body:{fechamento_id:'f1',categoria:'gas',valor:30}}]));return carregarFilhos();});await p.evaluate(()=>flushPending());
check('fila guardada pela versão anterior sobe ao reabrir o caixa',T.gn_caixa_despesa.length===1&&(await p.evaluate(()=>S.saidas.length===1&&!S.saidas[0]._pendente)),T.gn_caixa_despesa);
// reabrir sem internet: o pendente aparece
await montar();cairPost='antes';await lanca('90,00');await p.evaluate(()=>window.__l);await p.evaluate(async()=>{S.comprovantes=[];await carregarFilhos();await flushPending();});t=await tela();
check('reabrir com a internet ainda fora: o pendente continua na tela',t.length===1&&t[0][1]===true,t);cairPost='';
// dois iguais de propósito são dois
await montar();await lanca('50,00');await p.evaluate(()=>window.__l);await lanca('50,00');await p.evaluate(()=>window.__l);
check('dois comprovantes de mesmo valor continuam sendo dois',T.gn_caixa_comprovante.length===2&&(await tela()).length===2);
// troca de caixa no meio do reenvio
await montar();cairPost='antes';await lanca('60,00');await p.evaluate(()=>window.__l);cairPost='';dPost=600;await p.evaluate(()=>{window.__f=flushPending()});await dorme(150);await p.evaluate(()=>{S.fech={...S.fech,id:'f2'};S.comprovantes=[];return window.__f;});
check('trocar de caixa no meio do reenvio não leva o lançamento pro outro',(await tela()).length===0&&T.gn_caixa_comprovante.length===1&&(await p.evaluate(()=>_pfLoad('f1').length+_pfLoad('f2').length))===0,await tela());
// anotação da bandeira sem internet: sobe como PATCH, sem apagar a do outro aparelho
await montar();cairPost='antes';await p.evaluate(()=>salvarEsperadoLoja('300','Elo'));cairPost='';T.gn_caixa_fechamento[0].conferencia_loja={Pix:500};await p.evaluate(()=>flushPending());
check('anotação de bandeira feita sem internet soma com a do outro aparelho',T.gn_caixa_fechamento.length===1&&T.gn_caixa_fechamento[0].conferencia_loja.Pix===500&&T.gn_caixa_fechamento[0].conferencia_loja.Elo===300,T.gn_caixa_fechamento);
// cancelamento repetido depois de falha
check('repetir o mesmo cancelamento depois de falhar usa o mesmo id; outro cancelamento, não',await p.evaluate(()=>{const a=_cxMesmaTentativa({valor:1}).id,b=_cxMesmaTentativa({valor:1}).id;const c=_cxMesmaTentativa({valor:2}).id;return a===b&&b!==c;}));

check('sem erro de JavaScript', erros.length === 0, erros);
console.log(`\n${ok} OK, ${falhou} falhou`);await b.close();process.exit(falhou?1:0);})().catch(e=>{console.log('ERRO',e);process.exit(1)});
