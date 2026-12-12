import { commonGround } from '@/lib/commonGround';
import { parseFeatures, FEATURE_DEFAULTS } from '@/lib/features';
import { bothDone, emptyNikahState, NIKAH_TOPICS, toNikahState } from '@/lib/nikah';
import { pickStarters, STARTERS } from '@/lib/starters';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

const me = { languages: ['de', 'tr'], country: 'CH', nationality: 'TR', marriage_timing: 'within_1_year' as const, relocate: 'yes' as const };
const other = { languages: ['tr', 'en'], country: 'CH', nationality: 'TR', marriage_timing: 'within_1_year' as const, relocate: 'yes' as const, topics: ['prayer', 'children', 'living'] };

describe('Darin seid ihr euch einig', () => {
  it('höchstens 3, Werte zuerst, nur gemeinsame Sprachen', () => {
    const c = commonGround(me, other);
    expect(c).toHaveLength(3);
    expect(c[0]).toEqual({ kind: 'topics', topics: ['prayer', 'children'] });
    expect(c[1]).toEqual({ kind: 'timing', timing: 'within_1_year' });
    expect(c[2]).toEqual({ kind: 'languages', languages: ['tr'] });
  });
  it('«weiss noch nicht» und Unterschiede zählen nicht', () => {
    const c = commonGround(
      { ...me, marriage_timing: 'not_sure', languages: ['fr'], relocate: 'maybe' },
      { ...other, marriage_timing: 'not_sure', topics: [], country: 'DE', nationality: 'MA' },
    );
    expect(c).toEqual([]);
  });
  it('nichts Gemeinsames → leere Liste (Karte wird nicht gezeigt)', () => {
    expect(commonGround({ languages: [], country: null, nationality: null, marriage_timing: null, relocate: null }, { ...other, topics: [] })).toEqual([]);
  });
});

describe('Gesprächsstarter', () => {
  it('3 verschiedene Fragen, gleiche bei gleichem Match', () => {
    const a = pickStarters('match-1', []);
    expect(a).toHaveLength(3);
    expect(new Set(a).size).toBe(3);
    expect(pickStarters('match-1', [])).toEqual(a);
    a.forEach((k) => expect(STARTERS).toContain(k));
  });
  it('passende Frage zuerst', () => {
    expect(pickStarters('x', [{ kind: 'topics', topics: ['children'] }])[0]).toBe('children');
    expect(pickStarters('x', [{ kind: 'timing', timing: 'within_6_months' }])[0]).toBe('future');
  });
});

describe('Fragen vor der Nikah', () => {
  it('12 Themen, unbekannte vom Server werden ignoriert', () => {
    expect(NIKAH_TOPICS).toHaveLength(12);
    const s = toNikahState([
      { topic: 'children', me: true, other: true },
      { topic: 'money', me: true, other: false },
      { topic: 'quatsch', me: true, other: true },
    ]);
    expect(bothDone(s)).toBe(1);
    expect(s.money).toEqual({ me: true, other: false });
    expect(bothDone(emptyNikahState())).toBe(0);
  });
});

describe('Schalter für neue Funktionen', () => {
  it('fehlt oder kaputt → an; aus nur mit false', () => {
    expect(parseFeatures(null)).toEqual(FEATURE_DEFAULTS);
    expect(parseFeatures({ starters: false, common_ground: 'nein' })).toEqual({ ...FEATURE_DEFAULTS, starters: false });
  });
});

describe('Texte in allen 7 Sprachen', () => {
  const langs = ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'];
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const load = (l: string) => require(`../src/i18n/locales/${l}.json`);
  it.each(langs)('%s hat alle neuen Texte', (l) => {
    const j = load(l);
    expect(j.together.title).toBeTruthy();
    ['within_6_months', 'within_1_year', 'within_2_years'].forEach((k) => expect(j.together.timing[k]).toBeTruthy());
    STARTERS.forEach((k) => expect(j.chat.starters[k] ?? (j.chat.starters[`${k}_female`] && j.chat.starters[`${k}_male`])).toBeTruthy());
    NIKAH_TOPICS.forEach((k) => {
      expect(j.nikah.topics[k].title).toBeTruthy();
      expect(j.nikah.topics[k].q).toBeTruthy();
    });
    expect(j.nikah.intro).toContain('{{name}}');
  });
});
