import { BackHandler, Platform } from 'react-native';

import { isDeviceLocked, lockscreenGuardAvailable, moveAppToBack, setLockscreenAllowed } from '@/lib/callLockscreen';

/**
 * Android-Sicherheit: Die App darf nur WÄHREND eines Anrufs über dem Sperrbildschirm erscheinen.
 * Der Stream-Baustein erlaubt das beim App-Start dauerhaft – ohne diese Regel wäre die App nach
 * einem Anruf (oder wenn das Handy bei offener App gesperrt wird) ohne PIN bedienbar.
 */
const ANDROID = Platform.OS === 'android';
const live = new Set<string>();

/** Ein Anruf klingelt oder läuft → über dem Sperrbildschirm erlaubt */
export function lockscreenCallStarted(callId: string): void {
  if (!ANDROID) return;
  live.add(callId);
  setLockscreenAllowed(true);
}

/**
 * Anruf vorbei → wieder sperren. War das Handy gesperrt, verschwindet die App hinter den Sperrbildschirm.
 * openedBySystem: der Anruf kam über die Handy-Anzeige (evtl. auf dem gesperrten Bildschirm).
 */
export function lockscreenCallEnded(callId: string, openedBySystem = false): void {
  if (!ANDROID || !live.delete(callId) || live.size > 0) return;
  setLockscreenAllowed(false);
  if (lockscreenGuardAvailable) {
    if (isDeviceLocked()) moveAppToBack();
  } else if (openedBySystem) {
    // Älterer Build ohne den Baustein: App schliessen, damit niemand ohne PIN hineinkommt
    BackHandler.exitApp();
  }
}

/** App geht in den Hintergrund / Bildschirm aus: ohne Anruf nie über dem Sperrbildschirm */
export function lockscreenClearIfIdle(): void {
  if (!ANDROID || live.size > 0) return;
  setLockscreenAllowed(false);
}

/** nur für Tests */
export function _liveCalls(): number {
  return live.size;
}
