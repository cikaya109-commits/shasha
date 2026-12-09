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
