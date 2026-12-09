/**
 * «Profil vollständig X %» und der nächste Tipp (Profil-Karte, Design-Etappe D2).
 * Jeder Punkt zählt gleich viel; der Tipp nennt den ersten fehlenden Punkt.
 */
export type CompletionInput = {
  photoCount: number;
  about: string | null;
  idealPartner: string | null;
  answered: number;
  totalQuestions: number;
  verified: boolean;
  endorsements: number;
};

export const COMPLETION_STEPS = ['photo', 'photos3', 'about', 'ideal', 'values3', 'valuesAll', 'verified', 'endorsement'] as const;
export type CompletionStep = (typeof COMPLETION_STEPS)[number];

const filled = (s: string | null) => !!s && s.trim().length > 0;

export function completion(i: CompletionInput): { percent: number; next: CompletionStep | null } {
  const done: Record<CompletionStep, boolean> = {
    photo: i.photoCount >= 1,
    photos3: i.photoCount >= 3,
    about: filled(i.about),
    ideal: filled(i.idealPartner),
    values3: i.answered >= 3,
    valuesAll: i.totalQuestions > 0 && i.answered >= i.totalQuestions,
    verified: i.verified,
    endorsement: i.endorsements >= 1,
  };
  const count = COMPLETION_STEPS.filter((s) => done[s]).length;
  return { percent: Math.round((count / COMPLETION_STEPS.length) * 100), next: COMPLETION_STEPS.find((s) => !done[s]) ?? null };
}

/** Alter in ganzen Jahren aus JJJJ-MM-TT. */
export function ageOn(birthdate: string | null | undefined, today: Date = new Date()): number | null {
  if (!birthdate || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) return null;
  const [y, m, d] = birthdate.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age -= 1;
  return age;
}
