// ─── GN SERVICE WORKER — avisos no celular e abrir sem internet ─────────────
// COM internet a página e os scripts continuam vindo sempre do servidor, sem passar por cópia:
// é o que garante que versão nova chega sozinha. A cópia só entra quando a rede falha.
// Ver "Abrir sem internet" no CLAUDE.md antes de mexer aqui.
const SW_VERSION = 7;
const ALERTS_CACHE = 'gn-alerts-v1';

// ─── ABRIR SEM INTERNET (29/12/2026) ─────────────────────────────────────────
const OFF_APPS = ['gn-home.html', 'gn-lojas.html'];   // uma etapa por vez
const OFF_PRE = 'gn-off|', OFF_META = 'gn-off|meta', OFF_TMP = 'gn-off|recente';
const OFF_LISTA = '/gn-offline.json';                  // gerado no build por scripts/gn-versao.js
const OFF_VALE_MS = 3 * 86400000;                      // cópia não conferida há mais de 3 dias não abre
const OFF_ESPERA_MS = 8000;                            // rede muda por tanto tempo = sem rede
const offCache = m => OFF_PRE + m.app + '|' + m.id;
const offHtml = r => !!r && r.ok && /text\/html/.test(r.headers.get('content-type') || '');

async function offMeta(app) {
  try { const r = await (await caches.open(OFF_META)).match('/' + app); return r ? await r.json() : null; } catch (_) { return null; }
}
async function offGravarMeta(m) {
  await (await caches.open(OFF_META)).put('/' + m.app, new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/json' } }));
}
async function offSha(buf) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf))).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function offLimpar(fica) {
  for (const k of await caches.keys()) if (k.indexOf(OFF_PRE) === 0 && !fica(k)) await caches.delete(k);
}

