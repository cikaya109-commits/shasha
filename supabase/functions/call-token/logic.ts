// Reine Regeln der Serverfunktion «call-token» (ohne Netzwerk), damit sie getestet werden können.

/** Anmelde-Schlüssel für Stream gilt 2 Stunden (die App holt bei Bedarf einen neuen). */
export const TOKEN_SECONDS = 2 * 60 * 60;
/** Klingeln endet nach 30 Sekunden. */
export const RING_TIMEOUT_MS = 30_000;
/** Video höchstens in HD (720p): halber Preis gegenüber Full HD, auf dem Handy genug. */
export const VIDEO_RESOLUTION = { width: 1280, height: 720, bitrate: 1_500_000 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type Request =
  | { ok: true; mode: 'connect' }
  | { ok: true; mode: 'call'; callId: string }
  | { ok: false; error: 'invalid_request' };

/** { mode: 'connect' } = nur anmelden (um Anrufe zu empfangen); { mode: 'call', call_id } = für einen Anruf */
export function parseRequest(body: unknown): Request {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'invalid_request' };
  const b = body as { mode?: unknown; call_id?: unknown };
  if (b.mode === 'connect') return { ok: true, mode: 'connect' };
  if (b.mode === 'call' && typeof b.call_id === 'string' && UUID.test(b.call_id.toLowerCase())) {
    return { ok: true, mode: 'call', callId: b.call_id.toLowerCase() };
  }
  return { ok: false, error: 'invalid_request' };
}

export type CallRow = {
  call_id: string;
  kind: 'audio' | 'video';
  caller_id: string;
  callee_id: string;
  status: 'ringing' | 'active';
  max_seconds: number;
  caller_name: string | null;
  callee_name: string | null;
};

/** Anruf bei Stream: genau zwei Mitglieder, höchstens max_seconds, Video nur wenn Videoanruf, nie Aufnahme. */
export function callBody(row: CallRow, ring: boolean) {
  const video = row.kind === 'video';
  return {
    ring,
    // Für die Anrufanzeige (iPhone/Android): «Video» oder «Audio»
    video,
    data: {
      created_by_id: row.caller_id,
      members: [{ user_id: row.caller_id }, { user_id: row.callee_id }],
      settings_override: {
        limits: { max_duration_seconds: Math.max(30, Math.floor(row.max_seconds)), max_participants: 2 },
        audio: { mic_default_on: true, default_device: video ? 'speaker' : 'earpiece' },
        video: { enabled: video, camera_default_on: video, target_resolution: VIDEO_RESOLUTION },
        screensharing: { enabled: false },
        recording: { mode: 'disabled' },
        transcription: { mode: 'disabled' },
        ring: { auto_cancel_timeout_ms: RING_TIMEOUT_MS, incoming_call_timeout_ms: RING_TIMEOUT_MS },
      },
    },
  };
}

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const enc = new TextEncoder();

/** JWT mit HS256 (so verlangt es Stream). */
export async function signJwt(payload: Record<string, unknown>, secret: string): Promise<string> {
  const head = b64url(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${head}.${body}`)));
  return `${head}.${body}.${b64url(sig)}`;
}

export function userTokenPayload(userId: string, nowSeconds: number) {
  return { user_id: userId, iat: nowSeconds - 5, exp: nowSeconds + TOKEN_SECONDS };
}

/** Neue Supabase-Schlüssel (JSON) oder alter Einzelschlüssel. */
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
