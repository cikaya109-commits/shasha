import { isAdult, parseBirthdate } from '@/lib/birthdate';
import { toE164 } from '@/lib/phone';
import { chunkedStorage } from '@/lib/secureStorage';

jest.mock('expo-secure-store', () => ({}));

describe('Altersgrenze 18 (wie auf dem Server)', () => {
  const today = new Date(2026, 11, 6); // 6. Dezember 2026

  it('genau am 18. Geburtstag: erlaubt', () => {
    expect(parseBirthdate('6', '12', '2008', today)).toEqual({ ok: true, iso: '2008-12-06' });
  });

  it('einen Tag vor dem 18. Geburtstag: abgelehnt', () => {
    expect(parseBirthdate('7', '12', '2008', today)).toEqual({ ok: false, reason: 'under18' });
  });

  it('29. Februar: am 28. Februar 18 Jahre später noch nicht volljährig, am 1. März schon', () => {
    const birth = new Date(Date.UTC(2004, 1, 29));
    expect(isAdult(birth, new Date(Date.UTC(2022, 1, 28)))).toBe(false);
    expect(isAdult(birth, new Date(Date.UTC(2022, 2, 1)))).toBe(true);
  });

  it('ungültige Daten werden erkannt', () => {
    expect(parseBirthdate('31', '2', '1990', today).ok).toBe(false);
    expect(parseBirthdate('0', '1', '1990', today).ok).toBe(false);
    expect(parseBirthdate('1', '13', '1990', today).ok).toBe(false);
    expect(parseBirthdate('1', '1', '1899', today).ok).toBe(false);
    expect(parseBirthdate('a', '1', '1990', today).ok).toBe(false);
    expect(parseBirthdate('1', '1', '2030', today)).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('Telefonnummern', () => {
  it('Schweizer Nummer mit führender 0 und Leerzeichen', () => {
    expect(toE164('41', '079 123 45 67')).toBe('+41791234567');
  });
  it('Nummer schon mit + oder 00 eingegeben', () => {
    expect(toE164('41', '+49 151 2345678')).toBe('+491512345678');
    expect(toE164('41', '0049 151 2345678')).toBe('+491512345678');
  });
  it('Test-Nummer für das Review-Team', () => {
    expect(toE164('41', '79 000 00 01')).toBe('+41790000001');
  });
  it('zu kurz, zu lang oder mit Buchstaben: ungültig', () => {
    expect(toE164('41', '123')).toBeNull();
    expect(toE164('41', '1234567890123456')).toBeNull();
    expect(toE164('41', '079 ABC 45 67')).toBeNull();
    expect(toE164('41', '')).toBeNull();
  });
});

describe('Sicherer Speicher in Stücken', () => {
  function memory() {
    const m = new Map<string, string>();
    return {
      map: m,
      getItem: async (k: string) => m.get(k) ?? null,
      setItem: async (k: string, v: string) => void m.set(k, v),
      removeItem: async (k: string) => void m.delete(k),
    };
  }

  it('langer Wert wird geteilt und wieder zusammengesetzt', async () => {
    const mem = memory();
    const store = chunkedStorage(mem, 10);
    const value = 'x'.repeat(25) + 'ende';
    await store.setItem('session', value);
    expect(mem.map.get('session.n')).toBe('3');
    expect(await store.getItem('session')).toBe(value);
  });

  it('kürzerer neuer Wert hinterlässt keine alten Stücke', async () => {
    const mem = memory();
    const store = chunkedStorage(mem, 10);
    await store.setItem('s', 'a'.repeat(30));
    await store.setItem('s', 'kurz');
    expect(await store.getItem('s')).toBe('kurz');
    expect([...mem.map.keys()].sort()).toEqual(['s.0', 's.n']);
  });

  it('Abmelden löscht alles', async () => {
    const mem = memory();
    const store = chunkedStorage(mem, 10);
    await store.setItem('s', 'a'.repeat(30));
    await store.removeItem('s');
    expect(mem.map.size).toBe(0);
    expect(await store.getItem('s')).toBeNull();
  });
});

describe('Fehlermeldungen verständlich machen', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mapError } = require('@/lib/registration');
  it('Server-Fehler der Registrierung', () => {
    expect(mapError({ message: 'under_18' })).toBe('under18');
    expect(mapError({ message: 'consents_missing' })).toBe('consentsMissing');
    expect(mapError({ message: 'already_registered' })).toBe('alreadyRegistered');
    expect(mapError({ message: 'phone_not_confirmed' })).toBe('phoneNotConfirmed');
  });
  it('falscher oder abgelaufener Code', () => {
    expect(mapError({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toBe('codeInvalid');
  });
  it('zu viele Versuche', () => {
    expect(mapError({ code: 'over_sms_send_rate_limit', message: 'x' })).toBe('tooManyRequests');
  });
  it('kein Internet', () => {
    expect(mapError(new TypeError('Network request failed'))).toBe('network');
  });
});
