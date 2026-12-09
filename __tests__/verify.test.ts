import { viewOf, type MyVerification } from '../src/lib/verify';

jest.mock('../src/lib/supabase', () => ({ supabase: null, supabaseUrl: '', supabaseAnonKey: '' }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));

const v = (p: Partial<MyVerification>): MyVerification => ({ verified: false, status: null, reason: null, attempts_left: 3, last_at: null, ...p });

describe('Verifizierung: was die Seite zeigt', () => {
  test('noch nie geprüft → starten', () => {
    expect(viewOf(null)).toBe('start');
    expect(viewOf(v({}))).toBe('start');
    expect(viewOf(v({ status: 'abandoned' }))).toBe('start');
    expect(viewOf(v({ status: 'started' }))).toBe('start');
  });
  test('geprüft', () => expect(viewOf(v({ verified: true, status: 'approved' }))).toBe('verified'));
  test('wartet auf Entscheid', () => {
    expect(viewOf(v({ status: 'submitted' }))).toBe('checking');
    expect(viewOf(v({ status: 'review' }))).toBe('checking');
  });
  test('abgelehnt → nochmals, solange Versuche übrig', () => {
    expect(viewOf(v({ status: 'declined', attempts_left: 2 }))).toBe('retry');
    expect(viewOf(v({ status: 'resubmission', attempts_left: 1 }))).toBe('retry');
    expect(viewOf(v({ status: 'declined', attempts_left: 0 }))).toBe('blocked');
  });
  test('Ausweis oder Foto passt nicht → Support', () => {
    expect(viewOf(v({ status: 'mismatch', reason: 'birthdate', attempts_left: 2 }))).toBe('mismatch');
    expect(viewOf(v({ status: 'approved', reason: 'photo' }))).toBe('mismatch');
  });
});
