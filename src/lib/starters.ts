/**
 * Gesprächsstarter: 3 Fragen zum Antippen, solange ich noch nichts geschrieben habe.
 * Passend zu den Gemeinsamkeiten zuerst, der Rest fest pro Match gemischt (bleibt beim Wiederöffnen gleich).
 */
import type { CommonItem } from './commonGround';

export const STARTERS = ['dayOff', 'faith', 'family', 'children', 'future', 'home', 'work', 'travel', 'marriage', 'ramadan', 'languages'] as const;
export type Starter = (typeof STARTERS)[number];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const TOPIC_STARTER: Record<string, Starter> = {
  prayer: 'faith',
  denomination: 'faith',
  children: 'children',
  education: 'children',
  living: 'home',
  future_place: 'home',
  work_family: 'work',
  household: 'marriage',
  conflict: 'marriage',
  mixed_company: 'family',
};

export function pickStarters(matchId: string, common: CommonItem[], count = 3): Starter[] {
  const first: Starter[] = [];
  for (const c of common) {
    if (c.kind === 'topics') c.topics.forEach((t) => TOPIC_STARTER[t] && first.push(TOPIC_STARTER[t]));
    if (c.kind === 'timing') first.push('future');
    if (c.kind === 'languages') first.push('languages');
    if (c.kind === 'relocate' || c.kind === 'country') first.push('home');
  }
  const seed = hash(matchId);
  const rest = [...STARTERS].sort((a, b) => hash(a + seed) - hash(b + seed));
  const out: Starter[] = [];
  for (const s of [...first.slice(0, 1), ...rest]) if (!out.includes(s)) out.push(s);
  return out.slice(0, count);
}
