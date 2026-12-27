#!/usr/bin/env node
/**
 * Aufräumen vor dem Start. Standard: nur ZÄHLEN (nichts wird geändert).
 *
 *   node scripts/launch-cleanup.mjs           → Probelauf: zeigt, was passieren würde
 *   node scripts/launch-cleanup.mjs run       → wirklich aufräumen (nur nach OK der Gründerin!)
 *
 * Was «run» macht:
 *  1. Persönliche Testkonten (Testnummer, is_tester, kein Demo, nicht das Prüfkonto) → zur Löschung
 *     markiert und sofort fällig; die normale Lösch-Funktion entfernt Konto, Fotos und Sprachnachrichten.
 *  2. Angefangene Anmeldungen ohne bestätigten Code (älter als 1 Tag, ohne Profil) → gelöscht.
 *  3. Beispiel-Erfolgsgeschichten (ohne Match) und Geschichten von Testkonten → gelöscht.
 *  4. Festtags-Testeinstellungen (private.festive_overrides) → gelöscht.
 *  5. Prüfkonto für Apple/Google bleibt, wird aber für echte Nutzer unsichtbar (is_demo = true).
 *     Demo-Profile bleiben (nur für Testkonten sichtbar) – für die Prüfung jeder neuen Version.
 *  5b. Test-Gold des Prüfkontos (store = 'test') entfernen, damit die Prüfer den Kauf sehen (Entscheid 21.12.).
 *  6. Testnummern mit festem Code: nur noch die Nummer des Prüfkontos; tester_phones nur noch Prüfkonto.
 * Konten mit echter Nummer, die VOR PRE_LAUNCH_UNTIL angelegt wurden (z. B. das eigene Konto der Gründerin), werden
 * ebenfalls gelöscht (Entscheidung 20.12.). Später angelegte Konten mit echter Nummer bleiben immer unangetastet.
 *
 * Braucht SUPABASE_ACCESS_TOKEN (nur in der Umgebung) und SUPABASE_PROJECT_REF (.env).
 */
import fs from 'node:fs';
import path from 'node:path';

export const REVIEWER_PHONE = '41790000004';
export const PRE_LAUNCH_UNTIL = '2026-12-21'; // nur Konten mit echter Nummer, die davor angelegt wurden // Prüfkonto «Karim» (in Play Console / App Store Connect hinterlegt)

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const envFile = fs.existsSync(path.join(root, '.env'))
  ? Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n').map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]))
  : {};
