import { canCancelSetup, setupBack } from '@/lib/setupNav';

describe('Profil-Assistent: Zurück', () => {
  it('ab Schritt 2 einen Schritt zurück', () => {
    expect(setupBack(2, false)).toBe('previous');
    expect(setupBack(6, true)).toBe('previous');
  });
  it('Schritt 1: fertiges Profil → zurück zum Profil', () => {
    expect(setupBack(1, true)).toBe('profile');
  });
  it('Schritt 1 bei neuer Anmeldung → Anmeldung abbrechen (mit Rückfrage)', () => {
    expect(setupBack(1, false)).toBe('cancel');
  });
  it('Abbrechen auf allen Schritten bei neuer Anmeldung, nicht beim Bearbeiten', () => {
    expect(canCancelSetup(false)).toBe(true);
    expect(canCancelSetup(true)).toBe(false);
  });
});
