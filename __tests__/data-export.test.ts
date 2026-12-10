import { exportPath, ownPhotos, withoutStoragePaths } from '../supabase/functions/data-export/logic';
import { exportReason } from '../src/lib/dataExport';

jest.mock('../src/lib/supabase', () => ({ supabase: null }));

const me = '943cce21-ccf8-465d-b064-137a0599e28e';
const other = '11111111-2222-3333-4444-555555555555';

describe('Daten herunterladen', () => {
  it('nimmt nur Fotos aus dem eigenen Ordner', () => {
    const photos = [
      { file: 'photos/1.jpg', path: `${me}/a.jpg` },
      { file: 'photos/2.jpg', path: `${other}/b.jpg` },
      { file: 'photos/3.jpg', path: `${me}/../${other}/c.jpg` },
      { file: '../evil.sh', path: `${me}/d.jpg` },
      { file: 'photos/4.jpg' },
    ];
    expect(ownPhotos(me, photos)).toEqual([{ file: 'photos/1.jpg', path: `${me}/a.jpg` }]);
    expect(ownPhotos(me, null)).toEqual([]);
  });

  it('interne Speicherpfade kommen nicht in data.json', () => {
    const out = withoutStoragePaths({ photos: [{ id: 'x', file: 'photos/1.jpg', path: `${me}/a.jpg` }], profile: { id: me } });
    expect(JSON.stringify(out)).not.toContain(`${me}/a.jpg`);
    expect(out.photos).toEqual([{ id: 'x', file: 'photos/1.jpg' }]);
  });

  it('Datei im eigenen Ordner mit Zufallsnamen', () => {
    expect(exportPath(me, 'abc', new Date('2026-12-10T10:00:00Z'))).toBe(`${me}/shayra-daten-2026-12-10-abc.zip`);
  });

  it('Fehler: 1x pro Tag oder allgemein', () => {
    expect(exportReason(429, 'export_limit')).toBe('limit');
    expect(exportReason(500, 'export_failed')).toBe('failed');
    expect(exportReason(undefined, undefined)).toBe('failed');
  });
});
