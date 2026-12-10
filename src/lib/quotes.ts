/**
 * Zitate über die Ehe (Koran und Hadith) für die Startseite Entdecken.
 * Alle sehen am selben Tag dasselbe Zitat; alle 3 Tage kommt das nächste.
 * Texte (Übersetzungen) stehen in den Sprachdateien unter «quotes.items.<id>»,
 * auf Arabisch der Originaltext. Vor dem Start von kundiger Seite prüfen lassen.
 */
export type Quote = {
  id: string;
  kind: 'quran' | 'hadith';
  /** Sure:Vers bzw. Sammlung(en) */
  ref: string;
};

export const QUOTES: readonly Quote[] = [
  { id: 'q30_21', kind: 'quran', ref: '30:21' },
  { id: 'q2_187', kind: 'quran', ref: '2:187' },
  { id: 'h_best_family', kind: 'hadith', ref: 'tirmidhi' },
  { id: 'q25_74', kind: 'quran', ref: '25:74' },
  { id: 'h_four', kind: 'hadith', ref: 'bukhari_muslim' },
  { id: 'q51_49', kind: 'quran', ref: '51:49' },
  { id: 'h_character', kind: 'hadith', ref: 'tirmidhi' },
  { id: 'q4_1', kind: 'quran', ref: '4:1' },
  { id: 'h_proposal', kind: 'hadith', ref: 'tirmidhi' },
  { id: 'q24_32', kind: 'quran', ref: '24:32' },
] as const;

export const QUOTE_DAYS = 3;

/** Tagesnummer nach Ortszeit (Tage seit 1.1.1970), damit der Wechsel um Mitternacht passiert. */
export function localDayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

/** Das Zitat für ein Datum: wechselt alle 3 Tage, danach wieder von vorn. */
export function quoteFor(d: Date): Quote {
  const block = Math.floor(localDayNumber(d) / QUOTE_DAYS);
  return QUOTES[((block % QUOTES.length) + QUOTES.length) % QUOTES.length];
}
