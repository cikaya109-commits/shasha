import { planFrom, sameSecret, userIdsOf } from '../supabase/functions/revenuecat/logic';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const day = 24 * 60 * 60 * 1000;
const iso = (ms: number) => new Date(ms).toISOString();
const U1 = '943cce21-ccf8-465d-b064-137a0599e28e';
const U2 = 'c789e3e3-0000-4000-8000-000000000001';

const resp = (ent: object | null, sub: object = {}) => ({
  subscriber: {
    entitlements: ent ? { gold: { product_identifier: 'gold_1m', ...ent } } : {},
    subscriptions: { gold_1m: { store: 'app_store', period_type: 'normal', ...sub } },
  },
});

describe('RevenueCat: wer ist betroffen', () => {
  it('nimmt nur eigene Konto-IDs (UUID), ohne Doppelte', () => {
    expect(userIdsOf({ event: { app_user_id: U1, original_app_user_id: '$RCAnonymousID:abc', aliases: [U1, U2] } })).toEqual([U1, U2]);
  });
  it('Übertragung: beide Seiten', () => {
    expect(userIdsOf({ event: { type: 'TRANSFER', transferred_from: [U1], transferred_to: [U2] } })).toEqual([U1, U2]);
  });
  it('Unsinn → niemand', () => {
    expect(userIdsOf(null)).toEqual([]);
    expect(userIdsOf({ event: { app_user_id: "x'; drop table" } })).toEqual([]);
  });
});

describe('RevenueCat: Passwort', () => {
  const secret = 'ein-sehr-langes-geheimes-passwort-123';
  it('nur das richtige Passwort, auch mit «Bearer»', () => {
    expect(sameSecret(secret, secret)).toBe(true);
    expect(sameSecret('Bearer ' + secret, secret)).toBe(true);
    expect(sameSecret(secret + 'x', secret)).toBe(false);
    expect(sameSecret(null, secret)).toBe(false);
  });
  it('ohne oder mit zu kurzem Passwort auf dem Server: alles abgelehnt', () => {
    expect(sameSecret('kurz', 'kurz')).toBe(false);
    expect(sameSecret('x', undefined)).toBe(false);
  });
});

describe('RevenueCat: Stand bestimmen', () => {
  it('bezahlt und läuft', () => {
    expect(planFrom(resp({ expires_date: iso(NOW + 20 * day) }), NOW)).toEqual({
      product: 'gold_1m', store: 'app_store', status: 'active', expiresAt: iso(NOW + 20 * day), willRenew: true, sandbox: false,
    });
  });
  it('Testkauf wird als solcher markiert', () => {
    expect(planFrom(resp({ expires_date: iso(NOW + 5 * day) }, { is_sandbox: true }), NOW)?.sandbox).toBe(true);
  });
  it('Testphase', () => {
    expect(planFrom(resp({ expires_date: iso(NOW + 5 * day) }, { period_type: 'trial' }), NOW)?.status).toBe('trial');
  });
  it('gekündigt: Gold bis zum Ende, verlängert sich nicht', () => {
    const p = planFrom(resp({ expires_date: iso(NOW + 3 * day) }, { unsubscribe_detected_at: iso(NOW - day) }), NOW);
    expect(p?.status).toBe('cancelled');
    expect(p?.willRenew).toBe(false);
  });
  it('Zahlungsproblem: Kulanzzeit zählt', () => {
    const p = planFrom(
      resp({ expires_date: iso(NOW - day), grace_period_expires_date: iso(NOW + 6 * day) }, { billing_issues_detected_at: iso(NOW - day), grace_period_expires_date: iso(NOW + 6 * day) }),
      NOW,
    );
    expect(p?.status).toBe('grace');
    expect(p?.expiresAt).toBe(iso(NOW + 6 * day));
  });
  it('abgelaufen, zurückerstattet oder ohne Berechtigung → kein Gold', () => {
    expect(planFrom(resp({ expires_date: iso(NOW - day) }), NOW)).toBeNull();
    expect(planFrom(resp({ expires_date: iso(NOW + day) }, { refunded_at: iso(NOW) }), NOW)).toBeNull();
    expect(planFrom(resp(null), NOW)).toBeNull();
    expect(planFrom({}, NOW)).toBeNull();
  });
  it('Google Play und Geschenk-Gold aus dem Dashboard', () => {
    expect(planFrom(resp({ expires_date: iso(NOW + day) }, { store: 'play_store' }), NOW)?.store).toBe('play_store');
    expect(planFrom(resp({ expires_date: iso(NOW + day) }, { store: 'promotional' }), NOW)?.store).toBe('test');
  });
});

describe('Gold-Geschenke', () => {
  const { giftsFrom, refundedGiftOf } = require('../supabase/functions/revenuecat/logic') as typeof import('../supabase/functions/revenuecat/logic');

  it('liest gekaufte Geschenke (und nur Geschenke)', () => {
    const r = giftsFrom({
      subscriber: {
        non_subscriptions: {
          'ch.unickat.shayra.gift.1m': [{ id: 'rc1', store_transaction_id: '2000001', purchase_date: '2026-12-19T10:00:00Z', store: 'app_store', is_sandbox: true }],
          'ch.unickat.shayra.gift.3m': [{ id: 'rc2', store: 'play_store' }],
          'etwas.anderes': [{ id: 'rc3', store_transaction_id: '9' }],
        },
      },
    });
    expect(r).toEqual([
      { transactionId: '2000001', product: 'ch.unickat.shayra.gift.1m', store: 'app_store', sandbox: true, purchasedAt: '2026-12-19T10:00:00.000Z' },
      { transactionId: 'rc2', product: 'ch.unickat.shayra.gift.3m', store: 'play_store', sandbox: false, purchasedAt: null },
    ]);
    expect(giftsFrom(null)).toEqual([]);
    expect(giftsFrom({ subscriber: { non_subscriptions: { 'ch.unickat.shayra.gift.1m': [{}] } } })).toEqual([]);
  });

  it('Geschenk an «gold» gehängt gibt der Käuferin kein Gold', () => {
    expect(planFrom({ subscriber: { entitlements: { gold: { product_identifier: 'ch.unickat.shayra.gift.1m', expires_date: null } } } }, NOW)).toBeNull();
  });

  it('erkennt Rückerstattung eines Geschenks', () => {
    expect(refundedGiftOf({ event: { type: 'CANCELLATION', product_id: 'ch.unickat.shayra.gift.3m', transaction_id: 'GPA.1' } })).toBe('GPA.1');
    expect(refundedGiftOf({ event: { type: 'CANCELLATION', product_id: 'ch.unickat.shayra.gold.1m', transaction_id: 'x' } })).toBeNull();
    expect(refundedGiftOf({ event: { type: 'NON_RENEWING_PURCHASE', product_id: 'ch.unickat.shayra.gift.1m', transaction_id: 'x' } })).toBeNull();
    expect(refundedGiftOf(null)).toBeNull();
  });
});
