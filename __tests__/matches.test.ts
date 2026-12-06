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
