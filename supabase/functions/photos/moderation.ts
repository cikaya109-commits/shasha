/**
 * Bildprüfung (Sightengine): reine Entscheidungsregeln, ohne Server-Abhängigkeiten (testbar).
 * Modelle: nudity-2.1 (Nacktheit/Freizügigkeit) und face-analysis (echtes Gesicht).
 * Jedes Modell zählt als 1 Operation, also 2 pro Foto.
 */
export const SIGHTENGINE_URL = 'https://api.sightengine.com/1.0/check.json';
export const SIGHTENGINE_MODELS = 'nudity-2.1,face-analysis';

/** Ab diesem Wert gilt eine Klasse als sicher erkannt → ablehnen. */
export const REJECT_AT = 0.6;
/** Ab diesem Wert ist es ein Grenzfall → Moderation entscheidet. */
export const REVIEW_AT = 0.3;
/** Wie oft ein Foto höchstens nachgeprüft wird, wenn Sightengine nicht antwortet. */
export const MAX_CHECK_ATTEMPTS = 5;

type Scores = Record<string, unknown>;

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const get = (obj: unknown, path: string): number =>
  num(path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Scores)[k] : undefined), obj));
const maxOf = (obj: unknown, paths: string[]) => Math.max(0, ...paths.map((p) => get(obj, p)));

/** Eindeutig sexuelle Inhalte. */
const EXPLICIT = ['sexual_activity', 'sexual_display', 'erotica'];
/** Unterwäsche, Bikini, (fast) nackt – in einer Heirats-App nicht erlaubt. */
const REVEALING = [
  'very_suggestive',
  'suggestive_classes.lingerie',
  'suggestive_classes.male_underwear',
  'suggestive_classes.bikini',
  'suggestive_classes.visibly_undressed',
  'suggestive_classes.sextoy',
  'suggestive_classes.cleavage_categories.very_revealing',
  'suggestive_classes.male_chest_categories.very_revealing',
];
/** Nicht verboten, aber ein Mensch soll draufschauen (z. B. Badekleid, freier Oberkörper). */
const BORDERLINE = [
  'suggestive_classes.swimwear_one_piece',
  'suggestive_classes.swimwear_male',
  'suggestive_classes.suggestive_pose',
  'suggestive_classes.suggestive_focus',
  'suggestive_classes.cleavage_categories.revealing',
  'suggestive_classes.male_chest_categories.revealing',
  'suggestive_classes.miniskirt',
  'suggestive_classes.minishort',
  'suggestive_classes.other',
];

export type NudityVerdict = { result: 'ok' } | { result: 'reject'; reason: 'nudity' | 'revealing' } | { result: 'review' };

export function judgeNudity(nudity: unknown): NudityVerdict {
  const explicit = maxOf(nudity, EXPLICIT);
  const revealing = maxOf(nudity, REVEALING);
  if (explicit >= REJECT_AT) return { result: 'reject', reason: 'nudity' };
  if (revealing >= REJECT_AT) return { result: 'reject', reason: 'revealing' };
  if (explicit >= REVIEW_AT || revealing >= REVIEW_AT || maxOf(nudity, BORDERLINE) >= REJECT_AT) return { result: 'review' };
  return { result: 'ok' };
}

export type Cover = 'none' | 'hijab' | 'niqab' | null;

/**
 * Ist auf dem Foto ein echtes, erkennbares Gesicht? (Zeichnungen, Puppen, Masken zählen nicht.)
 * Mit Niqab (eigene Angabe) genügt ein Gesicht, das stark verdeckt ist – nur ganz verdeckt nicht.
 */
export function hasUsableFace(faces: unknown, cover: Cover): boolean {
  if (!Array.isArray(faces)) return false;
  return faces.some((f) => {
    const a = (f as Scores)?.attributes;
    if (get(a, 'angle.back') >= 0.5) return false; // nur Hinterkopf
    if (get(a, 'quality.low') >= 0.5) return false; // kaum erkennbar
    const hidden =
      cover === 'niqab'
        ? get(a, 'obstruction.complete')
        : get(a, 'obstruction.heavy') + get(a, 'obstruction.extreme') + get(a, 'obstruction.complete');
    return hidden < 0.5;
  });
}

export type PhotoDecision =
  | { action: 'reject'; reason: 'nudity' | 'revealing' | 'no_face' }
  | { action: 'pending'; reason: 'review'; hasFace: boolean }
  | { action: 'approve'; hasFace: boolean };

/** Gesamtentscheid für ein Foto. Das Hauptfoto braucht ein Gesicht. */
export function decidePhoto(check: unknown, opts: { isMain: boolean; cover: Cover }): PhotoDecision {
  const c = (check ?? {}) as Scores;
  const nudity = judgeNudity(c.nudity);
  if (nudity.result === 'reject') return { action: 'reject', reason: nudity.reason };
  const hasFace = hasUsableFace(c.faces, opts.cover);
  if (opts.isMain && !hasFace) return { action: 'reject', reason: 'no_face' };
  if (nudity.result === 'review') return { action: 'pending', reason: 'review', hasFace };
  return { action: 'approve', hasFace };
}

/** Antwort von Sightengine einordnen: Ergebnis, oder Fehler (dann später nochmals prüfen). */
export function parseCheckResponse(httpStatus: number, body: unknown): { ok: true; check: Scores } | { ok: false; error: string } {
  const b = (body ?? {}) as Scores;
  if (httpStatus === 200 && b.status === 'success' && typeof b.nudity === 'object' && b.nudity !== null) {
    return { ok: true, check: b };
  }
  const err = (b.error ?? {}) as Scores;
  const type = typeof err.type === 'string' ? err.type : 'unknown';
  const code = typeof err.code === 'number' ? err.code : httpStatus;
  return { ok: false, error: `${type}:${code}` };
}

/**
 * Nach dem Löschen: Positionen lückenlos vergeben. Wurde das Hauptfoto gelöscht und hat das nächste
 * kein Gesicht, rückt das erste Foto mit Gesicht nach vorne.
 */
export function orderAfterDelete<T extends { id: string; position: number; has_face: boolean | null }>(
  rows: T[],
): { id: string; position: number }[] {
  const sorted = [...rows].sort((a, b) => a.position - b.position);
  if (sorted.length > 1 && sorted[0].has_face === false) {
    const i = sorted.findIndex((r) => r.has_face !== false);
    if (i > 0) sorted.unshift(...sorted.splice(i, 1));
  }
  return sorted.map((r, i) => ({ id: r.id, position: i }));
}

/**
 * Wo ist das Gesicht? Ober- und Unterkante (0 = oben, 1 = unten) des grössten erkannten Gesichts.
 * Damit kann die App mittig zuschneiden und nur rücken, wenn sonst der Kopf fehlt.
 */
export function faceSpan(faces: unknown): { face_top: number; face_bottom: number } | null {
  if (!Array.isArray(faces)) return null;
  let best: { top: number; bottom: number; area: number } | null = null;
  for (const f of faces as Record<string, unknown>[]) {
    const [x1, y1, x2, y2] = [f?.x1, f?.y1, f?.x2, f?.y2].map(Number);
    if (![x1, y1, x2, y2].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) || y2 <= y1 || x2 <= x1) continue;
    const area = (x2 - x1) * (y2 - y1);
    if (!best || area > best.area) best = { top: y1, bottom: y2, area };
  }
  return best ? { face_top: Math.round(best.top * 1000) / 1000, face_bottom: Math.round(best.bottom * 1000) / 1000 } : null;
}
