import { parseFaithConsent } from '../src/lib/faithConsent';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));

describe('Glaubensangaben: Zustimmung', () => {
  it('Stand vom Server lesen', () => {
    expect(parseFaithConsent({ active: true, accepted_at: '2026-12-11T10:00:00Z', withdrawn_at: null })).toEqual({
      active: true,
      acceptedAt: '2026-12-11T10:00:00Z',
      withdrawnAt: null,
    });
    expect(parseFaithConsent({ active: false, accepted_at: null, withdrawn_at: '2026-12-11T11:00:00Z' })?.withdrawnAt).toBe('2026-12-11T11:00:00Z');
  });

  it('Unbekanntes gilt als «weiss nicht» (nichts sperren)', () => {
    expect(parseFaithConsent(null)).toBeNull();
    expect(parseFaithConsent({ active: 'yes' })).toBeNull();
    expect(parseFaithConsent({ active: true, accepted_at: 5 })?.acceptedAt).toBeNull();
  });
});
