// Serverfunktion «account-purge»: löscht Konten endgültig, deren Löschung vor 30 Tagen
// beantragt wurde (Anmeldung, Profil und alles Verknüpfte, Fotos), und räumt Sprachnachrichten
// aus gelöschten Gesprächen weg. Aufruf nur stündlich durch den Zeitplan (Passwort im Vault)
// oder mit dem Dienstschlüssel. Die App kann diese Funktion nicht benutzen.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { chunks, folderPaths, isAccountId, pickKey, sameSecret } from './logic.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

const PHOTO_BUCKETS = ['photos-full', 'photos-blur', 'exports']; // eigene Ordner <id>/ (Fotos und Daten-Exporte)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function allowed(req: Request): Promise<boolean> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!token) return false;
  if (sameSecret(token, serviceKey)) return true;
  const { data } = await admin.rpc('account_purge_valid', { p_secret: token });
  return data === true;
}

/** Alle Fotos einer Person aus beiden Ablagen entfernen. */
async function removePhotos(id: string): Promise<void> {
  for (const bucket of PHOTO_BUCKETS) {
    for (;;) {
      const { data, error } = await admin.storage.from(bucket).list(id, { limit: 1000 });
      if (error) throw new Error(`list ${bucket}: ${error.message}`);
      const paths = folderPaths(id, (data ?? []).map((f) => f.name));
      if (!paths.length) break;
      const { error: rmError } = await admin.storage.from(bucket).remove(paths);
      if (rmError) throw new Error(`remove ${bucket}: ${rmError.message}`);
      if (paths.length < 1000) break;
    }
  }
}

async function purgeAccounts(): Promise<{ deleted: number; errors: string[] }> {
  const errors: string[] = [];
  let deleted = 0;
  const { data, error } = await admin.rpc('purge_due_accounts', { p_limit: 20 });
  if (error) return { deleted, errors: [`due: ${error.message}`] };
  for (const id of (data ?? []) as unknown[]) {
    if (!isAccountId(id)) continue;
    try {
      await removePhotos(id);
      // Anmeldung löschen → Profil und alle verknüpften Daten verschwinden mit (Datenbank-Regel «cascade»)
      const { error: delError } = await admin.auth.admin.deleteUser(id);
      if (delError) throw new Error(`deleteUser: ${delError.message}`);
      deleted++;
    } catch (e) {
      errors.push(String((e as Error).message ?? e));
    }
  }
  return { deleted, errors };
}

async function emptyTrash(): Promise<{ removed: number; errors: string[] }> {
  const errors: string[] = [];
  let removed = 0;
  const { data, error } = await admin.rpc('purge_trash', { p_limit: 1000 });
  if (error) return { removed, errors: [`trash: ${error.message}`] };
  const rows = (data ?? []) as { bucket: string; path: string }[];
  const byBucket = new Map<string, string[]>();
  for (const r of rows) byBucket.set(r.bucket, [...(byBucket.get(r.bucket) ?? []), r.path]);
  for (const [bucket, paths] of byBucket) {
    for (const part of chunks(paths, 500)) {
      const { error: rmError } = await admin.storage.from(bucket).remove(part);
      if (rmError) {
        errors.push(`remove ${bucket}: ${rmError.message}`);
        continue;
      }
      await admin.rpc('purge_trash_done', { p_bucket: bucket, p_paths: part });
      removed += part.length;
    }
  }
  return { removed, errors };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!(await allowed(req))) return json({ error: 'forbidden' }, 403);
  const trash = await emptyTrash();
  const accounts = await purgeAccounts();
  const errors = [...trash.errors, ...accounts.errors];
  if (errors.length) console.error('account-purge', errors);
  return json({ deleted: accounts.deleted, removed: trash.removed, errors: errors.slice(0, 5) });
});
