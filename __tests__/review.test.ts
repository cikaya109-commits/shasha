jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn() }));
jest.mock('expo-store-review', () => ({ isAvailableAsync: jest.fn(), requestReview: jest.fn() }));
import { mayAskReview } from '@/lib/review';

const now = new Date('2026-12-12T12:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

describe('Bewertungs-Bitte', () => {
  it('beim ersten Mal erlaubt', () => expect(mayAskReview([], now)).toBe(true));
  it('nicht innerhalb von 120 Tagen', () => expect(mayAskReview([daysAgo(30)], now)).toBe(false));
  it('nach 120 Tagen wieder erlaubt', () => expect(mayAskReview([daysAgo(121)], now)).toBe(true));
  it('höchstens 3-mal pro Jahr', () =>
    expect(mayAskReview([daysAgo(121), daysAgo(242), daysAgo(363)], now)).toBe(false));
  it('kaputte Einträge werden ignoriert', () => expect(mayAskReview(['x'], now)).toBe(true));
});
