/**
 * Bewertungs-Bitte im App Store / Play Store: nach einem schönen Moment (neues Match),
 * höchstens alle 120 Tage und höchstens 3-mal pro Jahr (Apple begrenzt zusätzlich selbst).
 * Nie über einen Knopf, nie während etwas anderes offen ist (Apple-Regel).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as StoreReview from 'expo-store-review';

const KEY = 'shayra.reviewAsks';
const GAP_DAYS = 120;
const MAX_PER_YEAR = 3;
const DAY = 86_400_000;

/** Darf jetzt gefragt werden? asks = frühere Zeitpunkte (ISO). */
export function mayAskReview(asks: string[], now: Date): boolean {
  const t = now.getTime();
  const times = asks.map((a) => Date.parse(a)).filter((x) => Number.isFinite(x));
  if (times.some((x) => t - x < GAP_DAYS * DAY)) return false;
  return times.filter((x) => t - x < 365 * DAY).length < MAX_PER_YEAR;
}

async function loadAsks(): Promise<string[]> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Nach einem neuen Match aufrufen, wenn die Feier-Ansicht geschlossen ist. */
export async function maybeAskForReview(enabled: boolean): Promise<void> {
  if (!enabled || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return;
  try {
    const asks = await loadAsks();
    if (!mayAskReview(asks, new Date())) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    await AsyncStorage.setItem(KEY, JSON.stringify([...asks, new Date().toISOString()].slice(-5)));
    // kurz warten, bis die Feier-Ansicht ganz zu ist
    setTimeout(() => {
      StoreReview.requestReview().catch(() => {});
    }, 900);
  } catch {
    // Bewertung ist nur ein Wunsch – Fehler hier dürfen nichts stören.
  }
}
