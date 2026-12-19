import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { useAlign } from '@/components/ui';
import type { Festive } from '@/lib/festive';
import { brand, fonts } from '@/theme/tokens';

/** Ruhige Karte in «Entdecken» während Ramadan und an den Eid-Tagen. */
export function FestiveCard({ kind }: { kind: Festive }) {
  const { t } = useTranslation();
  const align = useAlign();
  return (
    <View style={styles.card} accessible accessibilityRole="summary">
      <Text style={[styles.title, { textAlign: align }]}>{t(`festive.${kind}.title`)}</Text>
      <Text style={[styles.text, { textAlign: align }]}>{t(`festive.${kind}.text`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: brand.navy, borderRadius: 20, padding: 18, gap: 6, borderWidth: 1, borderColor: brand.gold },
  title: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, color: brand.gold },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: '#FFFFFF' },
});
