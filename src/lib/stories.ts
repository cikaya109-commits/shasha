/**
 * Erfolgsgeschichten: eine Person aus einem Match schreibt, die andere stimmt zu,
 * die Verwaltung prüft. Jede Person kann jederzeit zurückziehen.
 */
import { supabase } from './supabase';

export const STORY_MIN = 20;
export const STORY_MAX = 600;
export const STORY_EXTRA_MAX = 40;

export type NameMode = 'initial' | 'first_name';
export type StoryStatus = 'waiting' | 'review' | 'approved' | 'rejected' | 'declined' | 'withdrawn';
export type MatchStory = {
  status: StoryStatus;
  mine: boolean;
  story: string;
  city: string | null;
  nikah: string | null;
  names: string;
  my_public: boolean | null;
  created_at: string;
};
export type PublicStory = { id: string; names: string; city: string | null; nikah: string | null; story: string; approved_at: string };
export type StoryError = 'story_length' | 'story_contact' | 'story_not_allowed' | 'story_exists' | 'not_available' | 'too_many_attempts' | 'generic';

export const cleanStory = (text: string) => text.replace(/\s+/g, ' ').trim();
export const storyLengthOk = (text: string) => {
  const n = cleanStory(text).length;
  return n >= STORY_MIN && n <= STORY_MAX;
};
/** «A.» oder «Amina» – so wie der Server es speichert */
export const nameFor = (firstName: string, mode: NameMode) => {
  const n = firstName.trim();
  return mode === 'first_name' ? n : `${n.charAt(0).toUpperCase()}.`;
};
/** Geschichte aktiv (wartet, in Prüfung, freigegeben) → zurückziehen möglich */
export const storyActive = (s: MatchStory | null) => !!s && ['waiting', 'review', 'approved'].includes(s.status);

export function storyErrorOf(v: unknown): StoryError {
  const m = typeof v === 'string' ? v : '';
  for (const e of ['story_length', 'story_contact', 'story_not_allowed', 'story_exists', 'not_available', 'too_many_attempts'] as const) {
    if (m.includes(e)) return e;
  }
  return 'generic';
}

type Res = { ok: true } | { ok: false; error: StoryError };
const result = (data: unknown, error: { message: string } | null): Res => {
  if (error) return { ok: false, error: storyErrorOf(error.message) };
  const d = (data ?? {}) as { ok?: boolean; error?: string };
  return d.ok ? { ok: true } : { ok: false, error: storyErrorOf(d.error) };
};

export async function loadMatchStory(matchId: string): Promise<{ ok: true; story: MatchStory | null } | { ok: false }> {
  if (!supabase) return { ok: false };
  const { data, error } = await supabase.rpc('get_story_for_match', { p_match: matchId });
  return error ? { ok: false } : { ok: true, story: (data as MatchStory | null) ?? null };
}

export async function startStory(
  matchId: string,
  input: { story: string; city: string; nikah: string; nameMode: NameMode; website: boolean },
): Promise<Res> {
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('start_success_story', {
    p_match: matchId,
    p_story: cleanStory(input.story),
    p_city: cleanStory(input.city) || null,
    p_nikah: cleanStory(input.nikah) || null,
    p_name_mode: input.nameMode,
    p_public: input.website,
  });
  return result(data, error);
}

export async function answerStory(matchId: string, accept: boolean, nameMode: NameMode, website: boolean): Promise<Res> {
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('answer_success_story', { p_match: matchId, p_accept: accept, p_name_mode: nameMode, p_public: website });
  return result(data, error);
}

export async function withdrawStory(matchId: string): Promise<Res> {
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('withdraw_success_story', { p_match: matchId });
  return result(data, error);
}

export async function loadStories(): Promise<PublicStory[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_success_stories', { p_web: false });
  return error || !Array.isArray(data) ? [] : (data as PublicStory[]);
}
