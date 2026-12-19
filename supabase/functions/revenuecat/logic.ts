/**
 * Reine Regeln der Serverfunktion «revenuecat» (ohne Server-Abhängigkeiten, darum testbar).
 * Grundsatz: Der Meldung (Webhook) wird nicht geglaubt. Sie sagt nur, WER sich geändert hat;
 * den echten Stand holt die Funktion selbst bei RevenueCat (GET /v1/subscribers/{id}).
 */
export const RC_API = 'https://api.revenuecat.com/v1/subscribers/';
export const ENTITLEMENT = 'gold';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Welche Personen betrifft die Meldung? (eigene Konto-IDs, höchstens 5) */
export function userIdsOf(body: unknown): string[] {
  const e = ((body ?? {}) as { event?: Record<string, unknown> }).event;
  if (!e || typeof e !== 'object') return [];
  const list: unknown[] = [e.app_user_id, e.original_app_user_id];
  for (const k of ['transferred_from', 'transferred_to', 'aliases']) {
    const v = e[k];
    if (Array.isArray(v)) list.push(...v);
  }
  const ids = list.filter((x): x is string => typeof x === 'string' && UUID.test(x)).map((x) => x.toLowerCase());
  return [...new Set(ids)].slice(0, 5);
}

/** Passwort im Header vergleichen, ohne die Länge/Position durch Zeitmessung zu verraten */
export function sameSecret(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected || expected.length < 24) return false;
  const a = new TextEncoder().encode(given.replace(/^Bearer\s+/i, ''));
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export type Store = 'app_store' | 'play_store' | 'test';
export type Status = 'trial' | 'active' | 'grace' | 'cancelled' | 'expired';
export type Plan = { product: string; store: Store; status: Status; expiresAt: string | null; willRenew: boolean; sandbox: boolean } | null;

type RcSub = {
  expires_date?: string | null;
  grace_period_expires_date?: string | null;
  period_type?: string;
  store?: string;
  unsubscribe_detected_at?: string | null;
  billing_issues_detected_at?: string | null;
  refunded_at?: string | null;
  is_sandbox?: boolean;
};
type RcEnt = { expires_date?: string | null; grace_period_expires_date?: string | null; product_identifier?: string };

const time = (s: string | null | undefined) => (s ? Date.parse(s) : NaN);

/**
 * Stand aus der Antwort von RevenueCat. null = kein (gültiges) Gold.
 * Gold gilt, solange die Berechtigung «gold» nicht abgelaufen ist (inkl. Kulanzzeit).
 */
export function planFrom(subscriberResponse: unknown, now: number = Date.now()): Plan {
  const s = ((subscriberResponse ?? {}) as { subscriber?: { entitlements?: Record<string, RcEnt>; subscriptions?: Record<string, RcSub> } }).subscriber;
  const ent = s?.entitlements?.[ENTITLEMENT];
  if (!ent || !ent.product_identifier) return null;
  // Falsch eingerichtet (Geschenk an «gold» gehängt): Käufer bekommt dadurch KEIN Gold
  if ((GIFT_PRODUCTS as readonly string[]).includes(ent.product_identifier)) return null;
  if ((NOTE_PRODUCTS as readonly string[]).includes(ent.product_identifier)) return null;
  const end = Math.max(...[time(ent.expires_date), time(ent.grace_period_expires_date)].filter(Number.isFinite), -Infinity);
  const lifetime = ent.expires_date === null || ent.expires_date === undefined;
  if (!lifetime && !(end > now)) return null;
  const sub = s?.subscriptions?.[ent.product_identifier] ?? {};
  if (sub.refunded_at) return null;
  const store: Store = sub.store === 'app_store' ? 'app_store' : sub.store === 'play_store' ? 'play_store' : 'test';
  const inGrace = !!sub.billing_issues_detected_at && time(sub.grace_period_expires_date) > now;
  const status: Status = sub.period_type === 'trial'
    ? 'trial'
    : inGrace
      ? 'grace'
      : sub.unsubscribe_detected_at
        ? 'cancelled'
        : 'active';
  return {
    product: ent.product_identifier.slice(0, 100),
    store,
    status,
    expiresAt: lifetime ? null : new Date(end).toISOString(),
    willRenew: !sub.unsubscribe_detected_at && !sub.billing_issues_detected_at,
    // Testkauf (Sandbox/TestFlight): der Server gibt dafür nur Testkonten Gold
    sandbox: sub.is_sandbox === true,
  };
}

