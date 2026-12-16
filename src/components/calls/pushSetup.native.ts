/**
 * Klingeln bei geschlossener App: Stream schickt einen Apple-Anruf-Push (VoIP) bzw. auf Android
 * eine Firebase-Nachricht; das Handy zeigt seine eigene Anrufanzeige mit dem Vornamen und
 * «shayra.». Muss beim App-Start ausserhalb von React laufen (index.js), weil das Handy die App
 * bei einem Anruf auch nur im Hintergrund starten kann.
 */
import { StreamVideoRN } from '@stream-io/video-react-native-sdk';

import i18n from '@/i18n';

import { beforeIncomingJoin, connectVideoClient } from './videoClient.native';

/** Name des Push-Anbieters im Stream-Dashboard (mit dem Apple-Schlüssel .p8) */
export const VOIP_PROVIDER = 'shayra-voip';
/** Name des Push-Anbieters im Stream-Dashboard für Android (Firebase) */
export const FCM_PROVIDER = 'shayra-fcm';

/** Titel der Android-Anrufanzeige: «Leyla · shayra.» */
export function callTitle(memberName: string): string {
  const n = memberName.trim();
  return n ? `${n} · shayra.` : 'shayra.';
}

let done = false;
export function setupCallPush() {
  if (done) return;
  done = true;
  try {
    StreamVideoRN.setRingingCallLifecycleHooks({
      onBeforeCallJoin: async (call) => {
        if (!call.isCreatedByMe) await beforeIncomingJoin(call.id);
      },
    });
    StreamVideoRN.setPushConfig({
      ios: {
        pushProviderName: VOIP_PROVIDER,
        supportsVideo: true,
        callsHistory: false, // Entscheid Gründerin: nicht in der iPhone-Anrufliste
        displayCallTimeout: 35_000,
        defaultDeviceEndpointType: 'earpiece',
      },
      android: {
        pushProviderName: FCM_PROVIDER,
        smallIcon: 'notification_icon',
        incomingChannel: { id: 'incoming_calls', name: i18n.t('push.callChannel'), vibration: true },
        notificationTexts: { accepting: i18n.t('call.connecting'), rejecting: i18n.t('call.declining') },
        titleTransformer: (memberName) => callTitle(memberName),
        defaultDeviceEndpointType: 'earpiece',
      },
      createStreamVideoClient: () => connectVideoClient(),
    });
  } catch {
    // Ohne den Baustein (z. B. alter Build): Klingeln nur bei offener App wie bisher
  }
}
