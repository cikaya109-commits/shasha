import { CallingState, StreamVideo, StreamVideoClient, useCalls } from '@stream-io/video-react-native-sdk';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth';
import { fetchCallToken } from '@/lib/calls';

/**
 * Anrufe auf dem iPhone: meldet sich mit einem kurz gültigen Schlüssel vom Server
 * bei Stream an (nur wer ein aktives Match hat) und öffnet bei einem eingehenden
 * Anruf den Anruf-Bildschirm. Der geheime Stream-Schlüssel ist nie in der App.
 */
export const CALLS_SUPPORTED = true;

let current: StreamVideoClient | null = null;
export function getVideoClient(): StreamVideoClient | null {
  return current;
}

function IncomingWatcher() {
  const calls = useCalls();
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const call of calls) {
      if (!call.ringing || call.isCreatedByMe || seen.current.has(call.id)) continue;
      if (call.state.callingState !== CallingState.RINGING) continue;
      seen.current.add(call.id);
      const video = !!call.state.settings?.video?.enabled;
      router.push({
        pathname: '/call/[id]',
        params: { id: call.id, dir: 'in', kind: video ? 'video' : 'audio', name: call.state.createdBy?.name ?? '' },
      });
    }
  }, [calls]);
  return null;
}

export function CallLayer({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const uid = profile?.id ?? null;
  const name = profile?.first_name ?? '';
  const [client, setClient] = useState<StreamVideoClient | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    let made: StreamVideoClient | null = null;
    let trying = false;
    const connect = async () => {
      if (made || cancelled || trying) return;
      trying = true;
      const tk = await fetchCallToken('connect');
      trying = false;
      if (!tk || cancelled || made) return;
      made = StreamVideoClient.getOrCreateInstance({
        apiKey: tk.apiKey,
        user: { id: tk.userId, name },
        token: tk.token,
        tokenProvider: async () => {
          const next = await fetchCallToken('connect');
          if (!next) throw new Error('call_token_failed');
          return next.token;
        },
        options: { logLevel: 'warn' },
      });
      current = made;
      setClient(made);
    };
    connect();
    // Neues Match o. Ä.: beim Zurückkehren in die App erneut versuchen
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') connect();
    });
    return () => {
      cancelled = true;
      sub.remove();
      if (made) made.disconnectUser().catch(() => undefined);
      if (current === made) current = null;
      setClient(null);
    };
  }, [uid, name]);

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