/** Neue Supabase-Schlüssel: Umgebungsvariable mit JSON {"default": "..."}; sonst der alte Name. */
export function pickKey(jsonKeys: string | undefined, legacy: string | undefined): string | undefined {
  if (jsonKeys) {
    try {
      const parsed = JSON.parse(jsonKeys) as Record<string, string>;
      const value = parsed.default ?? Object.values(parsed)[0];
      if (value) return value;
    } catch {
      /* weiter mit dem alten Namen */
    }
  }
  return legacy;
}

/** Gold-Geschenke (Einmalkäufe, kein Abo). Müssen in RevenueCat OHNE die Berechtigung «gold» sein. */
export const GIFT_PRODUCTS = ['ch.unickat.shayra.gift.1m', 'ch.unickat.shayra.gift.3m'] as const;
export type GiftPurchase = { transactionId: string; product: string; store: Store; sandbox: boolean; purchasedAt: string | null };

type RcNonSub = { id?: string; store_transaction_id?: string; purchase_date?: string; store?: string; is_sandbox?: boolean };

/** Interesse mit Nachricht (Einmalkäufe, kein Abo, ebenfalls OHNE «gold») */
export const NOTE_PRODUCTS = ['ch.unickat.shayra.note.1', 'ch.unickat.shayra.note.3'] as const;

/** Einmalkäufe der genannten Produkte aus der Antwort von RevenueCat (höchstens 50) */
function oneTimeFrom(subscriberResponse: unknown, products: readonly string[]): GiftPurchase[] {
  const ns = ((subscriberResponse ?? {}) as { subscriber?: { non_subscriptions?: Record<string, RcNonSub[]> } }).subscriber?.non_subscriptions;
  if (!ns || typeof ns !== 'object') return [];
  const out: GiftPurchase[] = [];
  for (const product of products) {
    const list = ns[product];
    if (!Array.isArray(list)) continue;
    for (const p of list) {
      const tx = (typeof p?.store_transaction_id === 'string' && p.store_transaction_id) || (typeof p?.id === 'string' && p.id) || '';
      if (!tx || tx.length > 200) continue;
      const when = typeof p.purchase_date === 'string' && Number.isFinite(Date.parse(p.purchase_date)) ? new Date(p.purchase_date).toISOString() : null;
      out.push({
        transactionId: tx,
        product,
        store: p.store === 'app_store' ? 'app_store' : p.store === 'play_store' ? 'play_store' : 'test',
        sandbox: p.is_sandbox === true,
        purchasedAt: when,
      });
    }
  }
  return out.slice(0, 50);
}

/** Alle gekauften Geschenke aus der Antwort von RevenueCat (höchstens 50) */
export const giftsFrom = (resp: unknown) => oneTimeFrom(resp, GIFT_PRODUCTS);
/** Alle gekauften Nachrichten-Pakete aus der Antwort von RevenueCat (höchstens 50) */
export const notesFrom = (resp: unknown) => oneTimeFrom(resp, NOTE_PRODUCTS);

/** Rückerstattung eines Geschenks? (Meldung von RevenueCat) → Kauf-Nummer, sonst null */
export function refundedGiftOf(body: unknown): string | null {
  const e = ((body ?? {}) as { event?: Record<string, unknown> }).event;
  if (!e || e.type !== 'CANCELLATION') return null;
  if (!GIFT_PRODUCTS.includes(e.product_id as (typeof GIFT_PRODUCTS)[number])) return null;
  const tx = e.transaction_id ?? e.original_transaction_id;
  return typeof tx === 'string' && tx.length > 0 && tx.length <= 200 ? tx : null;
}

/** Rückerstattung eines Nachrichten-Pakets? → Kauf-Nummer, sonst null */
export function refundedNoteOf(body: unknown): string | null {
  const e = ((body ?? {}) as { event?: Record<string, unknown> }).event;
  if (!e || e.type !== 'CANCELLATION') return null;
  if (!NOTE_PRODUCTS.includes(e.product_id as (typeof NOTE_PRODUCTS)[number])) return null;
  const tx = e.transaction_id ?? e.original_transaction_id;
  return typeof tx === 'string' && tx.length > 0 && tx.length <= 200 ? tx : null;
}
