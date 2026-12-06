import {
  areaDownscale,
  blurredVersion,
  BLUR_OUT_WIDTH,
  checkUpload,
  compactPositions,
  fitWithin,
  isTooSmall,
  MAX_UPLOAD_BYTES,
  nextPosition,
  type Bitmap,
} from '../supabase/functions/photos/logic';

function solid(w: number, h: number, rgb: [number, number, number]): Bitmap {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([...rgb, 255], i * 4);
  return { data, width: w, height: h };
}

/** Schachbrett mit feinen Feldern – das «Detail», das die Unschärfe auslöschen muss. */
function checker(w: number, h: number, cell: number): Bitmap {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 ? 255 : 0;
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  return { data, width: w, height: h };
}

describe('Fotoschutz: unscharfe Version', () => {
  it('hat die feste Ausgabegrösse und das Seitenverhältnis des Originals', () => {
    const out = blurredVersion(solid(600, 800, [10, 20, 30]));
    expect(out.width).toBe(BLUR_OUT_WIDTH);
    expect(out.height).toBe(640);
  });

  it('behält bei einer einfarbigen Fläche die Farbe', () => {
    const out = blurredVersion(solid(400, 400, [200, 100, 50]));
    expect(Array.from(out.data.slice(0, 3))).toEqual([200, 100, 50]);
  });

  it('löscht feine Details aus (Gesichtszüge, Schrift)', () => {
    const out = blurredVersion(checker(480, 640, 6));
    let min = 255, max = 0;
    for (let i = 0; i < out.data.length; i += 4) {
      min = Math.min(min, out.data[i]);
      max = Math.max(max, out.data[i]);
    }
    // Aus schwarz/weiss (Unterschied 255) wird fast überall dasselbe Grau (unter 10 % Unterschied)
    expect(max - min).toBeLessThan(26);
  });

  it('hat keine harten Kanten (Nachbarpunkte unterscheiden sich kaum)', () => {
    const half: Bitmap = solid(480, 480, [0, 0, 0]);
    for (let y = 0; y < 480; y++) for (let x = 240; x < 480; x++) half.data.set([255, 255, 255, 255], (y * 480 + x) * 4);
    const out = blurredVersion(half);
    let maxStep = 0;
    for (let x = 1; x < out.width; x++) maxStep = Math.max(maxStep, Math.abs(out.data[x * 4] - out.data[(x - 1) * 4]));
    expect(maxStep).toBeLessThan(12);
  });

  it('mittelt beim Verkleinern statt einzelne Punkte zu nehmen', () => {
    const out = areaDownscale(checker(40, 40, 1), 2, 2);
    expect(out.data[0]).toBeGreaterThan(120);
    expect(out.data[0]).toBeLessThan(135);
  });
});

