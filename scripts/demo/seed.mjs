#!/usr/bin/env node
/**
 * Erfundene Testprofile anlegen oder entfernen (nur für Testkonten sichtbar).
 *
 *   node scripts/demo/seed.mjs add <bilder-ordner>   → 20 Testprofile über den echten Ablauf anlegen
 *   node scripts/demo/seed.mjs remove                → alle Testprofile samt Fotos löschen (VOR DEM START!)
 *
 * Bilder vorher zeichnen: python3 scripts/demo/draw.py <bilder-ordner>
 * Braucht SUPABASE_ACCESS_TOKEN (nur in der Umgebung) und .env mit Projekt-Angaben.
 * Testprofile melden sich mit Testnummern +41 79 999 00 01 … 20 an (Code 123456, nie echte SMS).
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const envFile = Object.fromEntries(
  fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const env = { ...envFile, ...process.env };
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const REF = env.SUPABASE_PROJECT_REF;
const TOKEN = env.SUPABASE_ACCESS_TOKEN;
if (!URL_ || !KEY || !REF || !TOKEN) {
  console.error('EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_PROJECT_REF und SUPABASE_ACCESS_TOKEN nötig.');
  process.exit(2);
}

const profiles = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'demo', 'profiles.json'), 'utf8'));
const phoneOf = (i) => `4179990${String(i).padStart(4, '0')}`;
const DEMO_PHONES = profiles.map((_, i) => phoneOf(i + 1));
const CODE = '123456';
const api = `https://api.supabase.com/v1/projects/${REF}`;
const mgmt = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };

async function sql(query) {
  const r = await fetch(`${api}/database/query`, { method: 'POST', headers: mgmt, body: JSON.stringify({ query }) });
  const b = await r.json();
  if (!r.ok) throw new Error(b.message ?? `SQL ${r.status}`);
  return b;
}

/** Testnummern in der Anmelde-Einstellung ergänzen oder entfernen. */
async function setTestPhones(add) {
  const cfg = await (await fetch(`${api}/config/auth`, { headers: mgmt })).json();
  const pairs = (cfg.sms_test_otp ?? '').split(',').filter(Boolean).filter((p) => !DEMO_PHONES.includes(p.split('=')[0]));
  if (add) pairs.push(...DEMO_PHONES.map((p) => `${p}=${CODE}`));
  if (pairs.join(',') === cfg.sms_test_otp) return; // schon so eingestellt
  const r = await fetch(`${api}/config/auth`, { method: 'PATCH', headers: mgmt, body: JSON.stringify({ sms_test_otp: pairs.join(','), sms_test_otp_valid_until: cfg.sms_test_otp_valid_until }) });
  if (!r.ok) throw new Error(`Anmelde-Einstellung: ${r.status} ${await r.text()}`);
}

async function login(phone) {
  const h = { apikey: KEY, 'Content-Type': 'application/json' };
  let o;
  // Nach einer Änderung der Anmelde-Einstellung startet der Dienst kurz neu: bis zu 2 Minuten warten
  for (let attempt = 0; attempt < 12; attempt++) {
    o = await fetch(`${URL_}/auth/v1/otp`, { method: 'POST', headers: h, body: JSON.stringify({ phone }) });
    if (o.ok || o.status < 500) break;
    await new Promise((r) => setTimeout(r, 10_000));
  }
  if (!o.ok) throw new Error(`OTP ${phone}: ${o.status} ${await o.text()}`);
  const s = await (await fetch(`${URL_}/auth/v1/verify`, { method: 'POST', headers: h, body: JSON.stringify({ phone, token: CODE, type: 'sms' }) })).json();
  if (!s.access_token) throw new Error(`Login ${phone}: ${JSON.stringify(s)}`);
  return { id: s.user.id, h: { apikey: KEY, Authorization: `Bearer ${s.access_token}` } };
}

