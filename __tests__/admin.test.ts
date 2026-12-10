import { originAllowed, parseIds } from '../supabase/functions/admin-photos/logic';

const id = '943cce21-ccf8-465d-b064-137a0599e28e';

describe('Verwaltung: Foto-Links', () => {
  it('nimmt nur Foto-IDs, höchstens 50, ohne Doppelte', () => {
    expect(parseIds({ ids: [id, id] })).toEqual({ ok: true, ids: [id] });
    expect(parseIds({ ids: [] }).ok).toBe(false);
    expect(parseIds({ ids: ['../x'] }).ok).toBe(false);
    expect(parseIds({ ids: Array(51).fill(id) }).ok).toBe(false);
    expect(parseIds(null).ok).toBe(false);
  });

  it('nur aus dem Browser von erlaubten Seiten', () => {
    expect(originAllowed('https://shasha.expo.app', ['https://shasha.expo.app'])).toBe(true);
    expect(originAllowed(null, ['https://shasha.expo.app'])).toBe(false);
    expect(originAllowed('https://evil.example', ['https://shasha.expo.app'])).toBe(false);
  });
});

import { actionsFor, adminError, formatPhone, REASON_LABELS } from '@/lib/admin';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

describe('Verwaltung: Anzeige', () => {
  it('passende Knöpfe je Stand', () => {
    expect(actionsFor('active')).toEqual(['pause', 'ban', 'delete']);
    expect(actionsFor('banned')).toEqual(['unban', 'delete']);
    expect(actionsFor('deleting')).toEqual([]);
  });
  it('Nummer lesbar', () => {
    expect(formatPhone('41791234567')).toBe('+41 79 123 45 67');
    expect(formatPhone(null)).toBe('–');
  });
  it('Fehler verständlich', () => {
    expect(adminError({ message: 'mfa_required' })).toContain('Code');
    expect(adminError({ message: 'email_signup_not_allowed' })).toContain('nicht freigegeben');
    expect(adminError({ message: 'Database error saving new user' })).toContain('nicht freigegeben');
  });
  it('alle Meldegründe haben einen Text', () => {
    for (const r of ['fake', 'photos', 'harassment', 'money', 'contact', 'underage', 'other']) expect(REASON_LABELS[r]).toBeTruthy();
  });
});
