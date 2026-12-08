/**
 * Sprachnachrichten: aufnehmen (expo-audio), über die Serverfunktion «voice» senden,
 * zum Abspielen kurz gültige Links (5 Minuten) von derselben Funktion holen.
 */
import { Platform } from 'react-native';
import { AudioQuality, IOSOutputFormat, type RecordingOptions } from 'expo-audio';

import { mapChatError, type ChatError, type Message } from './chat';
import { supabase } from './supabase';

export const VOICE_MAX_S = 60;
export const VOICE_MIN_S = 1;
/** Links zum Abspielen gelten 5 Minuten; nach 4 Minuten neu holen. */
export const VOICE_LINK_S = 300;
export const VOICE_LINK_REFRESH_MS = 240_000;

/** Mono, 64 kbit/s: 60 Sekunden ≈ 0,5 MB (Grenze in der Ablage: 1,5 MB). */
export const VOICE_RECORDING: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: {
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.MEDIUM,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 64000 },
};

/** Aufnahmedauer in ganzen Sekunden (gerundet), begrenzt auf 1–60; null wenn zu kurz. */
export function toSeconds(ms: number): number | null {
  if (!Number.isFinite(ms) || ms < 800) return null;
  return Math.min(VOICE_MAX_S, Math.max(VOICE_MIN_S, Math.round(ms / 1000)));
}

/** 0:07, 1:00 */
export function formatDuration(s: number): string {
  const sec = Math.max(0, Math.floor(s));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/** Dateiendung und Typ: im Web nimmt der Browser WebM auf, auf dem Handy M4A. */
export function voiceFormat(platform: string = Platform.OS): { ext: 'webm' | 'm4a'; mime: string } {
  return platform === 'web' ? { ext: 'webm', mime: 'audio/webm' } : { ext: 'm4a', mime: 'audio/mp4' };
}

/** Fehlercode aus der Antwort der Serverfunktion lesen. */
async function functionError(error: unknown): Promise<string | undefined> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      return (await ctx.json())?.error;
    } catch {
      /* weiter unten */
    }
  }
  return (error as { message?: string })?.message;
}

/**
 * Aufnahme senden: über die Serverfunktion «voice». Sie prüft Match, Bremse und
 * echten Dateiinhalt, legt die Datei ab und speichert die Nachricht.
 */
export async function sendVoice(matchId: string, uri: string, seconds: number): Promise<{ ok: true; message: Message } | { ok: false; error: ChatError | 'upload' }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { mime } = voiceFormat();
  let data: ArrayBuffer;
  try {
    data = await (await fetch(uri)).arrayBuffer();
  } catch {
    return { ok: false, error: 'upload' };
  }
  const query = `match=${encodeURIComponent(matchId)}&duration=${Math.round(seconds)}`;
  const { data: res, error } = await supabase.functions.invoke(`voice?${query}`, { method: 'POST', body: data, headers: { 'Content-Type': mime } });
  if (error) {
    const code = await functionError(error);
    if (code === 'invalid_audio' || code === 'too_large' || code === 'storage_failed') return { ok: false, error: 'upload' };
    return { ok: false, error: mapChatError(code) };
  }
  const msg = (res as { message?: Message } | null)?.message;
  return msg ? { ok: true, message: msg } : { ok: false, error: 'unknown' };
}

/** Kurz gültiger Link zum Abspielen (nur für die zwei Personen eines aktiven Matches). */
export async function voiceUrl(path: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.functions.invoke('voice', { method: 'POST', body: { paths: [path] } });
  if (error) return null;
  return (data as { links?: Record<string, string> } | null)?.links?.[path] ?? null;
}
