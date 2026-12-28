// Check-list › Equipe — "Já trabalhou nesta loja?" (gn-chk-antigo.js, 28/12/2026).
// Funcionário antigo excluído e cadastrado de novo virava novo no RH e perdia admissão e férias. Cobra:
//  - a comparação de nomes (só pergunta quando é parecido de verdade);
//  - "É a mesma pessoa": admissão, férias, folga e revezamento voltam; o que a loja já escreveu fica; nada vai pro RH;
//    a marca de excluído sai desta semana e das futuras; passado e colegas não mudam;
//  - "Não, é cadastro novo": segue como sempre, com a admissão no RH, e não pergunta de novo;
//  - sem nome parecido, sem internet, sem o arquivo e na Maglia: nenhuma pergunta e o cadastro segue;
//  - nome completado no mesmo dia: pergunta e tira do RH a admissão aberta com o nome curto.
// Contraprova: ARQ_CHK=<gn-checklist.html antigo, dentro de public/> falha.
const C = require('../_env');
const { chromium } = require('playwright');
const CHK = process.env.ARQ_CHK || C.pub('gn-checklist.html');
const SB_LIB = require('fs').readFileSync(C.fix('supabase.min.js'), 'utf8');
const A = require(C.pub('gn-chk-antigo.js'));
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n + (c || x === undefined ? '' : ' → ' + JSON.stringify(x).slice(0, 500))); c ? ok++ : falhou++; };
const P = 'PRESENTE', F = 'FOLGA', HOJE = '2026-12-02', SEM = 47;   // quarta da semana de 30/11
const SAIU = Date.parse('2026-12-01T20:55:00Z');
const p = (id, nome, x) => ({ id, nome, tipo: 'CLT / MENSALISTA', setor: 'Salão', dias: [P, P, P, P, P, F, F], inicio_contrato: '2025-01-10', ...x });
const vaga = (id, x) => ({ id, nome: '', tipo: 'CLT / MENSALISTA', setor: '', dias: Array(7).fill(P), ...x });
const ANTIGO = p(1, 'JOSÉ MARCOS PEREIRA LIMA', { setor: 'Estoque', sexo: 'M', turno: 'DIA', inicio_contrato: '2025-07-10', ferias_ini: '2026-07-13', ferias_fim: '2026-08-11', dias: [P, P, P, P, F, F, P] });
const marca = { _removidoEm: SAIU, _removidoNome: ANTIGO.nome, _removidoMotivo: 'ERRO_CADASTRO' };
const equipe = (s1) => [p(0, 'Ana Completa Souza'), s1, p(2, 'Caio Exemplo Dias'), vaga(3), vaga(4)];
const nuvem = () => JSON.parse(JSON.stringify({
  [SEM - 1]: { funcs: equipe(ANTIGO), brutos: [1, 2, 3, 4, 5, 6, 7] },
  [SEM]: { funcs: equipe(vaga(1, marca)), brutos: [0, 0, 0, 0, 0, 0, 0] },
  [SEM + 1]: { funcs: equipe(vaga(1, marca)), brutos: [0, 0, 0, 0, 0, 0, 0] },
}));

