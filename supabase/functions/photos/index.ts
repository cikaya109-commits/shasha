// Serverfunktion «photos»: Fotos hochladen (POST) und löschen (DELETE).
// Jedes neue Foto läuft durch die Bildprüfung (Sightengine, Etappe 5.4).
// Der Server entfernt alle versteckten Bild-Angaben (z. B. Aufnahmeort), verkleinert
// das Foto und erzeugt selbst die unscharfe Version. Die App kann nicht direkt in
// die Foto-Ablagen schreiben.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';

import {
  blurredVersion,
  checkDimensions,
  checkUpload,
  imageDimensions,
  MAX_UPLOADS_PER_DAY,
  pickKey,
  FULL_MAX_SIDE,
  isTooSmall,
  MAX_UPLOAD_BYTES,
  nextPosition,
  fitWithin,
  allowedOrigins,
  checkOrigin,
  corsHeaders,
} from './logic.ts';
import {
  decidePhoto,
  faceSpan,
  MAX_CHECK_ATTEMPTS,
  orderAfterDelete,
  parseCheckResponse,
  SIGHTENGINE_MODELS,
  SIGHTENGINE_URL,
  type Cover,
} from './moderation.ts';

const origins = allowedOrigins(Deno.env.get('ALLOWED_ORIGINS'));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const url = Deno.env.get('SUPABASE_URL')!;
// Neue Schlüssel (sb_publishable_/sb_secret_); die alten JWT-Schlüssel nur noch als Rückfall
const anonKey = pickKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY'))!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const seUser = Deno.env.get('SIGHTENGINE_API_USER')?.trim();
const seSecret = Deno.env.get('SIGHTENGINE_API_SECRET')?.trim();

/** Foto an Sightengine schicken (die bereits neu kodierte Version ohne versteckte Angaben). */
async function checkImage(jpeg: Uint8Array): Promise<{ ok: true; check: Record<string, unknown> } | { ok: false; error: string }> {
  if (!seUser || !seSecret) return { ok: false, error: 'not_configured' };
  const form = new FormData();
  form.append('media', new Blob([jpeg], { type: 'image/jpeg' }), 'photo.jpg');
  form.append('models', SIGHTENGINE_MODELS);
  form.append('api_user', seUser);
  form.append('api_secret', seSecret);
  try {
    const res = await fetch(SIGHTENGINE_URL, { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) });
    const body = await res.json().catch(() => null);
    const parsed = parseCheckResponse(res.status, body);
    if (!parsed.ok) console.error('sightengine', parsed.error);
    return parsed;
  } catch (e) {
    console.error('sightengine', e instanceof Error ? e.name : e);
    return { ok: false, error: 'network' };
  }
}

type CheckColumns = {
  moderation_status: 'pending' | 'approved' | 'rejected';
  moderation_reason: string | null;
  has_face: boolean | null;
  moderation_checked_at: string | null;
  face_top?: number | null;
  face_bottom?: number | null;
  face_checked_at?: string | null;
};

/** Prüfergebnis in die Spalten der Tabelle photos übersetzen. */
function toColumns(result: Awaited<ReturnType<typeof checkImage>>, isMain: boolean, cover: Cover): CheckColumns | { reject: string } {
  if (!result.ok) return { moderation_status: 'pending', moderation_reason: 'unchecked', has_face: null, moderation_checked_at: null };
  const d = decidePhoto(result.check, { isMain, cover });
  const now = new Date().toISOString();
  if (d.action === 'reject') return { reject: d.reason };
  const span = { ...(faceSpan(result.check.faces) ?? { face_top: null, face_bottom: null }), face_checked_at: now };
  if (d.action === 'pending') return { moderation_status: 'pending', moderation_reason: 'review', has_face: d.hasFace, moderation_checked_at: now, ...span };
  return { moderation_status: 'approved', moderation_reason: null, has_face: d.hasFace, moderation_checked_at: now, ...span };
}

/**
 * Fotos nachprüfen, die noch nie geprüft wurden (Prüfdienst war nicht erreichbar oder Foto ist
 * älter als die Bildprüfung). Wird etwas nachträglich abgelehnt, bleibt es nur für die Person sichtbar.
 */
