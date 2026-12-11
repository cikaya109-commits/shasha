// Zustimmung zu Glaubensangaben (Werte-Fragebogen, Kopftuch/Niqab): Stand lesen, widerrufen, wieder zustimmen.
import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type FaithConsent = { active: boolean; acceptedAt: string | null; withdrawnAt: string | null };

export function parseFaithConsent(data: unknown): FaithConsent | null {
  const d = data as { active?: unknown; accepted_at?: unknown; withdrawn_at?: unknown } | null;
  if (!d || typeof d.active !== 'boolean') return null;
  return {
    active: d.active,
    acceptedAt: typeof d.accepted_at === 'string' ? d.accepted_at : null,
    withdrawnAt: typeof d.withdrawn_at === 'string' ? d.withdrawn_at : null,
  };
}

export async function loadFaithConsent(): Promise<FaithConsent | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('my_faith_consent');
  return error ? null : parseFaithConsent(data);
}

export async function withdrawFaithConsent(): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('withdraw_faith_consent');
  return !error;
}

export async function giveFaithConsent(): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('give_faith_consent');
  return !error;
}

/** Stand der Zustimmung; null = lädt noch (oder keine Verbindung – dann nichts sperren). */
export function useFaithConsent(enabled = true) {
  const [state, setState] = useState<FaithConsent | null>(null);
  const reload = useCallback(async () => setState(await loadFaithConsent()), []);
  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);
  return { consent: state, reload };
}
