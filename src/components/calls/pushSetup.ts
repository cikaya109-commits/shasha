/** Web: kein Klingeln über das Telefon */
export const VOIP_PROVIDER = 'shayra-voip';
export const FCM_PROVIDER = 'shayra-fcm';
export function callTitle(memberName: string): string {
  const n = memberName.trim();
  return n ? `${n} · shayra.` : 'shayra.';
}
export function setupCallPush() {}
