/**
 * Verifizieren (Etappe 5.5): Erklärung → Veriff im App-Browser → «Wird geprüft …» → Ergebnis.
 * Freiwillig. Abzeichen «Ausweis geprüft». Ausweis und Selfie bleiben bei Veriff (Irland, 3 Monate).
 */
import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { loadVerification, openVerification, startVerification, viewOf, type MyVerification, type StartError } from '@/lib/verify';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function Verify() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const { loading, registered, complete, refreshProfile } = useAuth();

  const [state, setState] = useState<MyVerification | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StartError | null>(null);

  const load = useCallback(async () => {
    const v = await loadVerification();
    setState(v);
    if (v?.verified) refreshProfile();
  }, [refreshProfile]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const view = state === undefined ? null : viewOf(state);

  // Während Veriff entscheidet: alle 5 Sekunden nachschauen (höchstens 2 Minuten)
  useEffect(() => {
    if (view !== 'checking') return;
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      if (n > 24) clearInterval(id);
      else load();
    }, 5000);
    return () => clearInterval(id);
  }, [view, load]);

  const onStart = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await startVerification();
    if (!res.ok) {
      setError(res.error);
      setBusy(false);
      if (res.error === 'already_verified' || res.error === 'too_many_attempts') load();
      return;
    }
    await openVerification(res.url);
    setBusy(false);
    await load();
  };

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' }) : '');
  const text = [styles.body, { color: app.text, textAlign: align } as const];
  const muted = [styles.hint, { color: app.textMuted, textAlign: align } as const];
  const card = [styles.card, { backgroundColor: app.surface, borderColor: app.border }];

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('register.back')}
            hitSlop={10}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
            style={styles.back}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Path d="M19 12H5M12 19l-7-7 7-7" />
            </Svg>
          </Pressable>
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>
            {t('verify.title')}
          </Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content}>
        {view === null ? (
          <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
        ) : view === 'verified' ? (
          <View style={card}>
            <Text style={[styles.big, { color: app.accent, textAlign: align }]}>✓ {t('verify.badge')}</Text>
            <Text style={text}>{t('verify.doneText')}</Text>
          </View>
        ) : view === 'checking' ? (
          <View style={card}>
            <ActivityIndicator color={app.accent} />
            <Text style={text}>{t('verify.checking')}</Text>
            <LinkButton label={t('verify.refresh')} onPress={load} />
          </View>
        ) : view === 'mismatch' ? (
          <View style={card}>
            <Text style={text}>{t(state?.reason === 'photo' ? 'verify.photoMismatch' : state?.reason === 'duplicate' ? 'verify.duplicate' : 'verify.mismatch')}</Text>
            <Text style={muted}>{t('verify.support')}</Text>
          </View>
        ) : view === 'blocked' ? (
          <View style={card}>
            <Text style={text}>{t('verify.blocked')}</Text>
          </View>
        ) : (
          <>
            {view === 'retry' ? (
              <View style={card}>
                <Text style={text}>{t('verify.declined')}</Text>
                <Text style={muted}>{t('verify.attemptsLeft', { count: state?.attempts_left ?? 0 })}</Text>
              </View>
            ) : null}
            <Text style={[styles.intro, { color: app.text, textAlign: align }]}>{t('verify.intro')}</Text>
            <View style={card}>
              <Text style={[styles.sub, { color: app.accent, textAlign: align }]}>{t('verify.howTitle')}</Text>
              <Text style={text}>1. {t('verify.step1')}</Text>
              <Text style={text}>2. {t('verify.step2')}</Text>
              <Text style={text}>3. {t('verify.step3')}</Text>
            </View>
            <View style={card}>
              <Text style={[styles.sub, { color: app.accent, textAlign: align }]}>{t('verify.privacyTitle')}</Text>
              <Text style={text}>{t('verify.privacy')}</Text>
            </View>
            <Text style={muted}>{t('verify.voluntary')}</Text>
            {error ? <ErrorText>{t(`verify.errors.${error}`)}</ErrorText> : null}
            {Platform.OS === 'web' ? (
              <Text style={text}>{t('verify.webOnly')}</Text>
            ) : (
              <PrimaryButton label={t('verify.start')} onPress={onStart} loading={busy} />
            )}
            {state?.last_at && view === 'retry' ? <Text style={muted}>{t('verify.lastTry', { date: date(state.last_at) })}</Text> : null}
          </>
        )}
        <View style={styles.links}>
          <LinkButton label={t('legal.privacyTitle')} onPress={() => router.push('/legal/privacy')} />
        </View>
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
  intro: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  big: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
  sub: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  links: { flexDirection: 'row', justifyContent: 'center' },
});
