// TEMPORÁRIA: uma foto no log.
const C=require('../_env'),fs=require('fs'),f=require('path').join(C.TMP,'gorjeta-conta-passada-360.png');
(async()=>{if(fs.existsSync(f)){const b=await require('playwright').chromium.launch({executablePath:C.CHROMIUM});const v=await(await b.newContext({viewport:{width:360,height:760}})).newPage();
await v.setContent('<body style="margin:0"><img style="display:block" src="data:image/png;base64,'+fs.readFileSync(f).toString('base64')+'">');const t=(await v.screenshot({type:'jpeg',quality:45})).toString('base64');await b.close();
for(let i=0;i<t.length;i+=340)console.log('FOTO gorjeta-conta-passada-360 '+String(i/340).padStart(4,'0')+' '+t.slice(i,i+340));}
console.log('\n0 OK, 1 falhou');process.exit(1);})();
