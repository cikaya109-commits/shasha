import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import type { Gender } from '@/theme/tokens';

import { supabase } from './supabase';

type AuthState = {
  /** true, solange beim App-Start noch geprüft wird */
  loading: boolean;
  session: Session | null;
  /** Hat diese Person die Registrierung abgeschlossen (Profil vorhanden)? */
  registered: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setGender } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [registered, setRegistered] = useState(false);
  const [loading, setLoading] = useState(!!supabase);

  const loadProfile = useCallback(
    async (s: Session | null) => {
      if (!supabase || !s) {
        setRegistered(false);
        return;
      }
      const { data } = await supabase.from('profiles').select('gender').eq('id', s.user.id).maybeSingle();
      setRegistered(!!data);
      // Nach der Registrierung bestimmt das Profil das Farbschema
      if (data?.gender) setGender(data.gender as Gender);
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
      registered,
      refreshProfile: () => loadProfile(session),
      signOut: async () => {
        await supabase?.auth.signOut();
        setRegistered(false);
      },
    }),
    [loading, session, registered, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth muss innerhalb von <AuthProvider> verwendet werden');
  return ctx;
}
