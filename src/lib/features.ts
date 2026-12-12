/**
 * Schalter für neue Funktionen (app_config «features»): ohne neue App-Version an- oder ausschaltbar.
 * Fehlt ein Schalter oder klappt das Laden nicht, gilt der Standardwert unten.
 */
import { useEffect, useState } from 'react';

import { supabase } from './supabase';

export const FEATURE_DEFAULTS = {
  common_ground: true,
  starters: true,
  nikah_guide: true,
  /** Hinweis an die andere Person, wenn jemand ein Bildschirmfoto macht */
  screenshot_notice: true,
  /** Bildschirm schwarz bei Bildschirmfoto und Aufnahme (iPhone sperrt immer beides zusammen) – Standard aus */
  block_capture: false,
  /** Bewertungs-Bitte nach einem neuen Match */
  review_prompt: true,
};
export type Features = typeof FEATURE_DEFAULTS;

export function parseFeatures(value: unknown): Features {
  const out = { ...FEATURE_DEFAULTS };
  if (value && typeof value === 'object') {
    for (const k of Object.keys(out) as (keyof Features)[]) {
      const v = (value as Record<string, unknown>)[k];
      if (typeof v === 'boolean') out[k] = v;
    }
  }
  return out;
}

let cache: Features | null = null;
let pending: Promise<Features> | null = null;

export function loadFeatures(): Promise<Features> {
  if (cache) return Promise.resolve(cache);
  const db = supabase;
  if (!db) return Promise.resolve(FEATURE_DEFAULTS);
  pending ??= Promise.resolve(db.from('app_config').select('value').eq('key', 'features').maybeSingle())
    .then(({ data }) => (cache = parseFeatures(data?.value)))
    .catch(() => FEATURE_DEFAULTS)
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function useFeatures(): Features {
  const [f, setF] = useState<Features>(cache ?? FEATURE_DEFAULTS);
  useEffect(() => {
    let on = true;
    loadFeatures().then((v) => on && setF(v));
    return () => {
      on = false;
    };
  }, []);
  return f;
}
