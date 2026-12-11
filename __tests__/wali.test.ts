import { mapWaliError, parseInviteInfo, slotsUsed, waliLink, waliTokenFrom, type Guardian } from '../src/lib/wali';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));

const g = (status: Guardian['status']): Guardian => ({ id: status, relation: 'father', status, created_at: '', expires_at: '', accepted_at: null, phone_end: null });
const TOKEN = 'Ab3_-xY9'.repeat(5) + 'abc'; // 43 Zeichen wie vom Server

describe('Wali-Modus', () => {
  it('Link: Schlüssel steht hinter «#», wird so nie an den Server geschickt', () => {
    expect(waliLink(TOKEN)).toMatch(new RegExp(`/wali#${TOKEN}$`));
  });

  it('Schlüssel lesen: nur erlaubte Zeichen und Länge, sonst nichts', () => {
    expect(waliTokenFrom(`#${TOKEN}`, null)).toBe(TOKEN);
    expect(waliTokenFrom('', TOKEN)).toBe(TOKEN);
    expect(waliTokenFrom(null, null)).toBeNull();
    expect(waliTokenFrom('#kurz', null)).toBeNull();
    expect(waliTokenFrom(`#${TOKEN}<script>`, null)).toBeNull();
    expect(waliTokenFrom(`#${'a'.repeat(101)}`, null)).toBeNull();
  });

  it('Plätze: aktive und offene Einladungen zählen, abgelaufene nicht', () => {
    expect(slotsUsed([g('active'), g('pending'), g('expired')])).toBe(2);
    expect(slotsUsed([g('expired'), g('expired')])).toBe(0);
  });

  it('Einladung prüfen: Unbekanntes gilt als ungültig, Name nur als Text', () => {
    expect(parseInviteInfo(null)).toEqual({ state: 'invalid', firstName: null, relation: null });
    expect(parseInviteInfo({ state: 'open', first_name: 'Amina', relation: 'brother' })).toEqual({ state: 'open', firstName: 'Amina', relation: 'brother' });
    expect(parseInviteInfo({ state: 'hack', first_name: 5, relation: 'boss' })).toEqual({ state: 'invalid', firstName: null, relation: null });
    expect(parseInviteInfo({ state: 'used' }).state).toBe('used');
  });

  it('Fehler vom Server werden erkannt', () => {
    expect(mapWaliError('ERROR: too_many_guardians')).toBe('too_many_guardians');
    expect(mapWaliError('has_profile')).toBe('has_profile');
    expect(mapWaliError('invite_expired')).toBe('invite_expired');
    expect(mapWaliError('Failed to fetch')).toBe('network');
    expect(mapWaliError(undefined)).toBe('unknown');
  });
});
