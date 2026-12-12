/** Karte «Darin seid ihr euch einig» (bis zu 3 Gemeinsamkeiten). */
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import type { TFunction } from 'i18next';

import { Text } from '@/components/AppText';
import { isRTL, type Language } from '@/i18n/languages';
import type { CommonItem } from '@/lib/commonGround';
import { countryName, flagOf, LANGUAGE_OPTIONS } from '@/lib/places';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export function commonText(c: CommonItem, t: TFunction, lang: string): string {
  switch (c.kind) {
    case 'topics':
      return t('together.topics', { topics: c.topics.map((x) => t(`discover.topics.${x}`)).join(', ') });
    case 'timing':
      return t(`together.timing.${c.timing}`);
    case 'languages':
      return t('together.languages', { languages: c.languages.map((l) => LANGUAGE_OPTIONS.find((o) => o.code === l)?.name ?? l).join(', ') });
    case 'country':
      return t('together.country', { country: `${flagOf(c.country)} ${countryName(c.country, lang)}` });
    case 'nationality':
      return t('together.nationality', { country: `${flagOf(c.country)} ${countryName(c.country, lang)}` });
    case 'relocate':
      return t('together.relocate');
  }
}

export function CommonGroundCard({ items }: { items: CommonItem[] }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  if (!items.length) return null;
  return (
    <View style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]} accessibilityRole="summary">
      <Text accessibilityRole="header" style={[styles.title, { color: app.accent, textAlign: align }]}>{t('together.title')}</Text>
      {items.map((c) => (
        <View key={c.kind} style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={app.accent} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M5 12l5 5 9-11" />
          </Svg>
          <Text style={[styles.text, { color: app.text, textAlign: align }]}>{commonText(c, t, i18n.language)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  title: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
  row: { alignItems: 'flex-start', gap: 10 },
  text: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21 },
});
