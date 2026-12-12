import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { isRTL, type Language } from '@/i18n/languages';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Einfache Seite mit Titelzeile (optional Zurück-Pfeil) und scrollbarem Inhalt. */
export function PlainPage({ title, back, children }: { title: string; back?: boolean; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          {back ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('register.back')} hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} style={styles.back}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
                <Path d="M19 12H5M12 19l-7-7 7-7" />
              </Svg>
            </Pressable>
          ) : (
            <View style={styles.back} />
          )}
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>{title}</Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1, textAlign: 'center' },
  content: { padding: 20, gap: 14, paddingBottom: 48, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
