// Regeln der Serverfunktion «tazkiya» ohne Netz und Datenbank (getestet in __tests__/tazkiya.test.ts)

export const RELATIONS = ['imam_teacher', 'employer', 'family_friend', 'study', 'neighborhood'] as const;
export type Relation = (typeof RELATIONS)[number];

/** Höchstens so viele SMS pro Person, die eingeladen hat: [Anzahl, Sekunden] */
export const SMS_RATE_LIMITS: [number, number][] = [
  [5, 3600],
  [10, 86400],
];
export const TEST_CODE = '123456';
export const VONAGE_VERIFY_URL = 'https://api.nexmo.com/v2/verify';

/** Fehler, die die Datenbank melden darf und die die Webseite anzeigen kann */
export const KNOWN_ERRORS = [
  'invalid_invite', 'invite_expired', 'family_not_allowed', 'invalid_phone', 'own_phone', 'invalid_relation',
  'invalid_years', 'invalid_name', 'invalid_text', 'contact_not_allowed', 'text_not_allowed', 'already_endorsed',
  'phone_limit', 'verification_invalid', 'code_expired', 'too_many_attempts', 'country_not_supported', 'sms_paused',
] as const;
export type KnownError = (typeof KNOWN_ERRORS)[number] | 'wrong_code' | 'code_pending' | 'rate_limited' | 'sms_failed' | 'bad_request';

/** Fehlertext aus der Datenbank (z. B. «own_phone») auf einen bekannten Fehler abbilden. */
export function dbError(message: string | undefined): KnownError | null {
  const m = (message ?? '').trim();
  return (KNOWN_ERRORS as readonly string[]).includes(m) ? (m as KnownError) : null;
}

const TOKEN = /^[A-Za-z0-9_-]{40,60}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Telefonnummer: nur Ziffern, ohne «+» oder «00», 7–15 Ziffern, nicht mit 0 beginnend */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let d = input.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  return /^[1-9][0-9]{6,14}$/.test(d) ? d : null;
}

export type Details = {
  token: string;
  phone: string;
  firstName: string;
  lastName: string;
  relation: Relation;
  years: number;
  text: string;
  notFamily: boolean;
};

export type Job =
  | { action: 'info'; token: string }
  | ({ action: 'send'; lang: string } & Details)
  | ({ action: 'confirm'; verification: string; code: string } & Details);

const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);

/** Anfrage der Webseite prüfen (Form und Länge). Die Inhaltsregeln prüft danach die Datenbank. */
export function parseJob(body: unknown): Job | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const token = typeof b.token === 'string' && TOKEN.test(b.token) ? b.token : null;
  if (!token) return null;
  if (b.action === 'info') return { action: 'info', token };
  if (b.action !== 'send' && b.action !== 'confirm') return null;
  const phone = normalizePhone(b.phone);
  const firstName = str(b.firstName, 60);
  const lastName = str(b.lastName, 60);
  const text = str(b.text, 1000);
  const relation = (RELATIONS as readonly string[]).includes(b.relation as string) ? (b.relation as Relation) : null;
  const years = typeof b.years === 'number' && Number.isInteger(b.years) ? b.years : null;
  if (!phone || firstName === null || lastName === null || text === null || !relation || years === null) return null;
  const details: Details = { token, phone, firstName, lastName, relation, years, text, notFamily: b.notFamily === true };
  if (b.action === 'send') return { action: 'send', lang: typeof b.lang === 'string' ? b.lang.slice(0, 2) : 'en', ...details };
  const verification = typeof b.verification === 'string' && UUID.test(b.verification) ? b.verification : null;
  const code = typeof b.code === 'string' && /^[0-9]{4,10}$/.test(b.code.trim()) ? b.code.trim() : null;
  if (!verification || !code) return null;
  return { action: 'confirm', verification, code, ...details };
}

/** Parameter für die Datenbank-Funktion redeem_endorsement */
export function redeemArgs(d: Details, dryRun: boolean) {
  return {
    p_token: d.token,
    p_phone: d.phone,
    p_first_name: d.firstName,
    p_last_name: d.lastName,
    p_relation: d.relation,
    p_years: d.years,
    p_text: d.text,
    p_not_family: d.notFamily,
    p_dry_run: dryRun,
  };
}

/** Sprache der SMS bei Vonage (Urdu gibt es dort nicht → Englisch) */
export function vonageLocale(lang: string): string {
  return ({ de: 'de-de', en: 'en-gb', fr: 'fr-fr', tr: 'tr-tr', ar: 'ar-xa', id: 'id-id' } as Record<string, string>)[lang] ?? 'en-gb';
}

export function vonageStartBody(phone: string, lang: string | null) {
  return {
    brand: 'shayra',
    code_length: 6,
    channel_timeout: 300,
    ...(lang ? { locale: vonageLocale(lang) } : {}),
    workflow: [{ channel: 'sms', to: phone }],
  };
}

/** Antwort von Vonage beim Verschicken */
export function vonageStartResult(status: number, body: unknown): { ok: true; requestId: string } | { ok: false; error: KnownError } {
  const id = (body as { request_id?: unknown } | null)?.request_id;
  if ((status === 200 || status === 202) && typeof id === 'string' && id) return { ok: true, requestId: id };
  if (status === 409) return { ok: false, error: 'code_pending' };
  if (status === 429) return { ok: false, error: 'rate_limited' };
  if (status === 422 || status === 400) return { ok: false, error: 'invalid_phone' };
  return { ok: false, error: 'sms_failed' };
}

/** Antwort von Vonage beim Prüfen des Codes */
export function vonageCheckResult(status: number, body: unknown): 'ok' | KnownError {
  const s = (body as { status?: unknown } | null)?.status;
  if (status === 200 && (s === undefined || s === 'completed')) return 'ok';
  if (status === 400) return 'wrong_code';
  if (status === 404 || status === 410) return 'code_expired';
  if (status === 429) return 'too_many_attempts';
  return 'sms_failed';
}

/** Testnummer: fester Code, keine SMS */
export function testCodeOk(code: string): boolean {
  return code === TEST_CODE;
}

// ---------------------------------------------------------------
// Herkunft (CORS): wie in photo-links. Hier ruft die Webseite für Bürgende an, also ein Browser.
// ---------------------------------------------------------------
export const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:4173', 'http://localhost:8081'];

export function allowedOrigins(env: string | undefined): string[] {
  const list = (env ?? '').split(',').map((o) => o.trim()).filter((o) => /^https?:\/\/[^/\s]+$/.test(o));
  return list.length ? list : DEFAULT_ALLOWED_ORIGINS;
}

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
