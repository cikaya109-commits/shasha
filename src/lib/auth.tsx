import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { forgetCallDevice } from '@/components/calls/videoClient';
import { useTheme } from '@/theme/ThemeContext';
import type { Gender } from '@/theme/tokens';

import { isComplete, loadMyProfile, type Profile } from './profile';
import { resetGhost } from './ghost';
import { forgetStoreUser } from './purchases';
import { unregisterPush } from './push';
import { supabase } from './supabase';

type AuthState = {
  /** true, solange beim App-Start noch geprüft wird */
  loading: boolean;
  session: Session | null;
  /** Hat diese Person die Registrierung abgeschlossen (Profil vorhanden)? */
  registered: boolean;
  /** Eigenes Profil (null, solange nicht registriert) */
  profile: Profile | null;
  /** Sind alle Pflichtfelder ausgefüllt? */
  complete: boolean;
  /** Profil neu laden (mit der aktuellen Anmeldung) und zurückgeben */
  refreshProfile: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setGender } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(!!supabase);

  const loadProfile = useCallback(
    async (s: Session | null): Promise<Profile | null> => {
      if (!supabase || !s) {
        setProfile(null);
        return null;
      }
      const data = await loadMyProfile(s.user.id);
      setProfile(data);
      // Nach der Registrierung bestimmt das Profil das Farbschema
      if (data?.gender) setGender(data.gender as Gender);
      return data;
    },
    [setGender],
  );

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;

    client.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session);
      if (active) setLoading(false);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      loadProfile(s);
    });

    // Anmeldung nur erneuern, solange die App im Vordergrund ist (Empfehlung von Supabase)
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      appState.remove();
    };
  }, [loadProfile]);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      session,
      registered: !!profile,
      profile,
      complete: !!profile && isComplete(profile),
      refreshProfile: async () => {
        const current = (await supabase?.auth.getSession())?.data.session ?? null;
        return loadProfile(current);
      },
      signOut: async () => {
        await unregisterPush();
        await forgetCallDevice();
        await forgetStoreUser();
        await supabase?.auth.signOut();
        resetGhost();
        setProfile(null);
      },
    }),
    [loading, session, profile, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth muss innerhalb von <AuthProvider> verwendet werden');
  return ctx;
}
