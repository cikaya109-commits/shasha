// Serverfunktion «veriff» (Etappe 5.5): Ausweis + Selfie.
// 1) App (angemeldet) → { action: 'start' } → neue Veriff-Sitzung, Antwort { url } zum Öffnen.
// 2) Veriff → Meldungen (Ereignis «started/submitted» und Entscheid). Nur gültig mit Unterschrift
//    X-HMAC-SIGNATURE (HMAC-SHA256 über den Inhalt mit VERIFF_SHARED_SECRET) und passendem X-AUTH-CLIENT.
// Gespeichert wird nur der Stand + Abgleich Geburtsdatum/Geschlecht – nie Name, Ausweisnummer oder Bilder.
// Inhalte der Meldungen werden nie ins Protokoll geschrieben.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { parseWebhook, pickKey, sameText, sessionRequest, validSignature, VERIFF_API } from './logic.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const apiKey = Deno.env.get('VERIFF_API_KEY');
const secret = Deno.env.get('VERIFF_SHARED_SECRET');

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const KNOWN = ['not_available', 'profile_incomplete', 'already_verified', 'too_many_attempts', 'rate_limited', 'verify_paused'];

async function createSession(userId: string, withCallback: boolean): Promise<Response> {
  return fetch(VERIFF_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-AUTH-CLIENT': apiKey! },
    body: JSON.stringify(sessionRequest(userId, withCallback)),
    signal: AbortSignal.timeout(15_000),
  });
}

async function start(authHeader: string | null): Promise<Response> {
  const jwt = authHeader?.replace(/^Bearer\s+/i, '') ?? '';
  const { data } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
  const user = data.user;
  if (!user) return json({ error: 'forbidden' }, 403);
  if (!apiKey || !secret) return json({ error: 'not_configured' }, 503);

  const { error: denied } = await admin.rpc('verify_can_start', { p_user: user.id });
  if (denied) {
    const code = KNOWN.find((k) => denied.message.includes(k));
    if (code) return json({ error: code }, 409);
    console.error('verify_can_start', denied.message);
    return json({ error: 'retry' }, 500);
  }

  // Rücksprung in die App; falls Veriff die App-Adresse nicht annimmt, ohne Rücksprung
  let res = await createSession(user.id, true).catch(() => null);
  // Vorübergehend: zeigt nur, ob Veriff die Rücksprung-Adresse annimmt (keine persönlichen Daten)
  console.log('veriff callback', res ? res.status : 'network', res && res.status === 400 ? (await res.clone().text().catch(() => '')).slice(0, 200) : '');
  if (res && res.status === 400) res = await createSession(user.id, false).catch(() => null);
  if (!res || !res.ok) {
    console.error('veriff session', res?.status ?? 'network');
    return json({ error: 'retry' }, 502);
  }
  const out = (await res.json().catch(() => null)) as { verification?: { id?: string; url?: string } } | null;
  const id = out?.verification?.id;
  const link = out?.verification?.url;
  if (!id || !link || !link.startsWith('https://')) {
    console.error('veriff session: Antwort unvollständig');
    return json({ error: 'retry' }, 502);
  }
  const { error } = await admin.rpc('verify_session_created', { p_user: user.id, p_ref: id });
  if (error) {
    console.error('verify_session_created', error.message);
    return json({ error: 'retry' }, 500);
  }
  return json({ url: link });
}

async function webhook(raw: string, req: Request): Promise<Response> {
  if (!apiKey || !secret) return json({ error: 'not_configured' }, 503);
  const client = req.headers.get('X-AUTH-CLIENT') ?? '';
  const okClient = sameText(client, apiKey);
  const okSig = await validSignature(secret, raw, req.headers.get('X-HMAC-SIGNATURE'));
  if (!okClient || !okSig) return json({ error: 'forbidden' }, 403);

  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: true }); // unlesbar → ignorieren (nicht nochmals schicken lassen)
  }
  const u = parseWebhook(body);
  if (!u) return json({ ok: true });
  const { data, error } = await admin.rpc('verify_update', {
    p_ref: u.ref,
    p_status: u.status,
    p_code: u.code,
    p_birthdate: u.birthdate,
    p_gender: u.gender,
    p_doc_country: u.docCountry,
    p_doc_number: u.docNumber,
  });
  if (error) {
    console.error('verify_update', error.message);
    return json({ error: 'retry' }, 500); // Veriff versucht es später nochmals
  }
  return json({ ok: true, status: data });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const raw = await req.text();
  if (raw.length > 200_000) return json({ error: 'too_large' }, 413);
  if (req.headers.get('X-HMAC-SIGNATURE')) return webhook(raw, req);
  let body: { action?: unknown } | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    body = null;
  }
  if (body?.action === 'start') return start(req.headers.get('Authorization'));
  return json({ error: 'forbidden' }, 403);
});
