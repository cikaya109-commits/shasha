import { focusCrop } from '@/lib/focusCrop';

describe('Foto-Zuschnitt (Gesicht bleibt drin)', () => {
  it('hohes Bild in breitem Rahmen: oben wird weniger abgeschnitten als mittig', () => {
    const r = focusCrop({ width: 300, height: 300 }, { width: 600, height: 1200 });
    expect(r.width).toBe(300);
    expect(r.height).toBe(600);
    // mittig wäre top = -150; mit Fokus 0.3: 150 - 180 = -30
    expect(r.top).toBe(-30);
    expect(r.left).toBe(0);
  });
  it('nie über den oberen Rand hinaus (kein leerer Streifen)', () => {
    expect(focusCrop({ width: 300, height: 300 }, { width: 300, height: 320 }).top).toBeLessThanOrEqual(0);
    expect(focusCrop({ width: 300, height: 300 }, { width: 600, height: 1200 }, 0).top).toBe(0);
  });
  it('nie über den unteren Rand hinaus', () => {
    const r = focusCrop({ width: 300, height: 300 }, { width: 600, height: 1200 }, 1);
    expect(r.top).toBe(-300);
  });
  it('breites Bild: seitlich mittig, Rahmen voll', () => {
    const r = focusCrop({ width: 300, height: 400 }, { width: 1600, height: 900 });
    expect(r.height).toBeCloseTo(400);
    expect(r.top).toBe(0);
    expect(r.left).toBeCloseTo((300 - r.width) / 2);
  });
  it('ungültige Größen: einfach Rahmen füllen', () => {
    expect(focusCrop({ width: 300, height: 300 }, { width: 0, height: 0 })).toEqual({ width: 300, height: 300, left: 0, top: 0 });
  });
});
