import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/AppText';
import { LinkButton } from '@/components/ui';
import type { CallKind } from '@/lib/calls';
import { brand, fonts } from '@/theme/tokens';

/** attached: schon über die iPhone-Anrufanzeige angenommen (Stream ist bereits beigetreten) */
export type CallScreenProps = { callId: string; incoming: boolean; kind: CallKind; name: string; attached?: boolean;
  /** Android: das Handy klingelt schon selbst (Anrufanzeige) → kein zweiter Klingelton */
  systemRings?: boolean;
};

/** Web: Anrufe gibt es nur in der iPhone-App */
export function CallScreen(_: CallScreenProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <Text style={styles.text}>{t('call.webOnly')}</Text>
      <LinkButton label={t('register.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/matches'))} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.navy, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  text: { color: brand.white, fontFamily: fonts.bodyMedium, fontSize: 17, textAlign: 'center' },
});
