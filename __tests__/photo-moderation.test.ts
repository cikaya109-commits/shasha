import { mainPhotoNotice, mapPhotoError } from '../src/lib/photos';
import {
  decidePhoto,
  hasUsableFace,
  judgeNudity,
  orderAfterDelete,
  parseCheckResponse,
} from '../supabase/functions/photos/moderation';

jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('../src/lib/supabase', () => ({ supabase: null }));

const clean = { sexual_activity: 0.01, sexual_display: 0.01, erotica: 0.01, very_suggestive: 0.01, suggestive: 0.02, none: 0.97, suggestive_classes: {} };
const face = (attrs: Record<string, unknown> = {}) => ({
  x1: 0.4, y1: 0.2, x2: 0.6, y2: 0.5,
  attributes: {
    angle: { straight: 0.99, side: 0.01, back: 0 },
    obstruction: { none: 0.9, light: 0.1, medium: 0, heavy: 0, extreme: 0, complete: 0 },
    quality: { perfect: 0.6, high: 0.4, medium: 0, low: 0 },
    ...attrs,
  },
});

describe('Bildprüfung: Nacktheit und Freizügigkeit', () => {
  it('normales Foto ist ok', () => {
    expect(judgeNudity(clean)).toEqual({ result: 'ok' });
  });
  it('eindeutig sexuell → abgelehnt', () => {
    expect(judgeNudity({ ...clean, erotica: 0.9 })).toEqual({ result: 'reject', reason: 'nudity' });
    expect(judgeNudity({ ...clean, sexual_display: 0.7 })).toEqual({ result: 'reject', reason: 'nudity' });
  });
  it('Unterwäsche, Bikini, sehr freizügig → abgelehnt', () => {
    expect(judgeNudity({ ...clean, suggestive_classes: { bikini: 0.8 } })).toEqual({ result: 'reject', reason: 'revealing' });
    expect(judgeNudity({ ...clean, suggestive_classes: { lingerie: 0.7 } })).toEqual({ result: 'reject', reason: 'revealing' });
    expect(judgeNudity({ ...clean, suggestive_classes: { male_underwear: 0.65 } })).toEqual({ result: 'reject', reason: 'revealing' });
    expect(judgeNudity({ ...clean, very_suggestive: 0.75 })).toEqual({ result: 'reject', reason: 'revealing' });
    expect(judgeNudity({ ...clean, suggestive_classes: { cleavage_categories: { very_revealing: 0.8 } } })).toEqual({ result: 'reject', reason: 'revealing' });
  });
  it('unsicher → Moderation', () => {
    expect(judgeNudity({ ...clean, erotica: 0.4 })).toEqual({ result: 'review' });
    expect(judgeNudity({ ...clean, suggestive_classes: { bikini: 0.35 } })).toEqual({ result: 'review' });
  });
  it('Badekleid oder freier Oberkörper → Moderation, nicht automatisch abgelehnt', () => {
    expect(judgeNudity({ ...clean, suggestive_classes: { swimwear_male: 0.9 } })).toEqual({ result: 'review' });
    expect(judgeNudity({ ...clean, suggestive_classes: { male_chest_categories: { revealing: 0.8 } } })).toEqual({ result: 'review' });
  });
  it('fehlende oder kaputte Werte zählen als 0', () => {
    expect(judgeNudity(undefined)).toEqual({ result: 'ok' });
    expect(judgeNudity({ erotica: 'hoch', suggestive_classes: null })).toEqual({ result: 'ok' });
  });
});

describe('Bildprüfung: Gesicht', () => {
  it('echtes, erkennbares Gesicht', () => {
    expect(hasUsableFace([face()], null)).toBe(true);
  });
  it('kein Gesicht, Zeichnung oder kaputte Antwort', () => {
    expect(hasUsableFace([], null)).toBe(false);
    expect(hasUsableFace(undefined, null)).toBe(false);
    expect(hasUsableFace('x', null)).toBe(false);
  });
  it('nur Hinterkopf oder kaum erkennbar', () => {
    expect(hasUsableFace([face({ angle: { back: 0.9 } })], null)).toBe(false);
    expect(hasUsableFace([face({ quality: { low: 0.8 } })], null)).toBe(false);
  });
  it('Seitenansicht und Kopftuch sind ok', () => {
    expect(hasUsableFace([face({ angle: { side: 0.9, back: 0 } })], 'hijab')).toBe(true);
  });
  it('stark verdeckt (Maske) zählt nicht – ausser mit Niqab', () => {
    const veiled = face({ obstruction: { none: 0, extreme: 0.9, complete: 0.05 } });
    expect(hasUsableFace([veiled], 'none')).toBe(false);
    expect(hasUsableFace([veiled], 'hijab')).toBe(false);
    expect(hasUsableFace([veiled], 'niqab')).toBe(true);
  });
  it('ganz verdeckt zählt auch mit Niqab nicht', () => {
    expect(hasUsableFace([face({ obstruction: { complete: 0.9 } })], 'niqab')).toBe(false);
  });
  it('ein brauchbares Gesicht unter mehreren genügt', () => {
    expect(hasUsableFace([face({ angle: { back: 1 } }), face()], null)).toBe(true);
  });
});

