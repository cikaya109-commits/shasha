import type { ReactNode, RefObject } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { Logo } from '@/components/Logo';
import { BRAND_WORDMARK } from '@/lib/brand';
import { isRTL, type Language } from '@/i18n/languages';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Rahmen für die Innenseiten: weisse Kopfzeile mit Logo, heller Verlauf, Titel. */
export function AppScreen({ title, children, action, scrollRef }: { title: string; children?: ReactNode; action?: ReactNode; scrollRef?: RefObject<ScrollViewInstance | null> }) {
  const { theme } = useTheme();
  const { i18n } = useTranslation();
  const rtl = isRTL(i18n.language as Language);
  const app = theme.app;

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          <Logo size={44} tileColor={app.logoTile} inkColor="#FFFFFF" animated={false} />
          <Text style={[styles.wordmark, { color: app.accent }]}>{BRAND_WORDMARK}</Text>
        </View>
      </SafeAreaView>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: app.text, textAlign: rtl ? 'right' : 'left', flex: 1 }]}>{title}</Text>
          {action}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

/** Hinweis-Karte für Funktionen, die erst in einer späteren Etappe kommen. */
export function PlaceholderCard({ heading, text, stage }: { heading?: string; text: string; stage?: number }) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const app = theme.app;
  return (
    <View style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]}>
      {heading ? <Text style={[styles.cardHeading, { color: app.accent, textAlign: align }]}>{heading}</Text> : null}
      <Text style={[styles.cardText, { color: app.text, textAlign: align }]}>{text}</Text>
      {stage ? <Text style={[styles.cardMeta, { color: app.textMuted, textAlign: align }]}>{t('common.comingInStage', { stage })}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1 },
  wordmark: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, letterSpacing: -0.7 },
  content: { padding: 20, gap: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  cardHeading: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  cardText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  cardMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16 },
});
