#!/usr/bin/env node
/**
 * Testnummern mit festem SMS-Code (nur zum Testen, NIE im Betrieb).
 *
 *   node scripts/test-phones.mjs status            → zeigt Anzahl und Ablaufdatum
 *   node scripts/test-phones.mjs until 2027-01-31  → Ablaufdatum setzen (höchstens 90 Tage voraus)
 *   node scripts/test-phones.mjs off               → ALLE Testnummern entfernen (vor dem Start!)
 *
 * Braucht SUPABASE_ACCESS_TOKEN (nur in der Umgebung) und SUPABASE_PROJECT_REF (.env).
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const envFile = fs.existsSync(path.join(root, '.env'))
  ? Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n').map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]))
  : {};
const env = { ...envFile, ...process.env };
if (!env.SUPABASE_ACCESS_TOKEN || !env.SUPABASE_PROJECT_REF) {
  console.error('SUPABASE_ACCESS_TOKEN und SUPABASE_PROJECT_REF müssen gesetzt sein.');
  process.exit(2);
}
const url = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/config/auth`;
const headers = { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' };
const MAX_DAYS = 90;

const cfg = await (await fetch(url, { headers })).json();
const pairs = (cfg.sms_test_otp ?? '').split(',').filter(Boolean);
const [cmd, arg] = process.argv.slice(2);

async function patch(body) {
  const r = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
}

if (cmd === 'status' || !cmd) {
  console.log(`${pairs.length} Testnummern, gültig bis ${cfg.sms_test_otp_valid_until ?? '–'}`);
} else if (cmd === 'until') {
  const d = new Date(`${arg}T00:00:00Z`);
  const days = (d.getTime() - Date.now()) / 86400000;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(arg ?? '') || Number.isNaN(days) || days <= 0 || days > MAX_DAYS) {
    console.error(`Datum als JJJJ-MM-TT angeben, in der Zukunft und höchstens ${MAX_DAYS} Tage voraus.`);
    process.exit(1);
  }
  await patch({ sms_test_otp: cfg.sms_test_otp, sms_test_otp_valid_until: d.toISOString() });
  console.log(`Testnummern gültig bis ${arg}.`);
} else if (cmd === 'off') {
  await patch({ sms_test_otp: '', sms_test_otp_valid_until: null });
  console.log('Alle Testnummern entfernt.');
} else {
  console.error('Befehl: status | until JJJJ-MM-TT | off');
  process.exit(1);
}
