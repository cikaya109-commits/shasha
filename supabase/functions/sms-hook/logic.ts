// Reine Regeln der Anmelde-SMS (ohne Netz), damit sie getestet werden können.

export type Lang = 'de' | 'en' | 'fr' | 'tr' | 'ar' | 'ur' | 'id';
export type Check = 'ok' | 'country' | 'banned' | 'per_number' | 'daily_cap' | 'invalid';

const LANG_BY_PREFIX: [string, Lang][] = [
  ['971', 'ar'], ['966', 'ar'], ['974', 'ar'], ['965', 'ar'], ['973', 'ar'], ['968', 'ar'],
  ['212', 'ar'], ['213', 'ar'], ['216', 'ar'], ['20', 'ar'],
  ['41', 'de'], ['49', 'de'], ['43', 'de'],
  ['33', 'fr'], ['32', 'fr'],
  ['90', 'tr'], ['92', 'ur'], ['62', 'id'],
];

export const digitsOf = (phone: string) => phone.replace(/\D/g, '').replace(/^00/, '');

/** Sprache der SMS aus der Vorwahl (längste Vorwahl zuerst); sonst Englisch. */
export function smsLanguage(phone: string): Lang {
  const d = digitsOf(phone);
  const hit = [...LANG_BY_PREFIX].sort((a, b) => b[0].length - a[0].length).find(([p]) => d.startsWith(p));
  return hit ? hit[1] : 'en';
}

const TEXT: Record<Lang, string> = {
  de: 'shayra: Dein Code ist {code}. Gib ihn niemandem weiter.',
  en: 'shayra: Your code is {code}. Do not share it with anyone.',
  fr: 'shayra : ton code est {code}. Ne le partage avec personne.',
  tr: 'shayra: Kodun {code}. Kimseyle paylaşma.',
  ar: 'shayra: رمزك هو {code}. لا تشاركه مع أحد.',
  ur: 'shayra: آپ کا کوڈ {code} ہے۔ کسی کو نہ بتائیں۔',
  id: 'shayra: Kodemu {code}. Jangan berikan ke siapa pun.',
};

export function smsText(lang: Lang, code: string): string {
  return TEXT[lang].replace('{code}', code);
}

/** Text mit Zeichen ausserhalb von GSM (z. B. Arabisch, «ş») muss als Unicode-SMS gehen. */
export function needsUnicode(text: string): boolean {
  return /[^\x20-\x7E\n\r£¥èéùìòÇØøÅåÄäÖöÑñÜüß¿¡àÉ]/.test(text);
}

export const VONAGE_SMS_URL = 'https://rest.nexmo.com/sms/json';
export const SENDER = 'shayra';

export function vonageSmsBody(key: string, secret: string, phone: string, code: string): URLSearchParams {
  const text = smsText(smsLanguage(phone), code);
  const p = new URLSearchParams({ api_key: key, api_secret: secret, from: SENDER, to: digitsOf(phone), text });
  if (needsUnicode(text)) p.set('type', 'unicode');
  return p;
}

/** Vonage antwortet mit messages[].status; «0» heisst gesendet. */
export function vonageSent(body: unknown): boolean {
  const msgs = (body as { messages?: { status?: string }[] } | null)?.messages;
  return Array.isArray(msgs) && msgs.length > 0 && msgs.every((m) => m?.status === '0');
}

/** Antwort an Supabase Auth; die Nachricht kommt bis in die App (siehe src/lib/registration.ts mapError). */
export function hookError(check: Exclude<Check, 'ok'> | 'send_failed'): { status: number; message: string } {
  switch (check) {
    case 'banned': return { status: 403, message: 'phone_blocked' };
    case 'country': return { status: 400, message: 'sms_country_not_supported' };
    case 'invalid': return { status: 400, message: 'invalid phone' };
    case 'per_number':
    case 'daily_cap': return { status: 429, message: 'sms rate limit' };
    default: return { status: 500, message: 'sms_send_failed' };
  }
}

/** Nummernarten (libphonenumber), an die keine Anmelde-SMS geht: Festnetz und Sondernummern. */
const NO_SMS_TYPES = ['FIXED_LINE', 'PREMIUM_RATE', 'SHARED_COST', 'TOLL_FREE', 'UAN', 'VOICEMAIL', 'PAGER'];

/**
 * Keine SMS an Nummern, die es nicht gibt oder die sicher kein Handy sind (spart Guthaben und Tages-Grenze bei Vonage).
 * Unbekannte Art bei gültiger Nummer (z. B. «FIXED_LINE_OR_MOBILE» in den USA) wird durchgelassen.
 */
export function smsAllowedFor(info: { valid: boolean; type?: string } | null): boolean {
  if (!info || !info.valid) return false;
  return !info.type || !NO_SMS_TYPES.includes(info.type);
}

export function asCheck(v: unknown): Check {
  return (['ok', 'country', 'banned', 'per_number', 'daily_cap', 'invalid'] as const).find((c) => c === v) ?? 'invalid';
}

/** Server-Schlüssel: neuer Schlüssel bevorzugt, sonst der alte (wie in den anderen Funktionen). */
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