(async () => {
  // ── a comparação
  const par = A.parecido;
  check('nome curto dentro do completo', par('JOÃO LUCAS- ESTOQUISTA', 'JOÃO LUCAS BENEDITO SOARES') === 2);
  check('uma letra trocada (Emanoel × Emanuel) e "da/de" não atrapalham', par('Emanoel Messias Silva', 'EMANUEL MESSIAS DA SILVA') === 2);
  check('mesmo primeiro nome e sobrenome diferente: não é', par('João Lucas Souza', 'João Lucas Benedito Soares') === 0 && par('Maria Clara', 'Maria Eduarda') === 0);
  check('nome curto não casa por uma letra (Ana × Ane)', par('Ana Lima', 'Ane Lima') === 0);
  const ad = nuvem(), wd = f => ({ funcs: equipe(p(1, f)) });
  check('só o primeiro nome: pergunta se a exclusão é recente', A.procurar(ad, SEM, { funcs: [...equipe(vaga(1, marca)).slice(0, 3), p(3, 'José')] }, 3, 'José', SAIU + 864e5).length === 1);
  check('…e não pergunta se faz mais de 60 dias', A.procurar(ad, SEM, { funcs: [...equipe(vaga(1, marca)).slice(0, 3), p(3, 'José')] }, 3, 'José', SAIU + 61 * 864e5).length === 0);
  check('quem está na escala não aparece como antigo', A.procurar(ad, SEM, wd('Ana Completa'), 1, 'Ana Completa', SAIU).length === 0);
  ad[SEM - 1].funcs[1].arquivado = true;
  check('contrato encerrado: voltar é admissão nova, não pergunta', A.procurar(ad, SEM, wd('José Marcos'), 1, 'José Marcos', SAIU).length === 0);

  const browser = await chromium.launch(C.CHROMIUM ? { executablePath: C.CHROMIUM } : {});
  const erros = [];
  async function abrir({ loja = 'Boulevard', antes } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo' });
    await C.fixarRelogio(ctx, HOJE + 'T10:00:00-03:00');
    await ctx.addInitScript(() => { try { localStorage.setItem('gn_chk_page_ver', '9999'); localStorage.setItem('gn_aviso_guia_v1', '1'); localStorage.setItem('gn_ck_folha', 'novo'); } catch (e) {} });
    await ctx.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: SB_LIB }));
    const b = { ctx, linha: { loja: 'X', rev: 1, all_data: nuvem() }, adm: [], patchAdm: [], audit: [], cai: false };
    if (antes) antes(b);
    await ctx.route('**/rest/v1/**', async r => {
      const q = r.request(), u = q.url(), json = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (/\/gn_comissoes\?/.test(u)) {
        if (b.cai) return r.abort();
        if (q.method() === 'GET') return json([b.linha]);
        const rev = (u.match(/rev=eq\.(\d+)/) || [])[1];
        if (rev && +rev !== b.linha.rev) return json([]);
        const c = q.postDataJSON(); if (c && c.all_data) { b.linha.all_data = c.all_data; b.linha.rev++; }
        return json([{ rev: b.linha.rev }]);
      }
      if (/\/gn_admissoes/.test(u)) {
        if (q.method() === 'POST') { const c = q.postDataJSON(); b.adm.push(...[].concat(c)); return json([]); }
        if (q.method() === 'PATCH') { b.patchAdm.push({ u: decodeURIComponent(u), c: q.postDataJSON() }); return json([]); }
        return json(b.adm);
      }
      if (/\/gn_chk_auditoria/.test(u) && q.method() === 'POST') b.audit.push(...[].concat(q.postDataJSON()));
      if (/pgrst\.object/.test(String(q.headers()['accept'] || ''))) return r.fulfill({ status: 200, contentType: 'application/vnd.pgrst.object+json', body: 'null' });
      return json([]);
    });
    const pg = b.pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(String(e)));
    await pg.goto('file://' + CHK);
    await C.esperarApp(pg, ['state'], ['initAppWithLoja', 'updComissoesNome', 'addComissoesFunc']);
    await pg.evaluate(async (loja) => {
      try { hideLogin(); } catch (e) {}
      LOJA = loja;
      usuarioLogado = { id: 1, nome: 'Gerente Teste', cargo: 'gerente', loja: loja.toUpperCase(), permissoes: {} };
      _atualizarPendenciasEssenciais = async () => {};   // telas de trava não são o assunto
      state.data = hojeLocal();
      await loadComissoesData(); await _carregarAdmissoesLoja();
    }, loja);
    b.novo = nome => pg.evaluate(nome => {   // o mesmo caminho do "+ Adicionar" e do sair do campo nome
      addComissoesFunc(); const i = Number(Object.keys(comissoesExpanded).filter(k => comissoesExpanded[k]).pop());
      updComissoesNome(i, nome); return i;
    }, nome);
    b.janela = (ms = 4000) => pg.waitForSelector('#gn-antigo', { timeout: ms }).then(() => true, () => false);
    b.funcs = k => (b.linha.all_data[k] || { funcs: [] }).funcs;
    b.gravou = fn => (async () => { for (let i = 0; i < 60; i++) { if (fn()) return true; await pg.waitForTimeout(150); } return false; })();
    return b;
  }

  // ── é a mesma pessoa
  let b = await abrir();
  const passado = JSON.stringify(b.funcs(SEM - 1));
  await b.novo('José Marcos- estoquista');
  check('cadastrar nome parecido com o de quem saiu abre a pergunta', await b.janela());
  const txt = await b.pg.locator('#gn-antigo').innerText().catch(() => '');
  check('mostra quem é, a admissão, até quando esteve e por que saiu', /JOSÉ MARCOS PEREIRA LIMA/.test(txt) && /10\/07\/2025/.test(txt) && /29\/11\/2026/.test(txt) && /01\/12\/2026.*Erro de cadastro/.test(txt), txt);
  check('enquanto não responde, nada foi pro RH', b.adm.length === 0, b.adm);
  const cabe = await b.pg.evaluate(() => { const e = document.querySelector('#gn-antigo > div').getBoundingClientRect(); return e.left >= 0 && e.right <= innerWidth && e.top >= 0 && e.bottom <= innerHeight; }).catch(() => false);
  check('cabe na tela de 360 px', cabe);
  if (process.env.FOTO) await b.pg.screenshot({ path: process.env.FOTO });
  await b.pg.locator('#gn-antigo [data-mesma="0"]').tap({ timeout: 3000 }).catch(() => {});
  const volta = () => b.funcs(SEM).filter(f => f.nome === ANTIGO.nome);
  check('volta com o nome completo', await b.gravou(() => volta().length === 1 && !b.funcs(SEM + 1)[1]._removidoNome), b.funcs(SEM).map(f => f.nome));
  const f = volta()[0] || {};
  check('admissão, férias, sexo, setor e folga de antes', f.inicio_contrato === '2025-07-10' && f.ferias_ini === '2026-07-13' && f.ferias_fim === '2026-08-11' && f.sexo === 'M' && f.setor === 'Estoque' && JSON.stringify(f.dias) === JSON.stringify([P, P, P, P, F, F, P]), f);
  check('não fica com a data de cadastro de hoje', !f.cadastro_em, f.cadastro_em);
  check('o nome digitado fica registrado como nome anterior', (f._nomesAnteriores || []).includes('José Marcos- estoquista'), f._nomesAnteriores);
  check('a marca de excluído sai desta semana e da futura', [SEM, SEM + 1].every(k => b.funcs(k).every(x => !x._removidoNome && !x._removidoEm)));
  check('na semana seguinte a pessoa entra sozinha, uma vez só', await b.pg.evaluate(async s => {
    const all = await fetchComissoesAllData(comissoesLojaKey()); return getComissoesWD(all, s).funcs.filter(x => /JOS/.test(x.nome)).length; }, SEM + 1) === 1);
  check('a semana passada não muda', JSON.stringify(b.funcs(SEM - 1)) === passado);
  check('os colegas não mudam', [0, 2].every(i => b.funcs(SEM)[i].nome === equipe(vaga(1))[i].nome && b.funcs(SEM)[i].inicio_contrato === '2025-01-10'));
  check('nenhuma admissão nova no RH', b.adm.length === 0, b.adm);
  check('fica na auditoria', b.audit.some(a => a.acao === 'CADASTRO_DEVOLVIDO'), b.audit);
  await b.ctx.close();

  // ── cadastro novo
  b = await abrir();
  const iv = await b.novo('José Marcos- estoquista');
  await b.janela();
  await b.pg.evaluate(() => { const e = document.querySelector('#gn-antigo [data-novo]'); if (e) e.click(); });
  check('"Não": a admissão vai pro RH como sempre', await b.gravou(() => b.adm.some(a => a.nome === 'José Marcos- estoquista')), b.adm);
  check('"Não": o cadastro fica com o nome digitado e a data de hoje', await b.gravou(() => b.funcs(SEM).some(x => x.nome === 'José Marcos- estoquista' && x.cadastro_em === HOJE)), b.funcs(SEM));
  check('"Não": a marca de quem saiu continua', b.funcs(SEM + 1)[1]._removidoNome === ANTIGO.nome);
  check('quem foi excluído não volta sozinho quando a vaga dele é reaproveitada', await b.pg.evaluate(async s => {
    const all = await fetchComissoesAllData(comissoesLojaKey()); return !getComissoesWD(all, s).funcs.some(x => /PEREIRA LIMA/.test(x.nome)); }, SEM), b.funcs(SEM).map(f => f.nome).filter(Boolean));
  await b.pg.evaluate(i => updComissoesNome(i, 'José Marcos- estoquista'), iv);
  check('não pergunta de novo pelo mesmo nome', !(await b.janela(700)));
  await b.novo('Pedro Novato Alves');
  check('nome sem parecido: nenhuma pergunta, admissão no RH', await b.gravou(() => b.adm.some(a => a.nome === 'Pedro Novato Alves')) && !(await b.janela(300)));
  await b.ctx.close();

  // ── vaga de quem saiu usada por outra pessoa: quem foi excluído não pode voltar pela fusão da semana
  b = await abrir();
  await b.novo('Pedro Novato Alves');
  const nomes = () => b.pg.evaluate(async s => { const all = await fetchComissoesAllData(comissoesLojaKey()); return getComissoesWD(all, s).funcs.map(x => x.nome).filter(Boolean); }, SEM);
  await b.gravou(() => b.funcs(SEM).some(x => x.nome === 'Pedro Novato Alves'));
  const nn = await nomes();
  check('outra pessoa na vaga: o excluído não volta sozinho', nn.length === 3 && !nn.includes(ANTIGO.nome), nn);
  await b.ctx.close();

  // ── o que a loja já escreveu fica; voltar do celular = cadastro novo
  b = await abrir();
  const it = await b.novo('José Marcos');
  await b.janela();
  await b.pg.evaluate(i => { comissoesWD.funcs[i] = { ...comissoesWD.funcs[i], setor: 'Copa / Bar' }; comissoesOpsQueue.push(w => { w = { ...w }; w.funcs = [...w.funcs]; w.funcs[i] = { ...w.funcs[i], setor: 'Copa / Bar' }; return w; });
    const e = document.querySelector('#gn-antigo [data-mesma]'); if (e) e.click(); }, it);
  check('setor escolhido agora vale mais que o antigo', await b.gravou(() => b.funcs(SEM).some(x => x.nome === ANTIGO.nome && x.setor === 'Copa / Bar' && x.inicio_contrato === '2025-07-10')), b.funcs(SEM));
  await b.ctx.close();
  b = await abrir();
  await b.novo('José Marcos'); await b.janela();
  await b.pg.waitForTimeout(300); await b.pg.evaluate(() => history.back());
  check('voltar do celular fecha a pergunta e segue como cadastro novo', await b.gravou(() => b.adm.length === 1) && !(await b.pg.$('#gn-antigo')), b.adm);
  await b.ctx.close();

  // ── nome completado no mesmo dia, com a admissão já aberta no RH
  b = await abrir({ antes: x => { x.linha.all_data[SEM].funcs[3] = p(3, 'Marcos', { cadastro_em: HOJE, inicio_contrato: '' }); x.adm.push({ id: 9, loja: 'BOULEVARD', nome: 'Marcos', nome_norm: 'marcos', cadastro_em: HOJE }); } });
  await b.pg.evaluate(() => updComissoesNome(3, 'José Marcos'));
  check('completou o nome no dia do cadastro: pergunta', await b.janela());
  await b.pg.evaluate(() => { const e = document.querySelector('#gn-antigo [data-mesma]'); if (e) e.click(); });
  check('a admissão aberta com o nome curto sai da lista do RH, sem ser apagada', await b.gravou(() => b.patchAdm.some(x => /nome_norm=eq\.marcos/.test(x.u) && x.c.descartado_em)), b.patchAdm);
  await b.ctx.close();

  // ── nada disso pode atrapalhar o cadastro
  b = await abrir();
  b.cai = true; await b.novo('José Marcos');
  check('sem internet: não pergunta e a admissão segue', await b.gravou(() => b.adm.length === 1) && !(await b.pg.$('#gn-antigo')));
  await b.ctx.close();
  b = await abrir();
  await b.pg.evaluate(() => { window.gnChkAntigo = null; }); await b.novo('José Marcos');
  check('sem o arquivo: cadastra como antes', await b.gravou(() => b.adm.length === 1));
  await b.ctx.close();
  b = await abrir({ loja: 'Maglia' });
  await b.novo('José Marcos');
  check('Maglia: nada muda', await b.gravou(() => b.adm.length === 1) && !(await b.janela(300)));
  await b.ctx.close();

  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await browser.close();
  console.log(`\n${ok} OK, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: ' + e.stack); process.exit(1); });
