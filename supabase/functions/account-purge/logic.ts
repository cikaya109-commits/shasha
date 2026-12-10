// Reine Hilfsfunktionen für «account-purge» (ohne Netz, darum mit Jest testbar)

/** Neuer Schlüssel (JSON mit default) oder alter Name als Rückfall. */
export function pickKey(jsonKeys: string | undefined, legacy: string | undefined): string | undefined {
  if (jsonKeys) {
    try {
      const parsed = JSON.parse(jsonKeys) as Record<string, string>;
      const value = parsed.default ?? Object.values(parsed)[0];
      if (value) return value;
    } catch {
      /* weiter mit dem alten Namen */
    }
  }
  return legacy;
}

/** Vergleich ohne Zeitunterschied (verrät nichts über das Passwort). */
export function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Nur echte Konto-IDs: schützt davor, aus Versehen einen ganzen Ablage-Ordner zu löschen. */
export function isAccountId(id: unknown): id is string {
  return typeof id === 'string' && UUID.test(id);
}

/** Pfade der eigenen Foto-Ordner (nur Dateien direkt im Ordner <id>/). */
export function folderPaths(id: string, names: (string | null | undefined)[]): string[] {
  return names.filter((n): n is string => !!n && !n.includes('/')).map((n) => `${id}/${n}`);
}

/** In Stücke teilen (die Ablage löscht höchstens ~1000 Dateien pro Aufruf). */
export function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
