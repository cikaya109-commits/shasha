// Serverfunktion «data-export»: stellt eine ZIP-Datei mit den eigenen Daten zusammen.
// Die Datenbank (export_my_data mit dem Login der Person) liefert nur eigene Daten und
// erlaubt höchstens 1 Anforderung pro Tag. Die Datei ist privat; der Link gilt 1 Stunde,
// nach 24 Stunden wird die Datei gelöscht (stündliche Aufräum-Funktion).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { strToU8, zipSync } from 'npm:fflate@0.8.2';

import {
  exportPath, LINK_SECONDS, MAX_VOICE_BYTES, ownPhotos, ownVoice, pickKey, README, README_VOICE_LIMIT, withoutStoragePaths,
} from './logic.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = pickKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), Deno.env.get('SUPABASE_ANON_KEY'))!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const service = createClient(url, serviceKey, { auth: { persistSession: false } });

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'not_authenticated' }, 401);

  const asUser = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: auth } } });
  const { data: userData, error: userError } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (userError || !userData.user) return json({ error: 'not_authenticated' }, 401);
  const userId = userData.user.id;

  const { data, error } = await asUser.rpc('export_my_data');
  if (error) {
    const known = ['export_limit', 'not_registered'].find((k) => error.message.includes(k));
    return json({ error: known ?? 'forbidden' }, known === 'export_limit' ? 429 : 403);
  }

  try {
    const exported = data as Record<string, unknown>;
    const files: Record<string, Uint8Array> = {};
    for (const p of ownPhotos(userId, exported.photos)) {
      const { data: blob } = await service.storage.from('photos-full').download(p.path);
      if (blob) files[p.file] = new Uint8Array(await blob.arrayBuffer());
    }
    // Eigene Sprachnachrichten, die neuesten zuerst, bis höchstens 40 MB
    const voiceFiles = new Map<number, string>();
    let voiceBytes = 0;
    let voiceCut = false;
    for (const v of ownVoice(userId, exported.messages_sent)) {
      const { data: blob } = await service.storage.from('voice').download(v.path);
      if (!blob) continue;
      if (voiceBytes + blob.size > MAX_VOICE_BYTES) {
        voiceCut = true;
        break;
      }
      voiceBytes += blob.size;
      files[v.file] = new Uint8Array(await blob.arrayBuffer());
      voiceFiles.set(v.index, v.file);
    }
    files['README.txt'] = strToU8(README + (voiceCut ? README_VOICE_LIMIT : ''));
    files['data.json'] = strToU8(JSON.stringify(withoutStoragePaths(exported, voiceFiles), null, 2));
    const zip = zipSync(files, { level: 6 });

    const path = exportPath(userId, randomId(), new Date());
    const { error: upError } = await service.storage.from('exports').upload(path, zip, { contentType: 'application/zip' });
    if (upError) throw upError;
    const { error: savedError } = await service.rpc('export_saved', { p_user: userId, p_path: path });
    if (savedError) throw savedError;
    const { data: signed, error: signError } = await service.storage.from('exports').createSignedUrl(path, LINK_SECONDS, { download: true });
    if (signError || !signed) throw signError ?? new Error('sign_failed');
    return json({ url: signed.signedUrl, expires_in: LINK_SECONDS });
  } catch (e) {
    console.error(e);
    await service.rpc('export_failed', { p_user: userId }); // zählt nicht als Anforderung
    return json({ error: 'export_failed' }, 500);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    return await handle(req);
  } catch (e) {
    console.error(e);
    return json({ error: 'unknown' }, 500);
  }
});
