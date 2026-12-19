/**
 * Push-Nachrichten (Etappe 4.5): Erlaubnis, Gerät beim Server anmelden, Tipp auf eine Benachrichtigung.
 * Was und wann verschickt wird, entscheidet der Server (Datenbank + Serverfunktion «push»).
 * Im Browser gibt es keine Push-Nachrichten.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import i18n from '@/i18n';
import { LANGUAGES, type Language } from '@/i18n/languages';
import { supabase } from './supabase';

const ASKED_KEY = 'shayra.pushAsked';
const TOKEN_KEY = 'shayra.pushToken';
/** Android-Kanal für Nachrichten und Matches (muss zur Serverfunktion «push» passen) */
export const PUSH_CHANNEL = 'messages';
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

export const pushSupported = Platform.OS === 'ios' || Platform.OS === 'android';

/** Nur bekannte Ziele in der App öffnen (Chat oder Match), nichts anderes. */
export function safePushUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  if (url === '/discover' || url === '/admirers') return url; // tägliche Erinnerung, Interesse mit Nachricht
  return new RegExp(`^/(chat|match|story)/${UUID}$`, 'i').test(url) ? url : null;
}

/** Sprache fürs Gerät: App-Sprache, sonst Englisch. */
export function pushLanguage(lang: string | undefined): Language {
  const base = (lang ?? '').slice(0, 2) as Language;
  return (LANGUAGES as readonly string[]).includes(base) ? base : 'en';
}

/** Den eigenen Hinweis «Benachrichtigungen einschalten?» zeigen? Nur einmal und nur, wenn das Handy noch nicht gefragt hat. */
export function shouldOfferPush(o: { supported: boolean; complete: boolean; permission: string; asked: boolean }): boolean {
  return o.supported && o.complete && o.permission === 'undetermined' && !o.asked;
}

// Während die App offen ist, zeigt sie eigene Hinweise (Einblendung oben) – keine System-Benachrichtigung.
if (pushSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function pushPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (!pushSupported) return 'denied';
  const { status } = await Notifications.getPermissionsAsync();
  return status as 'granted' | 'denied' | 'undetermined';
}

export async function wasPushOffered(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ASKED_KEY)) === '1';
  } catch {
    return true;
  }
}

export async function markPushOffered(): Promise<void> {
  try {
    await AsyncStorage.setItem(ASKED_KEY, '1');
  } catch {
    /* egal */
  }
}

/**
 * Gerät anmelden. Mit ask=true fragt das Handy nach der Erlaubnis (falls noch nie gefragt).
 * Ergebnis: 'ok', 'denied' (abgelehnt → nur in den Einstellungen änderbar) oder 'failed'.
 */
export async function registerPush(language: string | undefined, ask: boolean): Promise<'ok' | 'denied' | 'failed'> {
  if (!pushSupported || !supabase || !Device.isDevice) return 'failed';
  try {
    // Android 13+: Die Erlaubnis-Frage erscheint erst, wenn es einen Kanal gibt – also zuerst anlegen.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL, {
        name: i18n.t('push.channel'),
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let status = await pushPermission();
    if (status === 'undetermined' && ask) status = (await Notifications.requestPermissionsAsync()).status as typeof status;
    if (status !== 'granted') return 'denied';
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS,
      p_language: pushLanguage(language),
    });
    if (error) return 'failed';
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return 'ok';
  } catch {
    return 'failed';
  }
}

/** Beim Abmelden: dieses Gerät bekommt keine Benachrichtigungen mehr für das Konto. */
export async function unregisterPush(): Promise<void> {
  if (!pushSupported || !supabase) return;
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) await supabase.rpc('unregister_push_token', { p_token: token });
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    /* Abmelden geht trotzdem */
  }
}

/** Erlaubnis abgelehnt: nur in den Handy-Einstellungen wieder einschaltbar. */
export function openPushSettings(): void {
  Linking.openSettings().catch(() => undefined);
}

/** Tipp auf eine Benachrichtigung → Ziel in der App öffnen (auch beim Kaltstart). */
export function listenForPushTaps(open: (url: string) => void): () => void {
  if (!pushSupported) return () => undefined;
  const handle = (r: Notifications.NotificationResponse | null) => {
    const url = safePushUrl(r?.notification.request.content.data?.url);
    if (url) open(url);
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    handle(last);
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}

/** Benachrichtigung kommt an, während die App offen ist (wird nicht angezeigt) → z. B. Zahlen neu laden. */
export function onPushReceived(cb: () => void): () => void {
  if (!pushSupported) return () => undefined;
  const sub = Notifications.addNotificationReceivedListener(() => cb());
  return () => sub.remove();
}

/** Rote Zahl auf dem App-Symbol setzen (0 = ausblenden). Nur iPhone/Android; Fehler sind egal. */
export function setAppBadge(count: number): void {
  if (!pushSupported) return;
  Notifications.setBadgeCountAsync(Math.min(999, Math.max(0, Math.floor(count)))).catch(() => undefined);
}