describe('Bildprüfung: Gesamtentscheid', () => {
  it('Hauptfoto mit Gesicht → freigegeben', () => {
    expect(decidePhoto({ nudity: clean, faces: [face()] }, { isMain: true, cover: null })).toEqual({ action: 'approve', hasFace: true });
  });
  it('Hauptfoto ohne Gesicht → abgelehnt', () => {
    expect(decidePhoto({ nudity: clean, faces: [] }, { isMain: true, cover: null })).toEqual({ action: 'reject', reason: 'no_face' });
  });
  it('weiteres Foto ohne Gesicht (z. B. Landschaft) ist ok', () => {
    expect(decidePhoto({ nudity: clean, faces: [] }, { isMain: false, cover: null })).toEqual({ action: 'approve', hasFace: false });
  });
  it('Nacktheit geht vor Gesicht', () => {
    expect(decidePhoto({ nudity: { ...clean, erotica: 0.9 }, faces: [] }, { isMain: true, cover: null })).toEqual({ action: 'reject', reason: 'nudity' });
  });
  it('Grenzfall → wartet auf Moderation', () => {
    expect(decidePhoto({ nudity: { ...clean, erotica: 0.4 }, faces: [face()] }, { isMain: false, cover: null })).toEqual({ action: 'pending', reason: 'review', hasFace: true });
  });
});

describe('Bildprüfung: Antwort von Sightengine', () => {
  it('Erfolg', () => {
    const r = parseCheckResponse(200, { status: 'success', nudity: clean, faces: [] });
    expect(r.ok).toBe(true);
  });
  it('Fehler mit Typ und Code', () => {
    expect(parseCheckResponse(401, { status: 'failure', error: { type: 'credentials_error', code: 1, message: 'x' } })).toEqual({ ok: false, error: 'credentials_error:1' });
    expect(parseCheckResponse(429, { status: 'failure', error: { type: 'rate_limit_error', code: 33 } })).toEqual({ ok: false, error: 'rate_limit_error:33' });
  });
  it('kaputte Antwort gilt als Fehler (Foto wird später nachgeprüft)', () => {
    expect(parseCheckResponse(200, null)).toEqual({ ok: false, error: 'unknown:200' });
    expect(parseCheckResponse(200, { status: 'success' }).ok).toBe(false);
    expect(parseCheckResponse(502, '<html>')).toEqual({ ok: false, error: 'unknown:502' });
  });
});

describe('Bildprüfung: Reihenfolge nach dem Löschen', () => {
  it('lückenlos, Reihenfolge bleibt', () => {
    expect(orderAfterDelete([{ id: 'b', position: 3, has_face: true }, { id: 'a', position: 1, has_face: true }])).toEqual([
      { id: 'a', position: 0 },
      { id: 'b', position: 1 },
    ]);
  });
  it('neues Hauptfoto ohne Gesicht → erstes Foto mit Gesicht rückt vor', () => {
    expect(
      orderAfterDelete([
        { id: 'land', position: 1, has_face: false },
        { id: 'auto', position: 2, has_face: false },
        { id: 'ich', position: 3, has_face: true },
      ]),
    ).toEqual([
      { id: 'ich', position: 0 },
      { id: 'land', position: 1 },
      { id: 'auto', position: 2 },
    ]);
  });
  it('ungeprüft (null) gilt nicht als «kein Gesicht»; ohne Gesicht-Foto bleibt alles', () => {
    expect(orderAfterDelete([{ id: 'a', position: 1, has_face: null }, { id: 'b', position: 2, has_face: true }])[0].id).toBe('a');
    expect(orderAfterDelete([{ id: 'a', position: 1, has_face: false }, { id: 'b', position: 2, has_face: false }])[0].id).toBe('a');
  });
});

describe('Bildprüfung in der App', () => {
  it('Fehlercodes vom Server und aus der Datenbank', () => {
    expect(mapPhotoError('photo_not_allowed')).toBe('photo_not_allowed');
    expect(mapPhotoError('no_face')).toBe('no_face');
    expect(mapPhotoError('main_photo_needs_face')).toBe('main_photo_needs_face');
    expect(mapPhotoError('P0001: main_photo_rejected')).toBe('main_photo_rejected');
  });
  it('Hinweis zum Hauptfoto', () => {
    expect(mainPhotoNotice([])).toBeNull();
    expect(mainPhotoNotice([{ position: 0, status: 'approved' }, { position: 1, status: 'pending' }])).toBeNull();
    expect(mainPhotoNotice([{ position: 0, status: 'pending' }])).toBe('pending');
    expect(mainPhotoNotice([{ position: 0, status: 'rejected' }])).toBe('rejected');
  });
});

import { faceSpan } from '../supabase/functions/photos/moderation';
describe('Gesichtslage', () => {
  it('nimmt das grösste Gesicht', () => {
    expect(faceSpan([{ x1: 0.1, y1: 0.1, x2: 0.2, y2: 0.2 }, { x1: 0.3, y1: 0.15, x2: 0.7, y2: 0.45 }])).toEqual({ face_top: 0.15, face_bottom: 0.45 });
  });
  it('keine oder kaputte Angaben → null', () => {
    expect(faceSpan([])).toBeNull();
    expect(faceSpan(null)).toBeNull();
    expect(faceSpan([{ x1: 0.1, y1: 0.5, x2: 0.2, y2: 0.4 }])).toBeNull();
    expect(faceSpan([{ x1: 'a', y1: 0, x2: 1, y2: 1 }])).toBeNull();
  });
});
