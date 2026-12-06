import fs from 'fs';
import path from 'path';

/** Sicherheitsnetz: Im App-Code darf kein geheimer Schlüssel landen. */
function allFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? allFiles(p) : [p];
  });
}

const root = path.join(__dirname, '..');
const files = [...allFiles(path.join(root, 'src')), path.join(root, 'app.json')];

describe('Keine Geheimnisse im App-Code', () => {
  it.each(files.map((f) => [path.relative(root, f), f]))('%s', (_name, file) => {
    const text = fs.readFileSync(file, 'utf8');
    expect(text).not.toMatch(/SERVICE_ROLE/i); // service_role-Variable
    expect(text).not.toMatch(/sb_secret_/); // neue geheime Supabase-Schlüssel
    expect(text).not.toMatch(/eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/); // fest eingetragene Schlüssel (JWT)
  });
});