async function recheck(filter: { userId?: string }, limit: number): Promise<{ found: number; checked: number; errors: string[]; faces?: number }> {
  let q = admin
    .from('photos')
    .select('id, user_id, position, path_full, check_attempts')
    .eq('moderation_status', 'pending')
    .or('moderation_reason.is.null,moderation_reason.eq.unchecked')
    .lt('check_attempts', MAX_CHECK_ATTEMPTS)
    .order('created_at')
    .limit(limit);
  if (filter.userId) q = q.eq('user_id', filter.userId);
  const { data: rows, error } = await q;
  if (error) console.error('recheck query', error.message);
  let done = 0;
  const errors: string[] = [];
  for (const row of rows ?? []) {
    const { data: file, error: dlError } = await admin.storage.from('photos-full').download(row.path_full);
    if (!file) {
      console.error('recheck download', dlError?.message);
      continue;
    }
    const { data: owner } = await admin.from('profiles').select('cover, is_demo').eq('id', row.user_id).maybeSingle();
    const result = await checkImage(new Uint8Array(await file.arrayBuffer()));
    if (!result.ok) errors.push(result.error);
    const cols = toColumns(result, row.position === 0 && !owner?.is_demo, (owner?.cover ?? null) as Cover);
    const update =
      'reject' in cols
        ? { moderation_status: 'rejected', moderation_reason: cols.reject, has_face: cols.reject === 'no_face' ? false : null, moderation_checked_at: new Date().toISOString() }
        : cols;
    const { error: upError } = await admin.from('photos').update({ ...update, check_attempts: row.check_attempts + 1 }).eq('id', row.id);
    if (upError) {
      console.error('recheck update', upError.message);
      continue;
    }
    if (!('reject' in cols) && cols.moderation_reason === 'unchecked') continue;
    done++;
  }
  if (filter.userId) return { found: rows?.length ?? 0, checked: done, errors };
  const faces = await backfillFaces(10).catch((e) => {
    console.error('faces', e instanceof Error ? e.message : e);
    return 0;
  });
  return { found: rows?.length ?? 0, checked: done, errors, faces };
}

/** Ältere, freigegebene Fotos: einmal nachschauen, wo das Gesicht ist (Freigabe bleibt unverändert). */
async function backfillFaces(limit: number): Promise<number> {
  const { data: rows, error } = await admin
    .from('photos')
    .select('id, path_full')
    .eq('moderation_status', 'approved')
    .is('face_checked_at', null)
    .order('created_at')
    .limit(limit);
  if (error) console.error('faces query', error.message);
  let n = 0;
  for (const row of rows ?? []) {
    const { data: file } = await admin.storage.from('photos-full').download(row.path_full);
    if (!file) continue;
    const result = await checkImage(new Uint8Array(await file.arrayBuffer()));
    const span = result.ok ? faceSpan(result.check.faces) : null;
    // Nur bei einer Antwort als erledigt markieren; ohne Netz nächste Stunde nochmals
    if (!result.ok && result.error === 'network') continue;
    const { error: upError } = await admin
      .from('photos')
      .update({ face_top: span?.face_top ?? null, face_bottom: span?.face_bottom ?? null, face_checked_at: new Date().toISOString() })
      .eq('id', row.id);
    if (upError) console.error('faces update', upError.message);
    else n++;
  }
  return n;
}

/** Vergleich in konstanter Zeit (für den Dienstschlüssel). */
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Nachprüfung erlaubt: Passwort des stündlichen Zeitplans (im Vault) oder Dienstschlüssel. */
async function mayRecheck(token: string): Promise<boolean> {
  if (!token) return false;
  if (sameSecret(token, serviceKey)) return true;
  const { data } = await admin.rpc('photo_recheck_valid', { p_secret: token });
  return data === true;
}

