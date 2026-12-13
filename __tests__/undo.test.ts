import { mapUndoError } from '@/lib/discover';

jest.mock('@/lib/supabase', () => ({ supabase: null }));

describe('Rückgängig (Gold)', () => {
  it('erkennt die Server-Antworten', () => {
    expect(mapUndoError('gold_required')).toBe('gold_required');
    expect(mapUndoError('nothing_to_undo')).toBe('nothing_to_undo');
    expect(mapUndoError('irgendwas')).toBe('unknown');
    expect(mapUndoError(undefined)).toBe('unknown');
  });
});
