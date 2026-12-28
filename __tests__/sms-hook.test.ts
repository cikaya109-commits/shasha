import { asCheck, hookError, needsUnicode, smsAllowedFor, smsLanguage, smsText, vonageSent, vonageSmsBody } from '../supabase/functions/sms-hook/logic';
import { mapError } from '../src/lib/registration';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));

describe('Anmelde-SMS', () => {
  it('Sprache aus der Vorwahl', () => {
    expect(smsLanguage('41791234567')).toBe('de');
    expect(smsLanguage('+90 532 111 22 33')).toBe('tr');
    expect(smsLanguage('971501234567')).toBe('ar');
    expect(smsLanguage('201001234567')).toBe('ar');
    expect(smsLanguage('923001234567')).toBe('ur');
    expect(smsLanguage('6281234567890')).toBe('id');
    expect(smsLanguage('33612345678')).toBe('fr');
    expect(smsLanguage('447700900123')).toBe('en');
    expect(smsLanguage('0041791234567')).toBe('de');
  });

  it('Keine SMS an Festnetz-, Sonder- und Fantasienummern', () => {
    expect(smsAllowedFor({ valid: true, type: 'MOBILE' })).toBe(true);
    expect(smsAllowedFor({ valid: true, type: 'FIXED_LINE_OR_MOBILE' })).toBe(true);
    expect(smsAllowedFor({ valid: true, type: undefined })).toBe(true);
    expect(smsAllowedFor({ valid: true, type: 'FIXED_LINE' })).toBe(false);
    expect(smsAllowedFor({ valid: true, type: 'PREMIUM_RATE' })).toBe(false);
    expect(smsAllowedFor({ valid: true, type: 'TOLL_FREE' })).toBe(false);
    expect(smsAllowedFor({ valid: false, type: undefined })).toBe(false);
    expect(smsAllowedFor(null)).toBe(false);
    expect(mapError({ message: hookError('invalid').message })).toBe('invalidPhone');
  });

  it('Text mit Code, Unicode nur wenn nötig', () => {
    expect(smsText('de', '123456')).toBe('shayra: Dein Code ist 123456. Gib ihn niemandem weiter.');
    expect(needsUnicode(smsText('de', '1'))).toBe(false);
    expect(needsUnicode(smsText('en', '1'))).toBe(false);
    expect(needsUnicode(smsText('ar', '1'))).toBe(true);
    expect(needsUnicode(smsText('tr', '1'))).toBe(true);
  });

  it('Vonage-Anfrage: Absender shayra, nur Ziffern, Unicode bei Arabisch', () => {
    const p = vonageSmsBody('k', 's', '+971 50 123 4567', '654321');
    expect(p.get('from')).toBe('shayra');
    expect(p.get('to')).toBe('971501234567');
    expect(p.get('type')).toBe('unicode');
    expect(p.get('text')).toContain('654321');
    expect(vonageSmsBody('k', 's', '41791234567', '1').get('type')).toBeNull();
  });

  it('Vonage-Antwort richtig gelesen', () => {
    expect(vonageSent({ messages: [{ status: '0' }] })).toBe(true);
    expect(vonageSent({ messages: [{ status: '9' }] })).toBe(false);
    expect(vonageSent({ messages: [] })).toBe(false);
    expect(vonageSent(null)).toBe(false);
  });

  it('Fehler kommen in der App als verständliche Meldung an', () => {
    expect(mapError({ message: hookError('banned').message })).toBe('phoneBlocked');
    expect(mapError({ message: hookError('country').message })).toBe('smsCountry');
    expect(mapError({ message: hookError('per_number').message })).toBe('tooManyRequests');
    expect(mapError({ message: hookError('daily_cap').message })).toBe('tooManyRequests');
    expect(hookError('banned').status).toBe(403);
    expect(asCheck('hack')).toBe('invalid');
    expect(asCheck('ok')).toBe('ok');
  });
});
