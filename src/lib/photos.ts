/**
 * Eigene Fotos: auswählen, vorbereiten, hochladen, löschen, Reihenfolge.
 * Hochladen und Löschen laufen über die Serverfunktion «photos». Links zum
 * Anzeigen (eigene und fremde Fotos) stellt nur die Serverfunktion «photo-links»
 * aus: 5 Minuten gültig, scharf oder unscharf entscheidet der Server.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { PhotoLink } from '../../supabase/functions/photo-links/logic';
import { FULL_MAX_SIDE, fitWithin } from '../../supabase/functions/photos/logic';
import { supabase } from './supabase';

export const MAX_PHOTOS = 6;

export type MyPhoto = { id: string; position: number; status: string; fullUrl: string | null; blurUrl: string | null };

export type PhotoError =
  | 'permission'
  | 'too_small'
  | 'too_large'
  | 'unsupported_type'
  | 'unreadable'
  | 'max_6_photos'
  | 'too_many_pixels'
  | 'rate_limited'
  | 'photo_not_allowed'
  | 'no_face'
  | 'main_photo_needs_face'
  | 'main_photo_rejected'
  | 'network'
  | 'unknown';

const KNOWN: PhotoError[] = [
  'too_small',
  'too_large',
  'unsupported_type',
  'unreadable',
  'max_6_photos',
  'too_many_pixels',
  'rate_limited',
  'photo_not_allowed',
  'no_face',
  'main_photo_needs_face',
  'main_photo_rejected',
];

/** Fehlercode der Serverfunktion in einen unserer Texte übersetzen. */
export function mapPhotoError(code: unknown): PhotoError {
  if (typeof code === 'string' && (KNOWN as string[]).includes(code)) return code as PhotoError;
  // Datenbank-Fehler kommen als ganzer Satz, z. B. «main_photo_needs_face»
  const inText = typeof code === 'string' ? KNOWN.find((k) => code.includes(k)) : undefined;
  if (inText) return inText;
  if (typeof code === 'string' && /network|fetch|failed to send/i.test(code)) return 'network';
  return 'unknown';
}

/** Base64-Text in Bytes umwandeln (ohne Zusatz-Bibliothek). */
export function base64ToBytes(b64: string): Uint8Array {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0, bits = 0, n = 0;
  for (const ch of clean) {
    buffer = (buffer << 6) | alphabet.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[n++] = (buffer >> bits) & 0xff;
    }
  }
  return out.subarray(0, n);
}

/** Foto an die erste Stelle setzen, Rest behält die Reihenfolge. */
export function moveToFront(ids: string[], id: string): string[] {
  return ids.includes(id) ? [id, ...ids.filter((x) => x !== id)] : ids;
}

/** Kurz gültige Foto-Links vom Server für diese Profile (nur, was man sehen darf). */
export async function loadPhotoLinks(owners: string[]): Promise<PhotoLink[]> {
  if (!supabase || owners.length === 0) return [];
  const { data, error } = await supabase.functions.invoke('photo-links', { method: 'POST', body: { owners } });
  if (error || !data?.photos) return [];
  return data.photos as PhotoLink[];
}

/** Eigene Fotos nach Position, mit scharfem und unscharfem Link. */
export async function listMyPhotos(): Promise<MyPhoto[]> {
  if (!supabase) return [];
  const uid = (await supabase.auth.getSession()).data.session?.user.id;
  if (!uid) return [];
  return toMyPhotos(await loadPhotoLinks([uid]), uid);
}

export function toMyPhotos(links: PhotoLink[], uid: string): MyPhoto[] {
  return links
    .filter((l) => l.owner === uid)
    .sort((a, b) => a.position - b.position)
    .map((l) => ({ id: l.id, position: l.position, status: l.status, fullUrl: l.full, blurUrl: l.blur }));
}

/** Foto aus der Mediathek wählen, verkleinern und als JPEG vorbereiten. null = abgebrochen. */
export async function pickPhoto(): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: PhotoError } | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: 'permission' };
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  try {
    const size = fitWithin(asset.width || FULL_MAX_SIDE, asset.height || FULL_MAX_SIDE, FULL_MAX_SIDE);
    const ctx = ImageManipulator.manipulate(asset.uri);
    if (asset.width && size.width !== asset.width) ctx.resize({ width: size.width, height: size.height });
    const image = await ctx.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
    if (!saved.base64) return { ok: false, error: 'unreadable' };
    return { ok: true, bytes: base64ToBytes(saved.base64) };
  } catch {
    return { ok: false, error: 'unreadable' };
  }
}

async function errorCode(error: unknown): Promise<PhotoError> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      return mapPhotoError((await ctx.json())?.error);
    } catch {
      /* weiter unten */
    }
  }
  return mapPhotoError((error as { message?: string })?.message);
}

export async function uploadPhoto(bytes: Uint8Array): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const { error } = await supabase.functions.invoke('photos', { method: 'POST', body, headers: { 'Content-Type': 'image/jpeg' } });
  return error ? { ok: false, error: await errorCode(error) } : { ok: true };
}

export async function deletePhoto(id: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.functions.invoke('photos', { method: 'DELETE', body: { id } });
  return !error;
}

export async function setPhotoOrder(ids: string[]): Promise<{ ok: true } | { ok: false; error: PhotoError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { error } = await supabase.rpc('set_photo_order', { p_ids: ids });
  return error ? { ok: false, error: mapPhotoError(error.message) } : { ok: true };
}

/** Hinweis unter den Fotos: Hauptfoto noch in Prüfung oder abgelehnt? */
export function mainPhotoNotice(photos: Pick<MyPhoto, 'position' | 'status'>[]): 'pending' | 'rejected' | null {
  const main = photos.find((p) => p.position === 0);
  if (!main) return null;
  if (main.status === 'pending') return 'pending';
  if (main.status === 'rejected') return 'rejected';
  return null;
}
