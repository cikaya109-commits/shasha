import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { themeFor, type Gender, type Theme } from './tokens';

type ThemeState = { theme: Theme; gender: Gender; setGender: (g: Gender) => void };

const ThemeContext = createContext<ThemeState | null>(null);

/**
 * Hält das Farbschema der App. Später kommt das Geschlecht aus dem Profil;
 * auf dem Willkommens-Screen wählt man es mit «Ich bin eine Frau / ein Mann».
 */
export function ThemeProvider({ children, initialGender = 'male' }: { children: ReactNode; initialGender?: Gender }) {
  const [gender, setGender] = useState<Gender>(initialGender);
  const value = useMemo(() => ({ theme: themeFor(gender), gender, setGender }), [gender]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme muss innerhalb von <ThemeProvider> verwendet werden');
  return ctx;
}
