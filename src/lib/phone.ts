/**
 * Telefonnummern: Ländervorwahl + Nummer → internationales Format (E.164).
 * Liste der Länder: erste Märkte aus SPEC (Schweiz, EU, UK, GCC, Türkei,
 * Südostasien, Nordamerika) plus häufige Herkunftsländer.
 */
export type Country = { iso: string; dial: string; flag: string };

export const COUNTRIES: Country[] = [
  { iso: 'CH', dial: '41', flag: '🇨🇭' },
  { iso: 'DE', dial: '49', flag: '🇩🇪' },
  { iso: 'AT', dial: '43', flag: '🇦🇹' },
  { iso: 'FR', dial: '33', flag: '🇫🇷' },
  { iso: 'IT', dial: '39', flag: '🇮🇹' },
  { iso: 'NL', dial: '31', flag: '🇳🇱' },
  { iso: 'BE', dial: '32', flag: '🇧🇪' },
  { iso: 'GB', dial: '44', flag: '🇬🇧' },
  { iso: 'SE', dial: '46', flag: '🇸🇪' },
  { iso: 'DK', dial: '45', flag: '🇩🇰' },
  { iso: 'NO', dial: '47', flag: '🇳🇴' },
  { iso: 'ES', dial: '34', flag: '🇪🇸' },
  { iso: 'TR', dial: '90', flag: '🇹🇷' },
  { iso: 'AE', dial: '971', flag: '🇦🇪' },
  { iso: 'SA', dial: '966', flag: '🇸🇦' },
  { iso: 'QA', dial: '974', flag: '🇶🇦' },
  { iso: 'KW', dial: '965', flag: '🇰🇼' },
  { iso: 'BH', dial: '973', flag: '🇧🇭' },
  { iso: 'OM', dial: '968', flag: '🇴🇲' },
  { iso: 'EG', dial: '20', flag: '🇪🇬' },
  { iso: 'MA', dial: '212', flag: '🇲🇦' },
  { iso: 'DZ', dial: '213', flag: '🇩🇿' },
  { iso: 'TN', dial: '216', flag: '🇹🇳' },
  { iso: 'XK', dial: '383', flag: '🇽🇰' },
  { iso: 'BA', dial: '387', flag: '🇧🇦' },
  { iso: 'MK', dial: '389', flag: '🇲🇰' },
  { iso: 'AL', dial: '355', flag: '🇦🇱' },
  { iso: 'PK', dial: '92', flag: '🇵🇰' },
  { iso: 'IN', dial: '91', flag: '🇮🇳' },
  { iso: 'BD', dial: '880', flag: '🇧🇩' },
  { iso: 'ID', dial: '62', flag: '🇮🇩' },
  { iso: 'MY', dial: '60', flag: '🇲🇾' },
  { iso: 'SG', dial: '65', flag: '🇸🇬' },
  { iso: 'US', dial: '1', flag: '🇺🇸' },
  { iso: 'CA', dial: '1', flag: '🇨🇦' },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

/**
 * Baut aus Vorwahl und eingetippter Nummer die internationale Form, z. B.
 * ('41', '079 123 45 67') → '+41791234567'. Gibt null zurück, wenn die
 * Nummer nicht plausibel ist.
 */
export function toE164(dial: string, input: string): string | null {
  let digits = input.replace(/[\s\-().\/]/g, '');
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
    if (!/^\d+$/.test(digits)) return null;
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.startsWith('00')) return toE164(dial, `+${digits.slice(2)}`);
  if (!/^\d+$/.test(digits)) return null;
  digits = digits.replace(/^0+/, ''); // nationale 0 weglassen (079 → 79)
  const full = `${dial}${digits}`;
  if (digits.length < 6 || full.length > 15) return null;
  return `+${full}`;
}
