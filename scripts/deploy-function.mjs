// Serverfunktion auf Supabase hochladen, ohne Docker und ohne Supabase-CLI.
// Aufruf: node scripts/deploy-function.mjs photos
// Braucht SUPABASE_ACCESS_TOKEN (nur in der Umgebung, nie in Dateien) und SUPABASE_PROJECT_REF (.env).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function env(name) {
  if (process.env[name]) return process.env[name];
  if (existsSync('.env')) {
    const line = readFileSync('.env', 'utf8').split('\n').find((l) => l.startsWith(name + '='));
    if (line) return line.slice(name.length + 1).trim();
  }
  return undefined;
}

const name = process.argv[2];
const verifyJwt = process.argv.includes('--verify-jwt');
const token = env('SUPABASE_ACCESS_TOKEN');
const ref = env('SUPABASE_PROJECT_REF');
if (!name || !token || !ref) {
  console.error('Aufruf: node scripts/deploy-function.mjs <name>  (SUPABASE_ACCESS_TOKEN und SUPABASE_PROJECT_REF nötig)');
  process.exit(1);
}

const dir = join('supabase', 'functions', name);
const files = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
const form = new FormData();
form.append('metadata', JSON.stringify({ entrypoint_path: 'index.ts', name, verify_jwt: verifyJwt }));
for (const f of files) form.append('file', new Blob([readFileSync(join(dir, f))]), f);

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/functions/deploy?slug=${name}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: form,
});
const body = await res.text();
if (!res.ok) {
  console.error(`✘ ${name}: ${res.status} ${body}`);
  process.exit(1);
}
const info = JSON.parse(body);
console.log(`✔ ${name} hochgeladen (Version ${info.version}, Status ${info.status})`);
