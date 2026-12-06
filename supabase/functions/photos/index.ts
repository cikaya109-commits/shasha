// Serverfunktion «photos»: Fotos hochladen (POST) und löschen (DELETE).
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
  compactPositions,
  FULL_MAX_SIDE,
  isTooSmall,
  MAX_UPLOAD_BYTES,
  nextPosition,
  fitWithin,
} from './logic.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, DELETE, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const url = Deno.env.get('SUPABASE_URL')!;
// Neue Schlüssel (sb_publishable_/sb_secret_); die alten JWT-Schlüssel nur noch als Rückfall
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

async function upload(req: Request, uid: string): Promise<Response> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_UPLOAD_BYTES) return json({ error: 'too_large' }, 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  const check = checkUpload(req.headers.get('content-type'), bytes.byteLength);
  if (!check.ok) return json({ error: check.error }, 400);

  const { data: profile, error: profileError } = await admin.from('profiles').select('id').eq('id', uid).maybeSingle();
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
    .insert({ id, user_id: uid, path_full: path, path_blur: path, position })
    .select('id, position, moderation_status')
    .single();
  if (error) {
    await admin.storage.from('photos-full').remove([path]);
    await admin.storage.from('photos-blur').remove([path]);
    const max = error.message.includes('max_6_photos');
    if (!max) console.error('photo insert', error);
    return json({ error: max ? 'max_6_photos' : 'db_failed' }, max ? 409 : 500);
  }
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

  const { data: rest } = await admin.from('photos').select('id, position').eq('user_id', uid);
  for (const r of compactPositions(rest ?? [])) {
    await admin.from('photos').update({ position: r.position }).eq('id', r.id);
  }
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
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
});
