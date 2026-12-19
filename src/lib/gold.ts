/**
 * Gold und Ghost (Etappe 6): Stand vom Server, Ghost schalten, Hilfen für den Gold-Bildschirm.
 * Ob jemand Gold hat, entscheidet nur der Server (RevenueCat → Serverfunktion → Datenbank).
 */
import { supabase, supabaseAnonKey, supabaseUrl } from './supabase';

export type Plan = {
  is_gold: boolean;
  gold_until: string | null;
  gold_status: 'trial' | 'active' | 'grace' | 'cancelled' | 'expired' | 'gift' | null;
  will_renew: boolean;
  store: 'app_store' | 'play_store' | 'test' | null;
  is_ghost: boolean;
  ghost_allowed: boolean;
  /** Frau im Markt Schweiz/GCC: Ghost ohne Gold */
  ghost_free: boolean;
  market: string | null;
};

export async function loadPlan(): Promise<Plan | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_plan');
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as Plan | undefined;
  return row ?? null;
}

export async function setGhost(on: boolean): Promise<'ok' | 'not_allowed' | 'error'> {
  if (!supabase) return 'error';
  const { error } = await supabase.rpc('set_ghost', { p_on: on });
  if (!error) return 'ok';
  return error.message.includes('ghost_not_allowed') ? 'not_allowed' : 'error';
}

/**
 * Tageslimits aus app_config (ohne neue App-Version änderbar).
 * Gratis zählen nur die offenen Vorschläge (die übrigen sind gesperrt).
 */
export async function loadDailyLimits(): Promise<{ free: number; gold: number }> {
  const fallback = { free: 5, gold: 25 };
  if (!supabase) return fallback;
  const { data } = await supabase.from('app_config').select('key, value').in('key', ['open_free', 'daily_gold']);
  const get = (k: string, d: number) => {
    const n = Number(data?.find((r) => r.key === k)?.value);
    return Number.isInteger(n) && n > 0 ? n : d;
  };
  return { free: get('open_free', fallback.free), gold: get('daily_gold', fallback.gold) };
}

/**
 * Nach Kauf oder «Wiederherstellen»: den Server bitten, den Stand bei RevenueCat nachzuschauen
 * (falls die Meldung von RevenueCat noch unterwegs ist). Gibt danach den neuen Stand zurück.
 */
export async function syncPlan(): Promise<Plan | null> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      await fetch(`${supabaseUrl}/functions/v1/revenuecat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey ?? '', 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync' }),
      }).catch(() => null);
    }
  }
  return loadPlan();
}

// ---------------------------------------------------------------
// Gold-Bildschirm: Laufzeiten, Ersparnis, Testphase
// ---------------------------------------------------------------
export type Duration = 'MONTHLY' | 'THREE_MONTH' | 'ANNUAL';
export const DURATIONS: Duration[] = ['MONTHLY', 'THREE_MONTH', 'ANNUAL'];
export const MONTHS: Record<Duration, number> = { MONTHLY: 1, THREE_MONTH: 3, ANNUAL: 12 };

/** Pakete in fester Reihenfolge 1 / 3 / 12 Monate; andere werden weggelassen */
export function sortPackages<T extends { packageType: string }>(list: T[]): T[] {
  return DURATIONS.map((d) => list.find((p) => p.packageType === d)).filter((p): p is T => !!p);
}

/** Monate einer Laufzeit (unbekannt = 1) */
export function monthsOf(type: string): number {
  return MONTHS[type as Duration] ?? 1;
}

/** Ersparnis gegenüber dem Monatsabo in ganzen Prozent (null, wenn keine oder keine sinnvolle) */
export function savingsPercent(monthlyPrice: number | null | undefined, price: number, months: number): number | null {
  if (!monthlyPrice || monthlyPrice <= 0 || months <= 1 || price <= 0) return null;
  const pct = Math.round((1 - price / (monthlyPrice * months)) * 100);
  return pct >= 5 ? pct : null;
}

/** Gratis-Testphase in Tagen (null = keine) */
export function trialDays(intro: { price: number; periodUnit: string; periodNumberOfUnits: number; cycles?: number } | null | undefined): number | null {
  if (!intro || intro.price !== 0) return null;
  const per: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
  const days = (per[intro.periodUnit] ?? 0) * intro.periodNumberOfUnits * Math.max(1, intro.cycles ?? 1);
  return days > 0 ? days : null;
}

/** Zeilen für den Vergleich Gratis / Gold. Ghost: bei Frauen in CH/GCC auch gratis. */
export type CompareRow = { key: 'daily' | 'chat' | 'likes' | 'filters' | 'ghost'; free: string | boolean; gold: string | boolean };
export function compareRows(limits: { free: number; gold: number }, ghostFree: boolean): CompareRow[] {
  return [
    { key: 'daily', free: String(limits.free), gold: String(limits.gold) },
    { key: 'chat', free: true, gold: true },
    { key: 'likes', free: false, gold: true },
    { key: 'filters', free: false, gold: true },
    { key: 'ghost', free: ghostFree, gold: true },
  ];
}

/**
 * Richtpreise je Markt (SPEC, Preisliste) – nur zur Anzeige, solange der App Store noch keine Preise liefert
 * (z. B. Vertrag bei Apple noch nicht aktiv, im Web). Gekauft wird immer zum Preis des App Stores.
 */
export const GUIDE_PRICES: Record<string, { currency: string; prices: [number, number, number] }> = {
  CH: { currency: 'CHF', prices: [19.9, 44.9, 119] },
  EU: { currency: 'EUR', prices: [19.99, 44.99, 119.99] },
  UK: { currency: 'GBP', prices: [16.99, 37.99, 99.99] },
  NA: { currency: 'USD', prices: [19.99, 44.99, 119.99] },
  GCC: { currency: 'AED', prices: [79, 179, 449] },
  TR: { currency: 'TRY', prices: [299, 699, 1799] },
  SEA: { currency: 'MYR', prices: [39.9, 89.9, 239.9] },
  OTHER: { currency: 'USD', prices: [14.99, 34.99, 89.99] },
};

export type GuidePlan = { duration: Duration; months: number; price: number; currency: string };

/** Die drei Laufzeiten mit Richtpreis für den Markt der Person (unbekannt → «Andere») */
export function guidePlans(market: string | null | undefined): GuidePlan[] {
  const g = GUIDE_PRICES[market ?? ''] ?? GUIDE_PRICES.OTHER;
  return DURATIONS.map((d, i) => ({ duration: d, months: MONTHS[d], price: g.prices[i], currency: g.currency }));
}

export function formatMoney(amount: number, currency: string, lang: string): string {
  try {
    return new Intl.NumberFormat(lang, { style: 'currency', currency, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}