const env = { ...envFile, ...process.env };
if (!env.SUPABASE_ACCESS_TOKEN || !env.SUPABASE_PROJECT_REF) {
  console.error('SUPABASE_ACCESS_TOKEN und SUPABASE_PROJECT_REF müssen gesetzt sein.');
  process.exit(2);
}
const api = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}`;
const headers = { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' };

async function sql(query) {
  const r = await fetch(`${api}/database/query`, { method: 'POST', headers, body: JSON.stringify({ query }) });
  const b = await r.json();
  if (!r.ok) throw new Error(b.message ?? `SQL ${r.status}`);
  return b;
}

const run = process.argv[2] === 'run';
const auth = await (await fetch(`${api}/config/auth`, { headers })).json();
const pairs = (auth.sms_test_otp ?? '').split(',').filter(Boolean);
const testNumbers = pairs.map((p) => p.split('=')[0]).filter((n) => /^\d+$/.test(n));
const list = testNumbers.map((n) => `'${n}'`).join(',') || "''";

// Wer ist wer?
const personal = await sql(`select p.id, p.first_name from public.profiles p join auth.users u on u.id = p.id
  where ((u.phone in (${list}) and p.is_tester) or (u.phone not in (${list}) and p.created_at < '${PRE_LAUNCH_UNTIL}'))
    and not p.is_demo and u.phone <> '${REVIEWER_PHONE}'`);
const reviewer = await sql(`select p.id, p.first_name, p.is_demo from public.profiles p join auth.users u on u.id = p.id where u.phone = '${REVIEWER_PHONE}'`);
const reviewerGold = await sql(`select count(*)::int n from public.subscriptions s join auth.users u on u.id = s.user_id where u.phone = '${REVIEWER_PHONE}' and s.store = 'test'`);
const demos = await sql(`select count(*)::int n from public.profiles p join auth.users u on u.id = p.id where p.is_demo and u.phone <> '${REVIEWER_PHONE}'`);
const unconfirmed = await sql(`select count(*)::int n from auth.users u where u.phone is not null and u.phone_confirmed_at is null
  and u.created_at < now() - interval '1 day' and not exists (select 1 from public.profiles p where p.id = u.id)`);
const realProfiles = await sql(`select p.first_name from public.profiles p join auth.users u on u.id = p.id
  where u.phone not in (${list}) and p.created_at >= '${PRE_LAUNCH_UNTIL}'`);
const ids = personal.map((p) => `'${p.id}'`).join(',') || "'00000000-0000-0000-0000-000000000000'";
const stories = await sql(`select count(*)::int n from private.success_stories where match_id is null or a_id in (${ids}) or b_id in (${ids})`);
const festive = await sql(`select count(*)::int n from private.festive_overrides`);
const files = await sql(`select count(*)::int n from storage.objects where split_part(name, '/', 1) in (${ids})`);

console.log(run ? '== AUFRÄUMEN ==' : '== PROBELAUF (nichts wird geändert) ==');
console.log(`1. Testkonten + eigene Konten (vor Start) löschen: ${personal.length} (${personal.map((p) => p.first_name).join(', ') || '–'}), dazu ${files[0].n} Dateien`);
console.log(`2. Angefangene Anmeldungen ohne Code löschen: ${unconfirmed[0].n}`);
console.log(`3. Erfolgsgeschichten (Beispiele/Testkonten) löschen: ${stories[0].n}`);
console.log(`4. Festtags-Testeinstellungen löschen: ${festive[0].n}`);
console.log(`5. Prüfkonto behalten und für echte Nutzer verstecken: ${reviewer[0]?.first_name ?? 'NICHT GEFUNDEN'} (jetzt versteckt: ${reviewer[0]?.is_demo ? 'ja' : 'nein'}); Demo-Profile bleiben: ${demos[0].n}`);
console.log(`5b. Test-Gold des Prüfkontos entfernen: ${reviewerGold[0].n}`);
console.log(`6. Testnummern mit festem Code: ${pairs.length} → 1 (nur Prüfkonto), gültig bis ${auth.sms_test_otp_valid_until ?? '–'}`);
console.log(`Nicht angefasst (echte Nummer, nach Start angelegt): ${realProfiles.map((p) => p.first_name).join(', ') || '–'}`);

if (!run) process.exit(0);
if (!reviewer[0]) throw new Error('Prüfkonto nicht gefunden – abgebrochen, nichts geändert.');

await sql(`begin;
  delete from private.success_stories where match_id is null or a_id in (${ids}) or b_id in (${ids});
  delete from private.festive_overrides;
  update public.profiles set deletion_requested_at = now() - interval '31 days' where id in (${ids});
  delete from auth.users u where u.phone is not null and u.phone_confirmed_at is null
     and u.created_at < now() - interval '1 day' and not exists (select 1 from public.profiles p where p.id = u.id);
  update public.profiles set is_demo = true where id = '${reviewer[0].id}';
  delete from public.subscriptions where user_id = '${reviewer[0].id}' and store = 'test';
  select private.refresh_gold('${reviewer[0].id}');
  update public.app_config set value = '["${REVIEWER_PHONE}"]'::jsonb where key = 'tester_phones';
  commit;`);
await sql('select private.account_purge_tick()');
const keep = pairs.filter((p) => p.split('=')[0] === REVIEWER_PHONE);
const r = await fetch(`${api}/config/auth`, { method: 'PATCH', headers, body: JSON.stringify({ sms_test_otp: keep.join(','), sms_test_otp_valid_until: auth.sms_test_otp_valid_until }) });
if (!r.ok) throw new Error(`Testnummern: ${r.status} ${await r.text()}`);
console.log('✔ Aufgeräumt. Die Lösch-Funktion entfernt Konten und Dateien in den nächsten Minuten (stündlich nachprüfen).');
