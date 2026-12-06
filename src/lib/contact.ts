/**
 * Erkennt Kontaktangaben (Telefon, E-Mail, Link) in Profiltexten.
 * Gleiche Regeln wie private.contact_kind() auf dem Server
 * (supabase/migrations/20261207100000_kontakt_filter.sql). Der Server entscheidet;
 * die App warnt nur vorab, damit niemand umsonst tippt.
 */
export type ContactKind = 'phone' | 'email' | 'link';

const FROM = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹０１２３４５６７８９＠．';
const TO = '012345678901234567890123456789@.';

function normalize(text: string): string {
  let out = '';
  for (const ch of text) {
    const i = [...FROM].indexOf(ch);
    out += i >= 0 ? TO[i] : ch;
  }
  return out.toLowerCase();
}

const EMAIL = /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\]|\{at\})\s*[a-z0-9-]+(\.|\s*\(dot\)\s*|\s*\[dot\]\s*|\s*\(punkt\)\s*)[a-z]{2,}/;
const LINK = /(https?:\/\/|www\.|wa\.me\/|t\.me\/)/;
const DOMAIN = /(^|[^a-z0-9_-])[a-z0-9-]{2,}\.(com|net|org|ch|de|io|app|info|ly|gg|pk|ae|uk|tv|xyz|online|site|shop|biz|link|fr|tr|nl)(?![a-z0-9_])/;
const HANDLE = /(^|[\s(])@[a-z0-9_.]{3,}/;
const DIGIT_RUN = /\+?[0-9][0-9 ().\-/]{6,}[0-9]/g;
const YEARS = /^\s*(19|20)[0-9]{2}\s*[-/]\s*(19|20)[0-9]{2}\s*$/;
const DATE = /^\s*[0-9]{1,2}[./][0-9]{1,2}[./]((19|20)[0-9]{2}|[0-9]{2})\s*$/;

export function contactKind(text: string | null | undefined): ContactKind | null {
  if (!text || text.trim() === '') return null;
  const t = normalize(text);
  if (EMAIL.test(t)) return 'email';
  if (LINK.test(t) || DOMAIN.test(t) || HANDLE.test(t)) return 'link';
  for (const run of t.match(DIGIT_RUN) ?? []) {
    if (run.replace(/[^0-9]/g, '').length >= 8 && !YEARS.test(run) && !DATE.test(run)) return 'phone';
  }
  return null;
}

export const hasContact = (text: string | null | undefined) => contactKind(text) !== null;