// Guarda o app INTEIRO (página + scripts) da mesma versão, conferindo cada arquivo pela impressão
// digital. Só depois de tudo no lugar a cópia nova passa a valer; no meio de uma publicação, desiste
// e a anterior continua. Assim nunca abre página de uma versão com script de outra.
let offIndo = {};
function offGuardar(app) {
  if (OFF_APPS.indexOf(app) < 0) return Promise.resolve('fora');
  if (!offIndo[app]) offIndo[app] = offGuardarAgora(app).catch(() => 'falhou').then(r => { delete offIndo[app]; return r; });
  return offIndo[app];
}
async function offGuardarAgora(app) {
  const r = await fetch(OFF_LISTA + '?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return 'sem lista';
  const lista = await r.json();
  if (lista.ligado === false) { await offLimpar(() => false); return 'desligado'; }
  const alvo = lista.apps && lista.apps[app]; if (!alvo || !alvo.id || !alvo.arquivos) return 'sem lista';
  const agora = Date.now(), velha = await offMeta(app);
  if (velha && velha.id === alvo.id && await caches.has(offCache(velha))) { velha.conferido = agora; await offGravarMeta(velha); return 'igual'; }
  const nova = { app, id: alvo.id, arquivos: alvo.arquivos, guardado: agora, conferido: agora, etag: '' };
  const destino = await caches.open(offCache(nova)), tmp = await caches.open(OFF_TMP);
  const antiga = velha ? await caches.open(offCache(velha)) : null;
  const nomes = Object.keys(alvo.arquivos), certo = async (resp, nome) => {
    if (!resp || !resp.ok) return null;
    const b = await resp.arrayBuffer(); return await offSha(b) === alvo.arquivos[nome] ? b : null;
  };
  const um = async nome => {
    let b = null;
    if (nome === app) { const t = await tmp.match('/' + app); b = await certo(t, nome); if (b) nova.etag = t.headers.get('etag') || ''; }   // a página que acabou de abrir
    if (!b && antiga && velha.arquivos[nome] === alvo.arquivos[nome]) b = await certo(await antiga.match('/' + nome), nome);
    if (!b) b = await certo(await fetch('/' + nome, { cache: 'no-cache' }), nome);
    if (!b) throw new Error('arquivo de outra versão: ' + nome);
    await destino.put('/' + nome, new Response(b, { headers: { 'Content-Type': /\.html$/.test(nome) ? 'text/html; charset=utf-8' : 'application/javascript; charset=utf-8' } }));
  };
  try {
    const fila = nomes.slice();
    await Promise.all([0, 1, 2, 3].map(async () => { while (fila.length) await um(fila.shift()); }));
  } catch (e) { await caches.delete(offCache(nova)); throw e; }
  await offGravarMeta(nova); await tmp.delete('/' + app);
  await offLimpar(k => k === OFF_META || k === OFF_TMP || k === offCache(nova) || k.indexOf(OFF_PRE + app + '|') !== 0);
  return 'guardado';
}

async function offCopia(app) {
  const m = await offMeta(app); if (!m || Date.now() - m.conferido > OFF_VALE_MS) return null;
  const r = await caches.open(offCache(m)).then(c => c.match('/' + app)); return r ? { m, r } : null;
}
// A página guardada sai com a marca de que veio da cópia, e os scripts dela pedem a MESMA versão (?gnoff=).
async function offPagina(copia) {
  const m = copia.m, id = encodeURIComponent(m.app + '|' + m.id);
  let h = await copia.r.text();
  h = h.replace(/(<script\b[^>]*\bsrc=")(?:\.?\/)?([\w-]+\.js)(?:\?[^"]*)?(")/g, (t, a, nome, c) => m.arquivos[nome] ? a + nome + '?gnoff=' + id + c : t);
  h = h.replace(/<head[^>]*>/i, t => t + '<script>window.GN_SEM_REDE=' + JSON.stringify({ id: m.id, guardado: m.guardado, conferido: m.conferido }) + '</script>');
  return new Response(h, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
async function offAbrir(event, app) {
  const rede = (async () => (await event.preloadResponse) || fetch(event.request))();
  rede.catch(() => {});
  let copia = null; try { copia = await offCopia(app); } catch (_) {}
  // A página que chegou fica à mão para a próxima cópia, a não ser que já seja a mesma guardada.
  const guardaRecente = r => { if (offHtml(r) && !(copia && copia.m.etag && copia.m.etag === r.headers.get('etag'))) { const c = r.clone(); event.waitUntil(caches.open(OFF_TMP).then(t => t.put('/' + app, c)).catch(() => {})); } return r; };
  if (!copia) return guardaRecente(await rede);
  let relogio; const espera = new Promise(ok => { relogio = setTimeout(() => ok(null), OFF_ESPERA_MS); });
  let r = null; try { r = await Promise.race([rede, espera]); } catch (_) {}
  clearTimeout(relogio);
  if (r && r.status < 500) return guardaRecente(r);
  try { return await offPagina(copia); } catch (_) { return rede; }
}

// Tudo que não é Home, Lojas ou script vai direto para o servidor, sem nem acordar este arquivo.
function offRotas(event) {
  if (!event.addRoutes) return;
  const passa = OFF_APPS.map(a => ({ urlPattern: { pathname: '/' + a } })).concat({ urlPattern: { pathname: '/*.js', search: '*gnoff=*' } });
  try { return Promise.resolve(event.addRoutes({ condition: { not: { or: passa } }, source: 'network' })).catch(() => {}); } catch (_) {}
}

self.addEventListener('fetch', event => {
  const q = event.request; if (q.method !== 'GET') return;
  const u = new URL(q.url); if (u.origin !== self.location.origin) return;
  const nome = u.pathname.slice(1);
  if (q.mode === 'navigate') { if (OFF_APPS.indexOf(nome) >= 0) event.respondWith(offAbrir(event, nome)); return; }
  if (!/^[\w-]+\.js$/.test(nome)) return;
  const de = u.searchParams.get('gnoff');
  if (de) event.respondWith(caches.open(OFF_PRE + de).then(c => c.match('/' + nome)).then(r => r || fetch('/' + nome)));
});

self.addEventListener('install', event => { const r = offRotas(event); if (r) event.waitUntil(r); self.skipWaiting(); });

self.addEventListener('activate', event => {
  event.waitUntil(
    // Clear all old caches (including gn-api-v3 from previous versions)
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== ALERTS_CACHE && k.indexOf(OFF_PRE) !== 0).map(k => caches.delete(k))))
      // A página começa a ser pedida junto com o acordar deste arquivo: abrir não fica mais lento.
      // Só onde o navegador deixa separar as outras páginas (offRotas); sem isso elas seriam pedidas duas vezes.
      .then(() => self.registration.navigationPreload && self.InstallEvent && 'addRoutes' in self.InstallEvent.prototype ? self.registration.navigationPreload.enable().catch(() => {}) : null)
      .then(() => self.clients.claim())
      // Sem mandar os apps abertos recarregarem (GN_SW_UPDATED): esta troca não muda nada na tela deles.
  );
});

// ─── PUSH NOTIFICATIONS ───────────────────────────────────────────────────────
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch(e) {}
  const title = data.title || '🚨 Alerta de Estoque';
  const options = {
    body:               data.body || 'Verifique o estoque agora.',
    tag:                data.tag  || 'estoque-alerta',
    requireInteraction: true,
    vibrate:            [300, 100, 300],
    data:               data.data || {}
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/gn-lojas.html';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (new URL(c.url).pathname === new URL(url, self.location).pathname && 'focus' in c) return c.focus();
      }
      return clients.openWindow(url);
    })
  );
});

