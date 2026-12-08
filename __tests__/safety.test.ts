jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { toSaveResult } from '@/lib/profile';
import { flagNotice, markSafetyTipsSeen, safetyTipsSeen } from '@/lib/safety';

describe('Sicherheits-Hinweise im Chat', () => {
  const base = { sender_id: 'omar', hidden_kind: null };
  test('Hinweis nur bei markierten Nachrichten der anderen Person', () => {
    expect(flagNotice({ ...base, flag: 'money' }, 'amina')).toBe('money');
    expect(flagNotice({ ...base, flag: 'insult' }, 'amina')).toBe('insult');
    expect(flagNotice({ ...base, flag: null }, 'amina')).toBeNull();
    expect(flagNotice({ ...base, flag: undefined }, 'amina')).toBeNull();
  });
  test('kein Hinweis bei eigenen oder ausgeblendeten Nachrichten', () => {
    expect(flagNotice({ ...base, flag: 'money' }, 'omar')).toBeNull();
    expect(flagNotice({ ...base, hidden_kind: 'phone', flag: 'money' }, 'amina')).toBeNull();
  });
  test('Tipps nur bis «Verstanden»', async () => {
    expect(await safetyTipsSeen()).toBe(false);
    await markSafetyTipsSeen();
    expect(await safetyTipsSeen()).toBe(true);
  });
});

describe('Speichern: Fehler vom Server', () => {
  test('Kontakt, Text und sonstige Fehler', () => {
    expect(toSaveResult(null)).toBe('ok');
    expect(toSaveResult({ message: 'contact_not_allowed' })).toBe('contact');
    expect(toSaveResult({ message: 'text_not_allowed' })).toBe('text');
    expect(toSaveResult({ message: 'boom' })).toBe('error');
  });
});
