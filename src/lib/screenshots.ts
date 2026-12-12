/**
 * Bildschirmfoto-Hinweis und -Schutz für Chat und Match-Profil.
 * - Hinweis: Macht jemand ein Bildschirmfoto, meldet die App das dem Server (note_screenshot);
 *   die andere Person sieht es im Chat. Höchstens einmal pro Minute (Server).
 * - Schutz (Schalter block_capture): Bildschirm schwarz bei Foto und Aufnahme, solange die Seite offen ist.
 * Im Web gibt es beides nicht.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';

import { supabase } from './supabase';

export type ScreenshotPlace = 'chat' | 'profile';
export type ScreenshotEvent = { by_me: boolean; place: ScreenshotPlace; created_at: string };

const native = Platform.OS === 'ios' || Platform.OS === 'android';

export async function noteScreenshot(matchId: string, place: ScreenshotPlace): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('note_screenshot', { p_match: matchId, p_place: place });
  return !error && data === true;
}

export async function loadScreenshotEvents(matchId: string): Promise<ScreenshotEvent[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_screenshot_events', { p_match: matchId });
  if (error || !Array.isArray(data)) return [];
  return data as ScreenshotEvent[];
}

/** Meldet Bildschirmfotos auf dieser Seite. onNoted läuft, wenn der Server den Eintrag gespeichert hat. */
export function useScreenshotNotice(matchId: string | null | undefined, place: ScreenshotPlace, enabled: boolean, onNoted?: () => void) {
  useEffect(() => {
    if (!native || !enabled || !matchId) return;
    const sub = ScreenCapture.addScreenshotListener(() => {
      noteScreenshot(matchId, place).then((ok) => ok && onNoted?.());
    });
    return () => sub.remove();
  }, [matchId, place, enabled, onNoted]);
}

/** Sperrt Bildschirmfotos und Aufnahmen, solange die Seite offen ist (nur wenn eingeschaltet). */
export function useCaptureBlock(key: string, enabled: boolean) {
  useEffect(() => {
    if (!native || !enabled) return;
    ScreenCapture.preventScreenCaptureAsync(key).catch(() => {});
    return () => {
      ScreenCapture.allowScreenCaptureAsync(key).catch(() => {});
    };
  }, [key, enabled]);
}
