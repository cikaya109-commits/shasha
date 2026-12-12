import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { isRTL, type Language } from '@/i18n/languages';
import { AppPalette, useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Rahmen für Schritt-Seiten: Zurück, «Schritt x von y», Titel. onBack = null blendet «Zurück» aus. */
export function RegisterFrame({
  step,
  total = 3,
  title,
  onBack,
  stepText,
  children,
}: {
  step?: number;
  total?: number;
  title: string;
  onBack?: (() => void) | null;
  /** Eigener Text für «Schritt x von y», z. B. «Frage x von y» */
  stepText?: string;
  children: ReactNode;
}) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const rtl = isRTL(i18n.language as Language);
  const app = theme.register;

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style={theme.statusBar} />
      <Background colors={app.background} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          {onBack === null ? <View style={styles.back} /> : <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('register.back')}
            hitSlop={10}
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
            style={styles.back}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Path d="M19 12H5M12 19l-7-7 7-7" />
            </Svg>
          </Pressable>}
          {step ? <Text style={[styles.step, { color: app.textMuted }]}>{stepText ?? t('register.stepOf', { current: step, total })}</Text> : null}
        </View>
        {step ? (
          <View style={[styles.track, { backgroundColor: app.border }]}>
            <View style={[styles.bar, { width: `${(step / total) * 100}%`, backgroundColor: app.accent }]} />
          </View>
        ) : null}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={[styles.title, { color: app.text, textAlign: rtl ? 'right' : 'left' }]}>{title}</Text>
            <AppPalette palette={app}>{children}</AppPalette>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 4 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  step: { fontFamily: fonts.bodySemiBold, fontSize: 12, paddingHorizontal: 8 },
  track: { height: 6, borderRadius: 999, marginHorizontal: 20, marginTop: 4, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 999 },
  content: { padding: 20, gap: 20, paddingBottom: 40 },
  title: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
});
