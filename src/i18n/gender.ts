import type { Gender } from '@/theme/tokens';

/**
 * Texte mit er/sie (SPEC: «Texte: Melden, Anruf usw. mit sie/ihr bzw. er/ihn»).
 * In den Sprachdateien gibt es solche Texte doppelt: `schluessel_female` und
 * `schluessel_male`. i18next wählt über `context` die richtige Variante.
 */

/** Frauen sehen nur Männer, Männer nur Frauen (SPEC «Wer wen sieht»). */
export function otherGender(gender: Gender): Gender {
  return gender === 'female' ? 'male' : 'female';
}

/** Kontext für Texte über die ANDERE Person (z. B. «wenn sie/er auch Interesse zeigt»). */
export function aboutOther(gender: Gender) {
  return { context: otherGender(gender) };
}

/** Kontext für Texte über MICH (z. B. «Mein idealer Partner» / «Meine ideale Partnerin»). */
export function aboutMe(gender: Gender) {
  return { context: gender };
}
