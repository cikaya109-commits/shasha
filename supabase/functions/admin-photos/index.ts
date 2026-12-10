// Serverfunktion «admin-photos»: kurz gültige Links zu SCHARFEN Fotos, nur für die Verwaltung.
// Ob die Person Admin ist und den zweiten Schritt (Code) erledigt hat, prüft die Datenbank
// (admin_photo_paths mit dem Login der Person). Erst danach erzeugt der Server die Links.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { allowedOrigins, corsHeaders, LINK_SECONDS, originAllowed, parseIds, pickKey } from './logic.ts';

const origins = allowedOrigins(Deno.env.get('ALLOWED_ORIGINS'));
const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = pickKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY'))!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const service = createClient(url, serviceKey, { auth: { persistSession: false } });

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'not_authenticated' }, 401);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }
  const parsed = parseIds(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  // Mit dem Login der Person fragen: die Datenbank prüft Admin + zweiten Schritt
  const asUser = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: auth } } });
  const { data, error } = await asUser.rpc('admin_photo_paths', { p_photo_ids: parsed.ids });
  if (error) return json({ error: /mfa_required/.test(error.message) ? 'mfa_required' : 'forbidden' }, 403);
  const rows = (data ?? []) as { id: string; path: string }[];
  if (!rows.length) return json({ photos: [] });

  const { data: signed, error: signError } = await service.storage.from('photos-full').createSignedUrls(rows.map((r) => r.path), LINK_SECONDS);
  if (signError || !signed) return json({ error: 'sign_failed' }, 500);
  const byPath = new Map(signed.filter((s) => s.path && s.signedUrl).map((s) => [s.path as string, s.signedUrl]));
  return json({ photos: rows.map((r) => ({ id: r.id, url: byPath.get(r.path) ?? null })), expires_in: LINK_SECONDS });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  const cors = corsHeaders(origin, origins);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!originAllowed(origin, origins)) return json({ error: 'forbidden_origin' }, 403);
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
