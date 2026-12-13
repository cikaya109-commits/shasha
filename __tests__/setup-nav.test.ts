import { canCancelSetup, setupBack, setupDone } from '@/lib/setupNav';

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

describe('setupDone – wohin nach «Speichern» im letzten Schritt', () => {
  it('Profil bearbeiten: zurück zum eigenen Profil (auch wenn Fragen beantwortet sind)', () => {
    expect(setupDone(true, 0)).toBe('/profile');
    expect(setupDone(true, 12)).toBe('/profile');
  });
  it('neu dabei: erst Fragebogen, danach Entdecken', () => {
    expect(setupDone(false, 0)).toBe('/values');
    expect(setupDone(false, 3)).toBe('/discover');
  });
});
