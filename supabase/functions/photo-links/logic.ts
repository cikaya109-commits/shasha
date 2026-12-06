// Reine Logik der Serverfunktion «photo-links» (ohne Deno, damit Jest sie testen kann).

/** So lange gilt ein Foto-Link (Sekunden). Fest auf dem Server, die App kann es nicht ändern. */
export const LINK_SECONDS = 300;

/** Höchstens so viele Profile pro Anfrage (25 Tagesvorschläge + Reserve). */
export const MAX_OWNERS = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Anfrage prüfen: { owners: [uuid, …] } → bereinigte Liste oder Fehler. */
export function parseOwners(body: unknown): { ok: true; owners: string[] } | { ok: false; error: 'invalid_request' } {
  const owners = (body as { owners?: unknown } | null)?.owners;
  if (!Array.isArray(owners) || owners.length === 0 || owners.length > MAX_OWNERS) return { ok: false, error: 'invalid_request' };
  if (!owners.every((o) => typeof o === 'string' && UUID.test(o))) return { ok: false, error: 'invalid_request' };
  return { ok: true, owners: [...new Set(owners.map((o) => (o as string).toLowerCase()))] };
}

/** Neuer Schlüssel aus SUPABASE_*_KEYS ({"default":"…"}), sonst alter Schlüssel als Rückfall. */
export function pickKey(keysJson: string | undefined, legacy: string | undefined): string | undefined {
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, string>;
      const key = keys.default ?? Object.values(keys)[0];
      if (key) return key;
    } catch {
      /* Rückfall unten */
    }
  }
  return legacy;
}

export type AccessRow = {
  owner_id: string;
  photo_id: string;
  position: number;
  status: string;
  full_path: string | null;
  blur_path: string | null;
};

export type PhotoLink = { owner: string; id: string; position: number; status: string; full: string | null; blur: string | null };

/** Freigabe-Zeilen und signierte Links zusammenführen. */
export function combine(rows: AccessRow[], fullLinks: Map<string, string>, blurLinks: Map<string, string>): PhotoLink[] {
  return rows.map((r) => ({
    owner: r.owner_id,
    id: r.photo_id,
    position: r.position,
    status: r.status,
    full: r.full_path ? fullLinks.get(r.full_path) ?? null : null,
    blur: r.blur_path ? blurLinks.get(r.blur_path) ?? null : null,
  }));
}
