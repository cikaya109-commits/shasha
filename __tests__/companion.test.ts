import { companionAction, COMPANION_STEPS, isCompanionStep } from '@/lib/companion';
import de from '@/i18n/locales/de.json';

describe('Begleitung im Chat', () => {
  it('erkennt nur bekannte Schritte', () => {
    expect(isCompanionStep('call')).toBe(true);
    expect(isCompanionStep('boost')).toBe(false);
    expect(isCompanionStep(null)).toBe(false);
  });

  it('jeder Schritt hat eine passende Aktion', () => {
    expect(companionAction('starter')).toEqual({ kind: 'draft' });
    expect(companionAction('call')).toEqual({ kind: 'call' });
    expect(companionAction('wali')).toMatchObject({ kind: 'route', pathname: '/guardians' });
    expect(companionAction('nikah')).toMatchObject({ kind: 'route', pathname: '/nikah/[id]', withMatch: true });
    expect(companionAction('story')).toMatchObject({ kind: 'route', pathname: '/story/[id]', withMatch: true });
    expect(companionAction('family')).toEqual({ kind: 'none' });
  });

  it('jeder Schritt hat Titel und Text; Knopf-Text nur wo es einen Knopf gibt', () => {
    const texts = de.companion as Record<string, unknown>;
    for (const s of COMPANION_STEPS) {
      const v = texts[s] as Record<string, string>;
      expect(v.title).toBeTruthy();
      expect(v.text).toBeTruthy();
      expect(!!v.action).toBe(companionAction(s).kind !== 'none');
    }
  });
});
