import { exportPath, ownPhotos, ownVoice, safeName, withoutStoragePaths } from '../supabase/functions/data-export/logic';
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

  const match = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const f1 = '12345678-1234-1234-1234-123456789012';
  const f2 = '22345678-1234-1234-1234-123456789012';

  it('nimmt nur eigene Sprachnachrichten, die neuesten zuerst', () => {
    const messages = [
      { type: 'text', text: 'Hallo', to: 'Amina', at: '2026-12-08T10:00:00+00:00' },
      { type: 'voice', to: 'Amina', at: '2026-12-08T14:30:05.12+00:00', audio_path: `${match}/${me}/${f1}.m4a` },
      { type: 'voice', to: 'Amina', at: '2026-12-09T09:00:00+00:00', audio_path: `${match}/${me}/${f2}.webm` },
      { type: 'voice', to: 'X', at: '2026-12-09T09:00:00+00:00', audio_path: `${match}/${other}/${f1}.m4a` },
      { type: 'voice', to: 'X', at: '2026-12-09T09:00:00+00:00', audio_path: `${match}/${me}/../${f1}.m4a` },
      { type: 'voice', to: 'X', at: '2026-12-09T09:00:00+00:00', audio_path: `${match}/${me}/${f1}.sh` },
    ];
    expect(ownVoice(me, messages)).toEqual([
      { index: 2, path: `${match}/${me}/${f2}.webm`, file: 'voice/2026-12-09_09-00-00_an-Amina.webm' },
      { index: 1, path: `${match}/${me}/${f1}.m4a`, file: 'voice/2026-12-08_14-30-05_an-Amina.m4a' },
    ]);
    expect(ownVoice(me, null)).toEqual([]);
  });

  it('gleicher Name bekommt eine Nummer; Vornamen in jeder Schrift, ohne Sonderzeichen', () => {
    const at = '2026-12-08T14:30:05+00:00';
    const files = ownVoice(me, [
      { type: 'voice', to: 'عائشة', at, audio_path: `${match}/${me}/${f1}.m4a` },
      { type: 'voice', to: 'عائشة', at, audio_path: `${match}/${me}/${f2}.m4a` },
    ]).map((v) => v.file);
    expect(files).toEqual(['voice/2026-12-08_14-30-05_an-عائشة.m4a', 'voice/2026-12-08_14-30-05_an-عائشة_2.m4a']);
    expect(safeName('../Ömer x/')).toBe('Ömerx');
    expect(safeName(null)).toBe('Match');
  });

  it('data.json: Dateiname statt Speicherort, sonst «nicht enthalten»', () => {
    const out = withoutStoragePaths(
      { messages_sent: [{ type: 'voice', audio_path: 'a/b/c.m4a' }, { type: 'voice', audio_path: 'a/b/d.m4a' }, { type: 'text', text: 'Hi', audio_path: null }] },
      new Map([[0, 'voice/x.m4a']]),
    );
    expect(out.messages_sent).toEqual([{ type: 'voice', file: 'voice/x.m4a' }, { type: 'voice', file: 'nicht enthalten' }, { type: 'text', text: 'Hi' }]);
  });
});
