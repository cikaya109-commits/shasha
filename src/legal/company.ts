/**
 * Angaben zur Anbieterin – an EINER Stelle, damit Platzhalter nur hier ersetzt werden müssen.
 * Platzhalter in [ECKIGEN KLAMMERN] vor dem Start ausfüllen (siehe PROGRESS.md).
 */
export const COMPANY = {
  name: 'UniCKat Aesthetics GmbH',
  address: 'Seestrasse 7, 6354 Vitznau, Schweiz',
  email: 'support@unickataesthetics.ch',
  uid: 'CH-412.295.695',
  web: 'https://shasha.expo.app',
} as const;

/** Stand der Texte (bei jeder Änderung anpassen; neue Fassung = neue Zustimmung in der App). */
export const LEGAL_UPDATED = '10.12.2026';

/** Gibt es noch Platzhalter? (Test schlägt Alarm, sobald LEGAL_FINAL gesetzt ist) */
export const LEGAL_FINAL = false;

export function hasPlaceholders(text: string): boolean {
  return /\[[A-ZÄÖÜ -]+ FOLGT\]/.test(text);
}
