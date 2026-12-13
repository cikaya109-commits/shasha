jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { countryName, countryOptions, flagOf, LANGUAGE_OPTIONS, matchesSearch } from '@/lib/places';
import { cleanForGender, isComplete, missingFields, parseIntInRange, toggleLanguage, type Profile } from '@/lib/profile';

const empty: Omit<Profile, 'id' | 'gender'> = {
  first_name: null, nationality: null, country: null, city: null, city_id: null, job: null, education: null,
  height_cm: null, weight_kg: null, marital_status: null, children: null, marriage_timing: null,
  relocate: null, languages: [], about: null, ideal_partner: null, cover: null, income_range: null,
  show_photos_unblurred: false,
  read_receipts: true,
  push_enabled: true,
  push_preview: false,
  is_paused: false,
  deletion_requested_at: null,
  last_chance: false,
  last_chance_seen_at: null,
  review_paused_at: null,
  photo_count: 0,
};

const full: Omit<Profile, 'id' | 'gender'> = {
  ...empty,
  first_name: 'Amina', nationality: 'CH', country: 'CH', city: 'Zürich', city_id: 2657896, job: 'Pflegefachfrau',
  education: 'Bachelor', height_cm: 165, marital_status: 'single', children: 0,
  marriage_timing: 'within_1_year', relocate: 'maybe', languages: ['de', 'ar'],
  about: 'Ich bin offen, herzlich und suche etwas Ernsthaftes.',
  photo_count: 1,
};

describe('Pflichtfelder (gleich wie in der Datenbank)', () => {
  it('neues Profil: alle Pflichtfelder fehlen, in derselben Reihenfolge wie der Server', () => {
    expect(missingFields(empty)).toEqual([
      'first_name', 'nationality', 'country', 'city', 'job', 'education', 'height_cm',
      'marital_status', 'children', 'marriage_timing', 'relocate', 'languages', 'about', 'photos',
    ]);
  });
  it('vollständig ohne freiwillige Angaben (Gewicht, Bedeckung, Mahr, Einkommen, idealer Partner)', () => {
    expect(isComplete(full)).toBe(true);
  });
  it('ohne Foto ist das Profil nicht vollständig', () => {
    expect(missingFields({ ...full, photo_count: 0 })).toEqual(['photos']);
  });
  it('0 Kinder zählt als ausgefüllt', () => {
    expect(missingFields({ ...full, children: 0 })).toEqual([]);
  });
  it('Leerzeichen zählen nicht, «Über mich» braucht mindestens 20 Zeichen', () => {
    expect(missingFields({ ...full, first_name: '   ', about: '     kurz     ' })).toEqual(['first_name', 'about']);
    expect(missingFields({ ...full, about: 'a'.repeat(20) })).toEqual([]);
    expect(missingFields({ ...full, about: 'a'.repeat(19) })).toEqual(['about']);
  });
});

describe('Zahlen-Eingaben', () => {
  it('Grösse 120–230 cm', () => {
    expect(parseIntInRange('165', 120, 230)).toBe(165);
    expect(parseIntInRange('120', 120, 230)).toBe(120);
    expect(parseIntInRange('230', 120, 230)).toBe(230);
    expect(parseIntInRange('119', 120, 230)).toBeNull();
    expect(parseIntInRange('231', 120, 230)).toBeNull();
    expect(parseIntInRange('1,7', 120, 230)).toBeNull();
  });
  it('leer bedeutet «keine Angabe»', () => {
    expect(parseIntInRange('  ', 30, 250)).toBeUndefined();
  });
});

describe('Sprachen', () => {
  it('an- und abwählen, höchstens 10', () => {
    let list: string[] = [];
    list = toggleLanguage(list, 'de');
    list = toggleLanguage(list, 'ar');
    expect(list).toEqual(['de', 'ar']);
    expect(toggleLanguage(list, 'de')).toEqual(['ar']);
    const ten = LANGUAGE_OPTIONS.slice(0, 10).map((l) => l.code);
    expect(toggleLanguage(ten, 'ber')).toHaveLength(10);
  });
  it('alle Kürzel sind gültig für die Datenbank (2–3 Kleinbuchstaben, keine Doppelten)', () => {
    const codes = LANGUAGE_OPTIONS.map((l) => l.code);
    codes.forEach((c) => expect(c).toMatch(/^[a-z]{2,3}$/));
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('Felder je Geschlecht', () => {
  it('Männer schicken keine Bedeckung, Frauen kein Einkommen', () => {
    const patch = { cover: 'hijab' as const, income_range: '3k_5k' as const, languages: ['de'] };
    expect(cleanForGender(patch, 'male')).toEqual({ income_range: '3k_5k', languages: ['de'] });
    expect(cleanForGender(patch, 'female')).toEqual({ cover: 'hijab', languages: ['de'] });
  });
});

describe('Länder', () => {
  it('Flagge aus dem Kürzel', () => {
    expect(flagOf('CH')).toBe('🇨🇭');
    expect(flagOf('tr')).toBe('🇹🇷');
  });
  it('Namen in jeder App-Sprache', () => {
    expect(countryName('CH', 'de')).toBe('Schweiz');
    expect(countryName('CH', 'fr')).toBe('Suisse');
    for (const l of ['en', 'tr', 'ar', 'ur', 'id']) expect(countryName('CH', l)).not.toBe('CH');
  });
  it('vollständige, sortierte Liste mit gültigen Kürzeln', () => {
    const list = countryOptions('de');
    expect(list.length).toBeGreaterThan(240);
    list.forEach((c) => expect(c.iso).toMatch(/^[A-Z]{2}$/));
  });
  it('Suche ohne Akzente und Gross-/Kleinschreibung', () => {
    expect(matchesSearch('Türkei', 'turk')).toBe(true);
    expect(matchesSearch('Österreich', 'öster')).toBe(true);
    expect(matchesSearch('Schweiz', 'xyz')).toBe(false);
  });
});
