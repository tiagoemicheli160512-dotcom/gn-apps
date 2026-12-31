// RH no COMPUTADOR — central com avisos (layout 2027, gn-rh-central.js).
// Pedido do Tiago (31/12/2026): o mesmo layout do Painel, da Home, do Check-list, do Lojas e do Pedidos.
// Cobra:
//  - coluna, abas no topo e Buscar: as MESMAS 13 abas da fila de sempre (.nav-bottom), e só as que a permissão mostra;
//  - NADA do app muda: o conteúdo de cada aba é igual, letra por letra, ao do layout antigo; confirmar avaria e dar
//    ciência de admissão gravam igual; o layout não busca nem grava nada a mais;
//  - direita: os avisos saem do que o app já carregou, respeitam a permissão, levam à aba e dizem o que ainda não leram;
//  - tema escuro só na central, sem gravar escolha; a escolha do aparelho vence; nada ilegível nos dois temas nem nas janelas;
//  - no Antigo, no celular e abaixo de 1100 px o app continua como antes; nada vaza em 1100, 1366 e 1920 px.
//  - o período escolhido na janela dos relatórios aparece marcado também no celular (faltava a cor --acc).
// Contraprova: com o arquivo do origin/main (ARQ_RH=public/_base_rh.html) falha na espera de _rhCentral.
// Dados inventados.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const RH = process.env.ARQ_RH || CAMINHOS.pub('gn-rh.html');
const SB = require('fs').readFileSync(require('path').join(CAMINHOS.FIXTURES || __dirname + '/../fixtures', 'supabase.min.js'), 'utf8');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++;
  if (!c && extra !== undefined) console.log('      ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700)); };
const TODAS = ['operacoes', 'auditoria', 'financeiro', 'comparativo', 'despesas', 'vencimentos', 'avarias', 'rh', 'admissoes', 'ferias', 'dossie', 'documentos', 'guia'];

// ── Banco de mentira ──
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

let browser;
async function abrir(o) {
  o = Object.assign({ w: 1366, h: 700, cargo: 'mestre', central: true, sessao: true }, o);
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', isMobile: o.w < 768, hasTouch: o.w < 768 });
  await CAMINHOS.fixarRelogio(ctx, '2026-12-30T11:20:00-03:00');
  const gravou = [], pediu = [], erros = [];
  await ctx.route('**/rest/v1/**', r => { const q = r.request();
    if (!/GET|HEAD/.test(q.method())) { gravou.push([q.method(), decodeURIComponent(q.url().split('/rest/v1/')[1]), String(q.postData()).replace(/"\d{4}-\d\d-\d\dT[^"]*"/g, '"hora"')].join(' ')); return r.fulfill({ status: 200, contentType: 'application/json', body: /select=rev/.test(q.url()) ? '[{"rev":2}]' : '[]' }); }   // sem a rev nova o app entende conflito e tenta de novo
    pediu.push(q.url()); const d = busca(q.url()), um = /pgrst\.object/.test(q.headers().accept || '');
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${d.length}/${d.length}` }, body: JSON.stringify(um ? d[0] || null : d) }); });
  await ctx.route(/supabase-js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB }));
  await ctx.addInitScript(o => { try {
    localStorage.setItem('gn_aviso_guia_v1', '1');
    if (o.sessao) localStorage.setItem('gn_session_v1', JSON.stringify({ id: 1, nome: 'Teste', loja: 'GERAL', cargo: o.cargo, ts: Date.now(), permissoes: Object.assign({ rh: true }, o.abas ? { rh_abas: o.abas } : {}) }));
    // O _env deixa toda suíte no layout antigo; esta mede a central, que é o padrão do app.
    if (!sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); if (o.central) localStorage.removeItem('gn_rh_pc'); }
    if (o.tema) localStorage.setItem('gn_tema', o.tema);
  } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#gate-presenca,#gn-vendahist-faixa,#gn-senha-curta-aviso{display:none!important}'; document.head.appendChild(s); });
  }, o);
  const page = await ctx.newPage(); page.on('pageerror', e => erros.push(String(e.message || e))); page.on('dialog', d => d.accept());
  for (let t = 1; ; t++) {
    await page.goto('file://' + RH);
    try { await page.waitForFunction(s => { try { return !!window._rhCentral && (!s || (!document.getElementById('app').classList.contains('hidden') && document.getElementById('content').children.length > 0 && !document.querySelector('#content .spin'))); } catch (e) { return false; } }, o.sessao, { timeout: 12000 }); break; }
    catch (e) { if (t >= 2) { console.log('FALHOU: o RH não carregou (ou falta a central do computador)'); console.log('\n' + ok + ' OK, ' + (falhou + 1) + ' falhou'); process.exit(1); } }
  }
  await page.waitForTimeout(600);
  return { ctx, page, gravou, pediu, erros };
}
// A varredura de admissões é do próprio app (lê a escala e grava quem falta na lista) e roda sozinha, em hora própria.
const semVarredura = l => l.filter(x => !/^POST gn_admissoes\?on_conflict/.test(x));
const calma = async page => { await page.waitForFunction(() => !document.querySelector('#content .spin'), null, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(150); };
const ir = async (page, k) => { await page.evaluate(k => { setTab(k); document.getElementById('content').scrollTop = 0; fecharModal(); fecharRelPeriodo(); }, k); await calma(page); };
const ler = page => page.evaluate(() => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0, l = q => [...document.querySelectorAll(q)];
  return { tab: S.tab, on: document.body.classList.contains('rhc-on'), menu: vis(document.getElementById('sidebar-nav')), baixo: vis(document.querySelector('.nav-bottom')), col: vis(document.getElementById('rhc-col')), lado: vis(document.getElementById('rhc-lado')),
    partes: l('#rhc-col button').map(b => b.dataset.rhcIr).join(), ativa: (document.querySelector('#rhc-col button.on') || { dataset: {} }).dataset.rhcIr,
    abas: l('#rhc-abas button').map(b => b.dataset.aba).join(), aberta: (document.querySelector('#rhc-abas button.on') || { dataset: {} }).dataset.aba,
    tit: (document.getElementById('rhc-tit') || {}).textContent, avisos: l('#rhc-lista button').map(b => b.dataset.aviso + ': ' + b.querySelector('b').textContent + ' (' + b.querySelector('small').textContent + ')'),
    pe: (document.querySelector('#rhc-lista p') || {}).textContent, tema: document.documentElement.getAttribute('data-tema') || 'claro', rol: document.documentElement.scrollWidth - innerWidth };
});
const conteudo = page => page.evaluate(() => document.getElementById('content').innerHTML);
const CONTRASTE = () => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = x => { c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lu = x => x.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = new Set();
  document.querySelectorAll('#content *,#rhc-lado *,#rhc-col *,#app > header *,#modal-bg.ativo #modal-box *,#rel-per-modal *').forEach(e => {
    const R = e.getBoundingClientRect(); if (!R.width || !R.height || e.closest('option,:disabled')) return;
    if (![...e.childNodes].some(n => n.nodeType === 3 && /[\wÀ-ú]/.test(n.textContent))) return;
    const st = getComputedStyle(e); if (st.visibility === 'hidden') return;
    const pilha = []; let k = e, op = 1;
    while (k) { const s = getComputedStyle(k); op *= +s.opacity; const g = s.backgroundImage.includes('gradient') && s.backgroundImage.match(/rgba?\([^)]+\)/); pilha.push(rgb(g ? g[0] : s.backgroundColor)); if (pilha[pilha.length - 1][3] > .98) break; k = k.parentElement; }
    let bg = [255, 255, 255, 1]; pilha.reverse().forEach(x => { bg = over(x, bg); });
    let fg = rgb(st.color); fg[3] *= op; fg = over(fg, bg); const a = lu(fg), d = lu(bg), z = (Math.max(a, d) + .05) / (Math.min(a, d) + .05);
    if (z < 4.4) out.add(e.textContent.trim().slice(0, 26) + ' ' + z.toFixed(1));
    if (parseFloat(st.fontSize) < 12) out.add(e.textContent.trim().slice(0, 26) + ' letra ' + st.fontSize);
  });
  return [...out].slice(0, 8);
};
// O que passa da coluna do meio (fora do que rola por dentro) ou da coluna da direita.
const VAZA = () => { const lim = innerWidth - document.getElementById('rhc-lado').offsetWidth, out = [];
  document.querySelectorAll('#app *,#rhc-lado *').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width || !e.checkVisibility() || q.right <= (e.closest('#rhc-lado') ? innerWidth : lim) + 1) return;
    let x = e.parentElement, rola = false; while (x && x !== document.body) { if (/auto|scroll|hidden/.test(getComputedStyle(x).overflowX)) rola = true; x = x.parentElement; } if (!rola) out.push(e.tagName + '.' + e.className); });
  return out.slice(0, 5); };

(async () => {
  browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const partes = [
    async () => {   // ── as 13 abas e o mesmo conteúdo do antigo
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      let r = await ler(n.page), v = await ler(a.page);
      check('1366 px: entram a coluna, as abas da parte e a direita; o menu lateral sai', r.on && r.col && r.lado && !r.menu && r.tit === 'Operações', r);
      check('antigo: menu lateral de sempre, sem nada da central', !v.on && v.menu && !v.col && !v.lado && v.tema === 'claro', v);
      check('partes na ordem, com a Mestra', r.partes === 'home,resumo,caixa,equipe,mestra,buscar,guia,antigo', r.partes);
      const alcanca = [];
      for (const p of ['resumo', 'caixa', 'equipe']) { await n.page.click(`#rhc-col [data-rhc-ir="${p}"]`); await calma(n.page); r = await ler(n.page); if (r.ativa !== p) alcanca.push('PARTE ' + p + ' ' + r.ativa); alcanca.push(...r.abas.split(',')); }
      await n.page.click('#rhc-col [data-rhc-ir="guia"]'); await calma(n.page); r = await ler(n.page); alcanca.push(r.tab);
      const fila = await n.page.evaluate(() => [...document.querySelectorAll('.nav-bottom .nav-btn[data-tab]')].map(b => b.dataset.tab).sort().join());
      check('as mesmas 13 abas da fila de sempre, nenhuma a menos e nenhuma repetida', alcanca.slice().sort().join() === fila && fila === TODAS.slice().sort().join(), { alcanca, fila });
      const mal = [], dif = [], P = { operacoes: 'resumo', auditoria: 'resumo', financeiro: 'caixa', comparativo: 'caixa', despesas: 'caixa', vencimentos: 'caixa', avarias: 'caixa', guia: 'guia' };
      for (const k of TODAS) {
        const parte = P[k] || 'equipe'; await n.page.click(`#rhc-col [data-rhc-ir="${parte}"]`); await calma(n.page);
        if (k !== 'guia') { await n.page.click(`#rhc-abas [data-aba="${k}"]`); await calma(n.page); }
        await ir(a.page, k); r = await ler(n.page);
        if (r.tab !== k || r.ativa !== parte || (k !== 'guia' && r.aberta !== k) || !r.tit) mal.push([k, r.tab, r.ativa, r.aberta]);
        let x, y; for (let t = 0; t < 4; t++) { x = await conteudo(n.page); y = await conteudo(a.page); if (x === y) break; await n.page.waitForTimeout(400); }
        if (x !== y) { let i = 0; while (x[i] === y[i]) i++; dif.push(k + ': ' + x.slice(Math.max(0, i - 40), i + 80) + ' || ' + y.slice(i, i + 80)); }
      }
      check('clicando, cada uma das 13 abre e acende o botão certo', !mal.length, mal);
      check('o conteúdo das 13 é igual, letra por letra, ao do layout antigo', !dif.length, dif);
      // Admissões tem a varredura do próprio app, que grava ao abrir: aqui só não pode haver tabela a mais.
      const tab = l => [...new Set(l.map(u => u.replace(/^.*\/rest\/v1\//, '').replace(/^\w+ (?=gn_)/, '').split(/[? ]/)[0]))].sort().join();
      check('o layout não busca nenhuma tabela a mais', tab(n.pediu) === tab(a.pediu), [tab(n.pediu), tab(a.pediu)]);
      check('e não grava em nada que o antigo não grave ao abrir as abas', tab(n.gravou) === tab(a.gravou) && /^(gn_admissoes)?$/.test(tab(n.gravou)), [n.gravou, a.gravou]);
      await ir(n.page, 'dossie'); await ir(n.page, 'despesas'); await n.page.click('#rhc-col [data-rhc-ir="equipe"]'); await calma(n.page);
      check('"Equipe" volta para a última aba em que a pessoa estava', (await ler(n.page)).tab === 'dossie');
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── ações gravam igual
      const [n, a] = await Promise.all([abrir(), abrir({ central: false })]);
      for (const [nome, k, f] of [['confirmar pagamento de avaria', 'avarias', () => [...document.querySelectorAll('#content button')].find(b => /Confirmar Pagamento/.test(b.textContent)).click()], ['dar ciência de admissão', 'admissoes', () => [...document.querySelectorAll('#content button')].find(b => /Dar ciência/.test(b.textContent)).click()]]) {
        for (const x of [n, a]) { await ir(x.page, k); x.gravou.length = 0; await x.page.evaluate(f); await x.page.waitForTimeout(900); }
        const g = [n, a].map(x => semVarredura(x.gravou).join('\n')); let i = 0; while (i < g[0].length && g[0][i] === g[1][i]) i++;
        check(nome + ': grava igual ao layout antigo', g[0].length > 0 && g[0] === g[1], g.map(x => x.slice(Math.max(0, i - 150), i + 200)));
      }
      await ir(n.page, 'ferias'); const b = n.page.locator('#content input').first(); await b.fill('Ana'); await calma(n.page);
      await n.page.setViewportSize({ width: 1000, height: 700 }); await n.page.waitForTimeout(150); const es = await ler(n.page), v1 = await n.page.locator('#content input').first().inputValue();
      await n.page.setViewportSize({ width: 1366, height: 700 }); await n.page.waitForTimeout(150);
      check('estreitar para 1000 px volta ao layout antigo, claro, e o digitado fica', !es.on && es.menu && !es.lado && es.tema === 'claro' && v1 === 'Ana' && (await ler(n.page)).on && (await n.page.locator('#content input').first().inputValue()) === 'Ana', [es, v1]);
      check('sem erro na tela', !n.erros.length && !a.erros.length, [n.erros, a.erros]);
      await n.ctx.close(); await a.ctx.close();
    },
    async () => {   // ── direita, busca, antigo e impressão
      const { ctx, page, gravou, erros } = await abrir();
      let r = await ler(page);
      check('ao abrir: avaria, admissão nova e sem registro, o vermelho primeiro', r.avisos.length === 3 && /^avarias: 2 avarias para confirmar \(Caxias, São Gonçalo\)$/.test(r.avisos[0]) && /^admissoes: 1 admissão nova/.test(r.avisos[1]) && /sem registro/.test(r.avisos[2]), r.avisos);
      check('e diz o que só avisa depois de aberto', r.pe === 'Boletos e Fechamentos avisam aqui depois que você abrir a aba.', r.pe);
      check('selos na coluna: 2 avarias e registros em Financeiro, 1 em Equipe', await page.evaluate(() => [...document.querySelectorAll('#rhc-col .rhc-n')].map(e => e.textContent).join() === [document.getElementById('avarias-badge').textContent, document.getElementById('admissoes-badge').textContent].join()));
      await ir(page, 'vencimentos'); await ir(page, 'financeiro'); await ir(page, 'rh'); r = await ler(page);
      const app = await page.evaluate(() => [S.vencimentosData.filter(b => b.diff === 0).length, S.caixaSemana.filter(c => !S.caixaConferencias[c.id]).length]);
      check('depois de abertos, entram boleto de hoje e caixa sem conferência, com o número do app', app[0] > 1 && app[1] > 1 && r.avisos.some(x => x.startsWith(`vencimentos: ${app[0]} boletos vencem hoje (R$`)) && r.avisos.some(x => x.startsWith(`financeiro: ${app[1]} caixas sem conferência`)) && r.pe === 'O que precisar de você aparece aqui.', [r, app]);
      await page.click('#rhc-lista [data-aviso="vencimentos"]'); await calma(page); r = await ler(page);
      check('o toque no aviso leva à aba, e ele não se repete lá', r.tab === 'vencimentos' && !r.avisos.some(x => /^vencimentos/.test(x)), r);
      await page.evaluate(() => abrirRelPeriodo('escala')); await page.keyboard.press('/'); await page.keyboard.press('Control+k'); await page.waitForTimeout(80);
      check('com a janela de relatório aberta, a busca não abre por baixo', await page.evaluate(() => !document.querySelector('#rhc-busca.open')));
      await page.evaluate(() => { fecharRelPeriodo(); modalMigracaoFoto(); }); await page.keyboard.press('/'); await page.waitForTimeout(80);
      check('nem com a janela do app', await page.evaluate(() => !document.querySelector('#rhc-busca.open'))); await page.evaluate(() => fecharModal());
      const imp = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const x = document.documentElement.getAttribute('data-tema'); dispatchEvent(new Event('afterprint')); return x; });
      check('imprime no claro e volta', imp !== 'escuro' && (await ler(page)).tema === 'escuro', imp);
      await page.click('#rhc-col [data-rhc-ir="antigo"]'); await page.waitForTimeout(150); r = await ler(page);
      check('Antigo: menu lateral de volta, claro, e a escolha gravada', !r.on && r.menu && !r.lado && r.tema === 'claro' && await page.evaluate(() => localStorage.getItem('gn_rh_pc') === 'antigo'), r);
      await page.click('#sidebar-nav .rhc-voltar'); await page.waitForTimeout(150); r = await ler(page);
      check('"Layout 2027" traz de volta', r.on && r.col && await page.evaluate(() => !localStorage.getItem('gn_rh_pc')), r);
      await page.keyboard.press('/'); await page.keyboard.type('feri'); await page.keyboard.press('Enter'); await calma(page);
      check('/ busca e abre a aba', (await ler(page)).tab === 'ferias');
      await page.keyboard.press('Control+k'); await page.keyboard.press('Escape'); check('Esc fecha a busca', await page.evaluate(() => !document.querySelector('#rhc-busca.open')));
      check('nada disso grava, sem erro na tela', !semVarredura(gravou).length && !erros.length, [gravou, erros]);
      await ctx.close();
    },
    async () => {   // ── permissões, login e celular
      let x = await abrir({ cargo: 'rh', abas: ['ferias', 'documentos'] }), r = await ler(x.page);
      check('quem só tem Férias e Documentos: só Equipe na coluna, sem aviso que não pode abrir', r.partes === 'home,equipe,mestra,buscar,guia,antigo' && r.abas === 'ferias,documentos' && ['ferias', 'documentos', 'guia'].includes(r.tab) && !r.avisos.length && r.pe === 'O que precisar de você aparece aqui.', r);
      await x.page.keyboard.press('/'); const ach = await x.page.evaluate(() => [...document.querySelectorAll('#rhc-res span')].map(e => e.textContent).join());
      check('e a busca só acha o que ela tem', /Férias/.test(ach) && /Documentos/.test(ach) && !/Boletos|Avarias|Dossiê|Auditoria/.test(ach), ach); await x.ctx.close();
      x = await abrir({ sessao: false }); r = await x.page.evaluate(() => [document.body.classList.contains('rhc-on'), !!document.querySelector('#rhc-col')]);
      check('na tela de login a central não entra', !r[0] && !r[1], r); await x.ctx.close();
      x = await abrir({ w: 390, h: 800 }); r = await ler(x.page);
      check('celular: igual a antes, com o menu de baixo e claro', !r.on && !r.col && !r.lado && r.baixo && r.tema === 'claro' && await x.page.evaluate(() => !document.querySelector('.rhc-voltar')), r);
      await x.page.evaluate(() => { document.getElementById('aviso-guia-bar') && (document.getElementById('aviso-guia-bar').style.display = 'none'); abrirRelPeriodo('escala'); }); await x.page.waitForTimeout(100);
      check('celular: na janela do relatório, o período escolhido fica marcado', await x.page.evaluate(() => { const b = [...document.querySelectorAll('#rel-per-box button')].filter(b => /^(Dia|Semana|Mês|Trimestre)$/.test(b.textContent)).map(b => getComputedStyle(b).backgroundColor); return b.filter(c => c === 'rgb(9, 105, 218)').length === 1; })); await x.ctx.close();
      x = await abrir({ w: 1099 }); r = await ler(x.page);
      check('1099 px: layout antigo, claro', !r.on && r.menu && r.tema === 'claro', r); await x.ctx.close();
    },
    ...[['escuro', undefined, 1366], ['claro', 'claro', 1366], ['escuro', undefined, 1100], ['claro', 'claro', 1920]].map(([nome, tema, w]) => async () => {
      const { ctx, page, erros } = await abrir({ tema, w });
      let r = await ler(page);
      if (w === 1366) check(`abre no ${nome}` + (tema ? ', a escolha do aparelho' : ' sem gravar escolha'), r.tema === nome && (await page.evaluate(() => localStorage.getItem('gn_tema'))) === (tema || null), r.tema);
      const ruim = [], vaza = [], sobre = [];
      for (const k of TODAS) {
        await ir(page, k);
        for (const abre of [false, true]) {
          if (abre) { await page.evaluate(() => { [...document.querySelectorAll('#content :is(.doss-hdr,.rf-botao,.rf-cab)')].slice(0, 10).forEach(e => { if (e.isConnected) e.click(); }); document.querySelectorAll('#content details').forEach(d => { d.open = true; }); }); await page.waitForTimeout(80); }
          const c = await page.evaluate(CONTRASTE), v = await page.evaluate(VAZA); if (c.length) ruim.push(k + ': ' + c.join(' | ')); if (v.length || (await ler(page)).rol > 0) vaza.push(k + ': ' + v.join(' | '));
          const s = await page.evaluate(() => { const l = [...document.querySelectorAll('#content > *')].filter(e => e.offsetHeight > 4), out = []; l.forEach((a, i) => { const p = a.getBoundingClientRect(); if (a.scrollHeight > a.clientHeight + 6 && getComputedStyle(a).overflowY === 'hidden') out.push('cortado ' + a.className); l.slice(i + 1).forEach(b => { const q = b.getBoundingClientRect(); if (Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2 && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2) out.push(a.className + ' x ' + b.className); }); }); return out.slice(0, 3); });
          if (s.length) sobre.push(k + ': ' + s.join(' | '));
        }
      }
      check(`${nome}, ${w} px: nas 13 abas nada ilegível nem com letra menor que 12`, !ruim.length, ruim);
      check(`${nome}, ${w} px: nas 13 abas nada vaza para o lado`, !vaza.length, vaza);
      check(`${nome}, ${w} px: nenhum bloco cortado nem em cima do outro`, !sobre.length, sobre);
      if (w === 1366) {
        const j = [];
        for (const [k, f] of [['documentos', '_rhVerDoc(0)'], ['comparativo', 'modalUploadFoto("BANGU","2026-12-28")'], ['financeiro', '(() => { const r = S.caixaSemana.find(x => !S.caixaConferencias[x.id]); return verConferencia(r.loja, r.data, r.id); })()'], ['operacoes', 'abrirRelPeriodo("escala")'], ['rh', 'abrirRelPeriodo("bh","BANGU")']]) {
          await ir(page, k); await page.evaluate(f => { try { Promise.resolve(eval(f)).catch(() => {}); } catch (e) {} }, f); await page.waitForTimeout(300);
          if (!(await page.evaluate(() => document.getElementById('modal-bg').classList.contains('ativo') || !!document.getElementById('rel-per-modal')))) { j.push(f + ' não abriu'); continue; }
          const c = await page.evaluate(CONTRASTE); if (c.length) j.push(f + ': ' + c.join(' | '));
        }
        check(`${nome}: as janelas do app também dão para ler`, !j.length, j);
        await ir(page, 'financeiro'); await page.mouse.move(600, 400); await page.mouse.wheel(0, 500); await page.waitForTimeout(250);
        const p = await page.evaluate(() => [document.querySelector('#app > header').getBoundingClientRect().top, document.getElementById('content').scrollTop]);
        check(`${nome}: ao rolar, o cabeçalho e as abas ficam à vista`, p[1] > 100 && Math.abs(p[0]) <= 1, p);
        await page.click('#app > header [data-botao-tema]'); check(`${nome}: o botão troca o tema e guarda no aparelho`, (await ler(page)).tema !== nome && (await page.evaluate(() => localStorage.getItem('gn_tema'))) !== (tema || null));
      }
      check(`${nome}, ${w} px: sem erro na tela`, !erros.length, erros); await ctx.close();
    }) ];
  await Promise.all([0, 1, 2].map(async () => { for (let p; (p = partes.shift());) await p(); }));
  await browser.close();
  console.log('\n' + ok + ' OK, ' + falhou + ' falhou'); process.exit(falhou ? 1 : 0);
})();
