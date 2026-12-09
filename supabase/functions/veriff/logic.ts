// Reine Hilfen für die Serverfunktion «veriff» (ohne Netz, mit Jest getestet).

export const VERIFF_API = 'https://stationapi.veriff.com/v1/sessions';
/** Veriff nimmt nur https an: Wegweiser-Seite, die in die App (shayra://verify-done) weiterleitet. */
export const RETURN_URL = 'https://shasha.expo.app/verify-done';

const enc = new TextEncoder();

/** HMAC-SHA256 als Kleinbuchstaben-Hex (so unterschreibt Veriff jede Meldung). */
export async function hmacHex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Vergleich in fester Zeit (verrät über die Dauer nichts). */
export function sameText(a: string, b: string): boolean {
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Ist die Meldung echt von Veriff? (Unterschrift über den unveränderten Inhalt) */
export async function validSignature(secret: string | undefined, body: string, signature: string | null): Promise<boolean> {
  if (!secret || secret.length < 16 || !signature) return false;
  return sameText(await hmacHex(secret, body), signature.trim().toLowerCase());
}

export type Update = {
  ref: string;
  status: string;
  code: number | null;
  birthdate: string | null;
  gender: string | null;
  /** Nur für den Fingerabdruck in der Datenbank – wird nie gespeichert oder protokolliert */
  docCountry: string | null;
  docNumber: string | null;
};

const SESSION = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Meldung von Veriff lesen. Zwei Arten:
 * - Ereignis: { id, action: 'started' | 'submitted', code }
 * - Entscheid: { status: 'success', verification: { id, status, code, person: { dateOfBirth, gender } } }
 * Gibt nur das zurück, was wir brauchen – nie Name, Ausweisnummer oder Bilder.
 */
export function parseWebhook(body: unknown): Update | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const v = b.verification as Record<string, unknown> | undefined;
  if (v && typeof v === 'object') {
    const ref = String(v.id ?? '');
    const status = String(v.status ?? '');
    if (!SESSION.test(ref) || !status) return null;
    const person = (v.person ?? {}) as Record<string, unknown>;
    const dob = typeof person.dateOfBirth === 'string' && DATE.test(person.dateOfBirth) ? person.dateOfBirth : null;
    const g = typeof person.gender === 'string' && /^[MF]$/i.test(person.gender) ? person.gender.toUpperCase() : null;
    const doc = (v.document ?? {}) as Record<string, unknown>;
    const country = typeof doc.country === 'string' && /^[A-Z]{2}$/i.test(doc.country) ? doc.country.toUpperCase() : null;
    const number = typeof doc.number === 'string' && doc.number.length <= 40 ? doc.number : null;
    return { ref, status, code: typeof v.code === 'number' ? v.code : null, birthdate: dob, gender: g, docCountry: country, docNumber: number };
  }
  const ref = String(b.id ?? '');
  const action = String(b.action ?? '');
  if (SESSION.test(ref) && (action === 'started' || action === 'submitted')) {
    return { ref, status: action, code: typeof b.code === 'number' ? b.code : null, birthdate: null, gender: null, docCountry: null, docNumber: null };
  }
  return null;
}

/** Antrag für eine neue Sitzung. Wir schicken nur unsere interne Nummer – keinen Namen. */
export function sessionRequest(userId: string, withCallback: boolean): Record<string, unknown> {
  return {
    verification: {
      vendorData: userId,
      ...(withCallback ? { callback: RETURN_URL } : {}),
    },
  };
}
/** Neue Supabase-Schlüssel: Umgebungsvariable mit JSON {"default": "..."}; sonst der alte Name. */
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
