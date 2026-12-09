import { hmacHex, parseWebhook, sameText, sessionRequest, validSignature } from '../supabase/functions/veriff/logic';

const SID = '12df6045-3846-3e45-946a-14fa6136d78b';

describe('Veriff: Unterschrift', () => {
  const secret = 'ein-geheimer-schluessel-123';
  it('echte Meldung wird erkannt, veränderte nicht', async () => {
    const body = JSON.stringify({ id: SID, action: 'submitted' });
    const sig = await hmacHex(secret, body);
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(await validSignature(secret, body, sig)).toBe(true);
    expect(await validSignature(secret, body, sig.toUpperCase())).toBe(true);
    expect(await validSignature(secret, body + ' ', sig)).toBe(false);
    expect(await validSignature('anderer-schluessel-xyz', body, sig)).toBe(false);
    expect(await validSignature(secret, body, null)).toBe(false);
    expect(await validSignature(undefined, body, sig)).toBe(false);
  });
  it('bekannter Prüfwert (HMAC-SHA256)', async () => {
    expect(await hmacHex('key', 'The quick brown fox jumps over the lazy dog')).toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
  });
  it('Vergleich', () => {
    expect(sameText('abc', 'abc')).toBe(true);
    expect(sameText('abc', 'abd')).toBe(false);
    expect(sameText('abc', 'abcd')).toBe(false);
  });
});

describe('Veriff: Meldung lesen', () => {
  it('Entscheid mit Geburtsdatum und Geschlecht, sonst nichts', () => {
    const u = parseWebhook({
      status: 'success',
      verification: { id: SID, status: 'approved', code: 9001, person: { firstName: 'Amina', idNumber: '123', dateOfBirth: '1995-05-05', gender: 'f' }, document: { number: 'X1' } },
    });
    expect(u).toEqual({ ref: SID, status: 'approved', code: 9001, birthdate: '1995-05-05', gender: 'F', docCountry: null, docNumber: 'X1' });
    expect(parseWebhook({ verification: { id: SID, status: 'approved', document: { country: 'ch', number: 'X1' } } })?.docCountry).toBe('CH');
  });
  it('Ereignis «submitted»', () => {
    expect(parseWebhook({ id: SID, action: 'submitted', code: 7002 })).toEqual({ ref: SID, status: 'submitted', code: 7002, birthdate: null, gender: null, docCountry: null, docNumber: null });
  });
  it('ungültige Werte werden verworfen', () => {
    expect(parseWebhook({ verification: { id: 'x', status: 'approved' } })).toBeNull();
    expect(parseWebhook({ id: SID, action: 'deleted' })).toBeNull();
    expect(parseWebhook(null)).toBeNull();
    const u = parseWebhook({ verification: { id: SID, status: 'approved', person: { dateOfBirth: '05.05.1995', gender: 'X' } } });
    expect(u?.birthdate).toBeNull();
    expect(u?.gender).toBeNull();
  });
});

describe('Veriff: neue Sitzung', () => {
  it('nur interne Nummer, kein Name', () => {
    expect(sessionRequest('u1', true)).toEqual({ verification: { vendorData: 'u1', callback: 'https://shasha.expo.app/verify-done' } });
    expect(sessionRequest('u1', false)).toEqual({ verification: { vendorData: 'u1' } });
  });
});
