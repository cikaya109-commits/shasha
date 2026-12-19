/**
 * Ramadan und Eid: Welcher Feiertag ist heute? (Zeiträume stehen auf dem Server, Mondsichtung)
 */
import { supabase } from './supabase';

export type Festive = 'ramadan' | 'eid_fitr' | 'eid_adha';
export const FESTIVE_KINDS: readonly Festive[] = ['ramadan', 'eid_fitr', 'eid_adha'];

export const festiveOf = (v: unknown): Festive | null => (FESTIVE_KINDS.includes(v as Festive) ? (v as Festive) : null);
export const isEid = (f: Festive | null) => f === 'eid_fitr' || f === 'eid_adha';

export async function loadFestive(): Promise<Festive | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_festive');
  return error ? null : festiveOf(data);
}