describe('Hochladen: Prüfungen', () => {
  it('nur JPEG und PNG', () => {
    expect(checkUpload('image/jpeg', 1000).ok).toBe(true);
    expect(checkUpload('image/png; charset=binary', 1000).ok).toBe(true);
    expect(checkUpload('image/gif', 1000)).toEqual({ ok: false, error: 'unsupported_type' });
    expect(checkUpload(null, 1000)).toEqual({ ok: false, error: 'unsupported_type' });
  });
  it('nicht leer und höchstens 12 MB', () => {
    expect(checkUpload('image/jpeg', 0)).toEqual({ ok: false, error: 'empty' });
    expect(checkUpload('image/jpeg', MAX_UPLOAD_BYTES).ok).toBe(true);
    expect(checkUpload('image/jpeg', MAX_UPLOAD_BYTES + 1)).toEqual({ ok: false, error: 'too_large' });
  });
  it('zu kleine Bilder werden abgelehnt', () => {
    expect(isTooSmall(319, 1000)).toBe(true);
    expect(isTooSmall(320, 320)).toBe(false);
  });
  it('verkleinert auf höchstens 1600 px, vergrössert nie', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe('Positionen', () => {
  it('nächste freie Stelle, höchstens 6 Fotos', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([0, 1, 3])).toBe(2);
    expect(nextPosition([0, 1, 2, 3, 4, 5])).toBeNull();
  });
  it('nach dem Löschen lückenlos, Reihenfolge bleibt', () => {
    expect(compactPositions([{ id: 'c', position: 4 }, { id: 'a', position: 1 }, { id: 'b', position: 2 }])).toEqual([
      { id: 'a', position: 0 },
      { id: 'b', position: 1 },
      { id: 'c', position: 2 },
    ]);
  });
});

jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('@/lib/supabase', () => ({ supabase: null }));
// eslint-disable-next-line import/first
import { base64ToBytes, mapPhotoError, moveToFront } from '@/lib/photos';

describe('Fotos in der App', () => {
  it('Base64 wird korrekt in Bytes umgewandelt', () => {
    const bytes = Uint8Array.from([0, 1, 2, 250, 255, 128, 64]);
    const b64 = Buffer.from(bytes).toString('base64');
    expect(Array.from(base64ToBytes(b64))).toEqual(Array.from(bytes));
    expect(Array.from(base64ToBytes('data:image/jpeg;base64,' + b64))).toEqual(Array.from(bytes));
  });
  it('neues Hauptfoto: nach vorne, Rest behält die Reihenfolge', () => {
    expect(moveToFront(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b']);
    expect(moveToFront(['a', 'b'], 'x')).toEqual(['a', 'b']);
  });
  it('Server-Fehler werden zu verständlichen Texten', () => {
    expect(mapPhotoError('max_6_photos')).toBe('max_6_photos');
    expect(mapPhotoError('too_small')).toBe('too_small');
    expect(mapPhotoError('Failed to send a request to the Edge Function')).toBe('network');
    expect(mapPhotoError('irgendwas')).toBe('unknown');
  });
});

import { checkDimensions, imageDimensions, MAX_PIXELS, pickKey } from '../supabase/functions/photos/logic';

describe('Schutz vor Bild-Bomben', () => {
  function png(w: number, h: number) {
    const b = new Uint8Array(33);
    b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    const v = new DataView(b.buffer);
    v.setUint32(16, w);
    v.setUint32(20, h);
    return b;
  }
  function jpeg(w: number, h: number) {
    // SOI, APP0 (Länge 16), SOF0 mit Höhe/Breite
    return Uint8Array.from([
      0xff, 0xd8,
      0xff, 0xe0, 0x00, 0x10, ...new Array(14).fill(0),
      0xff, 0xc0, 0x00, 0x11, 0x08, (h >> 8) & 0xff, h & 0xff, (w >> 8) & 0xff, w & 0xff, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  }
  it('liest die Grösse aus PNG und JPEG, ohne das Bild zu entpacken', () => {
    expect(imageDimensions(png(1200, 1600))).toEqual({ width: 1200, height: 1600 });
    expect(imageDimensions(jpeg(4032, 3024))).toEqual({ width: 4032, height: 3024 });
    expect(imageDimensions(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
  it('lehnt riesige Pixelzahlen ab (über 40 Megapixel)', () => {
    expect(checkDimensions(imageDimensions(png(30000, 30000)))).toEqual({ ok: false, error: 'too_many_pixels' });
    expect(checkDimensions({ width: 8000, height: 5000 })).toEqual({ ok: true });
    expect(checkDimensions({ width: 8000, height: 5001 }).ok).toBe(MAX_PIXELS >= 8000 * 5001);
    expect(checkDimensions(null)).toEqual({ ok: false, error: 'unreadable' });
  });
  it('nimmt die neuen Schlüssel, sonst den alten Namen', () => {
    expect(pickKey('{"default":"sb_neu"}', 'alt')).toBe('sb_neu');
    expect(pickKey(undefined, 'alt')).toBe('alt');
    expect(pickKey('kaputt', 'alt')).toBe('alt');
  });
});
