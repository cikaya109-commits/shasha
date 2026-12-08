/**
 * Erkennt Kontaktangaben (Telefon, E-Mail, Link) in Profiltexten.
 * Gleiche Regeln wie private.contact_kind() auf dem Server
 * (supabase/migrations/20261207100000_kontakt_filter.sql). Der Server entscheidet;
 * die App warnt nur vorab, damit niemand umsonst tippt.
 */
export type ContactKind = 'phone' | 'email' | 'link';

const FROM = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹０１２３４５６７８９＠．';
const TO = '012345678901234567890123456789@.';

/** Wie private.clean_text(): besondere Leerzeichen → normal, unsichtbare Tricks weg. */
const SPACES = /[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/g;
const INVISIBLE = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B\u202A-\u202E\u2060-\u2064\u2066-\u2069\u206A-\u206F\u3164\uFEFF\uFFA0]/g;
const INVISIBLE_REST = /[\u200C-\u200F\uFE00-\uFE0F]/g;

export const cleanText = (text: string) => text.replace(SPACES, ' ').replace(INVISIBLE, '');
export const stripInvisible = (text: string) => cleanText(text).replace(INVISIBLE_REST, '');

function normalize(text: string): string {
  text = stripInvisible(text);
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
const EMAIL_WORDS = /[a-z0-9._%+-]+\s+(at|ät)\s+[a-z0-9-]+\s*(\.|\s(dot|punkt|point|nokta|titik)\s)\s*[a-z]{2,}/;
const MAIL_PROVIDER = /\b(gmail|googlemail|hotmail|yahoo|icloud|gmx|bluewin|protonmail|yandex)\b/;
const APPS = '(instagram|insta|ig|snapchat|snap|telegram|tg|whatsapp|signal|tiktok|facebook|fb|discord|viber|wechat)';
const APPS_LONG = '(instagram|insta|snapchat|snap|telegram|whatsapp|signal|tiktok|facebook|discord|viber|wechat)';
const SOCIAL = [
  new RegExp(`\\b${APPS}\\b\\s*@\\s*[a-z0-9_.]{3,}`),
  new RegExp(`\\b${APPS}\\b\\s*[:=]\\s*@?[a-z0-9_.]{3,}\\s*([.!]\\s*)?($|\\n)`),
  new RegExp(`\\b${APPS}\\b\\s*[:=]\\s*@?[a-z0-9_.]*[0-9_.][a-z0-9_.]*[a-z0-9]`),
  new RegExp(`\\b${APPS_LONG}\\b\\s+@?[a-z0-9_.]*[0-9_.][a-z0-9_.]*[a-z0-9]`),
  new RegExp(`[a-z0-9_.]*[a-z][a-z0-9_.]*[0-9_][a-z0-9_.]*\\s+(auf|on|bei|sur|in|im|di|da|en)\\s+${APPS_LONG}\\b`),
];
/** Ziffern als Wörter (de, en, fr, tr, id) */
const NUMBER_WORDS: Record<string, number> = {
  null: 0, eins: 1, ein: 1, eine: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  zéro: 0, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9,
  sıfır: 0, sifir: 0, bir: 1, iki: 2, üç: 3, uc: 3, dört: 4, dort: 4, beş: 5, bes: 5, altı: 6, alti: 6, yedi: 7, sekiz: 8, dokuz: 9,
  nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
};
const PUNCT = /^[,.;:!?()-]+|[,.;:!?()-]+$/g;
const DIGIT_RUN = /\+?[0-9][0-9 ().\-/]{6,}[0-9]/g;
const LOOKALIKE_RUN = /\+?[0-9oil|][0-9oil| ().\-/]{6,}[0-9oil|]/g;
const YEARS = /^\s*(19|20)[0-9]{2}\s*[-/]\s*(19|20)[0-9]{2}\s*$/;
const DATE = /^\s*[0-9]{1,2}[./][0-9]{1,2}[./]((19|20)[0-9]{2}|[0-9]{2})\s*$/;

export function contactKind(text: string | null | undefined): ContactKind | null {
  if (!text || text.trim() === '') return null;
  const t = normalize(text);
  if (EMAIL.test(t) || EMAIL_WORDS.test(t) || MAIL_PROVIDER.test(t)) return 'email';
  if (LINK.test(t) || DOMAIN.test(t) || HANDLE.test(t)) return 'link';
  if (SOCIAL.some((r) => r.test(t))) return 'link';
  const digits = (x: string) => x.replace(/[^0-9]/g, '').length;
  const words = t
    .split(/\s+/)
    .map((tok) => {
      const n = NUMBER_WORDS[tok.replace(PUNCT, '')];
      return n === undefined ? tok : String(n);
    })
    .join(' ');
  for (const text of [t, words]) {
    for (const run of text.match(DIGIT_RUN) ?? []) {
      if (digits(run) >= 8 && !YEARS.test(run) && !DATE.test(run)) return 'phone';
    }
  }
  for (const run of t.match(LOOKALIKE_RUN) ?? []) {
    const fixed = run.replace(/o/g, '0').replace(/[il|]/g, '1');
    if (/[0-9][oil|]|[oil|][0-9]/.test(run) && digits(run) >= 5 && digits(fixed) >= 8 && !YEARS.test(fixed) && !DATE.test(fixed)) return 'phone';
  }
  return null;
}

export const hasContact = (text: string | null | undefined) => contactKind(text) !== null;
