import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { loadGender, saveGender } from './genderStorage';
import { themeFor, type Gender, type Theme } from './tokens';

type ThemeState = { theme: Theme; gender: Gender; setGender: (g: Gender) => void; ready: boolean };

const ThemeContext = createContext<ThemeState | null>(null);

/**
 * Hält das Farbschema der App. Die Wahl «Ich bin eine Frau / ein Mann»
 * wird auf dem Handy gespeichert und beim nächsten Start wieder geladen.
 */
export function ThemeProvider({ children, initialGender = 'male' }: { children: ReactNode; initialGender?: Gender }) {
  const [gender, setGenderState] = useState<Gender>(initialGender);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    loadGender().then((saved) => {
      if (!active) return;
      if (saved) setGenderState(saved);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const setGender = useCallback((g: Gender) => {
    setGenderState(g);
    saveGender(g);
  }, []);

  const value = useMemo(() => ({ theme: themeFor(gender), gender, setGender, ready }), [gender, setGender, ready]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Ersetzt für einen Bereich die Innenseiten-Farben (theme.app), z. B. durch theme.register. */
export function AppPalette({ palette, children }: { palette: Theme['app']; children: ReactNode }) {
  const outer = useTheme();
  const value = useMemo(() => ({ ...outer, theme: { ...outer.theme, app: palette } }), [outer, palette]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme muss innerhalb von <ThemeProvider> verwendet werden');
  return ctx;
}
