/**
 * Gold verschenken: Codes erzeugt nur der Server (nach bestätigtem Kauf über RevenueCat).
 * Die App kauft, fragt die eigenen Codes ab, teilt sie und löst Codes ein.
 */
import { supabase } from './supabase';
import { WEB_URL } from './tazkiya';

export type GiftMonths = 1 | 3;
export type MyGift = { code: string; months: number; created_at: string; valid_until: string; redeemed: boolean; voided: boolean };
export type GiftState = 'open' | 'redeemed' | 'expired' | 'voided';
export type RedeemError = 'gift_invalid' | 'gift_used' | 'gift_expired' | 'gift_test_only' | 'too_many_attempts' | 'generic';

/** Store-Produkte der Geschenke (gleiche ID bei Apple und Google) */
export const GIFT_PRODUCTS: Record<GiftMonths, string> = {
  1: 'ch.unickat.shayra.gift.1m',
  3: 'ch.unickat.shayra.gift.3m',
};

/** Eingabe säubern: Kleinbuchstaben, Leerzeichen, Striche egal → «ABCD-EFGH-JKLM» oder null */
export function normalizeGiftCode(input: string | null | undefined): string | null {
  const text = (input ?? '').toUpperCase();
  // Ganze geteilte Nachricht eingefügt? Dann den Code darin suchen
  const inText = text.match(/(?:^|[^A-Z0-9])([A-Z2-9]{4})-([A-Z2-9]{4})-([A-Z2-9]{4})(?![A-Z0-9])/);
  if (inText) return `${inText[1]}-${inText[2]}-${inText[3]}`;
  const raw = text.replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z2-9]{12}$/.test(raw)) return null;
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

/** Link zum Einlösen (Code nach «#»: landet nicht in Server-Protokollen) */
export const giftLink = (code: string) => `${WEB_URL}/gift/redeem#${code}`;

/** Code aus «#…» (Webseite) oder ?code=… (App-Link) lesen */
export function giftCodeFrom(hash: string | null | undefined, param: string | null | undefined): string | null {
  return normalizeGiftCode((hash ?? '').replace(/^#/, '')) ?? normalizeGiftCode(param);
}

export function giftState(g: MyGift, now: number = Date.now()): GiftState {
  if (g.voided) return 'voided';
  if (g.redeemed) return 'redeemed';
  if (Date.parse(g.valid_until) < now) return 'expired';
  return 'open';
}

export function monthsOfProduct(productId: string): GiftMonths | null {
  if (productId === GIFT_PRODUCTS[1]) return 1;
  if (productId === GIFT_PRODUCTS[3]) return 3;
  return null;
}

export async function myGifts(): Promise<MyGift[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_my_gifts');
  if (error) return null;
  return (data ?? []) as MyGift[];
}

export function redeemErrorOf(message: string | null | undefined): RedeemError {
  const m = message ?? '';
  for (const e of ['gift_invalid', 'gift_used', 'gift_expired', 'gift_test_only', 'too_many_attempts'] as const) {
    if (m.includes(e)) return e;
  }
  return 'generic';
}

export async function redeemGift(code: string): Promise<{ ok: true; until: string } | { ok: false; error: RedeemError }> {
  const clean = normalizeGiftCode(code);
  if (!clean) return { ok: false, error: 'gift_invalid' };
  if (!supabase) return { ok: false, error: 'generic' };
  const { data, error } = await supabase.rpc('redeem_gift', { p_code: clean });
  if (error) return { ok: false, error: redeemErrorOf(error.message) };
  const res = (data ?? {}) as { until?: string; error?: string };
  if (res.until) return { ok: true, until: res.until };
  return { ok: false, error: redeemErrorOf(res.error) };
}
