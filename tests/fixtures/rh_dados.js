// Banco de mentira do RH (9 lojas, dados inventados). Usado por e2e_rh_central e e2e_metal_rh: `busca(url)` responde às leituras do rest/v1.
const LK=[['BANGU','Bangu'],['CAXIAS','Caxias'],['SAO_GONCALO','São Gonçalo'],['NORTE_SHOPPING','Norte Shopping'],['BOULEVARD','Boulevard'],['PEDREIRA','Pedreira'],['NOVA_AMERICA','Nova América'],['ITAQUERA','Itaquera'],['GUARULHOS','Guarulhos']];
const P='PRESENTE',IMG='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const NOM=['Ana Exemplo','Bruno Teste','Carla Modelo','Diego Exemplo','Elisa Teste','Fábio Modelo','Gabi Exemplo','Hugo Teste','Iara Modelo','João Exemplo','Karen Teste','Lucas Modelo'];
const SET=['Salão','Cozinha','Bar','Caixa'];
const func=(n,i,k,w)=>({nome:n,setor:SET[i%4],tipo:i%5?'CLT':'Horista',horario:i%2?'15:00-23:20':'10:00-18:20',dias:Array.from({length:7},(_,d)=>d===(i+k)%7?'FOLGA':(i*3+d+k+w)%29===0?'FALTA':(i*5+d+k)%31===0?'ATESTADO':P),inicio_contrato:i===2?'2026-12-10':'2025-01-10',...(i===2?{cadastro_em:'2026-12-10'}:{}),...(i===1&&w===50?{docs:{ATESTADO:IMG}}:{}),...(i===3&&w===49?{docs:{ADVERTENCIA:IMG}}:{})});
const ESC={};LK.forEach(([c],k)=>{ESC[c]={ferias_geral:k<4?[{id:'fe'+k,nome:NOM[k],setor:SET[k%4],inicio:['2026-12-20','2027-01-11','2027-02-01','2026-11-01'][k],fim:['2027-01-18','2027-02-09','2027-03-02','2026-11-30'][k]}]:[]};[48,49,50,51].forEach(w=>ESC[c][w]={brutos:[820,640,710,905,1300,1880,1220].map(v=>v+k*30),funcs:NOM.slice(0,8+k%5).map((n,i)=>func(n,i,k,w))})});
const UK={SAO_GONCALO:'SÃO GONÇALO',NORTE_SHOPPING:'NORTE SHOPPING',NOVA_AMERICA:'NOVA AMERICA'};const uk=c=>UK[c]||c;
const FECH=[],COMP=[],DESP=[],SUP=[],GOR=[];let n=0;
LK.forEach(([c],k)=>['2026-12-28','2026-12-29'].forEach((d,j)=>['DIA','NOITE'].forEach((t,q)=>{const id='f'+(n++),v=5200+k*410+j*300+q*2100;const ds=Array.from({length:2+(k+q)%3},(_,i)=>({id:'d'+n+i,fechamento_id:id,categoria:['transporte','manutencao','fruta_verdura','insumo'][i%4],nome:['Motorista','Conserto da porta','Feira','Gelo'][i%4],valor:45+i*32+k,justificativa:i?'':'Entrega entre lojas',foto:i?IMG:null,paga_dinheiro:true}));
 FECH.push({id,loja:uk(c),data:d,turno:t,status:k===3&&j===1&&q===1?'aberto':'fechado',total_real:v,total_sistema:v-(k===2?37:0),foto_sistema:null,repique:v*.08,venda_ifood:k*40,venda_online:120,obs_gerente:'',gn_caixa_despesa:ds});DESP.push(...ds);
 [['VISA',.4],['MASTER',.3],['PIX',.2],['DINHEIRO',.1]].forEach(([b,p],i)=>COMP.push({id:'c'+n+i,fechamento_id:id,bandeira:b,valor:Math.round(v*p)}));GOR.push({id:'g'+n,fechamento_id:id,mesa:'12',garcom:'Bruno',valor:40});if(!q)SUP.push({id:'s'+n,fechamento_id:id,descricao:'Abertura',valor:200})})));
