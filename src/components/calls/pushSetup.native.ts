/**
 * Klingeln bei geschlossener App: Stream schickt einen Apple-Anruf-Push (VoIP), das iPhone
 * zeigt seine eigene Anrufanzeige (CallKit) mit dem Vornamen und «shayra.». Muss beim
 * App-Start ausserhalb von React laufen (index.js), weil das iPhone die App bei einem
 * Anruf auch nur im Hintergrund starten kann.
 */
import { StreamVideoRN } from '@stream-io/video-react-native-sdk';

import { beforeIncomingJoin, connectVideoClient } from './videoClient.native';

/** Name des Push-Anbieters im Stream-Dashboard (mit dem Apple-Schlüssel .p8) */
export const VOIP_PROVIDER = 'shayra-voip';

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
      createStreamVideoClient: () => connectVideoClient(),
    });
  } catch {
    // Ohne den Baustein (z. B. alter Build): Klingeln nur bei offener App wie bisher
  }
}
