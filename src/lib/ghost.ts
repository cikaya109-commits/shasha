/**
 * Gemeinsamer Ghost-Zustand für Kopfzeile und Profil (beide zeigen immer denselben Stand).
 * Ob Ghost erlaubt ist, entscheidet nur der Server (Gold, oder Frau in CH/GCC).
 */
import { useEffect, useSyncExternalStore } from 'react';

import { loadPlan, setGhost, type Plan } from './gold';

type State = { plan: Plan | null; on: boolean; saving: boolean };
let state: State = { plan: null, on: false, saving: false };
const listeners = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export async function refreshGhost(): Promise<void> {
  const p = await loadPlan();
  if (p) emit({ plan: p, on: p.is_ghost });
}

/** Beim Abmelden: nichts vom vorherigen Konto behalten. */
export function resetGhost(): void {
  emit({ plan: null, on: false, saving: false });
}

export type GhostResult = 'ok' | 'needsGold' | 'error' | 'busy';

/** Schaltet Ghost um. 'needsGold' heisst: nicht erlaubt (Hinweis auf Gold zeigen). */
export async function toggleGhost(value: boolean): Promise<GhostResult> {
  if (state.saving) return 'busy';
  if (!state.plan) await refreshGhost();
  if (!state.plan) return 'error';
  if (value && !state.plan.ghost_allowed) return 'needsGold';
  emit({ on: value, saving: true });
  const res = await setGhost(value);
  if (res !== 'ok') emit({ on: !value });
  await refreshGhost();
  emit({ saving: false });
  return res === 'ok' ? 'ok' : res === 'not_allowed' ? 'needsGold' : 'error';
}

export function useGhost(): State {
  const snap = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  useEffect(() => {
    refreshGhost();
  }, []);
  return snap;
}
