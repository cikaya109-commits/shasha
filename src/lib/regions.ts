/**
 * Regionen für den Wohnort-Filter. Ein Antippen wählt alle Länder einer Region;
 * «Weltweit» = keine Länder gewählt (= alle). Der Server erlaubt höchstens 60 Länder.
 */
export const MAX_COUNTRIES = 60;

export const REGIONS = {
  europe: [
    'AD', 'AL', 'AT', 'BA', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU', 'IE',
    'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MC', 'MD', 'ME', 'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK',
    'SM', 'TR', 'UA',
  ],
  gcc: ['AE', 'BH', 'KW', 'OM', 'QA', 'SA'],
  northAmerica: ['CA', 'MX', 'US'],
  asia: [
    'AF', 'AZ', 'BD', 'BN', 'CN', 'HK', 'ID', 'IN', 'IQ', 'IR', 'JO', 'JP', 'KG', 'KR', 'KZ', 'LB', 'LK', 'MV', 'MY', 'NP',
    'PH', 'PK', 'PS', 'SG', 'SY', 'TH', 'TJ', 'TM', 'UZ', 'VN', 'YE',
  ],
} as const;

export type Region = keyof typeof REGIONS;
export const REGION_KEYS = Object.keys(REGIONS) as Region[];

/** Sind alle Länder der Region gewählt? */
export function regionOn(selected: string[], region: Region): boolean {
  return REGIONS[region].every((c) => selected.includes(c));
}

/**
 * Region an- oder abwählen. Gibt null zurück, wenn dadurch mehr als 60 Länder
 * gewählt wären (dann soll die App auf «Weltweit» hinweisen).
 */
export function toggleRegion(selected: string[], region: Region): string[] | null {
  const list = REGIONS[region] as readonly string[];
  if (regionOn(selected, region)) {
    // Länder, die auch in einer anderen gewählten Region sind, bleiben
    const keep = new Set(REGION_KEYS.filter((r) => r !== region && regionOn(selected, r)).flatMap((r): string[] => [...REGIONS[r]]));
    return selected.filter((c) => !list.includes(c) || keep.has(c));
  }
  const out = [...new Set([...selected, ...list])];
  return out.length > MAX_COUNTRIES ? null : out;
}

/** Ein einzelnes Land an- oder abwählen; null, wenn die Grenze erreicht ist. */
export function toggleCountry(selected: string[], iso: string): string[] | null {
  if (selected.includes(iso)) return selected.filter((c) => c !== iso);
  return selected.length >= MAX_COUNTRIES ? null : [...selected, iso];
}
