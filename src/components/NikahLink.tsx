/** Zeile «Fragen vor der Nikah» mit Fortschritt (Match-Profil und Chat). */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/AppText';
import { isRTL, type Language } from '@/i18n/languages';
import { NIKAH_TOPICS } from '@/lib/nikah';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export function NikahLink({ matchId, done, compact }: { matchId: string; done: number | null; compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const open = () => router.push({ pathname: '/nikah/[id]', params: { id: matchId } });
  const progress = done === null ? '' : t('nikah.progressShort', { count: done, total: NIKAH_TOPICS.length });
  const icon = (
    <Svg width={compact ? 18 : 22} height={compact ? 18 : 22} viewBox="0 0 24 24" fill="none" stroke={app.accent} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="5" y="3" width="14" height="18" rx="2" />
      <Path d="M9 8h6M9 12h6M9 16h3" />
    </Svg>
  );
  if (compact) {
    return (
      <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [styles.bar, { backgroundColor: app.surface, borderBottomColor: app.border, flexDirection: rtl ? 'row-reverse' : 'row', opacity: pressed ? 0.7 : 1 }]}>
        {icon}
        <Text numberOfLines={1} style={[styles.barText, { color: app.accent, textAlign: align }]}>{t('nikah.title')}</Text>
        {progress ? <Text style={[styles.barCount, { color: app.textMuted }]}>{progress}</Text> : null}
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [styles.card, { backgroundColor: app.surface, borderColor: app.border, flexDirection: rtl ? 'row-reverse' : 'row', opacity: pressed ? 0.7 : 1 }]}>
      {icon}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.title, { color: app.text, textAlign: align }]}>{t('nikah.title')}</Text>
        <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{progress || t('nikah.openHint')}</Text>
      </View>
      <Text style={[styles.chev, { color: app.textMuted }]}>{rtl ? '‹' : '›'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1 },
  barText: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20 },
  barCount: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  card: { alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 16 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  chev: { fontSize: 22 },
});
