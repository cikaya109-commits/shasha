#!/usr/bin/env node
/**
 * Lädt die Ortsliste (GeoNames, CC BY 4.0) in public.places.
 *
 *   1. https://download.geonames.org/export/dump/cities1000.zip  herunterladen und entpacken
 *   2. https://download.geonames.org/export/dump/admin1CodesASCII.txt herunterladen
 *   3. node scripts/load-places.mjs <cities1000.txt> <admin1CodesASCII.txt>
 *
 * Braucht SUPABASE_ACCESS_TOKEN und SUPABASE_PROJECT_REF (wie scripts/db.mjs).
 * Mehrfach ausführbar: bestehende Orte werden aktualisiert, nie gelöscht
 * (Profile verweisen auf die Orts-ID).
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const envFile = path.join(root, '.env');
const fileEnv = fs.existsSync(envFile)
  ? Object.fromEntries(fs.readFileSync(envFile, 'utf8').split('\n').map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]))
  : {};
const env = { ...fileEnv, ...process.env };
const token = env.SUPABASE_ACCESS_TOKEN;
const ref = env.SUPABASE_PROJECT_REF;
const [citiesFile, adminFile] = process.argv.slice(2);
if (!token || !ref || !citiesFile || !adminFile) {
  console.error('Aufruf: node scripts/load-places.mjs <cities1000.txt> <admin1CodesASCII.txt> (mit SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF)');
  process.exit(2);
}

async function sql(query) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    if (res.ok) return res.json();
    const text = await res.text();
    if (attempt >= 4) throw new Error(`${res.status}: ${text.slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

const regions = new Map(
  fs.readFileSync(adminFile, 'utf8').split('\n').filter(Boolean).map((l) => {
    const [code, name] = l.split('\t');
    return [code, name];
  }),
);

const all = [];
for (const line of fs.readFileSync(citiesFile, 'utf8').split('\n')) {
  if (!line) continue;
  const c = line.split('\t');
  const [id, name, ascii, alt, , , , fcode, country, , admin1, , , , population] = c;
  // Stadtteile (PPLX) weglassen: man wählt die Stadt selbst.
  if (fcode === 'PPLX') continue;
  if (!/^[A-Z]{2}$/.test(country) || !name || name.length > 80) continue;
  const alts = [...new Set((alt || '').split(',').filter((a) => a && a.length <= 80))].join(' ').slice(0, 1500);
  all.push({
    fcode,
    id: Number(id),
    country,
    name,
    region: regions.get(`${country}.${admin1}`) ?? null,
    population: Number(population) || 0,
    words: `${name} ${ascii} ${alts}`,
  });
}
// Nur Städte, keine Dörfer: ab 15'000 Einwohnern, dazu Haupt- und Provinzstädte
// und in jedem Land die 5 grössten Orte (für kleine Länder wie Andorra).
const MIN_POP = 15000;
all.sort((a, b) => a.country.localeCompare(b.country) || b.population - a.population);
const rank = new Map();
const rows = [];
for (const { fcode, ...r } of all) {
  const n = (rank.get(r.country) ?? 0) + 1;
  rank.set(r.country, n);
  if (r.population >= MIN_POP || fcode === 'PPLC' || fcode === 'PPLA' || n <= 5) rows.push(r);
}
console.log(`${rows.length} Städte von ${all.length} Orten`);

let done = 0;
const CHUNK = 1500;
for (let i = 0; i < rows.length; i += CHUNK) {
  const json = JSON.stringify(rows.slice(i, i + CHUNK)).replaceAll('$json$', '');
  await sql(`
    insert into public.places (id, country, name, region, population, search)
    select r.id, r.country, r.name, r.region, r.population, private.place_key(r.words)
      from jsonb_to_recordset($json$${json}$json$::jsonb)
        as r(id integer, country text, name text, region text, population integer, words text)
    on conflict (id) do update set country = excluded.country, name = excluded.name,
      region = excluded.region, population = excluded.population, search = excluded.search;`);
  done += Math.min(CHUNK, rows.length - i);
  if (done % 30000 < CHUNK) console.log(`${done} / ${rows.length}`);
}
console.log('fertig');
