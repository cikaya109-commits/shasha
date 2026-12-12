/**
 * «Fragen vor der Nikah»: 12 Themen pro Match. Jede Person hakt ab, was besprochen ist; beide sehen beide Häkchen.
 * Nur über die Serverfunktionen get_nikah_topics / set_nikah_topic.
 */
import { supabase } from './supabase';

export const NIKAH_TOPICS = ['faith', 'family', 'children', 'home', 'money', 'work', 'roles', 'conflict', 'health', 'past', 'lifestyle', 'wedding'] as const;
export type NikahTopic = (typeof NIKAH_TOPICS)[number];
export type NikahState = Record<NikahTopic, { me: boolean; other: boolean }>;

export function emptyNikahState(): NikahState {
  return Object.fromEntries(NIKAH_TOPICS.map((t) => [t, { me: false, other: false }])) as NikahState;
}

export function toNikahState(rows: { topic: string; me: boolean; other: boolean }[]): NikahState {
  const s = emptyNikahState();
  for (const r of rows) if ((NIKAH_TOPICS as readonly string[]).includes(r.topic)) s[r.topic as NikahTopic] = { me: !!r.me, other: !!r.other };
  return s;
}

/** Wie viele Themen haben beide abgehakt? */
export const bothDone = (s: NikahState) => NIKAH_TOPICS.filter((t) => s[t].me && s[t].other).length;

export async function loadNikah(matchId: string): Promise<NikahState | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_nikah_topics', { p_match: matchId });
  if (error) return null;
  return toNikahState((data ?? []) as { topic: string; me: boolean; other: boolean }[]);
}

export async function setNikah(matchId: string, topic: NikahTopic, done: boolean): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('set_nikah_topic', { p_match: matchId, p_topic: topic, p_done: done });
  return !error;
}
