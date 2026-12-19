/** Begleitung im Chat: eine kleine ruhige Karte mit «Ansehen» und «Später». */
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/AppText';
import { isRTL, type Language } from '@/i18n/languages';
import type { CompanionStep } from '@/lib/companion';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

type Props = {
  step: CompanionStep;
  name: string;
  /** null: die Karte hat keinen eigenen Knopf (nur «Verstanden») */
  onOpen: (() => void) | null;
  onLater: () => void;
};

export function CompanionCard({ step, name, onOpen, onLater }: Props) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  return (
    <View
      accessibilityRole="summary"
      style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]}
    >
      <View style={[styles.head, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={app.accent} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
        </Svg>
        <Text accessibilityRole="header" style={[styles.title, { color: app.text, textAlign: align }]}>{t(`companion.${step}.title`, { name })}</Text>
      </View>
      <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t(`companion.${step}.text`, { name })}</Text>
      <View style={[styles.buttons, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        {onOpen ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpen}
            hitSlop={6}
            style={({ pressed }) => [styles.primary, { backgroundColor: app.accent, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.primaryText, { color: app.onAccent }]}>{t(`companion.${step}.action`)}</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={onLater} hitSlop={8} style={({ pressed }) => [styles.later, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.laterText, { color: app.accent }]}>{onOpen ? t('companion.later') : t('companion.ok')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8, marginTop: 10 },
  head: { alignItems: 'center', gap: 8 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20, flex: 1 },
  text: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  buttons: { alignItems: 'center', gap: 16, marginTop: 2 },
  primary: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  primaryText: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  later: { paddingVertical: 6 },
  laterText: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
});
