// Manda um lote de avisos no celular montado pelo banco (lembrete das 23h do Check-list,
// 23/12/2026, migração 20261223200000). Recebe SÓ o número do lote: o texto e os aparelhos vêm do
// banco (gn_push_lote_pegar), que entrega cada linha uma vez e só por 15 minutos. Quem não tem o
// número sorteado não consegue mandar nem ver nada por aqui. O gn-push.js (avisos gerais) não muda.
const webpush = require('web-push');

const VAPID_PUBLIC = 'BJTEqdQLTZ1ix8DeXWwytbo1OjNfPc5Kt6RYgHq50dWq3T7514Pv3kb14Gce0MgcOx3ySRtddqtCC41TZyAsBVQ';
const SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
const SB_KEY = process.env.SB_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Celular desligado à noite: depois de 2h o aviso perde o sentido e o serviço de push descarta.
const VALE_S = 2 * 3600;

async function rpc(fn, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${fn}: HTTP ${r.status}`);
  return r.json();
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const lote = body && body.lote;
  if (typeof lote !== 'string' || !UUID.test(lote)) return res.status(400).json({ error: 'lote' });
  // Sem a chave de envio, para ANTES de pegar o lote: ele continua pendente para a segunda tentativa.
  if (!process.env.VAPID_PRIVATE_KEY) return res.status(500).json({ error: 'VAPID_PRIVATE_KEY not configured' });
  try {
    webpush.setVapidDetails('mailto:gn-apps@noreply.com', VAPID_PUBLIC, process.env.VAPID_PRIVATE_KEY);
    const linhas = await rpc('gn_push_lote_pegar', { p_lote: lote });
    if (!Array.isArray(linhas) || !linhas.length) return res.status(200).json({ enviados: 0, total: 0 });
    const itens = await Promise.all(linhas.map(async l => {
      try {
        const r = await webpush.sendNotification(l.subscription,
          JSON.stringify({ title: l.titulo, body: l.corpo, tag: l.tag, data: { url: l.url } }),
          { TTL: VALE_S, urgency: 'high', timeout: 10000 });
        return { id: l.id, codigo: (r && r.statusCode) || 201 };
      } catch (e) { return { id: l.id, codigo: (e && e.statusCode) || 0 }; }
    }));
    await rpc('gn_push_lote_resultado', { p_lote: lote, p_itens: itens });
    return res.status(200).json({ enviados: itens.filter(i => i.codigo >= 200 && i.codigo < 300).length, total: itens.length });
  } catch (e) {
    console.error('gn-push-lote', e && e.message);
    return res.status(500).json({ error: 'envio' });
  }
};
