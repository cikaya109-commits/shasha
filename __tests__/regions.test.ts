import countries from 'i18n-iso-countries';

import { MAX_COUNTRIES, REGION_KEYS, REGIONS, regionOn, toggleCountry, toggleRegion } from '@/lib/regions';

describe('Wohnort-Regionen', () => {
  it('jede Region passt allein unter die Grenze von 60 Ländern', () => {
    for (const r of REGION_KEYS) expect(REGIONS[r].length).toBeLessThanOrEqual(MAX_COUNTRIES);
  });
  it('alle Kürzel sind echte Länder aus der Länderliste', () => {
    for (const r of REGION_KEYS) for (const c of REGIONS[r]) {
      expect(c).toMatch(/^[A-Z]{2}$/);
      expect(countries.isValid(c)).toBe(true);
    }
  });
  it('GCC = die sechs Golfstaaten', () => {
    expect([...REGIONS.gcc].sort()).toEqual(['AE', 'BH', 'KW', 'OM', 'QA', 'SA']);
  });
  it('Region an und wieder ab; einzelne Länder bleiben erhalten', () => {
    const on = toggleRegion(['PK'], 'gcc')!;
    expect(regionOn(on, 'gcc')).toBe(true);
    expect(on).toContain('PK');
    expect(toggleRegion(on, 'gcc')).toEqual(['PK']);
  });
  it('mehr als 60 Länder geht nicht (dann «Weltweit» nehmen)', () => {
    const eu = toggleRegion([], 'europe')!;
    expect(toggleRegion(eu, 'asia')).toBeNull();
    const full = Array.from({ length: MAX_COUNTRIES }, (_, i) => `A${String.fromCharCode(65 + (i % 26))}${i}`);
    expect(toggleCountry(full, 'CH')).toBeNull();
    expect(toggleCountry(['CH'], 'CH')).toEqual([]);
  });
});
