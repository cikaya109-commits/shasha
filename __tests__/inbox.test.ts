jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { badgeLabel, bannerPreview, BANNER_TEXT_MAX, getActiveChat, notifyInboxChange, onInboxChange, setActiveChat, shouldShowBanner } from '@/lib/inbox';

describe('Einblendung «Neue Nachricht»', () => {
  const msg = { sender_id: 'omar', match_id: 'm1' };
  it('zeigt Nachrichten der anderen Person', () => {
    expect(shouldShowBanner(msg, 'amina', null)).toBe(true);
    expect(shouldShowBanner(msg, 'amina', 'm2')).toBe(true);
  });
  it('nicht für eigene Nachrichten', () => {
    expect(shouldShowBanner(msg, 'omar', null)).toBe(false);
  });
  it('nicht für den gerade offenen Chat', () => {
    expect(shouldShowBanner(msg, 'amina', 'm1')).toBe(false);
  });
  it('nicht ohne Anmeldung', () => {
    expect(shouldShowBanner(msg, null, null)).toBe(false);
  });
});

describe('Vorschau-Text', () => {
  it('Text einzeilig und gekürzt', () => {
    expect(bannerPreview({ type: 'text', body: 'Salam\n  wie geht es?', hidden_kind: null })).toEqual({ kind: 'text', text: 'Salam wie geht es?' });
    const long = bannerPreview({ type: 'text', body: 'a'.repeat(300), hidden_kind: null });
    expect(Array.from(long.text)).toHaveLength(BANNER_TEXT_MAX);
    expect(long.text.endsWith('…')).toBe(true);
  });
  it('ausgeblendete Nachricht verrät keinen Inhalt', () => {
    expect(bannerPreview({ type: 'text', body: null, hidden_kind: 'phone' })).toEqual({ kind: 'hidden', text: '' });
  });
  it('Sprachnachricht', () => {
    expect(bannerPreview({ type: 'voice', body: null, hidden_kind: null })).toEqual({ kind: 'voice', text: '' });
  });
});

describe('Zahl am Tab', () => {
  it('nichts bei 0 oder ungültig', () => {
    expect(badgeLabel(0)).toBeUndefined();
    expect(badgeLabel(-3)).toBeUndefined();
    expect(badgeLabel(NaN)).toBeUndefined();
  });
  it('Zahl und höchstens 99+', () => {
    expect(badgeLabel(1)).toBe('1');
    expect(badgeLabel(99)).toBe('99');
    expect(badgeLabel(100)).toBe('99+');
  });
});

describe('offener Chat und Änderungen', () => {
  it('merkt sich den offenen Chat', () => {
    setActiveChat('m1');
    expect(getActiveChat()).toBe('m1');
    setActiveChat(null);
    expect(getActiveChat()).toBeNull();
  });
  it('meldet Änderungen, bis abgemeldet', () => {
    const cb = jest.fn();
    const off = onInboxChange(cb);
    notifyInboxChange();
    off();
    notifyInboxChange();
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
