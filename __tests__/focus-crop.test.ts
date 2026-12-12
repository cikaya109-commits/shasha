import { faceOf, focusCrop } from '@/lib/focusCrop';

// Rahmen 300x300, hohes Foto 600x1200 → skaliert 300x600, mittig: top = -150 (sichtbar: 25 %–75 % der Höhe)
const box = { width: 300, height: 300 };
const tall = { width: 600, height: 1200 };

describe('Foto-Zuschnitt: mittig, aber Kopf nie abgeschnitten', () => {
  it('ohne Gesichtslage: mittig wie bisher', () => {
    expect(focusCrop(box, tall)).toEqual({ width: 300, height: 600, left: 0, top: -150 });
  });
  it('echte Werte: Leyla und Elif bleiben mittig, Fatima rückt', () => {
    const frame = { width: 295, height: 238 }, photo = { width: 768, height: 844 };
    const mid = focusCrop(frame, photo).top;
    expect(focusCrop(frame, photo, { top: 0.293, bottom: 0.703 }).top).toBe(mid);
    expect(focusCrop(frame, photo, { top: 0.337, bottom: 0.583 }).top).toBe(mid);
    expect(focusCrop(frame, photo, { top: 0.085, bottom: 0.481 }).top).toBeGreaterThan(mid);
  });
  it('Gesicht in der Mitte: bleibt mittig', () => {
    expect(focusCrop(box, tall, { top: 0.4, bottom: 0.55 }).top).toBe(-150);
  });
  it('Gesicht ganz oben: rückt nur so weit, dass der Kopf ganz drin ist (Fatima)', () => {
    // Kopf beginnt bei 0.1 - 0.15*0.15 = 0.0775 → 46.5 px → top = -46.5
    expect(focusCrop(box, tall, { top: 0.1, bottom: 0.25 }).top).toBeCloseTo(-46.5);
  });
  it('Gesicht ganz unten: Kinn bleibt drin', () => {
    // Kinn bei 0.9 + 0.05*0.1 = 0.905 → 543 px → top = 300 - 543 = -243
    expect(focusCrop(box, tall, { top: 0.8, bottom: 0.9 }).top).toBeCloseTo(-243);
  });
  it('nie über den Bildrand hinaus', () => {
    expect(focusCrop(box, tall, { top: 0, bottom: 0.1 }).top).toBe(0);
    expect(focusCrop(box, tall, { top: 0.9, bottom: 1 }).top).toBe(-300);
  });
  it('riesiges Gesicht: Kopf oben hat Vorrang vor dem Kinn', () => {
    const r = focusCrop(box, tall, { top: 0.2, bottom: 0.9 });
    expect(r.top).toBeCloseTo(-57); // Kopfoberkante 0.2 - 0.105 = 0.095 → 57 px
  });
  it('breites Bild: seitlich mittig, Rahmen voll', () => {
    const r = focusCrop({ width: 300, height: 400 }, { width: 1600, height: 900 });
    expect(r.height).toBeCloseTo(400);
    expect(r.top).toBe(0);
    expect(r.left).toBeCloseTo((300 - r.width) / 2);
  });
  it('ungültige Grössen: einfach Rahmen füllen', () => {
    expect(focusCrop(box, { width: 0, height: 0 })).toEqual({ width: 300, height: 300, left: 0, top: 0 });
  });
  it('faceOf: nur gültige Angaben', () => {
    expect(faceOf({ faceTop: 0.1, faceBottom: 0.3 })).toEqual({ top: 0.1, bottom: 0.3 });
    expect(faceOf({ faceTop: null, faceBottom: 0.3 })).toBeNull();
    expect(faceOf({ faceTop: 0.5, faceBottom: 0.3 })).toBeNull();
    expect(faceOf(undefined)).toBeNull();
  });
});
