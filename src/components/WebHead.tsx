import Head from 'expo-router/head';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

/**
 * Seitentitel/Meta-Angaben nur für die Webversion. Auf dem iPhone löst «Head» von Expo Router
 * sonst eine technische Meldung aus (Handoff), und gebraucht wird es dort nicht.
 */
export function WebHead({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return null;
  return <Head>{children}</Head>;
}
