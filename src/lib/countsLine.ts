import type { TFunction } from 'i18next';

/** Zeile «X Männer aktiv · Y passen zu deinem Filter» mit Einzahl bei genau 1. */
export function countsLineKeys(active: number, inFilter: number): [string, string] {
  return [
    active === 1 ? 'discover.countsActiveOne' : 'discover.countsActive',
    inFilter === 1 ? 'discover.countsInFilterOne' : 'discover.countsInFilter',
  ];
}

export function countsLine(t: TFunction, gender: 'male' | 'female', active: number, inFilter: number): string {
  const [a, f] = countsLineKeys(active, inFilter);
  return `${t(a, { context: gender, n: active })} · ${t(f, { context: gender, n: inFilter })}`;
}