async function currentUser(req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

async function upload(req: Request, uid: string): Promise<Response> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_UPLOAD_BYTES) return json({ error: 'too_large' }, 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  const check = checkUpload(req.headers.get('content-type'), bytes.byteLength);
  if (!check.ok) return json({ error: check.error }, 400);

  const { data: profile, error: profileError } = await admin.from('profiles').select('id, cover, is_demo').eq('id', uid).maybeSingle();
  if (profileError) {
    console.error('profile lookup', profileError);
    return json({ error: 'db_failed' }, 500);
  }
  if (!profile) return json({ error: 'not_registered' }, 403);

  const { data: existing } = await admin.from('photos').select('position').eq('user_id', uid);
  const position = nextPosition((existing ?? []).map((r) => r.position));
  if (position === null) return json({ error: 'max_6_photos' }, 409);

  // Höchstens 30 Uploads pro Tag und Person (gelöschte zählen mit)
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count: recent } = await admin
    .from('photo_upload_log')
    .select('user_id', { count: 'exact', head: true })
    .eq('user_id', uid)
    .gte('created_at', since);
  if ((recent ?? 0) >= MAX_UPLOADS_PER_DAY) return json({ error: 'rate_limited' }, 429);

  // Bildgrösse prüfen, bevor das Bild entpackt wird (Schutz vor «Bild-Bomben»)
  const dims = checkDimensions(imageDimensions(bytes));
  if (!dims.ok) return json({ error: dims.error }, 400);
  await admin.from('photo_upload_log').insert({ user_id: uid });

  let img: Image;
  try {
    img = (await Image.decode(bytes)) as Image;
  } catch {
    return json({ error: 'unreadable' }, 400);
  }
  if (isTooSmall(img.width, img.height)) return json({ error: 'too_small' }, 400);

  // Scharfe Version: neu kodiert (dabei gehen alle versteckten Angaben verloren)
  const full = fitWithin(img.width, img.height, FULL_MAX_SIDE);
  if (full.width !== img.width) img.resize(full.width, full.height);
  const fullJpeg = await img.encodeJPEG(85);

  // Unscharfe Version: auf wenige Bildpunkte verkleinern, dann weich vergrössern
  const soft = blurredVersion({ data: img.bitmap, width: img.width, height: img.height });
  const blur = new Image(soft.width, soft.height);
  blur.bitmap.set(soft.data);
  const blurJpeg = await blur.encodeJPEG(70);

  // Bildprüfung: Abgelehntes wird gar nicht erst gespeichert
  // Testprofile (is_demo, nur von der Verwaltung gesetzt, nur für Testkonten sichtbar) haben gezeichnete
  // Bilder: dort keine Gesichtspflicht. Die Prüfung auf Nacktheit gilt weiterhin.
  const cols = toColumns(await checkImage(fullJpeg), position === 0 && !profile.is_demo, (profile.cover ?? null) as Cover);
  if ('reject' in cols) return json({ error: cols.reject === 'no_face' ? 'no_face' : 'photo_not_allowed' }, 422);

  const id = crypto.randomUUID();
  const path = `${uid}/${id}.jpg`;
  const put = (bucket: string, data: Uint8Array) =>
    admin.storage.from(bucket).upload(path, data, { contentType: 'image/jpeg', upsert: false });

  const [a, b] = await Promise.all([put('photos-full', fullJpeg), put('photos-blur', blurJpeg)]);
  if (a.error || b.error) {
    await admin.storage.from('photos-full').remove([path]);
    await admin.storage.from('photos-blur').remove([path]);
    return json({ error: 'storage_failed' }, 500);
  }

  const { data: row, error } = await admin
    .from('photos')
    .insert({ id, user_id: uid, path_full: path, path_blur: path, position, ...cols, check_attempts: 1 })
    .select('id, position, moderation_status')
    .single();
  if (error) {
    await admin.storage.from('photos-full').remove([path]);
    await admin.storage.from('photos-blur').remove([path]);
    const max = error.message.includes('max_6_photos');
    if (!max) console.error('photo insert', error);
    return json({ error: max ? 'max_6_photos' : 'db_failed' }, max ? 409 : 500);
  }
  // Eigene, früher nicht geprüfte Fotos gleich mit nachprüfen
  if (cols.moderation_reason !== 'unchecked') await recheck({ userId: uid }, 2).catch((e) => console.error('recheck', e));
  return json(row, 201);
}

async function remove(req: Request, uid: string): Promise<Response> {
  let id: string | undefined;
  try {
    id = (await req.json())?.id;
  } catch {
    /* leer */
  }
  if (!id) return json({ error: 'missing_id' }, 400);

  const { data: photo } = await admin.from('photos').select('id, user_id, path_full, path_blur').eq('id', id).maybeSingle();
  // Fremde Fotos verhalten sich wie nicht vorhandene
  if (!photo || photo.user_id !== uid) return json({ error: 'not_found' }, 404);

  await admin.storage.from('photos-full').remove([photo.path_full]);
  await admin.storage.from('photos-blur').remove([photo.path_blur]);
  await admin.from('photos').delete().eq('id', id);

  // Lückenlos neu nummerieren; Hauptfoto ohne Gesicht wird durch eines mit Gesicht ersetzt
  const { data: rest } = await admin.from('photos').select('id, position, has_face').eq('user_id', uid);
  for (const r of orderAfterDelete(rest ?? [])) {
    await admin.from('photos').update({ position: r.position }).eq('id', r.id);
  }
  return json({ ok: true });
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok');
  // Nachprüfen aller ungeprüften Fotos: nur mit dem Dienstschlüssel (Moderation/Zeitplan)
  if (req.method === 'POST' && new URL(req.url).searchParams.get('action') === 'recheck') {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    if (!(await mayRecheck(token))) return json({ error: 'forbidden' }, 403);
    return json(await recheck({}, 20));
  }
  const uid = await currentUser(req);
  if (!uid) return json({ error: 'not_authenticated' }, 401);
  try {
    if (req.method === 'POST') return await upload(req, uid);
    if (req.method === 'DELETE') return await remove(req, uid);
    return json({ error: 'method_not_allowed' }, 405);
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
  const cors = corsHeaders(origin, origins, 'POST, DELETE, OPTIONS');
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
