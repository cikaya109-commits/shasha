/**
 * Profil-Stärke (nur für mich sichtbar, ändert die Vorschläge nicht).
 * Pflichtangaben zählen 40 %, dazu gewichtete Extras. Tipps: die (höchstens 3) fehlenden Punkte mit dem meisten Gewinn.
 * Gewicht, Einkommen und Kopftuch zählen bewusst nicht.
 */
export type CompletionInput = {
  complete: boolean;
  photoCount: number;
  about: string | null;
  idealPartner: string | null;
  answered: number;
  totalQuestions: number;
  verified: boolean;
  endorsements: number;
};

export const BASE_WEIGHT = 40;
export const ABOUT_LONG = 150;
/** Reihenfolge = Reihenfolge der Tipps bei gleichem Gewicht */
export const COMPLETION_WEIGHTS = {
  values: 15,
  photo2: 10,
  ideal: 10,
  verified: 10,
  photo3: 5,
  aboutLong: 5,
  endorsement: 5,
} as const;
export type CompletionStep = keyof typeof COMPLETION_WEIGHTS;
export const COMPLETION_STEPS = Object.keys(COMPLETION_WEIGHTS) as CompletionStep[];

/** Wohin ein Tipp führt */
export const STEP_TARGET: Record<CompletionStep, { pathname: string; params?: Record<string, string> }> = {
  values: { pathname: '/values', params: { from: 'profile' } },
  photo2: { pathname: '/setup', params: { step: '6' } },
  photo3: { pathname: '/setup', params: { step: '6' } },
  ideal: { pathname: '/setup', params: { step: '5' } },
  aboutLong: { pathname: '/setup', params: { step: '5' } },
  verified: { pathname: '/verify' },
  endorsement: { pathname: '/endorsements' },
};

const len = (s: string | null) => (s ?? '').trim().length;

export function completion(i: CompletionInput): { percent: number; tips: CompletionStep[] } {
  const done: Record<CompletionStep, boolean> = {
    values: i.totalQuestions > 0 && i.answered >= i.totalQuestions,
    photo2: i.photoCount >= 2,
    photo3: i.photoCount >= 3,
    ideal: len(i.idealPartner) > 0,
    aboutLong: len(i.about) >= ABOUT_LONG,
    verified: i.verified,
    endorsement: i.endorsements >= 1,
  };
  const extra = COMPLETION_STEPS.filter((s) => done[s]).reduce((sum, s) => sum + COMPLETION_WEIGHTS[s], 0);
  const percent = (i.complete ? BASE_WEIGHT : 0) + extra;
  const tips = COMPLETION_STEPS.filter((s) => !done[s])
    .sort((a, b) => COMPLETION_WEIGHTS[b] - COMPLETION_WEIGHTS[a])
    .slice(0, 3);
  return { percent, tips };
}

/** Alter in ganzen Jahren aus JJJJ-MM-TT. */
export function ageOn(birthdate: string | null | undefined, today: Date = new Date()): number | null {
  if (!birthdate || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) return null;
  const [y, m, d] = birthdate.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age -= 1;
  return age;
}
