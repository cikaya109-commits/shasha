// Reine Regeln der Serverfunktion «voice» (ohne Netzwerk), damit sie getestet werden können.

/** 1,5 MB reicht für 60 s bei 64 kbit/s mit Reserve. */
export const MAX_VOICE_BYTES = 1_572_864;
export const MIN_VOICE_BYTES = 200;
/** Links zum Abspielen gelten 5 Minuten. */
export const VOICE_LINK_SECONDS = 300;
export const MAX_LINK_PATHS = 50;

export type AudioFormat = { ext: 'm4a' | 'webm' | 'ogg' | 'aac'; mime: string };

/** Erkennt das Audio-Format am Dateianfang. Alles andere ist keine erlaubte Audiodatei. */
export function sniffAudio(b: Uint8Array): AudioFormat | null {
  if (b.length < 12) return null;
  // MP4/M4A: «ftyp» ab Byte 4, mit einer Audio-Marke
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (['M4A ', 'M4B ', 'mp42', 'isom', 'mp41', 'iso2', 'iso4', 'iso5', 'iso6', 'dash', '3gp4', '3gp5', '3gp6', 'qt  '].includes(brand)) {
      return { ext: 'm4a', mime: 'audio/mp4' };
    }
    return null;
  }
  // WebM/Matroska (EBML)
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: 'webm', mime: 'audio/webm' };
  // Ogg
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return { ext: 'ogg', mime: 'audio/ogg' };
  // AAC (ADTS)
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return { ext: 'aac', mime: 'audio/aac' };
  return null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type SendParams = { ok: true; match: string; duration: number } | { ok: false; error: 'invalid_request' | 'invalid_duration' };

/** Match und Dauer aus der Adresse: ?match=<uuid>&duration=<1–60> */
export function parseSendParams(url: URL): SendParams {
  const match = (url.searchParams.get('match') ?? '').toLowerCase();
  if (!UUID.test(match)) return { ok: false, error: 'invalid_request' };
  const raw = url.searchParams.get('duration') ?? '';
  if (!/^[0-9]{1,2}$/.test(raw)) return { ok: false, error: 'invalid_duration' };
  const duration = Number(raw);
  if (duration < 1 || duration > 60) return { ok: false, error: 'invalid_duration' };
  return { ok: true, match, duration };
}

const PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(m4a|mp4|aac|webm|ogg)$/;

/** { paths: [...] } – höchstens 50 gültige Dateipfade, doppelte entfernt. */
export function parseLinkPaths(body: unknown): { ok: true; paths: string[] } | { ok: false; error: 'invalid_request' } {
  const list = (body as { paths?: unknown } | null)?.paths;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_LINK_PATHS) return { ok: false, error: 'invalid_request' };
  if (!list.every((p) => typeof p === 'string' && PATH.test(p))) return { ok: false, error: 'invalid_request' };
  return { ok: true, paths: [...new Set(list as string[])] };
}

/** Fehler aus der Datenbank in kurze Codes für die App übersetzen. */
export function mapDbError(message: string | undefined): string {
  const known = ['not_available', 'too_many_messages', 'daily_limit', 'invalid_duration', 'invalid_audio'];
  return known.find((k) => message?.includes(k)) ?? 'db_failed';
}

export const statusFor = (code: string) =>
  code === 'not_available' ? 403 : code === 'too_many_messages' || code === 'daily_limit' ? 429 : code === 'db_failed' ? 500 : 400;

/** Neuer Schlüssel (JSON-Liste) bevorzugt, alter Schlüssel als Rückfall. */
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

// ---------------------------------------------------------------
// Herkunft (CORS): Die Handy-App schickt keine «Origin». Browser schon – dann nur erlaubte Seiten
// (Vorschau auf dem eigenen Rechner, später die eigene Webseite). Fremde Webseiten werden abgewiesen.
// ---------------------------------------------------------------
export const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:4173', 'http://localhost:8081'];

export function allowedOrigins(env: string | undefined): string[] {
  const list = (env ?? '').split(',').map((o) => o.trim()).filter((o) => /^https?:\/\/[^/\s]+$/.test(o));
  return list.length ? list : DEFAULT_ALLOWED_ORIGINS;
}

/** null = keine Origin (Handy-App) oder erlaubt; 'forbidden' = fremde Webseite. */
export function checkOrigin(origin: string | null, allowed: string[]): 'ok' | 'forbidden' {
  if (!origin) return 'ok';
  return allowed.includes(origin) ? 'ok' : 'forbidden';
}

export function corsHeaders(origin: string | null, allowed: string[], methods: string): Record<string, string> {
  const base: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': methods,
    Vary: 'Origin',
  };
  return origin && allowed.includes(origin) ? { ...base, 'Access-Control-Allow-Origin': origin } : base;
}
