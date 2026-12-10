// Reine Hilfsfunktionen für «admin-photos» (ohne Netz, mit Jest testbar)

export const LINK_SECONDS = 300; // 5 Minuten
export const MAX_PHOTOS = 50;
export const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:4173', 'http://localhost:8081'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Anfrage { ids: [...] } prüfen: nur Foto-IDs, ohne Doppelte, höchstens 50. */
export function parseIds(body: unknown): { ok: true; ids: string[] } | { ok: false; error: string } {
  const ids = (body as { ids?: unknown })?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_PHOTOS) return { ok: false, error: 'invalid_request' };
  if (!ids.every((id) => typeof id === 'string' && UUID.test(id))) return { ok: false, error: 'invalid_request' };
  return { ok: true, ids: [...new Set(ids as string[])] };
}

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

export function allowedOrigins(env: string | undefined): string[] {
  const list = (env ?? '').split(',').map((o) => o.trim()).filter((o) => /^https?:\/\/[^/\s]+$/.test(o));
  return list.length ? list : DEFAULT_ALLOWED_ORIGINS;
}

/** Die Verwaltung läuft nur im Browser: ohne erlaubte Herkunft keine Fotos. */
export function originAllowed(origin: string | null, allowed: string[]): boolean {
  return !!origin && allowed.includes(origin);
}

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const base: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  return origin && allowed.includes(origin) ? { ...base, 'Access-Control-Allow-Origin': origin } : base;
}
