// Fechar as tabelas abertas (20/12/2026, pedido do Tiago: "pode fechar", uma por vez): os
// alertas urgentes da Home (que bloqueiam o app das lojas) passam a gravar só pelas funções do
// banco com crachá — gn_alerta_urgente_enviar / _motivo / _resolver e
// gn_alerta_leitura_confirmar — para gn_alertas_urgentes e gn_alertas_leitura poderem fechar a
// gravação para a chave pública. A leitura (conferir os alertas a cada 15 s) segue direta.
//
// Mede: cada botão chama a função certa com os argumentos certos e o crachá de quem está
// logado; senha cancelada ou erro na confirmação de leitura devolvem o aviso à tela (a pessoa
// não fica achando que confirmou); nada mais grava direto nas duas tabelas.
const CAMINHOS = require('../_env');
const { chromium } = require('playwright');
const HOME = process.env.ARQ_HOME || CAMINHOS.pub('gn-home.html');
let ok = 0, falhou = 0;
const check = (n, c, extra) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || extra === undefined ? '' : ' → ' + JSON.stringify(extra).slice(0, 400))); c ? ok++ : falhou++; };

(async () => {
  const browser = await chromium.launch({ executablePath: CAMINHOS.CHROMIUM });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 430, height: 950 } });
  const diretos = [];
  await ctx.route('**/rest/v1/**', r => {
    const req = r.request(), u = req.url();
    if (/\/rest\/v1\/gn_alertas_(urgentes|leitura)/.test(u) && req.method() !== 'GET') diretos.push(req.method() + ' ' + u);
    r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(String(e.message || e)));
  for (let t = 1; ; t++) {
    await page.goto('file://' + HOME);
    try { await page.waitForFunction(() => { try { return typeof _confirmarLeituraAlerta === 'function' && typeof _confirmarEnvioAlertaLojas === 'function' && typeof _editarMotivoAlerta === 'function' && typeof window.gnRpcCracha === 'function'; } catch (e) { return false; } }, null, { timeout: 25000 }); break; }
    catch (e) { if (t >= 3) { console.log('FALHOU: a Home não carregou'); console.log('\n0 OK, 1 falhou'); process.exit(1); } }
  }

  const r = await page.evaluate(async () => {
    const chamadas = [], avisos = [];
    let resposta = () => ({ ok: true, data: true });
    window.gnRpcCracha = async (fn, args, quem) => {
      chamadas.push({ fn, args: JSON.parse(JSON.stringify(args)), quem: JSON.parse(JSON.stringify(quem || {})) });
      return resposta(fn, args);
    };
    window.alert = m => avisos.push(String(m));
    window.confirm = () => true;
    window.prompt = () => 'Texto corrigido';
    const out = {};
    const A1 = { id: 501, loja: 'BANGU', motivo: 'Teste', criado_por: 'Tiago', resolvido: false, cargos: null };

    // 1) Loja confirma a leitura
    session = { id: 41, nome: 'Carol', loja: 'BANGU', cargo: 'sub_gerente', permissoes: {} };
    _alertasLeiturasMinhas = new Set(); _alertasUrgentesAtivos = [A1]; _mostrarAlertaUrgenteOverlay();
    await _confirmarLeituraAlerta(501);
    out.leitura = chamadas[chamadas.length - 1];
    out.sumiu = !document.getElementById('alerta-urgente-overlay');

    // 2) Senha cancelada: o aviso volta, sem mensagem de erro
    resposta = () => ({ ok: false, cancelado: true, erro: 'Senha não confirmada — nada foi salvo.' });
    _alertasLeiturasMinhas = new Set(); _alertasUrgentesAtivos = [A1]; _mostrarAlertaUrgenteOverlay();
    const nAvisos = avisos.length;
    await _confirmarLeituraAlerta(501);
    out.cancelada = { voltou: !!document.getElementById('alerta-urgente-overlay') && _alertasUrgentesAtivos.length === 1,
      naoMarcou: !_alertasLeiturasMinhas.has('501'), semAviso: avisos.length === nAvisos };

    // 3) Erro do banco: o aviso volta e diz que não registrou
    resposta = () => ({ ok: false, erro: 'Sem conexão — nada foi salvo.' });
    await _confirmarLeituraAlerta(501);
    out.erro = { voltou: !!document.getElementById('alerta-urgente-overlay') && _alertasUrgentesAtivos.length === 1,
      avisou: /Não consegui registrar a leitura/.test(avisos[avisos.length - 1] || '') };
    _esconderAlertaUrgenteOverlay(); _alertasUrgentesAtivos = [];

    // 4) Mestre manda para várias lojas: uma chamada só
    resposta = (fn, a) => fn === 'gn_alerta_urgente_enviar' ? { ok: true, data: (a.p_lojas || []).length } : { ok: true, data: true };
    session = { id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } };
    abrirModalAlertaLojas();
    document.getElementById('_alerta-loja-motivo').value = 'Reunião às 15h';
    document.querySelectorAll('._alerta-loja-chk').forEach((c, i) => { c.checked = i < 3; });
    document.querySelectorAll('._alerta-cargo-chk').forEach(c => { c.checked = c.value === 'gerente'; });
    const antes = chamadas.length;
    await _confirmarEnvioAlertaLojas();
    out.envio = chamadas.slice(antes).filter(c => c.fn === 'gn_alerta_urgente_enviar');
    out.envioAviso = avisos[avisos.length - 1];

    // 5) Envio com senha cancelada: avisa que não foi
    resposta = () => ({ ok: false, cancelado: true, erro: 'x' });
    abrirModalAlertaLojas();
    document.getElementById('_alerta-loja-motivo').value = 'Outro';
    await _confirmarEnvioAlertaLojas();
    out.envioCancelado = avisos[avisos.length - 1];
    resposta = () => ({ ok: true, data: true });

    // 6) Botão de uma loja, corrigir texto e encerrar direto
    await _enviarAlertaUrgente('NOVA AMERICA', 'ok?', 'Falta troco');
    out.uma = chamadas[chamadas.length - 1];
    _dashAlertasUrgentes = [{ id: 777, motivo: 'Txto errado' }];
    try { await _editarMotivoAlerta(777); } catch (e) {}
    out.motivo = chamadas.find(c => c.fn === 'gn_alerta_urgente_motivo');
    _alertasUrgentesAtivos = [{ id: 888 }];
    await _resolverAlertaUrgente(888);
    out.resolver = chamadas.find(c => c.fn === 'gn_alerta_urgente_resolver');
    return out;
  });

  check('confirmar leitura chama gn_alerta_leitura_confirmar com o id do alerta', r.leitura && r.leitura.fn === 'gn_alerta_leitura_confirmar' && r.leitura.args.p_alerta_id === 501, r.leitura);
  check('o crachá vai com o id e o nome de quem está logado', r.leitura && r.leitura.quem.usuarioId === 41 && r.leitura.quem.nome === 'Carol', r.leitura);
  check('depois de confirmar, o aviso sai da tela', r.sumiu, r);
  check('senha cancelada: o aviso volta para a tela, sem mensagem de erro', r.cancelada.voltou && r.cancelada.naoMarcou && r.cancelada.semAviso, r.cancelada);
  check('erro ao gravar: o aviso volta e diz que não registrou', r.erro.voltou && r.erro.avisou, r.erro);
  check('mandar para várias lojas é UMA chamada de gn_alerta_urgente_enviar', r.envio.length === 1, r.envio);
  check('…com as 3 lojas marcadas, o texto e o cargo escolhido', r.envio[0] && r.envio[0].args.p_lojas.length === 3 && r.envio[0].args.p_motivo === 'Reunião às 15h'
    && JSON.stringify(r.envio[0].args.p_cargos) === '["gerente"]', r.envio[0]);
  check('…e avisa que foi enviado', /Alerta enviado pra 3 lojas/.test(r.envioAviso || ''), r.envioAviso);
  check('envio com senha cancelada avisa que o alerta NÃO foi enviado', /não foi enviado/.test(r.envioCancelado || ''), r.envioCancelado);
  check('botão de uma loja chama a função com a loja, o texto e sem cargo (toda a loja)', r.uma && r.uma.fn === 'gn_alerta_urgente_enviar'
    && JSON.stringify(r.uma.args.p_lojas) === '["NOVA AMERICA"]' && r.uma.args.p_motivo === 'Falta troco' && r.uma.args.p_cargos === null, r.uma);
  check('corrigir o texto chama gn_alerta_urgente_motivo', r.motivo && r.motivo.args.p_id === 777 && r.motivo.args.p_motivo === 'Texto corrigido', r.motivo);
  check('encerrar direto chama gn_alerta_urgente_resolver', r.resolver && r.resolver.args.p_id === 888, r.resolver);
  check('nada mais grava direto em gn_alertas_urgentes / gn_alertas_leitura', diretos.length === 0, diretos);
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  console.log(`\n${ok} OK, ${falhou} falhou`);
  await browser.close();
  process.exit(falhou ? 1 : 0);
})();
