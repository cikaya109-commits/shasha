import { findMatch, isFreshMatch, NEW_MATCH_MS, sortMatches, type Match } from '../src/lib/matches';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));

const m = (id: string, at: string, status: Match['status'] = 'active', lastMsg: string | null = null) =>
  ({ match_id: id, matched_at: at, status, last_message_at: lastMsg }) as Match;

describe('Matches', () => {
  const now = Date.parse('2026-12-06T12:00:00Z');

  test('«Neu» gilt 48 Stunden', () => {
    expect(isFreshMatch('2026-12-06T11:00:00Z', now)).toBe(true);
    expect(isFreshMatch(new Date(now - NEW_MATCH_MS + 1000).toISOString(), now)).toBe(true);
    expect(isFreshMatch(new Date(now - NEW_MATCH_MS).toISOString(), now)).toBe(false);
    expect(isFreshMatch('2026-12-01T12:00:00Z', now)).toBe(false);
  });

  test('ungültige oder zukünftige Zeit ist nicht «Neu»', () => {
    expect(isFreshMatch('kaputt', now)).toBe(false);
    expect(isFreshMatch('2026-12-07T12:00:00Z', now)).toBe(false);
  });

  test('neueste Matches oben', () => {
    const list = sortMatches([m('a', '2026-12-01T00:00:00Z'), m('b', '2026-12-05T00:00:00Z'), m('c', '2026-12-03T00:00:00Z')]);
    expect(list.map((x) => x.match_id)).toEqual(['b', 'c', 'a']);
  });

  test('eine neue Nachricht holt einen älteren Match nach oben', () => {
    const list = sortMatches([m('neu', '2026-12-05T00:00:00Z'), m('alt', '2026-12-01T00:00:00Z', 'active', '2026-12-06T08:00:00Z')]);
    expect(list.map((x) => x.match_id)).toEqual(['alt', 'neu']);
  });

  test('Match nur über die eigene Liste auffindbar', () => {
    const list = [m('a', '2026-12-01T00:00:00Z')];
    expect(findMatch(list, 'a')?.match_id).toBe('a');
    expect(findMatch(list, 'fremd')).toBeNull();
  });
});

describe('Fokus-Regel (5b.5)', () => {
  const { activeCount, silenceDaysLeft, readableUntil, endedKind } = require('@/lib/matches');
  const day = 24 * 60 * 60 * 1000;
  const now = Date.parse('2026-12-20T12:00:00Z');
  it('zählt nur aktive Gespräche', () => {
    expect(activeCount([{ status: 'active' }, { status: 'waiting' }, { status: 'ended' }, { status: 'active' }])).toBe(2);
  });
  it('Hinweis erst ab der Warnzeit, mit Tagen bis zum Ende', () => {
    const m = { status: 'active', ends_at: new Date(now + 3 * day).toISOString(), warn_at: new Date(now).toISOString() };
    expect(silenceDaysLeft(m, now - 1000)).toBeNull();
    expect(silenceDaysLeft(m, now)).toBe(3);
    expect(silenceDaysLeft(m, now + 2.5 * day)).toBe(1);
    expect(silenceDaysLeft(m, now + 4 * day)).toBe(1);
    expect(silenceDaysLeft({ ...m, status: 'waiting' }, now)).toBeNull();
    expect(silenceDaysLeft({ ...m, ends_at: null }, now)).toBeNull();
  });
  it('beendet: 7 Tage lesbar, richtiger Hinweis', () => {
    expect(readableUntil({ ended_at: new Date(now).toISOString() })?.getTime()).toBe(now + 7 * day);
    expect(readableUntil({ ended_at: null })).toBeNull();
    expect(endedKind({ status: 'ended', end_reason: 'friendly', ended_by_me: true })).toBe('byMe');
    expect(endedKind({ status: 'ended', end_reason: 'friendly', ended_by_me: false })).toBe('byOther');
    expect(endedKind({ status: 'ended', end_reason: 'silence', ended_by_me: null })).toBe('silence');
    expect(endedKind({ status: 'active', end_reason: null, ended_by_me: null })).toBeNull();
  });
});
