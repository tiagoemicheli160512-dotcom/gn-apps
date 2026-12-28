// Vídeo no alerta urgente (gn-alerta-video.js), pedido do dono em 25/12/2026.
// Protege: alerta SEM vídeo igual ao de antes; "Li e entendi" só com 90% assistido (pular não conta);
// vídeo que não abre NUNCA prende a loja; vídeo que não subiu não manda alerta pela metade.
// O navegador de teste não toca H.264: a reprodução usa um .webm no mesmo endereço; o envio usa o .mp4.
const C = require('../_env');
const fs = require('fs');
const { chromium } = require('playwright');
let ok = 0, falhou = 0;
const check = (n, c, x) => { console.log((c ? 'OK: ' : 'FALHOU: ') + n); c ? ok++ : falhou++; if (!c && x !== undefined) console.log('      ' + JSON.stringify(x).slice(0, 600)); };
const V = i => `alertas/0000000${i}-acad-475f-9de9-feb75456fbc5.mp4`;
const MP4 = fs.readFileSync(C.fix('alerta_video.mp4')), WEBM = fs.readFileSync(C.fix('alerta_video.webm'));
const js = (r, b, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });

(async () => {
  const b = await chromium.launch({ executablePath: C.CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  let modo = 'ok', subiu = [];
  await ctx.route('**/rest/v1/**', r => js(r, []));
  await ctx.route('**/storage/v1/object/public/gn-videos/**', r => modo === 'fora' ? r.abort() : modo === 'preso' ? null : r.fulfill({ status: 200, contentType: 'video/webm', headers: { 'Accept-Ranges': 'bytes' }, body: WEBM }));
  await ctx.route('**/storage/v1/object/gn-videos/**', r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 200 }); subiu.push({ u: q.url(), t: q.headers()['content-type'], n: (q.postDataBuffer() || '').length }); return modo === 'nao-sobe' ? js(r, {}, 500) : modo === 'cai' ? r.abort() : modo === 'demora' ? null : js(r, {}); });
  const p = await ctx.newPage(), erros = []; p.on('pageerror', e => erros.push(String(e)));
  await p.goto('file://' + (process.env.ARQ_HOME || C.pub('gn-home.html')));
  await p.waitForFunction(() => { try { return typeof _mostrarAlertaUrgenteOverlay === 'function' && typeof abrirModalAlertaLojas === 'function' && !!window.gnAlertaVideo; } catch (e) { return false; } }, null, { timeout: 25000 });
  await p.evaluate(() => {
    session = { id: 41, nome: 'Carol', loja: 'BANGU', cargo: 'gerente', permissoes: {} }; window.__rpc = []; window.__avisos = []; window.__ok = true;
    window.gnRpcCracha = async (fn, a) => { __rpc.push([fn, JSON.parse(JSON.stringify(a))]); return fn === 'gn_alerta_video_novo' ? (window.__senha === false ? { ok: false, cancelado: true } : { ok: true, data: 'alertas/911f26e3-acad-475f-9de9-feb75456fbc5.mp4' }) : { ok: true, data: 1 }; };
    window.alert = m => __avisos.push(m); window.confirm = m => { __avisos.push(m); return true; };
  });
  const mostra = l => p.evaluate(l => { _alertasUrgentesAtivos = l; _esconderAlertaUrgenteOverlay(); _mostrarAlertaUrgenteOverlay(); }, l);
  const al = (id, video, motivo) => ({ id, loja: 'BANGU', motivo: motivo || 'Veja', criado_por: 'Tiago', cargos: ['gerente'], video });
  const tela = () => p.evaluate(() => { const o = document.getElementById('alerta-urgente-overlay'); return o ? { t: o.innerText, preso: o.querySelectorAll('.btn-item[aria-disabled]').length, livre: o.querySelectorAll('.btn-item[onclick]').length, v: o.querySelectorAll('video').length } : null; });
  const espera = (f, ms) => p.waitForFunction(f, null, { timeout: ms || 9000 }).then(() => true, () => false);
  const LIVRE = () => !!document.querySelector('#alerta-urgente-overlay .btn-item[onclick]');

  // ── quem recebe
  await mostra([al(1, null)]); let t = await tela();
  check('alerta sem vídeo: igual ao de sempre, botão liberado', t.v === 0 && t.livre === 1 && !/vídeo/i.test(t.t), t);
  await mostra([al(2, 'https://fora.com/x.mp4'), al(3, '"><img src=x>')]); t = await tela();
  check('endereço que não é do armazenamento é ignorado', t.v === 0 && t.livre === 2, t);
  await mostra([al(4, V(4))]); t = await tela();
  check('com vídeo: aparece no aviso e o botão começa preso', t.v === 1 && t.preso === 1 && t.livre === 0 && /Assista ao vídeo/.test(t.t), t);
  await p.evaluate(() => _confirmarLeituraAlerta('4'));
  check('preso não confirma nem chamando direto', await p.evaluate(() => __rpc.length === 0 && _alertasUrgentesAtivos.length === 1));
  await p.evaluate(async () => { const v = document.querySelector('video[data-av]'); v.muted = true; await v.play(); await new Promise(z => setTimeout(z, 500)); v.currentTime = 2.7; });
  await espera(() => document.querySelector('video[data-av]').ended); await p.waitForTimeout(200); t = await tela();
  check('pular pro fim não libera, e a tela diz quanto falta', t.preso === 1 && /Faltou assistir/.test(t.t), t);
  await p.evaluate(() => { const v = document.querySelector('video[data-av]'); v.dataset.meu = '1'; v.currentTime = 0; return v.play(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { _alertasUrgentesAtivos = _alertasUrgentesAtivos.concat([{ id: 5, loja: 'BANGU', motivo: 'Outro', cargos: null }]); _mostrarAlertaUrgenteOverlay(); });
  const seg = await p.evaluate(() => { const v = document.querySelector('video[data-av]'); return { mesmo: v.dataset.meu, t: v.currentTime, p: v.paused, n: document.querySelectorAll('video[data-av]').length }; });
  check('chegou outro alerta no meio: o vídeo segue de onde estava', seg.mesmo === '1' && seg.t > 0.2 && !seg.p && seg.n === 1, seg);
  check('assistiu: o botão libera sozinho', await espera(() => document.querySelectorAll('#alerta-urgente-overlay .btn-item[onclick]').length === 2) && /Vídeo assistido/.test((await tela()).t));
  await p.locator('#alerta-urgente-overlay .btn-item').first().tap();
  check('…e o toque confirma a leitura', await espera(() => __rpc.some(x => x[0] === 'gn_alerta_leitura_confirmar' && x[1].p_alerta_id === 4)));
  modo = 'fora'; await mostra([al(6, V(6))]);
  check('vídeo que não abre: libera e explica', await espera(LIVRE) && /não carregou/.test((await tela()).t));
  modo = 'preso'; await p.evaluate(() => { gnAlertaVideo.REGRA.parado = 700; }); await mostra([al(7, V(7))]);
  await p.waitForTimeout(900); check('sem apertar o play, continua preso', (await tela()).preso === 1);
  await p.evaluate(() => { document.querySelector('video[data-av]').play().catch(() => {}); });
  check('internet parada depois do play: libera', await espera(LIVRE, 4000), await tela());
  modo = 'ok'; await p.evaluate(() => { gnAlertaVideo.REGRA.parado = 20000; });
  await mostra([al(8, V(8), 'Texto grande '.repeat(20))]);
  for (const w of [320, 360, 412]) { await p.setViewportSize({ width: w, height: 740 });
    const m = await p.evaluate(() => { const v = document.querySelector('video[data-av]').getBoundingClientRect(), b = document.querySelector('.alerta-urgente-banner').getBoundingClientRect(); return { v: [v.left, v.right], b: [b.left, b.right] }; });
    check(w + ' px: o vídeo cabe no aviso', m.v[0] >= m.b[0] && m.v[1] <= m.b[1] && m.b[1] <= w, m); }
  await p.setViewportSize({ width: 360, height: 740 });
  if (process.env.FOTO) { await p.waitForTimeout(400); await p.screenshot({ path: process.env.FOTO + '_recebe.png' }); }
  await p.evaluate(() => { _alertasUrgentesAtivos = []; _esconderAlertaUrgenteOverlay(); });

  // ── quem manda
  const F = (name, buffer) => ({ name, mimeType: 'video/mp4', buffer });
  const escolhe = f => p.setInputFiles('#_alerta-video-arq', f);
  const abre = async () => { subiu = []; await p.evaluate(() => { session = { id: 1, nome: 'Tiago', loja: 'GERAL', cargo: 'mestre', permissoes: { master: true } }; __rpc = []; __avisos = []; document.getElementById('_alerta-lojas-modal')?.remove(); abrirModalAlertaLojas(); document.getElementById('_alerta-loja-motivo').value = 'Assistam'; }); };
  const manda = () => p.evaluate(() => _confirmarEnvioAlertaLojas());
  const envios = () => p.evaluate(() => __rpc.filter(x => x[0] === 'gn_alerta_urgente_enviar').map(x => x[1]));
  await abre(); await manda();
  check('sem vídeo: envio igual ao de antes, sem p_video e sem subir nada', (await envios()).length === 1 && !('p_video' in (await envios())[0]) && subiu.length === 0, await envios());
  await abre();
  const ruim = async f => { await escolhe(f); await p.waitForSelector('#_alerta-video-caixa [role=alert]'); const x = await p.locator('#_alerta-video-caixa [role=alert]').innerText(); await p.evaluate(() => document.querySelector('#_alerta-video-caixa [role=alert]').remove()); return x; };
  check('arquivo que não é MP4 é recusado', /não é um vídeo MP4/.test(await ruim(F('x.mp4', Buffer.from('nada disso aqui serve')))));
  const hevc = Buffer.from(MP4.toString('latin1').replace(/avc1/g, 'hvc1'), 'latin1');
  check('formato que não abre em todo celular (H.265) é recusado', /não abre em todo celular/.test(await ruim(F('x.mp4', hevc))));
  check('acima de 30 MB é recusado e ensina a diminuir', /limite é 30 MB.*WhatsApp/.test(await ruim(F('g.mp4', Buffer.concat([MP4, Buffer.alloc(31 * 1048576)])))));
  await escolhe(F('certo.mp4', MP4)); await p.waitForSelector('#_alerta-video-tirar');
  if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + '_manda.png' });
  await p.tap('#_alerta-video-tirar'); check('dá pra tirar o vídeo', await p.locator('#_alerta-video-btn').count() === 1 && !(await p.evaluate(() => gnAlertaVideo.escolhido())));
  await escolhe(F('certo.mp4', MP4)); await p.waitForSelector('#_alerta-video-tirar');
  for (const [m, txt] of [['nao-sobe', /não subiu/], ['cai', /internet caiu/]]) {
    modo = m; await p.evaluate(() => { __avisos = []; }); await manda();
    const s = await p.evaluate(() => ({ a: __avisos.join('|'), motivo: (document.getElementById('_alerta-loja-motivo') || {}).value, btn: !document.getElementById('_alerta-lojas-enviar').disabled, v: gnAlertaVideo.escolhido() }));
    check(`vídeo não subiu (${m}): nenhum alerta sai, texto e vídeo ficam`, (await envios()).length === 0 && txt.test(s.a) && /NÃO foi enviado/.test(s.a) && s.motivo === 'Assistam' && s.btn && s.v, s);
  }
  await p.evaluate(() => { window.__senha = false; __avisos = []; }); await manda();
  check('senha cancelada: nada sobe e nada é enviado', (await envios()).length === 0 && /Senha não confirmada/.test(await p.evaluate(() => __avisos.join())));
  await p.evaluate(() => { window.__senha = true; }); modo = 'demora'; subiu = [];
  await p.evaluate(() => { window.__fim = false; _confirmarEnvioAlertaLojas().then(() => { __fim = true; }); });
  await espera(() => document.getElementById('_alerta-lojas-enviar').disabled && /Enviando o vídeo/.test(document.getElementById('_alerta-lojas-enviar').textContent));
  await p.evaluate(() => document.getElementById('_alerta-lojas-modal').remove());
  check('fechar a tela no meio do envio desiste: nenhum alerta sai', await espera(() => window.__fim) && (await envios()).length === 0);
  modo = 'ok'; await abre(); await escolhe(F('certo.mp4', MP4)); await p.waitForSelector('#_alerta-video-tirar'); await manda();
  const e = await envios();
  check('com vídeo: sobe uma vez, inteiro, como MP4', subiu.length === 1 && subiu[0].n === MP4.length && subiu[0].t === 'video/mp4' && /gn-videos\/alertas\/911f26e3/.test(subiu[0].u), subiu);
  check('…e o alerta sai com o nome dele, uma chamada só', e.length === 1 && e[0].p_video === 'alertas/911f26e3-acad-475f-9de9-feb75456fbc5.mp4' && e[0].p_motivo === 'Assistam', e);
  check('a pergunta antes de enviar fala do vídeo', /assistir ao vídeo/.test(await p.evaluate(() => __avisos.join())));
  const card = await p.evaluate(v => { _dashAlertasUrgentes = [{ id: 1, loja: 'BANGU', criado_em: new Date().toISOString(), motivo: 'a', video: v }, { id: 2, loja: 'BANGU', criado_em: new Date().toISOString(), motivo: 'b' }]; return (_buildAlertasUrgentesCard().match(/com vídeo/g) || []).length; }, V(1));
  check('no Painel, o alerta com vídeo tem o link pra ver', card === 1, card);
  await abre(); check('reabrir a tela não traz o vídeo do alerta anterior', !(await p.evaluate(() => gnAlertaVideo.escolhido())));
  check('nenhum erro de JavaScript', erros.length === 0, erros);
  await b.close(); console.log(`\n${ok} ok, ${falhou} falhou`); process.exit(falhou ? 1 : 0);
})().catch(e => { console.log('FALHOU: a suíte rodou até o fim', e); console.log(`\n${ok} ok, ${falhou + 1} falhou`); process.exit(1); });
