// Serverfunktion «call-token»: Anmelde-Schlüssel für Anrufe über Stream.
// Der geheime Stream-Schlüssel bleibt hier auf dem Server (Supabase Secrets).
// Wer anrufen darf, wie lange und ob mit Video, entscheidet allein die Datenbank
// (start_call / call_access). Ton und Bild werden nicht aufgezeichnet.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { callBody, CallRow, parseRequest, pickKey, signJwt, userTokenPayload } from './logic.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = pickKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY'))!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const streamKey = Deno.env.get('STREAM_API_KEY') ?? '';
const streamSecret = Deno.env.get('STREAM_API_SECRET') ?? '';
const STREAM = 'https://video.stream-io-api.com/api/v2';

async function currentUser(req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

async function stream(path: string, body: unknown): Promise<boolean> {
  const server = await signJwt({ server: true, iat: Math.floor(Date.now() / 1000) - 5 }, streamSecret);
  const res = await fetch(`${STREAM}${path}?api_key=${encodeURIComponent(streamKey)}`, {
    method: 'POST',
    headers: { Authorization: server, 'stream-auth-type': 'jwt', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error('stream', path, res.status, (await res.text()).slice(0, 300));
  return res.ok;
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok');
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!streamKey || !streamSecret) return json({ error: 'not_configured' }, 503);

  const uid = await currentUser(req);
  if (!uid) return json({ error: 'not_authenticated' }, 401);

  // Höchstens 30 Anfragen pro Minute und Person
  const { data: allowed, error: rlErr } = await admin.rpc('rate_limit_hit', { p_user: uid, p_action: 'call_token', p_limit: 30, p_window_seconds: 60 });
  if (rlErr) return json({ error: 'db_failed' }, 500);
  if (allowed !== true) return json({ error: 'rate_limited' }, 429);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }
  const parsed = parseRequest(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const now = Math.floor(Date.now() / 1000);

  if (parsed.mode === 'connect') {
    const { data: ok, error } = await admin.rpc('call_connect_ok', { p_user: uid });
    if (error) return json({ error: 'db_failed' }, 500);
    if (ok !== true) return json({ error: 'not_available' }, 403);
    return json({ api_key: streamKey, user_id: uid, token: await signJwt(userTokenPayload(uid, now), streamSecret) });
  }

  const { data: rows, error } = await admin.rpc('call_access', { p_call: parsed.callId, p_user: uid });
  if (error) return json({ error: 'db_failed' }, 500);
  const row = (rows as CallRow[] | null)?.[0];
  if (!row) return json({ error: 'not_available' }, 403);

  // Wer anruft, legt den Anruf bei Stream an (mit Klingeln). Nur Vornamen gehen an Stream.
  if (row.caller_id === uid && row.status === 'ringing') {
    const users = {
      [row.caller_id]: { id: row.caller_id, name: row.caller_name ?? '', role: 'user' },
      [row.callee_id]: { id: row.callee_id, name: row.callee_name ?? '', role: 'user' },
    };
    if (!(await stream('/users', { users }))) return json({ error: 'stream_failed' }, 502);
    if (!(await stream(`/video/call/default/${row.call_id}`, callBody(row, true)))) return json({ error: 'stream_failed' }, 502);
  }

  return json({
    api_key: streamKey,
    user_id: uid,
    token: await signJwt(userTokenPayload(uid, now), streamSecret),
    call_id: row.call_id,
    kind: row.kind,
    max_seconds: row.max_seconds,
  });
}

Deno.serve(async (req) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error('call-token', e);
    return json({ error: 'unknown' }, 500);
  }
});
