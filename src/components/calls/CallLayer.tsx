import type { ReactNode } from 'react';

/** Web/Tests: Anrufe gibt es nur in der iPhone-App (siehe CallLayer.native.tsx). */
export const CALLS_SUPPORTED = false;

export function CallLayer({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function getVideoClient(): unknown {
  return null;
}
