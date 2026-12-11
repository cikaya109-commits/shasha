/**
 * Werte-Fragebogen: 10 Fragen in 6 Kategorien (Entwurf freigegeben am 6.12.2026,
 * siehe docs/werte-fragebogen-entwurf.md). Die Texte stehen in den Sprachdateien
 * unter values.q.<topic>. Die Antworten sind privat; die Übereinstimmung rechnet
 * nur der Server.
 */
import { supabase } from './supabase';

export const CATEGORIES = ['faith', 'family', 'roles', 'future', 'lifestyle', 'communication'] as const;
export type Category = (typeof CATEGORIES)[number];

export type Question = { id: number; topic: string; category: Category; options: number };

/** Muss mit der Tabelle value_questions übereinstimmen (wird getestet). */
export const QUESTIONS: Question[] = [
  { id: 1, topic: 'prayer', category: 'faith', options: 4 },
  { id: 2, topic: 'denomination', category: 'faith', options: 4 },
  { id: 3, topic: 'children', category: 'family', options: 4 },
  { id: 4, topic: 'living', category: 'family', options: 4 },
  { id: 5, topic: 'work_family', category: 'roles', options: 4 },
  { id: 6, topic: 'household', category: 'roles', options: 4 },
  { id: 7, topic: 'future_place', category: 'future', options: 4 },
  { id: 8, topic: 'education', category: 'future', options: 4 },
  { id: 9, topic: 'mixed_company', category: 'lifestyle', options: 4 },
  { id: 10, topic: 'conflict', category: 'communication', options: 4 },
];

export const IMPORTANCE = ['low', 'important', 'very_important', 'dealbreaker'] as const;
export type Importance = (typeof IMPORTANCE)[number];

export type ValueAnswer = { question_id: number; answer: number; accepted: number[]; importance: Importance };

/** Neue Antwort: alle Antworten akzeptiert, Wichtigkeit «wichtig» – man wählt bewusst ab. */
export function defaultDraft(q: Question): { answer: number | null; accepted: number[]; importance: Importance } {
  return { answer: null, accepted: [], importance: 'important' };
}

/** Akzeptierte Antwort an-/abwählen; mindestens eine bleibt immer ausgewählt. */
export function toggleAccepted(list: number[], option: number): number[] {
  if (list.includes(option)) return list.length > 1 ? list.filter((o) => o !== option) : list;
  return [...list, option].sort((a, b) => a - b);
}

export function isValidAnswer(q: Question, a: { answer: number | null; accepted: number[] }): boolean {
  const inRange = (n: number) => Number.isInteger(n) && n >= 0 && n < q.options;
  return (
    a.answer !== null &&
    inRange(a.answer) &&
    a.accepted.length > 0 &&
    a.accepted.every(inRange) &&
    new Set(a.accepted).size === a.accepted.length
  );
}

/** Hinweis, wenn die eigene Antwort nicht akzeptiert wird (meist ein Versehen). */
// Hinweis erst zeigen, wenn schon etwas angekreuzt ist (am Anfang ist nichts angekreuzt)
export const acceptsOwn = (a: { answer: number | null; accepted: number[] }) =>
  a.answer === null || a.accepted.length === 0 || a.accepted.includes(a.answer);

export async function loadMyAnswers(): Promise<ValueAnswer[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('value_answers').select('question_id, answer, accepted, importance');
  return (data as ValueAnswer[] | null) ?? [];
}

export async function saveAnswer(userId: string, a: ValueAnswer): Promise<boolean> {
  if (!supabase) return false;
  // Erst ändern; gibt es die Antwort noch nicht, neu anlegen.
  // (Kein «upsert», weil die App Besitzer und Frage einer Antwort nie ändern darf.)
  const { answer, accepted, importance } = a;
  const { data, error } = await supabase
    .from('value_answers')
    .update({ answer, accepted, importance })
    .eq('user_id', userId)
    .eq('question_id', a.question_id)
    .select('question_id');
  if (error) return false;
  if (data && data.length > 0) return true;
  const { error: insertError } = await supabase.from('value_answers').insert({ user_id: userId, ...a });
  return !insertError;
}

export async function deleteAnswer(questionId: number): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('value_answers').delete().eq('question_id', questionId);
  return !error;
}
