// Manda ao celular um lote de avisos montado pelo banco (lembrete do Check-list aberto, 23/12/2026).
// Recebe SÓ o número do lote, sorteado e válido por 15 minutos: texto e aparelhos vêm do banco.
// {"acao":"chave"} só garante que a chave de envio existe e devolve a parte pública.
//
// A chave é criada aqui, uma única vez, e guardada em gn_push_chave (fechada). A parte privada não
// sai desta função: não vai para resposta, registro nem código. Publicar com verify_jwt desligado: quem chama é o
// pg_net do banco, e sem um lote válido não há o que mandar.
// Teste: tests/e2e/e2e_lembrete_chk_inscricao.js.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "jsr:@supabase/supabase-js@2";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Celular desligado: depois de 30 min a pessoa pode já ter ido embora, e o serviço de push descarta.
const VALE_S = 30 * 60;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

async function chave(sb) {
  const ler = async () => {
    const { data, error } = await sb.from("gn_push_chave").select("publica, privada").maybeSingle();
    if (error) throw new Error("ler chave: " + error.code);
    return data;
  };
  const atual = await ler();
  if (atual) return atual;
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const bruta = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const publica = btoa(String.fromCharCode(...bruta)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const { d: privada } = await crypto.subtle.exportKey("jwk", par.privateKey);
  // Duas chamadas juntas: vale a primeira que gravou.
  const { error } = await sb.from("gn_push_chave").insert({ id: 1, publica, privada });
  if (error && error.code !== "23505") throw new Error("gravar chave: " + error.code);
  return await ler();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "metodo" }, 405);
  let corpo = null;
  try { corpo = await req.json(); } catch (_e) { /* corpo inválido cai no 400 abaixo */ }
  const lote = corpo && corpo.lote, soChave = !!corpo && corpo.acao === "chave";
  if (!soChave && (typeof lote !== "string" || !UUID.test(lote))) return json({ error: "lote" }, 400);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
    const k = await chave(sb);   // sem chave, para ANTES de pegar o lote: ele fica para a 2ª tentativa
    if (soChave) return json({ publica: k.publica });
    const pego = await sb.rpc("gn_push_lote_pegar", { p_lote: lote });
    if (pego.error) throw new Error("pegar: " + pego.error.code);
    const linhas = pego.data || [];
    if (!linhas.length) return json({ enviados: 0, total: 0 });
    const itens = await Promise.all(linhas.map(async (l) => {
      try {
        const p = webpush.generateRequestDetails(l.subscription,
          JSON.stringify({ title: l.titulo, body: l.corpo, tag: l.tag, data: { url: l.url } }),
          { TTL: VALE_S, urgency: "high", vapidDetails: { subject: "https://gn-apps.vercel.app", publicKey: k.publica, privateKey: k.privada } });
        const r = await fetch(p.endpoint, { method: p.method, headers: p.headers, body: p.body, signal: AbortSignal.timeout(10000) });
        await r.body?.cancel();
        return { id: l.id, codigo: r.status };
      } catch (_e) { return { id: l.id, codigo: 0 }; }
    }));
    const res = await sb.rpc("gn_push_lote_resultado", { p_lote: lote, p_itens: itens });
    if (res.error) throw new Error("resultado: " + res.error.code);
    return json({ enviados: itens.filter((i) => i.codigo >= 200 && i.codigo < 300).length, total: itens.length });
  } catch (e) {
    console.error("gn-push-lote", e && e.message);
    return json({ error: "envio" }, 500);
  }
});
