/** Web/Standard: nichts zu tun (nur Android braucht die Sperrbildschirm-Regel) */
export function lockscreenCallStarted(_callId: string): void {}
export function lockscreenCallEnded(_callId: string, _openedBySystem = false): void {}
export function lockscreenClearIfIdle(): void {}
