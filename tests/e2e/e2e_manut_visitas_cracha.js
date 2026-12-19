// Fechar as tabelas abertas (20/12/2026, pedido do Tiago: "pode fechar", uma por vez):
// a aba 📍 Visitas do app Manutenção passa a gravar só pelas funções do banco com crachá
// (gn_manut_visita_iniciar / gn_manut_visita_atualizar / gn_manut_visita_excluir), para a
// tabela gn_manut_visitas poder fechar a gravação para a chave pública. A leitura segue igual.
//
// Mede: chegada, saída, observação, localização e exclusão vão pelas funções; quem não é master
// manda a própria loja; o master manda a loja escolhida; a hora de chegada é a do aparelho;
// a trava "visita já aberta" (23505) continua mostrando a visita; senha cancelada não quebra;
// nada mais grava direto em /rest/v1/gn_manut_visitas (a leitura GET continua).
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const MANUT = process.env.ARQ_MANUT || CAMINHOS.pub('gn-manutencao.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const gravacoesDiretas = [], leituras = [];
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = req.url();
    if (/\/rest\/v1\/gn_manut_visitas/.test(u)) {
      if (req.method() === 'GET') leituras.push(u); else gravacoesDiretas.push(req.method() + ' ' + u);
    }
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  page.on('dialog', d => d.accept());
  for (let t = 1; ; t++) {
    await page.goto('file://' + MANUT);
    try { await page.waitForFunction(() => { try { return typeof iniciarVisita === 'function' && typeof registrarSaidaVisita === 'function' && typeof deletarVisita === 'function' && typeof salvarObsVisitaManut === 'function' && typeof window.gnRpcCracha === 'function'; } catch (e) { return false; } }, null, { timeout: 20000 }); break; }
    catch (e) { if (t >= 4) { console.log('FALHOU: o app Manutenção não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  const r = await page.evaluate(async () => {
    const chamadas = [];
    const espera = ms => new Promise(res => setTimeout(res, ms));
    window.gnRpcCracha = async (fn, args, quem) => {
      chamadas.push({ fn, args: JSON.parse(JSON.stringify(args)), quem: JSON.parse(JSON.stringify(quem || {})) });
      if (fn === 'gn_manut_visita_iniciar') return { ok: true, data: [{ id: 'v-nova-1', loja: args.p_loja, data: args.p_data, oficial: args.p_oficial, hora_chegada: args.p_hora_chegada }] };
      if (fn === 'gn_manut_visita_atualizar') return { ok: true, data: true };
      if (fn === 'gn_manut_visita_excluir') return { ok: true, data: true };
      return { ok: false, erro: 'função inesperada ' + fn };
    };
    navigator.geolocation.getCurrentPosition = (res) => res({ coords: { latitude: -22.8776012, longitude: -43.4687034, accuracy: 10 } });
    _reverseGeocode = async () => 'Rua de teste, Bangu';
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; return !!el; };
    const out = {};
    S.filtro = 'Visitas';

    // 1) Oficial de manutenção master (loja GERAL): escolhe a loja
    S.usuario = { id: 7, nome: 'Anderson', cargo: 'manutencao', loja: 'GERAL', permissoes: { manutencao: true } };
    S.lojaFiltro = 'Todas'; S.visitasItems = [];
    abrirVisitaForm();
    out.formMaster = !!document.querySelector('select#visita-loja') && set('visita-loja', 'Bangu') && document.getElementById('visita-loja').value === 'Bangu';
    set('visita-obs', 'Revisão do ar');
    await iniciarVisita();
    await espera(300);   // localização em segundo plano
    out.iniciarMaster = chamadas.find(c => c.fn === 'gn_manut_visita_iniciar');
    out.geoChegada = chamadas.find(c => c.fn === 'gn_manut_visita_atualizar' && c.args.p_campos && 'lat' in c.args.p_campos);

    // 2) Gerente da loja (não master): vai a própria loja (campo escondido)
    S.usuario = { id: 41, nome: 'Gerente Bangu', cargo: 'gerente', loja: 'BANGU', permissoes: { manutencao: true } };
    abrirVisitaForm();
    out.formGerente = { escondido: (document.getElementById('visita-loja') || {}).type === 'hidden', valor: (document.getElementById('visita-loja') || {}).value };
    await iniciarVisita();
    await espera(300);
    out.iniciarGerente = chamadas.filter(c => c.fn === 'gn_manut_visita_iniciar')[1];

    // 3) Saída, observação e exclusão
    S.usuario = { id: 7, nome: 'Anderson', cargo: 'manutencao', loja: 'GERAL', permissoes: { manutencao: true } };
    S.visitasItems = [{ id: 'v-aberta-9', loja: 'Bangu', data: '2026-12-20', oficial: 'Anderson', hora_chegada: '09:10', hora_saida: null, lat: -22.8776, lon: -43.4687 }];
    const antes = chamadas.length;
    await registrarSaidaVisita('v-aberta-9');
    await espera(300);
    const depois = chamadas.slice(antes);
    out.saida = depois.find(c => c.fn === 'gn_manut_visita_atualizar' && c.args.p_campos && 'hora_saida' in c.args.p_campos);
    out.geoSaida = depois.find(c => c.fn === 'gn_manut_visita_atualizar' && c.args.p_campos && 'saida_lat' in c.args.p_campos);
    // o campo de observação só aparece para a visita aberta de HOJE (data local do aparelho)
    S.visitasItems = [{ id: 'v-aberta-9', loja: 'Bangu', data: _hojeLocalVisita(), oficial: 'Anderson', hora_chegada: '09:10', hora_saida: null }];
    S.lojaFiltro = 'Todas'; S._visitaFormOpen = false;
    renderVisitasPanel();
    out.temCampoObs = set('visita-obs-ativa', 'Trocado o filtro');
    await salvarObsVisitaManut('v-aberta-9');
    out.obs = chamadas.filter(c => c.fn === 'gn_manut_visita_atualizar' && c.args.p_campos && 'obs' in c.args.p_campos).pop();
    S.visitasItems = [{ id: 'v-aberta-9', loja: 'Bangu', data: '2026-12-20', oficial: 'Anderson', hora_chegada: '09:10', hora_saida: '10:00' }];
    await deletarVisita('v-aberta-9');
    out.excluir = chamadas.find(c => c.fn === 'gn_manut_visita_excluir');

    // 4) Visita já aberta (índice único do banco): não mostra erro cru
    window.gnRpcCracha = async (fn) => fn === 'gn_manut_visita_iniciar'
      ? { ok: false, erro: 'duplicate key value violates unique constraint "gn_manut_visitas_aberta_unica"' } : { ok: true, data: true };
    abrirVisitaForm(); set('visita-loja', 'Bangu');
    await iniciarVisita();
    out.duplicada = { formFechou: S._visitaFormOpen === false, toast: (document.getElementById('toast') || {}).textContent || '' };

    // 5) Senha cancelada: não quebra
    window.gnRpcCracha = async () => ({ ok: false, cancelado: true, erro: 'Senha não confirmada — nada foi salvo.' });
    let quebrou = null;
    try { abrirVisitaForm(); set('visita-loja', 'Bangu'); await iniciarVisita(); await registrarSaidaVisita('v-aberta-9'); renderVisitasPanel(); } catch (e) { quebrou = String(e); }
    out.cancelado = { quebrou, salvando: typeof _savingVisita !== 'undefined' ? _savingVisita : null };
    return out;
  });

  check('master: o formulário tem o seletor de loja', r.formMaster, r);
  check('master: chegada chama gn_manut_visita_iniciar', !!r.iniciarMaster, r.iniciarMaster);
  check('master: a chegada leva a loja escolhida, oficial, obs, data e hora HH:MM', r.iniciarMaster && r.iniciarMaster.args.p_loja === 'Bangu'
    && r.iniciarMaster.args.p_oficial === 'Anderson' && r.iniciarMaster.args.p_obs === 'Revisão do ar'
    && /^\d{4}-\d{2}-\d{2}$/.test(r.iniciarMaster.args.p_data) && /^\d{2}:\d{2}$/.test(r.iniciarMaster.args.p_hora_chegada), r.iniciarMaster);
  check('o crachá vai com o id e o nome de quem está logado', r.iniciarMaster && r.iniciarMaster.quem.usuarioId === 7 && r.iniciarMaster.quem.nome === 'Anderson', r.iniciarMaster);
  check('a localização da chegada grava pela função, na visita criada', r.geoChegada && r.geoChegada.args.p_id === 'v-nova-1'
    && Math.abs(r.geoChegada.args.p_campos.lat + 22.877601) < 0.00001 && r.geoChegada.args.p_campos.endereco === 'Rua de teste, Bangu', r.geoChegada);
  check('gerente: a loja vai escondida e é a dele', r.formGerente.escondido && r.formGerente.valor === 'BANGU', r.formGerente);
  check('gerente: a chegada manda a própria loja', r.iniciarGerente && r.iniciarGerente.args.p_loja === 'BANGU', r.iniciarGerente);
  check('saída grava pela função com a hora HH:MM', r.saida && r.saida.args.p_id === 'v-aberta-9' && /^\d{2}:\d{2}$/.test(r.saida.args.p_campos.hora_saida), r.saida);
  check('a localização da saída grava pela função', r.geoSaida && r.geoSaida.args.p_id === 'v-aberta-9' && r.geoSaida.args.p_campos.saida_endereco === 'Rua de teste, Bangu', r.geoSaida);
  check('observação da visita aberta grava pela função', r.temCampoObs && r.obs && r.obs.args.p_campos.obs === 'Trocado o filtro', r.obs);
  check('excluir chama gn_manut_visita_excluir com o id', r.excluir && r.excluir.args.p_id === 'v-aberta-9', r.excluir);
  check('visita já aberta: fecha o formulário e avisa em vez de erro cru', r.duplicada.formFechou && /Já existe uma chegada/.test(r.duplicada.toast), r.duplicada);
  check('senha cancelada: a tela não quebra e libera o botão', r.cancelado.quebrou === null && r.cancelado.salvando === false, r.cancelado);
  check('nada mais grava direto na tabela gn_manut_visitas', gravacoesDiretas.length === 0, gravacoesDiretas);
  check('a leitura das visitas continua direta (GET)', leituras.length > 0, leituras.length);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
