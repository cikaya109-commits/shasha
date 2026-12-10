#!/usr/bin/env node
/**
 * Datenbank-Werkzeug für Shasha (über die Supabase Management API).
 *
 *   node scripts/db.mjs migrate   → spielt neue Dateien aus supabase/migrations ein
 *   node scripts/db.mjs test      → führt die Sicherheitstests aus supabase/tests aus
 *   node scripts/db.mjs test --pending
 *                                 → wie test, aber noch nicht eingespielte Migrationen
 *                                   werden in jedem Test vorab (zurückdrehbar) ausgeführt
 *
 * Braucht: SUPABASE_ACCESS_TOKEN (persönlicher Token, NIE ins Repository)
 *          SUPABASE_PROJECT_REF  (z. B. in .env, kein Geheimnis)
 *
 * Jeder Test läuft in einer Transaktion, die am Ende zurückgedreht wird:
 * Es bleiben keine Testdaten in der Datenbank.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function readEnvFile() {
  const file = path.join(root, '.env');
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs.readFileSync(file, 'utf8').split('\n')
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}

const env = { ...readEnvFile(), ...process.env };
const token = env.SUPABASE_ACCESS_TOKEN;
const ref = env.SUPABASE_PROJECT_REF;
if (!token || !ref) {
  console.error('SUPABASE_ACCESS_TOKEN und SUPABASE_PROJECT_REF müssen gesetzt sein.');
  process.exit(2);
}

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
  return body;
}

async function pendingMigrations() {
  const exists = await sql(`select to_regclass('supabase_migrations.schema_migrations') is not null as ok`);
  const applied = exists[0].ok
    ? new Set((await sql('select version from supabase_migrations.schema_migrations')).map((r) => r.version))
    : new Set();
  const dir = path.join(root, 'supabase', 'migrations');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
    .filter((f) => !applied.has(f.split('_')[0]))
    .map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
}

async function migrate() {
  await sql(`create schema if not exists supabase_migrations;
             create table if not exists supabase_migrations.schema_migrations
               (version text primary key, statements text[], name text);`);
  const applied = new Set((await sql('select version from supabase_migrations.schema_migrations')).map((r) => r.version));
  const dir = path.join(root, 'supabase', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let count = 0;
  for (const file of files) {
    const [version, ...rest] = file.replace(/\.sql$/, '').split('_');
    if (applied.has(version)) continue;
    const body = fs.readFileSync(path.join(dir, file), 'utf8');
    const name = rest.join('_').replace(/'/g, "''");
    await sql(`begin;\n${body}\n;insert into supabase_migrations.schema_migrations (version, name, statements)
               values ('${version}', '${name}', array[]::text[]);\ncommit;`);
    console.log(`✔ eingespielt: ${file}`);
    count++;
  }
  console.log(count ? `${count} neue Migration(en).` : 'Datenbank ist aktuell.');
}

async function test() {
  const dir = path.join(root, 'supabase', 'tests');
  const pending = process.argv.includes('--pending') ? (await pendingMigrations()).join('\n;\n') : '';
  const prelude = pending + '\n' + fs.readFileSync(path.join(dir, '_helpers.sql'), 'utf8');
  const onlyAt = process.argv.indexOf('--only');            // z. B. --only 190 (nur diese Test-Datei)
  const only = onlyAt > 0 ? process.argv[onlyAt + 1] : '';
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql') && !f.startsWith('_') && f.startsWith(only)).sort();
  let passed = 0;
  let failed = 0;
  for (const file of files) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const cases = text.split(/^-- TEST: /m).slice(1);
    for (const c of cases) {
      const [title, ...lines] = c.split('\n');
      try {
        await sql(`begin;\n${prelude}\n${lines.join('\n')}\nrollback;`);
        console.log(`  ✔ ${title.trim()}`);
        passed++;
      } catch (e) {
        console.log(`  ✘ ${title.trim()}\n      ${String(e.message).split('\n')[0]}`);
        failed++;
      }
    }
  }
  console.log(`\nDatenbank-Tests: ${passed} bestanden, ${failed} fehlgeschlagen`);
  process.exit(failed ? 1 : 0);
}

const cmd = process.argv[2];
if (cmd === 'migrate') await migrate();
else if (cmd === 'test') await test();
else {
  console.error('Aufruf: node scripts/db.mjs migrate|test');
  process.exit(2);
}
