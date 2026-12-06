jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { cardGender, currentIndex, hasFilters, mapServerError, markRated, normalizeFilters, type Card } from '@/lib/discover';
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
