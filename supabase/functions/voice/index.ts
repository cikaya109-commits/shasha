// Serverfunktion «voice»: Sprachnachrichten senden und abspielen.
// - Senden (POST mit Audiodaten, ?match=…&duration=…): prüft Match, Bremse und echten
//   Dateiinhalt, legt die Datei ab und speichert die Nachricht. Klappt etwas nicht,
//   wird die Datei sofort wieder gelöscht.
// - Abspielen (POST { paths: [...] }): kurz gültige Links (5 Minuten), nur für die zwei
//   Personen eines aktiven, nicht blockierten Matches.
// Die App kann selbst weder hochladen noch Links erzeugen.
import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  MAX_VOICE_BYTES,
  MIN_VOICE_BYTES,
  mapDbError,
  parseLinkPaths,
  parseSendParams,
  pickKey,
  sniffAudio,
  statusFor,
  VOICE_LINK_SECONDS,
  allowedOrigins,
  checkOrigin,
  corsHeaders,
} from './logic.ts';

const origins = allowedOrigins(Deno.env.get('ALLOWED_ORIGINS'));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = pickKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY'))!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

async function currentUser(req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

/** Liegengebliebene Dateien (ohne Nachricht, älter als 1 Stunde) wegräumen. */
async function cleanup() {
  const { data } = await admin.rpc('voice_orphans', { p_limit: 20 });
  const names = (data ?? []) as string[];
  if (names.length) await admin.storage.from('voice').remove(names);
}

async function send(req: Request, uid: string): Promise<Response> {
  const params = parseSendParams(new URL(req.url));
  if (!params.ok) return json({ error: params.error }, 400);
  if (Number(req.headers.get('content-length') ?? '0') > MAX_VOICE_BYTES) {
    await req.body?.cancel().catch(() => undefined);
    return json({ error: 'too_large' }, 413);
  }

  // Erst prüfen, ob gesendet werden darf – dann gar nicht erst ablegen
  const { data: can, error: canError } = await admin.rpc('voice_can_send', { p_sender: uid, p_match: params.match });
  if (canError) {
    console.error('voice_can_send', canError);
    return json({ error: 'db_failed' }, 500);
  }
  if (can) return json({ error: can }, statusFor(can as string));

  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength > MAX_VOICE_BYTES) return json({ error: 'too_large' }, 413);
  const format = bytes.byteLength >= MIN_VOICE_BYTES ? sniffAudio(bytes) : null;
  if (!format) return json({ error: 'invalid_audio' }, 400);

  const path = `${params.match}/${uid}/${crypto.randomUUID()}.${format.ext}`;
  const up = await admin.storage.from('voice').upload(path, bytes, { contentType: format.mime, upsert: false });
  if (up.error) {
    console.error('upload', up.error);
    return json({ error: 'storage_failed' }, 500);
  }

  const { data, error } = await admin.rpc('voice_send', { p_sender: uid, p_match: params.match, p_path: path, p_duration: params.duration });
  if (error) {
    await admin.storage.from('voice').remove([path]);
    const code = mapDbError(error.message);
    if (code === 'db_failed') console.error('voice_send', error);
    return json({ error: code }, statusFor(code));
  }
  cleanup().catch((e) => console.error('cleanup', e));
  const row = Array.isArray(data) ? data[0] : data;
  return json({ message: row }, 201);
}

async function links(req: Request, uid: string): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }
  const parsed = parseLinkPaths(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const { data, error } = await admin.rpc('voice_access', { p_viewer: uid, p_paths: parsed.paths });
  if (error) {
    console.error('voice_access', error);
    return json({ error: 'db_failed' }, 500);
  }
  const allowed = (data ?? []) as string[];
  if (allowed.length === 0) return json({ links: {}, expires_in: VOICE_LINK_SECONDS });
  const { data: signed, error: signError } = await admin.storage.from('voice').createSignedUrls(allowed, VOICE_LINK_SECONDS);
  if (signError || !signed) {
    console.error('sign', signError);
    return json({ error: 'sign_failed' }, 500);
  }
  const out: Record<string, string> = {};
  for (const s of signed) if (s.path && s.signedUrl) out[s.path] = s.signedUrl;
  return json({ links: out, expires_in: VOICE_LINK_SECONDS });
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok');
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const uid = await currentUser(req);
  if (!uid) return json({ error: 'not_authenticated' }, 401);
  try {
    const type = req.headers.get('content-type') ?? '';
    return type.startsWith('application/json') ? await links(req, uid) : await send(req, uid);
  } catch (e) {
    console.error(e);
    return json({ error: 'unknown' }, 500);
  }
}

// Herkunfts-Kopfzeilen pro Anfrage (nicht in einer gemeinsamen Variable: gleichzeitige Anfragen stören sich sonst)
Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  // Fremde Webseiten sofort abweisen (vor jeder Arbeit); danach sind nur App oder erlaubte Seiten übrig
  if (checkOrigin(origin, origins) === 'forbidden') return new Response(JSON.stringify({ error: 'forbidden_origin' }), { status: 403, headers: { 'Content-Type': 'application/json', Vary: 'Origin' } });
  const cors = corsHeaders(origin, origins, 'POST, OPTIONS');
  let res: Response;
  try {
    res = await handle(req);
  } catch (e) {
    console.error(e);
    res = json({ error: 'unknown' }, 500);
  }
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
});
