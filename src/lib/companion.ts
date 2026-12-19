/**
 * Begleitung im Chat: höchstens eine ruhige Karte, passend zum Alter des Matches.
 * Welche Karte gilt, entscheidet der Server (get_companion_step); er liest keine Inhalte.
 * «Ansehen» oder «Später» blendet die Karte für immer aus (dismiss_companion_step).
 */
import { supabase } from './supabase';

export const COMPANION_STEPS = ['starter', 'wali', 'call', 'nikah', 'family', 'story'] as const;
export type CompanionStep = (typeof COMPANION_STEPS)[number];

export const isCompanionStep = (v: unknown): v is CompanionStep =>
  typeof v === 'string' && (COMPANION_STEPS as readonly string[]).includes(v);

/** Was «Ansehen» tut: Frage ins Textfeld, Anruf starten oder eine Seite öffnen */
export type CompanionAction =
  | { kind: 'draft' }
  | { kind: 'call' }
  | { kind: 'route'; pathname: '/guardians' | '/nikah/[id]' | '/story/[id]'; withMatch: boolean }
  | { kind: 'none' };

export function companionAction(step: CompanionStep): CompanionAction {
  switch (step) {
    case 'starter':
      return { kind: 'draft' };
    case 'wali':
      return { kind: 'route', pathname: '/guardians', withMatch: false };
    case 'call':
      return { kind: 'call' };
    case 'nikah':
      return { kind: 'route', pathname: '/nikah/[id]', withMatch: true };
    case 'story':
      return { kind: 'route', pathname: '/story/[id]', withMatch: true };
    case 'family':
      return { kind: 'none' };
  }
}

export async function loadCompanionStep(matchId: string): Promise<CompanionStep | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_companion_step', { p_match: matchId });
  if (error) return null;
  return isCompanionStep(data) ? data : null;
}

export async function dismissCompanionStep(matchId: string, step: CompanionStep): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('dismiss_companion_step', { p_match: matchId, p_step: step });
  return !error;
}

export async function setCompanionHints(userId: string, value: boolean): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('profiles').update({ companion_hints: value }).eq('id', userId);
  return !error;
}