// ─── ALERTAS EM BACKGROUND (Manutenção e Faltas) ─────────────────────────────
const SB_URL_A = 'https://ncxttwvpafajnilpjbol.supabase.co';
const SB_KEY_A = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
const ALERTS_STATE = '/gn-sw-state';

self.addEventListener('periodicsync', event => {
  if (event.tag === 'gn-alerts') event.waitUntil(verificarAlertas());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'GN_CHECK_ALERTS') verificarAlertas().catch(() => {});
  if (event.data && event.data.type === 'GN_GUARDAR_APP') event.waitUntil(offGuardar(String(event.data.app || '')).then(r => { const p = event.ports && event.ports[0]; if (p) p.postMessage(r); }));
});

async function lerEstado() {
  try {
    const c = await caches.open(ALERTS_CACHE);
    const r = await c.match(ALERTS_STATE);
    return r ? await r.json() : { manut: 0, faltas: 0, entregas: 0, data: '' };
  } catch(_) { return { manut: 0, faltas: 0, entregas: 0, data: '' }; }
}

async function salvarEstado(s) {
  const c = await caches.open(ALERTS_CACHE);
  await c.put(ALERTS_STATE, new Response(JSON.stringify(s), { headers: { 'Content-Type': 'application/json' } }));
}

async function verificarAlertas() {
  const hj = new Date();
  const hoje = hj.getFullYear() + '-' + String(hj.getMonth() + 1).padStart(2, '0') + '-' + String(hj.getDate()).padStart(2, '0');
  const H = { apikey: SB_KEY_A, Authorization: 'Bearer ' + SB_KEY_A };

  try {
    const [mr, fr, er] = await Promise.all([
      fetch(`${SB_URL_A}/rest/v1/checklist_diario?data_operacao=eq.${hoje}&select=manutencao`, { headers: H }).then(r => r.json()),
      fetch(`${SB_URL_A}/rest/v1/checklist_diario?data_operacao=eq.${hoje}&select=faltas`, { headers: H }).then(r => r.json()),
      fetch(`${SB_URL_A}/rest/v1/gn_provisoes?status=eq.AGUARDANDO&select=id`, { headers: H }).then(r => r.json()),
    ]);

    let manut = 0;
    (mr || []).forEach(r => {
      if (Array.isArray(r.manutencao)) manut += r.manutencao.filter(m => m && m.status !== 'Resolvido').length;
    });

    let faltas = 0;
    (fr || []).forEach(r => { if (Array.isArray(r.faltas)) faltas += r.faltas.length; });

    const entregas = Array.isArray(er) ? er.length : 0;

    const prev = await lerEstado();
    const mesmodia = prev.data === hoje;

    const notifManut    = manut    > 0 && (manut    > (prev.manut    || 0) || !mesmodia || !prev.manutNotif);
    const notifFaltas   = faltas   > 0 && (faltas   > (prev.faltas   || 0) || !mesmodia || !prev.faltasNotif);
    const notifEntregas = entregas > 0 && (entregas > (prev.entregas || 0) || !mesmodia || !prev.entregasNotif);

    if (notifManut) {
      await self.registration.showNotification('🔧 Manutenção pendente — GN', {
        body: `${manut} item${manut !== 1 ? 's' : ''} de manutenção aberto${manut !== 1 ? 's' : ''} hoje`,
        tag: 'gn-manut', icon: '/favicon.ico', requireInteraction: true, vibrate: [300, 100, 300],
        data: { url: '/gn-manutencao.html' },
      });
    }
    if (notifFaltas) {
      await self.registration.showNotification('⚠️ Faltas registradas — GN', {
        body: `${faltas} falta${faltas !== 1 ? 's' : ''} registrada${faltas !== 1 ? 's' : ''} hoje`,
        tag: 'gn-faltas', icon: '/favicon.ico', requireInteraction: true, vibrate: [300, 100, 300],
        data: { url: '/gn-pedidos.html' },
      });
    }
    if (notifEntregas) {
      await self.registration.showNotification('🚚 Entregas pendentes — GN', {
        body: `${entregas} entrega${entregas !== 1 ? 's' : ''} aguardando confirmação`,
        tag: 'gn-entregas', icon: '/favicon.ico', requireInteraction: true, vibrate: [300, 100, 300],
        data: { url: '/gn-pedidos.html' },
      });
    }

    await salvarEstado({
      manut, faltas, entregas, data: hoje,
      manutNotif:    mesmodia ? (prev.manutNotif    || notifManut)    : notifManut,
      faltasNotif:   mesmodia ? (prev.faltasNotif   || notifFaltas)   : notifFaltas,
      entregasNotif: mesmodia ? (prev.entregasNotif || notifEntregas) : notifEntregas,
    });
  } catch(_) {}
}
