jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { cardGender, currentIndex, filterSummary, hasFilters, mapServerError, markRated, normalizeFilters, splitLocked, type Card } from '@/lib/discover';
import de from '@/i18n/locales/de.json';
import { QUESTIONS } from '@/lib/values';

const card = (id: string, my_action: Card['my_action'] = null) => ({ id, my_action }) as Card;

describe('Entdecken: Karten', () => {
  it('zeigt die erste noch nicht bewertete Karte, Zähler zählt alle', () => {
    const cards = [card('a', 'pass'), card('b'), card('c')];
    expect(currentIndex(cards)).toBe(1);
    expect(currentIndex(markRated(cards, 'b', 'interest'))).toBe(2);
    expect(currentIndex([card('a', 'pass')])).toBe(-1);
  });
  it('gesperrte Vorschläge werden nur gezählt, nicht gezeigt', () => {
    const rows = [
      { ...card('a'), locked: false },
      { ...card('b'), locked: false },
      { ...({ id: null, my_action: null } as unknown as Card), locked: true },
      { ...({ id: null, my_action: null } as unknown as Card), locked: true },
    ];
    const r = splitLocked(rows);
    expect(r.cards.map((c) => c.id)).toEqual(['a', 'b']);
    expect(r.locked).toBe(2);
    expect('locked' in r.cards[0]).toBe(false);
    // alte Antwort ohne «locked»: alles offen
    expect(splitLocked([card('x')])).toEqual({ cards: [card('x')], locked: 0 });
  });
  it('Karten zeigen immer das andere Geschlecht', () => {
    expect(cardGender('female')).toBe('male');
    expect(cardGender('male')).toBe('female');
  });
  it('jedes Werte-Thema hat einen Kurztext', () => {
    for (const q of QUESTIONS) expect((de.discover.topics as Record<string, string>)[q.topic]).toBeTruthy();
  });
});

describe('Entdecken: Filter', () => {
  it('Standardwerte werden weggelassen (leer = alle)', () => {
    expect(normalizeFilters({ age_min: 18, age_max: 99, countries: [], marital: [] })).toEqual({});
    expect(hasFilters({ age_min: 18, countries: [] })).toBe(false);
  });
  it('Alter wird begrenzt und bei Bedarf getauscht', () => {
    expect(normalizeFilters({ age_min: 12, age_max: 150 })).toEqual({});
    expect(normalizeFilters({ age_min: 40, age_max: 25 })).toEqual({ age_min: 25, age_max: 40 });
  });
  it('Länder und Zivilstand ohne Doppelte, sortiert', () => {
    expect(normalizeFilters({ countries: ['DE', 'CH', 'DE'], marital: ['widowed', 'single'] })).toEqual({
      countries: ['CH', 'DE'],
      marital: ['single', 'widowed'],
    });
    expect(hasFilters({ countries: ['CH'] })).toBe(true);
  });
  it('Server-Fehler werden erkannt', () => {
    expect(mapServerError('not_available')).toBe('not_available');
    expect(mapServerError('TypeError: Failed to fetch')).toBe('network');
    expect(mapServerError('irgendwas')).toBe('unknown');
  });
});

describe('Gold-Filter (Etappe 6.5)', () => {
  const { hasGoldFilters, withoutGold } = jest.requireActual('@/lib/discover');
  test('Standardwerte fallen weg, Listen sortiert, Grösse begrenzt', () => {
    expect(normalizeFilters({ nationalities: [], timing: [], relocate: [], cover: [], height_min: 140, height_max: 220 })).toEqual({});
    expect(normalizeFilters({ nationalities: ['TR', 'CH', 'TR'], children: 'none' })).toEqual({ nationalities: ['CH', 'TR'], children: 'none' });
    expect(normalizeFilters({ height_min: 100, height_max: 300 })).toEqual({});
    expect(normalizeFilters({ height_min: 190, height_max: 170 })).toEqual({ height_min: 170, height_max: 190 });
  });
  test('Gold-Filter erkennen und entfernen', () => {
    expect(hasGoldFilters({ countries: ['CH'] })).toBe(false);
    expect(hasGoldFilters({ cover: ['hijab'] })).toBe(true);
    expect(withoutGold({ countries: ['CH'], cover: ['hijab'], height_min: 170 })).toEqual({ countries: ['CH'] });
  });
  test('Server-Fehler «gold_required» wird erkannt', () => {
    expect(mapServerError('gold_required')).toBe('gold_required');
  });
});

describe('Filter-Zusammenfassung für die Leiste oben', () => {
  const label = {
    age: (a: number, b: number) => `${a}–${b} J.`,
    worldwide: 'Weltweit',
    country: (iso: string) => ({ CH: 'Schweiz', DE: 'Deutschland' })[iso] ?? iso,
    countries: (n: number) => `${n} Länder`,
    allMarital: 'Alle',
    marital: (c: string) => (c === 'single' ? 'Ledig' : c),
    maritalCount: (n: number) => `${n} Zivilstände`,
  };
  it('ohne Filter: ganzes Alter, weltweit, alle', () => {
    expect(filterSummary({}, label)).toBe('18–99 J. · Weltweit · Alle');
  });
  it('ein Land und ein Zivilstand werden beim Namen genannt', () => {
    expect(filterSummary({ age_min: 22, age_max: 45, countries: ['CH'], marital: ['single'] }, label)).toBe('22–45 J. · Schweiz · Ledig');
  });
  it('mehrere Länder und Zivilstände werden gezählt (doppelte nur einmal)', () => {
    expect(filterSummary({ countries: ['CH', 'DE', 'CH'], marital: ['single', 'divorced'] }, label)).toBe('18–99 J. · 2 Länder · 2 Zivilstände');
  });
});