const nota=(f,nf,v,val)=>({fornecedor:f,nf,dataNF:'2026-12-15',vencimentos:v,qtd:1,custoUnit:val});
const LB={};LK.forEach(([c],k)=>{const u=uk(c);LB[c]={compOk:k===1?{'2026-12-28':true}:{},caixa_conferencias:k<3?{['f'+(k*4)]:{conferido_em:'2026-12-29T14:00:00Z',conferido_por:'RH Exemplo',tem_divergencia:k===2,itens:[]}}:{},entradasAll:{[c+'|2026-12-14']:[nota('AMBEV',String(100+k),['2026-12-30','2027-01-06'],900+k*50),nota('PMG',String(300+k),['2026-12-24'],350),nota('WASAN',String(500+k),['2027-01-12'],180+k)]},
 avariasAll:{[c]:k<3?[{id:'a'+k,status:k===0?'pendente':'loja_confirmou',insumo:['Tomate','Queijo coalho','Picanha'][k],qtd:2+k,unidade:'KG',custoUnit:k?40:0,valorTotal:k?80+k*40:0,ts:'2026-12-28T10:00:00Z',loja_conf_por:'Compras Exemplo',loja_conf_ts:'2026-12-29T10:00:00Z',tipo:k===2?'saida_terceiro':'',terceiro:'Vizinho Exemplo'},{id:'z'+k,status:'finalizado',insumo:'Gelo',qtd:1,unidade:'UN',custoUnit:20,valorTotal:20,ts:'2026-12-10T10:00:00Z',rh_conf_por:'RH Exemplo',rh_conf_ts:'2026-12-12T10:00:00Z'}]:[]},
 funcionarios_arquivados:[{nome:'Saiu Exemplo',setor:'Salão',arquivado_em:'2026-11-02'}]}});
const BH=[{mes:'CONFIG',registros:{periodo_inicio:'2026-09-26',salariosSetor:{'Salão':2200,'Cozinha':2400,'Bar':2200,'Caixa':2300}}},...['2026-10','2026-11','2026-12'].map((m,j)=>({mes:m,registros:NOM.slice(0,8).map((x,i)=>({nome:x,horas:((i*7+j*5)%13)-4,obs:''}))}))];
const T={gn_caixa_fechamento:FECH,gn_caixa_comprovante:COMP,gn_caixa_despesa:DESP,gn_caixa_suprimento:SUP,gn_caixa_gorjeta:GOR,
 gn_comissao_foto:LK.slice(0,4).map(([c,d],k)=>({loja:({Bangu:'Bangu',Caxias:'Caxias'})[d]||d,semana_ini:'2026-12-28',foto_base64:IMG,enviado_por:'Gerente Exemplo',ocr_brutos:k===1?[820,640,710,905,1300,1880,1220].map(v=>v+30):null,criado_em:'2026-12-29T10:00:00Z'})),
 gn_admissoes:[['BANGU','Carla Modelo',null,null],['CAXIAS','Novo Exemplo','2026-12-20T10:00:00Z',null],['BOULEVARD','Outra Modelo','2026-12-12T10:00:00Z','2026-12-15T10:00:00Z']].map(([l,no,v,r],i)=>({id:'ad'+i,loja:l,nome:no,nome_norm:no.toUpperCase(),setor:'Salão',tipo:'CLT',cadastro_em:'2026-12-10',inicio_contrato:'2026-12-1'+i,visto_rh_em:v,visto_rh_por:v&&'RH Exemplo',registro_em:r,registro_por:r&&'RH Exemplo',descartado_em:null})),
 gn_rh_auditoria:['CONFIRMAR_AVARIA','CONFERIR_CAIXA','OK_COMPARATIVO'].flatMap((a,i)=>[0,1,2].map(j=>({id:'x'+i+j,acao:a,loja:LK[j][1],usuario:'RH Exemplo',detalhes:{},criado_em:`2026-12-2${8-i}T1${j}:00:00Z`}))),
 gn_trios_agenda:[],checklist_diario:[],gn_usuarios:[],gn_avaliacoes_colab:[]};
function busca(url) {
  const u = decodeURIComponent(url), t = (u.match(/v1\/(\w+)/) || [])[1], eq = (u.match(/[?&]loja=eq\.([^&]*)/) || [])[1];
  if (t === 'gn_banco_horas') return BH;
  const base = t === 'gn_comissoes' ? ESC : t === 'gn_lojas' ? LB : null;
  if (base) { const sel = (u.match(/[?&]select=([^&]*)/) || [])[1] || '*';
    return Object.entries(base).filter(([k]) => !eq || k === eq).map(([loja, all]) => { const x = { loja, rev: 1 };
      sel.split(',').forEach(c => { if (c === 'all_data' || c === '*') x.all_data = all; const m = c.match(/^(\w+):all_data->(.+)$/); if (m) x[m[1]] = m[2].split('->').reduce((v, k) => v == null || /^\d+$/.test(k) ? null : v[k.replace(/"/g, '')], all) ?? null; }); return x; }); }
  const g = (u.match(/data=gte\.([\d-]+)/) || [])[1], l = (u.match(/data=lte\.([\d-]+)/) || [])[1];
  return (T[t] || []).filter(x => (!g || !x.data || x.data >= g) && (!l || !x.data || x.data <= l) && (!eq || !x.loja || x.loja === eq));
}
module.exports = { busca };
