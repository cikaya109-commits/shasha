/**
 * Hinweise in der App (ohne Push): Zahl am Tab «Matches» und eine Einblendung oben,
 * wenn eine neue Nachricht ankommt und der Chat gerade nicht offen ist.
 */
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { NewMessageBanner } from '@/components/NewMessageBanner';

import { useAuth } from './auth';
import type { Message } from './chat';
import { bannerPreview, getActiveChat, loadInboxCount, onInboxChange, shouldShowBanner, subscribeInbox, type BannerPreview } from './inbox';
import { findMatch, loadMatches } from './matches';
import { onPushReceived, setAppBadge } from './push';

export const BANNER_MS = 6000;

type Banner = { key: string; matchId: string; name: string; preview: BannerPreview };

type NotificationsState = {
  /** Zahl für den Tab «Matches» */
  count: number;
  /** Erhöht sich bei jeder Änderung (neue Nachricht, neuer Match) – Listen können neu laden. */
  version: number;
  refresh: () => void;
};

const NotificationsContext = createContext<NotificationsState>({ count: 0, version: 0, refresh: () => undefined });

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { registered, complete, profile } = useAuth();
  const me = profile?.id ?? null;
  const on = registered && complete && !!me;
  const [count, setCount] = useState(0);
  const [version, setVersion] = useState(0);
  const [banner, setBanner] = useState<Banner | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(() => {
    loadInboxCount().then((n) => {
      if (n !== null) setCount(n);
    });
  }, []);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setBanner(null);
  }, []);

  const show = useCallback(
    async (msg: Message) => {
      // Name aus der Matches-Liste (nur eigene Matches, Server prüft)
      const res = await loadMatches();
      const m = res.ok ? findMatch(res.matches, msg.match_id) : null;
      if (!m || getActiveChat() === msg.match_id) return;
      if (timer.current) clearTimeout(timer.current);
      setBanner({ key: msg.id, matchId: msg.match_id, name: m.first_name, preview: bannerPreview(msg) });
      timer.current = setTimeout(() => setBanner(null), BANNER_MS);
    },
    [],
  );

  useEffect(() => {
    if (!on) {
      setCount(0);
      hide();
      return;
    }
    refresh();
    const bump = () => {
      setVersion((v) => v + 1);
      refresh();
    };
    const unsubscribe = subscribeInbox(
      (msg) => {
        bump();
        if (shouldShowBanner(msg, me, getActiveChat())) show(msg);
      },
      bump,
    );
    const offChange = onInboxChange(refresh);
    const offPush = onPushReceived(bump);
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') bump();
    });
    return () => {
      unsubscribe();
      offChange();
      offPush();
      appState.remove();
    };
  }, [on, me, refresh, show, hide]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Rote Zahl auf dem App-Symbol = Zahl im Tab «Matches» (nach dem Abmelden 0)
  useEffect(() => {
    setAppBadge(on ? count : 0);
  }, [on, count]);

  const open = () => {
    if (!banner) return;
    const id = banner.matchId;
    hide();
    router.push({ pathname: '/chat/[id]', params: { id } });
  };

  return (
    <NotificationsContext.Provider value={{ count, version, refresh }}>
      {children}
      {banner && on ? <NewMessageBanner key={banner.key} name={banner.name} preview={banner.preview} onOpen={open} onClose={hide} /> : null}
    </NotificationsContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationsContext);