async function rest(u, method, p, body, extra = {}) {
  const r = await fetch(`${URL_}/rest/v1/${p}`, {
    method,
    headers: { ...u.h, 'Content-Type': 'application/json', ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${p}: ${r.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

async function add(dir) {
  if (!dir || !fs.existsSync(dir)) throw new Error('Bilder-Ordner fehlt (zuerst draw.py ausführen).');
  await setTestPhones(true);
  const ids = [];
  for (const [i, p] of profiles.entries()) {
    const u = await login(phoneOf(i + 1));
    ids.push(u.id);
    const existing = await rest(u, 'GET', `profiles?select=id&id=eq.${u.id}`);
    if (existing.length === 0) {
      await rest(u, 'POST', 'rpc/complete_registration', {
        p_gender: p.gender, p_birthdate: p.birthdate, p_consents: ['terms', 'privacy', 'faith_data'], p_lang: 'de',
      });
    }
    const fields = ['first_name', 'city', 'country', 'nationality', 'job', 'education', 'height_cm', 'marital_status',
      'children', 'marriage_timing', 'relocate', 'languages', 'about', 'ideal_partner', p.gender === 'female' ? 'cover' : 'income_range'];
    await rest(u, 'PATCH', `profiles?id=eq.${u.id}`, Object.fromEntries(fields.map((f) => [f, p[f] ?? null])));
    // vor dem Foto als Testprofil markieren (gezeichnete Bilder: keine Gesichtspflicht)
    await sql(`update public.profiles set is_demo = true where id = '${u.id}'`);

    const photos = await rest(u, 'GET', `photos?select=id&user_id=eq.${u.id}`);
    for (let n = photos.length; n < (p.photos ?? 1); n++) {
      const file = path.join(dir, `${String(i + 1).padStart(2, '0')}-${n}.jpg`);
      const r = await fetch(`${URL_}/functions/v1/photos`, {
        method: 'POST', headers: { ...u.h, 'Content-Type': 'image/jpeg' }, body: fs.readFileSync(file),
      });
      if (!r.ok) throw new Error(`Foto ${file}: ${r.status} ${await r.text()}`);
    }

    await rest(u, 'DELETE', `value_answers?user_id=eq.${u.id}`);
    if (p.answers?.length) {
      await rest(u, 'POST', 'value_answers', p.answers.map((a) => ({
        user_id: u.id, question_id: a.q, answer: a.answer, accepted: a.accepted, importance: a.importance,
      })));
    }
    console.log(`✔ ${String(i + 1).padStart(2)} ${p.first_name} (${p.gender === 'female' ? 'Frau' : 'Mann'}, ${p.city})`);
  }
  // Als Testprofile markieren; Fotos als geprüft (es sind Zeichnungen)
  const list = ids.map((id) => `'${id}'`).join(',');
  await sql(`update public.profiles set is_demo = true where id in (${list});
             update public.photos set moderation_status = 'approved' where user_id in (${list});`);
  const [c] = await sql(`select count(*)::int n, count(*) filter (where public.profile_is_complete(p))::int complete
                           from public.profiles p where is_demo`);
  console.log(`\n${c.n} Testprofile, davon ${c.complete} vollständig. Sichtbar nur für Testkonten.`);
}

async function remove() {
  const demos = await sql(`select p.id, u.phone from public.profiles p join auth.users u on u.id = p.id where p.is_demo`);
  for (const d of demos) {
    // Fotos über die Serverfunktion löschen (entfernt auch die Dateien)
    if (DEMO_PHONES.includes(d.phone)) {
      const u = await login(d.phone);
      const photos = await rest(u, 'GET', `photos?select=id&user_id=eq.${u.id}`);
      for (const ph of photos) {
        await fetch(`${URL_}/functions/v1/photos`, { method: 'DELETE', headers: { ...u.h, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: ph.id }) });
      }
    }
  }
  if (demos.length) {
    await sql(`delete from auth.users where id in (${demos.map((d) => `'${d.id}'`).join(',')})`);
  }
  const [left] = await sql(`select count(*)::int n from storage.objects where bucket_id like 'photos-%'
                              and split_part(name, '/', 1) in (${demos.map((d) => `'${d.id}'`).join(',') || "''"})`);
  await setTestPhones(false);
  console.log(`✔ ${demos.length} Testprofile gelöscht, Testnummern entfernt. Übrige Dateien: ${left.n}`);
}

const cmd = process.argv[2];
if (cmd === 'add') await add(process.argv[3]);
else if (cmd === 'remove') await remove();
else {
  console.error('Aufruf: node scripts/demo/seed.mjs add <bilder-ordner> | remove');
  process.exit(2);
}
