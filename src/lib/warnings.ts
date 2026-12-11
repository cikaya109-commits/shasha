// Verwarnungen der Verwaltung: die App fragt beim Start und beim Zurückkehren in die App nach,
// ob eine unbestätigte Verwarnung da ist. Dann zeigt sie eine ganze Seite, bis «Verstanden» getippt ist.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

export type WarnReason = 'messages' | 'photos' | 'rude' | 'money' | 'other';
export type Warning = { id: string; reason: WarnReason; note: string | null; created_at: string };

const REASONS: WarnReason[] = ['messages', 'photos', 'rude', 'money', 'other'];

/** Antwort des Servers prüfen (nur bekannte Gründe, Satz höchstens 300 Zeichen). */
export function parseWarning(data: unknown): Warning | null {
  const w = data as Partial<Warning> | null;
  if (!w || typeof w.id !== 'string' || !REASONS.includes(w.reason as WarnReason)) return null;
  return {
    id: w.id,
    reason: w.reason as WarnReason,
    note: typeof w.note === 'string' && w.note.trim() ? w.note.trim().slice(0, 300) : null,
    created_at: typeof w.created_at === 'string' ? w.created_at : '',
  };
}

export async function loadOpenWarning(): Promise<Warning | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('my_open_warning');
  if (error) return null; // ohne Verbindung: App nicht blockieren, beim nächsten Mal wieder fragen
  return parseWarning(data);
}

export async function acknowledgeWarning(id: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('acknowledge_warning', { p_id: id });
  return !error;
}

// Gemeinsamer Stand, damit die Tab-Leiste nach «Verstanden» sofort weiss, dass nichts mehr offen ist
let current: Warning | null = null;
const listeners = new Set<(w: Warning | null) => void>();
function publish(w: Warning | null) {
  current = w;
  listeners.forEach((l) => l(w));
}

export async function refreshWarning(): Promise<Warning | null> {
  const w = await loadOpenWarning();
  publish(w);
  return w;
}

/** Offene Verwarnung für angemeldete Personen; prüft beim Start und wenn die App wieder nach vorne kommt. */
export function useOpenWarning(enabled: boolean): Warning | null {
  const [warning, setWarning] = useState<Warning | null>(current);
  useEffect(() => {
    listeners.add(setWarning);
    return () => {
      listeners.delete(setWarning);
    };
  }, []);
  useEffect(() => {
    if (!enabled) return;
    refreshWarning();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshWarning();
    });
    return () => sub.remove();
  }, [enabled]);
  return enabled ? warning : null;
}
