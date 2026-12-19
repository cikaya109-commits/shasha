import { giftCodeFrom, giftLink, giftState, monthsOfProduct, normalizeGiftCode, redeemErrorOf } from '@/lib/gift';

describe('Gold-Geschenk: Code', () => {
  it('säubert Eingaben (klein, ohne Striche, Leerzeichen)', () => {
    expect(normalizeGiftCode('abcd-efgh-jkmn')).toBe('ABCD-EFGH-JKMN');
    expect(normalizeGiftCode(' ABCD EFGH JKMN ')).toBe('ABCD-EFGH-JKMN');
    expect(normalizeGiftCode('ABCDEFGH2345')).toBe('ABCD-EFGH-2345');
  });
  it('findet den Code in der ganzen geteilten Nachricht', () => {
    const msg = 'Ich schenke dir 1 Monat Gold bei shayra. 🎁\nDein Code: QWER-TZUP-ASDF\nSo löst du ihn ein: …\nhttps://shasha.expo.app/gift/redeem#QWER-TZUP-ASDF';
    expect(normalizeGiftCode(msg)).toBe('QWER-TZUP-ASDF');
    expect(normalizeGiftCode('ICH SCHENKE DIR 1 MO')).toBeNull();
  });
  it('lehnt falsche Codes ab (Länge, 0/1, Sonderzeichen)', () => {
    expect(normalizeGiftCode('ABCD-EFGH')).toBeNull();
    expect(normalizeGiftCode('ABCD-EFGH-JKM0')).toBeNull();
    expect(normalizeGiftCode('ABCD-EFGH-JKMNP')).toBeNull();
    expect(normalizeGiftCode('')).toBeNull();
    expect(normalizeGiftCode(null)).toBeNull();
  });
  it('Link trägt den Code nach «#» (nicht in Server-Protokollen)', () => {
    expect(giftLink('ABCD-EFGH-JKMN')).toMatch(/\/gift\/redeem#ABCD-EFGH-JKMN$/);
    expect(giftCodeFrom('#abcd-efgh-jkmn', null)).toBe('ABCD-EFGH-JKMN');
    expect(giftCodeFrom('', 'ABCDEFGHJKMN')).toBe('ABCD-EFGH-JKMN');
    expect(giftCodeFrom('#<script>', 'x')).toBeNull();
  });
});

describe('Gold-Geschenk: Stand und Fehler', () => {
  const base = { code: 'ABCD-EFGH-JKMN', months: 1, created_at: '2026-12-01T00:00:00Z', valid_until: '2027-12-01T00:00:00Z', redeemed: false, voided: false };
  const now = Date.parse('2026-12-19T00:00:00Z');
  it('offen, eingelöst, abgelaufen, ungültig', () => {
    expect(giftState(base, now)).toBe('open');
    expect(giftState({ ...base, redeemed: true }, now)).toBe('redeemed');
    expect(giftState({ ...base, valid_until: '2026-12-01T00:00:00Z' }, now)).toBe('expired');
    expect(giftState({ ...base, voided: true, redeemed: true }, now)).toBe('voided');
  });
  it('Produkte → Monate', () => {
    expect(monthsOfProduct('ch.unickat.shayra.gift.1m')).toBe(1);
    expect(monthsOfProduct('ch.unickat.shayra.gift.3m')).toBe(3);
    expect(monthsOfProduct('ch.unickat.shayra.gold.1m')).toBeNull();
  });
  it('Fehler vom Server', () => {
    expect(redeemErrorOf('gift_used')).toBe('gift_used');
    expect(redeemErrorOf('ERROR: too_many_attempts')).toBe('too_many_attempts');
    expect(redeemErrorOf('irgendwas')).toBe('generic');
    expect(redeemErrorOf(undefined)).toBe('generic');
  });
});
