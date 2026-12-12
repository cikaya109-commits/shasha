import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { checkSupabaseConnection, type ConnectionStatus } from '@/lib/connection';
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase';
import { fonts } from '@/theme/tokens';

const DOT: Record<ConnectionStatus, string> = {
  checking: '#A0A4AB',
  ok: '#2FB36B',
  error: '#E5484D',
  notConfigured: '#F6C445',
};

/**
 * Vorübergehende Anzeige für Etappe 1: Erreicht die App Supabase?
 * Wird entfernt, sobald die Registrierung (Etappe 2) steht.
 */
export function ConnectionBadge({ textColor }: { textColor: string }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ConnectionStatus>('checking');

  useEffect(() => {
    let active = true;
    checkSupabaseConnection(supabaseUrl, supabaseAnonKey).then((s) => active && setStatus(s));
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={styles.row} accessibilityLiveRegion="polite" testID="connection-badge">
      <View style={[styles.dot, { backgroundColor: DOT[status] }]} />
      <Text style={[styles.text, { color: textColor }]}>Supabase: {t(`connection.${status}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16 },
});
