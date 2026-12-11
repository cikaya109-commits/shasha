import { warnProblem, warnReady } from '../src/lib/admin';
import { parseWarning } from '../src/lib/warnings';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));

describe('Verwarnen', () => {
  it('Verwaltung: Grund nötig, «Sonstiges» braucht einen Satz, höchstens 300 Zeichen', () => {
    expect(warnReady(null, '')).toBe(false);
    expect(warnReady('rude', '')).toBe(true);
    expect(warnReady('other', '   ')).toBe(false);
    expect(warnReady('other', 'Bitte keine Links schicken.')).toBe(true);
    expect(warnReady('rude', 'x'.repeat(301))).toBe(false);
    expect(warnProblem(null, '')).toMatch(/Grund/);
    expect(warnProblem('other', '')).toMatch(/Sonstiges/);
    expect(warnProblem('rude', '')).toBeNull();
  });

  it('App: nur bekannte Gründe, Satz gekürzt', () => {
    expect(parseWarning(null)).toBeNull();
    expect(parseWarning({ id: 'a', reason: 'hack' })).toBeNull();
    expect(parseWarning({ id: 'a', reason: 'rude', note: '  Hallo  ', created_at: '2026-12-11' })).toEqual({ id: 'a', reason: 'rude', note: 'Hallo', created_at: '2026-12-11' });
    expect(parseWarning({ id: 'a', reason: 'money', note: '' })?.note).toBeNull();
    expect(parseWarning({ id: 'a', reason: 'other', note: 'x'.repeat(400) })?.note).toHaveLength(300);
  });
});
