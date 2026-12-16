/**
 * Mikrofon und Kamera für Anrufe. Das iPhone fragt beim ersten Anruf von selbst;
 * Android fragt nur, wenn die App ausdrücklich darum bittet. Deshalb hier vor jedem Anruf.
 */
import { PermissionsAndroid, Platform } from 'react-native';

const MIC = 'android.permission.RECORD_AUDIO';
const CAMERA = 'android.permission.CAMERA';

/** Welche Erlaubnisse ein Anruf braucht (nur Android; sonst keine). */
export function neededCallPermissions(os: string, video: boolean): string[] {
  if (os !== 'android') return [];
  return video ? [MIC, CAMERA] : [MIC];
}

/** Reichen die Antworten? Ohne Mikrofon kein Anruf; ohne Kamera bei Video auch nicht. */
export function callPermissionsGranted(needed: string[], results: Record<string, string>): boolean {
  return needed.every((p) => results[p] === 'granted');
}

/** Vor dem Anruf fragen. true = alles erlaubt (oder nicht nötig). */
export async function ensureCallPermissions(video: boolean): Promise<boolean> {
  const needed = neededCallPermissions(Platform.OS, video);
  if (needed.length === 0) return true;
  try {
    const results = await PermissionsAndroid.requestMultiple(needed as Parameters<typeof PermissionsAndroid.requestMultiple>[0]);
    return callPermissionsGranted(needed, results as Record<string, string>);
  } catch {
    return false;
  }
}
