/**
 * Geburtsdatum aus Tag/Monat/Jahr prüfen. Die verbindliche Altersprüfung
 * macht der Server (complete_registration); diese hier gibt nur früh einen
 * freundlichen Hinweis. Beide verwenden dieselbe Regel: ab 18 Jahren.
 */
export type BirthdateResult =
  | { ok: true; iso: string }
  | { ok: false; reason: 'invalid' | 'under18' };

export function isAdult(birth: Date, today: Date = new Date()): boolean {
  const limit = new Date(Date.UTC(today.getUTCFullYear() - 18, today.getUTCMonth(), today.getUTCDate()));
  return birth.getTime() <= limit.getTime();
}

export function parseBirthdate(day: string, month: string, year: string, today: Date = new Date()): BirthdateResult {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return { ok: false, reason: 'invalid' };
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return { ok: false, reason: 'invalid' };
  const date = new Date(Date.UTC(y, m - 1, d));
  // Ungültige Tage wie 31.02. erkennen
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return { ok: false, reason: 'invalid' };
  }
  const todayUtc = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  if (date.getTime() > todayUtc.getTime()) return { ok: false, reason: 'invalid' };
  if (!isAdult(date, todayUtc)) return { ok: false, reason: 'under18' };
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { ok: true, iso };
}
