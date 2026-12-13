import { readTypingSignal, shouldSendTyping, TYPING_SEND_MS } from '@/lib/typing';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

describe('Tipp-Anzeige', () => {
  it('sendet nur, wenn Text da ist, und höchstens alle 2 Sekunden', () => {
    expect(shouldSendTyping('', null, 1000)).toBe(false);
    expect(shouldSendTyping('   ', null, 1000)).toBe(false);
    expect(shouldSendTyping('S', null, 1000)).toBe(true);
    expect(shouldSendTyping('Sa', 1000, 1000 + TYPING_SEND_MS - 1)).toBe(false);
    expect(shouldSendTyping('Sal', 1000, 1000 + TYPING_SEND_MS)).toBe(true);
  });

  it('nimmt nur Signale der anderen Person in der erwarteten Form an', () => {
    expect(readTypingSignal({ uid: 'p', on: true }, 'p')).toBe(true);
    expect(readTypingSignal({ uid: 'p', on: false }, 'p')).toBe(false);
    expect(readTypingSignal({ uid: 'x', on: true }, 'p')).toBeNull();
    expect(readTypingSignal({ uid: 'p', on: 'ja' }, 'p')).toBeNull();
    expect(readTypingSignal(null, 'p')).toBeNull();
    expect(readTypingSignal({ uid: 'p', on: true }, null)).toBeNull();
  });
});
