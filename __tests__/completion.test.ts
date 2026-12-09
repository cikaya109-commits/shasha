import { ageOn, completion } from '@/lib/completion';

const base = { photoCount: 0, about: null, idealPartner: null, answered: 0, totalQuestions: 10, verified: false, endorsements: 0 };

describe('Profil vollständig', () => {
  it('leer: 0 % und zuerst ein Foto', () => {
    expect(completion(base)).toEqual({ percent: 0, next: 'photo' });
  });
  it('alles da: 100 % ohne Tipp', () => {
    expect(completion({ ...base, photoCount: 4, about: 'x', idealPartner: 'y', answered: 10, verified: true, endorsements: 2 })).toEqual({ percent: 100, next: null });
  });
  it('Leerzeichen zählen nicht als Text', () => {
    const r = completion({ ...base, photoCount: 3, about: '   ', idealPartner: 'y' });
    expect(r.next).toBe('about');
    expect(r.percent).toBe(38);
  });
  it('3 Antworten zählen, alle 10 sind ein eigener Schritt', () => {
    const r = completion({ ...base, photoCount: 3, about: 'a', idealPartner: 'b', answered: 3 });
    expect(r.next).toBe('valuesAll');
    expect(r.percent).toBe(63);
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
