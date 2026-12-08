// Serverfunktion «photo-links»: gibt kurz gültige Links zu Fotos zurück.
// Welche Fotos und welche Version (scharf/unscharf) entscheidet allein die
// Datenbank (photo_access). Die App kann keine Links mehr selbst erzeugen.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { AccessRow, combine, LINK_RATE_LIMITS, LINK_SECONDS, parseOwners, pickKey, allowedOrigins, checkOrigin, corsHeaders } from './logic.ts';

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

async function sign(bucket: string, paths: string[]): Promise<Map<string, string> | null> {
  const map = new Map<string, string>();
  if (paths.length === 0) return map;
  const { data, error } = await admin.storage.from(bucket).createSignedUrls(paths, LINK_SECONDS);
  if (error || !data) {
    console.error('sign', bucket, error);
    return null;
  }
  for (const d of data) if (d.path && d.signedUrl) map.set(d.path, d.signedUrl);
  return map;
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok');
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const uid = await currentUser(req);
  if (!uid) return json({ error: 'not_authenticated' }, 401);

  // Höchstens 60 Anfragen pro Minute und 2000 pro Tag und Person (die App braucht weit weniger)
  for (const [limit, seconds] of LINK_RATE_LIMITS) {
    const { data: allowed, error } = await admin.rpc('rate_limit_hit', { p_user: uid, p_action: 'photo_links', p_limit: limit, p_window_seconds: seconds });
    if (error) {
      console.error('rate_limit_hit', error.message);
      return json({ error: 'db_failed' }, 500);
    }
    if (allowed !== true) return json({ error: 'rate_limited' }, 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }
  const parsed = parseOwners(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const { data, error } = await admin.rpc('photo_access', { p_viewer: uid, p_owners: parsed.owners });
  if (error) {
    console.error('photo_access', error);
    return json({ error: 'db_failed' }, 500);
  }
  const rows = (data ?? []) as AccessRow[];
  const [full, blur] = await Promise.all([
    sign('photos-full', rows.flatMap((r) => (r.full_path ? [r.full_path] : []))),
    sign('photos-blur', rows.flatMap((r) => (r.blur_path ? [r.blur_path] : []))),
  ]);
  if (!full || !blur) return json({ error: 'sign_failed' }, 500);

  return json({ photos: combine(rows, full, blur), expires_in: LINK_SECONDS });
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
