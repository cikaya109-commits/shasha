jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { canSearchCity, cityNeedsChoice, placeLabel } from '@/lib/cities';

describe('Wohnort aus der Ortsliste', () => {
  it('sucht erst mit Land und mindestens 2 Buchstaben', () => {
    expect(canSearchCity(null, 'Zürich')).toBe(false);
    expect(canSearchCity('CH', 'Z')).toBe(false);
    expect(canSearchCity('CH', ' Z ')).toBe(false);
    expect(canSearchCity('CH', 'Zü')).toBe(true);
    expect(canSearchCity('ch', 'Zürich')).toBe(false);
  });

  it('verlangt einen Ort aus der Liste (alte, frei getippte Orte neu wählen)', () => {
    expect(cityNeedsChoice(null)).toBe(true);
    expect(cityNeedsChoice(undefined)).toBe(true);
    expect(cityNeedsChoice(2657896)).toBe(false);
  });

  it('zeigt die Region nur, wenn sie anders heisst', () => {
    expect(placeLabel({ id: 1, name: 'Zürich', region: 'Zürich' })).toBe('Zürich');
    expect(placeLabel({ id: 2, name: 'Winterthur', region: 'Zurich' })).toBe('Winterthur, Zurich');
    expect(placeLabel({ id: 3, name: 'Vaduz', region: null })).toBe('Vaduz');
  });
});
