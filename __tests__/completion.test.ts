import { ageOn, BASE_WEIGHT, completion, COMPLETION_STEPS, COMPLETION_WEIGHTS, STEP_TARGET } from '@/lib/completion';

const base = { complete: true, photoCount: 1, about: 'Kurz über mich', idealPartner: null, answered: 0, totalQuestions: 10, verified: false, endorsements: 0 };

describe('Profil-Stärke', () => {
  it('nur Pflichtangaben: 40 %, Tipps mit dem meisten Gewinn zuerst', () => {
    expect(completion(base)).toEqual({ percent: 40, tips: ['values', 'photo2', 'ideal'] });
  });
  it('alles da: 100 % ohne Tipp', () => {
    expect(completion({ ...base, photoCount: 3, about: 'x'.repeat(150), idealPartner: 'y', answered: 10, verified: true, endorsements: 1 })).toEqual({ percent: 100, tips: [] });
  });
  it('Gewichte addieren sich zu 100', () => {
    expect(Object.values(COMPLETION_WEIGHTS).reduce((a, b) => a + b, 0) + BASE_WEIGHT).toBe(100);
  });
  it('Leerzeichen zählen nicht, «Über mich» erst ab 150 Zeichen', () => {
    const r = completion({ ...base, idealPartner: '   ', about: ' '.repeat(200) + 'kurz', photoCount: 3, answered: 10, verified: true, endorsements: 1 });
    expect(r.tips).toEqual(['ideal', 'aboutLong']);
    expect(r.percent).toBe(85);
  });
  it('Werte zählen erst, wenn alle Fragen beantwortet sind', () => {
    expect(completion({ ...base, answered: 9 }).tips[0]).toBe('values');
    expect(completion({ ...base, answered: 10 }).percent).toBe(55);
  });
  it('3. Foto nur zusammen mit dem 2.', () => {
    expect(completion({ ...base, photoCount: 2 }).percent).toBe(50);
    expect(completion({ ...base, photoCount: 3 }).percent).toBe(55);
  });
  it('Profil noch nicht fertig: ohne die 40 %', () => {
    expect(completion({ ...base, complete: false }).percent).toBe(0);
  });
  it('jeder Tipp hat ein Ziel', () => {
    for (const s of COMPLETION_STEPS) expect(STEP_TARGET[s].pathname).toMatch(/^\//);
  });
});

describe('Alter', () => {
  const today = new Date(2026, 11, 9);
  it('vor und nach dem Geburtstag', () => {
    expect(ageOn('1995-12-09', today)).toBe(31);
    expect(ageOn('1995-12-10', today)).toBe(30);
  });
  it('ungültig → null', () => {
    expect(ageOn(null, today)).toBeNull();
    expect(ageOn('15.03.1995', today)).toBeNull();
  });
});
