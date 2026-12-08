/**
 * Sprachnachrichten: aufnehmen (expo-audio), in die private Ablage «voice» hochladen,
 * mit send_voice_message() als Nachricht senden, zum Abspielen kurz gültige Links holen.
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

/** Zufällige ID (nur für den Dateinamen; Zugriff regelt der Server). */
export function randomId(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += hex[8 + Math.floor(Math.random() * 4)];
    else out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
}

/** Dateiendung und Typ: im Web nimmt der Browser WebM auf, auf dem Handy M4A. */
export function voiceFormat(platform: string = Platform.OS): { ext: 'webm' | 'm4a'; mime: string } {
  return platform === 'web' ? { ext: 'webm', mime: 'audio/webm' } : { ext: 'm4a', mime: 'audio/mp4' };
}

export function voicePath(matchId: string, me: string, ext: string): string {
  return `${matchId}/${me}/${randomId()}.${ext}`;
}

/** Aufnahme hochladen und als Nachricht senden. */
export async function sendVoice(matchId: string, me: string, uri: string, seconds: number): Promise<{ ok: true; message: Message } | { ok: false; error: ChatError | 'upload' }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const { ext, mime } = voiceFormat();
  let data: ArrayBuffer;
  try {
    data = await (await fetch(uri)).arrayBuffer();
  } catch {
    return { ok: false, error: 'upload' };
  }
  const path = voicePath(matchId, me, ext);
  const up = await supabase.storage.from('voice').upload(path, data, { contentType: mime, upsert: false });
  if (up.error) return { ok: false, error: 'upload' };
  const { data: row, error } = await supabase.rpc('send_voice_message', { p_match: matchId, p_path: path, p_duration: seconds });
  if (error) return { ok: false, error: mapChatError(error.message) };
  const msg = (Array.isArray(row) ? row[0] : row) as Message | undefined;
  return msg ? { ok: true, message: msg } : { ok: false, error: 'unknown' };
}

/** Kurz gültiger Link zum Abspielen (nur für die zwei Personen des Matches). */
export async function voiceUrl(path: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from('voice').createSignedUrl(path, VOICE_LINK_S);
  return error ? null : (data?.signedUrl ?? null);
}
