// TEMPORÁRIA: uma foto no log.
const C=require('../_env'),f=require('path').join(C.TMP,'gorjeta-semana-pergunta-360.jpg'),fs=require('fs');
if(fs.existsSync(f)){const t=fs.readFileSync(f).toString('base64');for(let i=0;i<t.length;i+=340)console.log('FOTO gorjeta-semana-pergunta-360 '+String(i/340).padStart(4,'0')+' '+t.slice(i,i+340));}
console.log('\n0 OK, 1 falhou');process.exit(1);
