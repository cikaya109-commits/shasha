// Der Android-Baustein dazu liegt in modules/call-lockscreen (ab Android Build 8).
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Android: über dem Sperrbildschirm nur während eines Anrufs. Fehlt der Baustein (älterer Build,
 * iPhone), tun die Funktionen nichts bzw. melden «unbekannt» (null).
 */
type Native = { setAllowed(allowed: boolean): boolean; isLocked(): boolean; moveToBack(): boolean };
const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('CallLockscreen') : null;

export const lockscreenGuardAvailable = !!native;

export function setLockscreenAllowed(allowed: boolean): void {
  try {
    native?.setAllowed(allowed);
  } catch {
    // ohne Baustein
  }
}

/** true/false, oder null wenn unbekannt (Baustein fehlt) */
export function isDeviceLocked(): boolean | null {
  try {
    return native ? native.isLocked() : null;
  } catch {
    return null;
  }
}

export function moveAppToBack(): void {
  try {
    native?.moveToBack();
  } catch {
    // ohne Baustein
  }
}
