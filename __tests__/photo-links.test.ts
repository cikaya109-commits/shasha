jest.mock('@/lib/supabase', () => ({ supabase: null }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: {} }));
jest.mock('expo-image-picker', () => ({}));

import { toMyPhotos } from '@/lib/photos';
import { combine, LINK_SECONDS, MAX_OWNERS, parseOwners, pickKey } from '../supabase/functions/photo-links/logic';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('Foto-Links: Anfrage prüfen', () => {
  it('nimmt gültige IDs an und entfernt Doppelte', () => {
    expect(parseOwners({ owners: [A, B, A.toUpperCase()] })).toEqual({ ok: true, owners: [A, B] });
  });
  it('lehnt leere, zu lange oder falsche Anfragen ab', () => {
    expect(parseOwners({ owners: [] }).ok).toBe(false);
    expect(parseOwners({ owners: Array(MAX_OWNERS + 1).fill(A) }).ok).toBe(false);
    expect(parseOwners({ owners: ['abc'] }).ok).toBe(false);
    expect(parseOwners({ owners: [A, 5] }).ok).toBe(false);
    expect(parseOwners({ owners: `${A}' or 1=1` }).ok).toBe(false);
    expect(parseOwners(null).ok).toBe(false);
  });
  it('Links gelten fest 5 Minuten', () => {
    expect(LINK_SECONDS).toBe(300);
  });
  it('neuer Server-Schlüssel hat Vorrang', () => {
    expect(pickKey('{"default":"sb_neu"}', 'alt')).toBe('sb_neu');
    expect(pickKey(undefined, 'alt')).toBe('alt');
  });
});

describe('Foto-Links: Ergebnis zusammensetzen', () => {
  const rows = [
    { owner_id: A, photo_id: 'p2', position: 1, status: 'pending', full_path: 'a/2.jpg', blur_path: 'a/2.jpg' },
    { owner_id: A, photo_id: 'p1', position: 0, status: 'approved', full_path: 'a/1.jpg', blur_path: 'a/1.jpg' },
    { owner_id: B, photo_id: 'p3', position: 0, status: 'approved', full_path: null, blur_path: 'b/3.jpg' },
  ];
  const full = new Map([['a/1.jpg', 'F1'], ['a/2.jpg', 'F2'], ['b/3.jpg', 'NIE']]);
  const blur = new Map([['a/1.jpg', 'B1'], ['a/2.jpg', 'B2'], ['b/3.jpg', 'B3']]);
  const links = combine(rows, full, blur);

  it('ohne Freigabe keine scharfe Version, auch wenn ein Link existiert', () => {
    expect(links.find((l) => l.id === 'p3')).toEqual({ owner: B, id: 'p3', position: 0, status: 'approved', full: null, blur: 'B3', faceTop: null, faceBottom: null });
  });
  it('eigene Fotos sortiert nach Position, fremde nicht dabei', () => {
    expect(toMyPhotos(links, A).map((p) => [p.id, p.fullUrl, p.blurUrl])).toEqual([
      ['p1', 'F1', 'B1'],
      ['p2', 'F2', 'B2'],
    ]);
  });
});
