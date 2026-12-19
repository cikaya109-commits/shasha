import { type Call, CallingState, StreamVideo, type StreamVideoClient, useCalls } from '@stream-io/video-react-native-sdk';
import { CallingxModule } from '@stream-io/react-native-callingx';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from '@/lib/auth';

import { lockscreenCallEnded, lockscreenCallStarted, lockscreenClearIfIdle } from './lockscreenGuard.native';
import { connectVideoClient, disconnectVideoClient, getVideoClient } from './videoClient.native';

/**
 * Anrufe auf dem iPhone: meldet sich mit einem kurz gültigen Schlüssel vom Server
 * bei Stream an (nur wer ein aktives Match hat). Eingehende Anrufe zeigt das iPhone
 * selbst an (Anrufanzeige, auch bei geschlossener App); nach dem Annehmen öffnet sich
 * unser Anruf-Bildschirm. Klappt die iPhone-Anzeige nicht (z. B. Push noch nicht
 * eingerichtet), klingelt es wie bisher in der App. Der geheime Stream-Schlüssel ist nie in der App.
 */
export const CALLS_SUPPORTED = true;
export { getVideoClient };

/** So lange warten wir auf die iPhone-Anrufanzeige, bevor die App selbst klingelt */
const CALLKIT_GRACE_MS = 3000;

function shownByIphone(call: Call): boolean {
  try {
    return CallingxModule.isSetup && CallingxModule.isCallTracked(call.cid);
  } catch {
    return false;
  }
}

function openCall(call: Call, attached: boolean, systemRings = false) {
  const video = !!call.state.settings?.video?.enabled;
  router.push({
    pathname: '/call/[id]',
    params: {
      id: call.id,
      dir: 'in',
      kind: video ? 'video' : 'audio',
      name: call.state.createdBy?.name ?? '',
      att: attached ? '1' : '0',
      sys: systemRings ? '1' : '0',
    },
  });
}

/**
 * Android: Die Handy-Anzeige (Benachrichtigung) klingelt. Ist die App offen oder wurde sie durch den
 * Anruf geöffnet (gesperrter Bildschirm, Vollbild), zeigen wir zusätzlich unseren Bildschirm mit
 * Annehmen/Ablehnen – sonst gäbe es in der App keinen Knopf zum Annehmen.
 */
const ANDROID_IN_APP = Platform.OS === 'android';

function IncomingWatcher() {
  const calls = useCalls();
  const watched = useRef(new Map<string, () => void>());
  const opened = useRef(new Set<string>());

  useEffect(() => {
    for (const call of calls) {
      if (!call.ringing || call.isCreatedByMe || watched.current.has(call.id)) continue;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const open = (attached: boolean, systemRings = false) => {
        if (opened.current.has(call.id)) return;
        opened.current.add(call.id);
        openCall(call, attached, systemRings);
      };
      // Android: klingelt es in der Handy-Anzeige und die App ist (jetzt) offen → unser Bildschirm dazu
      const openOnAndroid = () => {
        if (ANDROID_IN_APP && AppState.currentState === 'active' && call.state.callingState === CallingState.RINGING && shownByIphone(call)) {
          open(false, true);
        }
      };
      const appSub = ANDROID_IN_APP ? AppState.addEventListener('change', (s) => s === 'active' && openOnAndroid()) : null;
      const sub = call.state.callingState$.subscribe((st) => {
        if (st === CallingState.JOINING || st === CallingState.JOINED) {
          // auf der iPhone-Anzeige angenommen → unser Bildschirm übernimmt
          if (timer) clearTimeout(timer);
          if (shownByIphone(call)) open(true);
        } else if (st === CallingState.RINGING && !timer) {
          // Android: nur jetzt (Anruf klingelt) darf die App über dem Sperrbildschirm erscheinen
          lockscreenCallStarted(`ring:${call.cid}`);
          openOnAndroid();
          timer = setTimeout(() => {
            if (call.state.callingState === CallingState.RINGING && !shownByIphone(call)) open(false);
          }, CALLKIT_GRACE_MS);
        } else if (st === CallingState.LEFT || st === CallingState.IDLE) {
          if (timer) clearTimeout(timer);
          lockscreenCallEnded(`ring:${call.cid}`);
        }
      });
      watched.current.set(call.id, () => {
        if (timer) clearTimeout(timer);
        lockscreenCallEnded(`ring:${call.cid}`);
        sub.unsubscribe();
        appSub?.remove();
      });
    }
  }, [calls]);

  useEffect(
    () => () => {
      for (const stop of watched.current.values()) stop();
      watched.current.clear();
    },
    [],
  );
  return null;
}

export function CallLayer({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const uid = profile?.id ?? null;
  const nameRef = useRef('');
  nameRef.current = profile?.first_name ?? '';
  const [client, setClient] = useState<StreamVideoClient | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const connect = async () => {
      const c = await connectVideoClient(nameRef.current);
      if (!cancelled && c) setClient(c);
    };
    connect();
    // Neues Match o. Ä.: beim Zurückkehren in die App erneut versuchen
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') connect();
      // Android: Bildschirm aus / App weg und kein Anruf → beim Einschalten kommt der Sperrbildschirm (PIN)
      else if (s === 'background') lockscreenClearIfIdle();
    });
    return () => {
      cancelled = true;
      sub.remove();
      void disconnectVideoClient();
      setClient(null);
    };
  }, [uid]);

  return (
    <>
      {children}
      {client ? (
        <StreamVideo client={client}>
          <IncomingWatcher />
        </StreamVideo>
      ) : null}
    </>
  );
}
