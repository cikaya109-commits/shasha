import { amountOfProduct, canSendNote, cleanNote, NOTE_MAX, noteErrorOf, noteLengthOk } from '@/lib/notes';
import de from '@/i18n/locales/de.json';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

describe('Interesse mit Nachricht', () => {
  it('Länge wie der Server (2–150, Leerzeichen zusammengefasst)', () => {
    expect(cleanNote('  Salam   und  hallo ')).toBe('Salam und hallo');
    expect(noteLengthOk('a')).toBe(false);
    expect(noteLengthOk('   a   ')).toBe(false);
    expect(noteLengthOk('ab')).toBe(true);
    expect(noteLengthOk('a'.repeat(NOTE_MAX))).toBe(true);
    expect(noteLengthOk('a'.repeat(NOTE_MAX + 1))).toBe(false);
  });
  it('Produkte → Anzahl', () => {
    expect(amountOfProduct('ch.unickat.shayra.note.1')).toBe(1);
    expect(amountOfProduct('ch.unickat.shayra.note.3')).toBe(3);
    expect(amountOfProduct('ch.unickat.shayra.gift.1m')).toBeNull();
  });
  it('senden nur mit Gold-Nachricht oder Guthaben', () => {
    expect(canSendNote(null)).toBe(false);
    expect(canSendNote({ enabled: true, credits: 0, gold_free: false, next_free_at: null })).toBe(false);
    expect(canSendNote({ enabled: true, credits: 2, gold_free: false, next_free_at: null })).toBe(true);
    expect(canSendNote({ enabled: true, credits: 0, gold_free: true, next_free_at: null })).toBe(true);
    expect(canSendNote({ enabled: false, credits: 5, gold_free: true, next_free_at: null })).toBe(false);
  });
  it('ordnet Server-Fehler zu', () => {
    expect(noteErrorOf('note_contact')).toBe('note_contact');
    expect(noteErrorOf('no_credits')).toBe('no_credits');
    expect(noteErrorOf('ERROR: too_many_attempts')).toBe('too_many_attempts');
    expect(noteErrorOf('x')).toBe('generic');
  });
  it('Texte in allen 7 Sprachen vollständig, gleiche Platzhalter', () => {
    const keys = (o: object, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    const get = (o: unknown, k: string) => k.split('.').reduce((x: unknown, y) => (x as Record<string, unknown>)[y], o) as string;
    const vars = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    const want = keys(de.note).sort();
    for (const l of ['en', 'ar', 'fr', 'tr', 'ur', 'id']) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const loc = require(`@/i18n/locales/${l}.json`);
      expect(keys(loc.note).sort()).toEqual(want);
      for (const k of want) expect([l, k, vars(get(loc.note, k))]).toEqual([l, k, vars(get(de.note, k))]);
    }
  });
});

describe('Fokus-Regel beim Interesse', () => {
  it('erkennt «alle Gespräche belegt»', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { mapServerError } = require('../src/lib/discover');
    expect(mapServerError('focus_full')).toBe('focus_full');
    expect(noteErrorOf('focus_full')).toBe('focus_full');
  });
  it('Hinweis-Texte in allen Sprachen', () => {
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id']) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const loc = require(`../src/i18n/locales/${l}.json`);
      expect(loc.focus.fullTitle).toContain('{{n}}');
      expect(loc.focus.fullText).toContain('{{n}}');
      expect(loc.focus.fullToMatches).toBeTruthy();
      expect(loc.note.errors.focus_full).toBeTruthy();
    }
  });
});

describe('Gespräch wieder aufnehmen', () => {
  it('erkennt Server-Fehler', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { resumeErrorOf } = require('../src/lib/matches');
    expect(resumeErrorOf('resume_expired')).toBe('resume_expired');
    expect(resumeErrorOf('other_full')).toBe('other_full');
    expect(resumeErrorOf('focus_full')).toBe('focus_full');
    expect(resumeErrorOf(undefined)).toBe('generic');
  });
});
