import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { ShieldIcon } from '@/components/icons';
import { ErrorText, PrimaryButton, RadioRow, SwitchRow, TextArea } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { canSendReport, REPORT_NOTE_MAX, REPORT_REASONS, reportUser, type ReportError, type ReportReason } from '@/lib/report';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Melden: Grund wählen, optional Text, «auch blockieren», danach Bestätigung. */
export default function Report() {
  const { id, name = '', from } = useLocalSearchParams<{ id: string; name?: string; from?: string }>();
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const { loading, registered, complete } = useAuth();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReportError | null>(null);
  const [done, setDone] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/discover'));

  const send = async () => {
    if (!reason || busy || !canSendReport(reason, note)) return;
    setBusy(true);
    setError(null);
    const res = await reportUser(String(id ?? ''), reason, note, block);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDone(true);
  };

  const finish = () => {
    // Nach dem Blockieren gibt es Chat und Match-Profil nicht mehr
    if (block && from !== 'discover') router.replace('/matches');
    else back();
  };

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          {done ? (
            <View style={styles.back} />
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={t('register.back')} hitSlop={10} onPress={back} style={styles.back}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
                <Path d="M19 12H5M12 19l-7-7 7-7" />
              </Svg>
            </Pressable>
          )}
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>
            {t('report.title', { name })}
          </Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>

      {done ? (
        <ScrollView contentContainerStyle={[styles.content, styles.doneBox]}>
          <View style={[styles.doneIcon, { backgroundColor: app.accent }]}>
            <ShieldIcon color={app.onAccent} size={34} />
          </View>
          <Text accessibilityRole="header" style={[styles.doneTitle, { color: app.text }]}>{t('report.doneTitle')}</Text>
          <Text style={[styles.doneText, { color: app.text }]}>{t('report.doneText')}</Text>
          {block ? <Text style={[styles.doneText, { color: app.textMuted }]}>{t('report.doneBlocked', { name })}</Text> : null}
          <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
            <PrimaryButton label={t('report.finish')} onPress={finish} />
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.intro, { color: app.text, textAlign: align }]}>{t('report.intro', { name })}</Text>

          <Text style={[styles.heading, { color: app.accent, textAlign: align }]}>{t('report.reasonTitle')}</Text>
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {REPORT_REASONS.map((r) => (
              <RadioRow key={r} selected={reason === r} onPress={() => setReason(r)} label={t(`report.reasons.${r}`)} />
            ))}
          </View>

          <Text style={[styles.heading, { color: app.accent, textAlign: align }]}>{t('report.noteTitle')}</Text>
          <TextArea value={note} onChangeText={setNote} max={REPORT_NOTE_MAX} label={t('report.noteTitle')} placeholder={t('report.notePlaceholder')} />

          <SwitchRow title={t('report.block', { name })} hint={t('report.blockHint', { name })} value={block} onChange={setBlock} />

          {reason === 'underage' || reason === 'money' ? (
            <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('report.urgentHint')}</Text>
          ) : null}

          {error ? <ErrorText>{t(`report.errors.${error}`)}</ErrorText> : null}
          <PrimaryButton label={t('report.send')} onPress={send} disabled={!canSendReport(reason, note)} loading={busy} />
          <Text style={[styles.hint, { color: app.textMuted, textAlign: 'center' }]}>{t('report.anonymous', { name })}</Text>
        </ScrollView>
      )}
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
  heading: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20, marginTop: 6 },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  doneBox: { alignItems: 'center', paddingTop: 48 },
  doneIcon: { width: 72, height: 72, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  doneText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
});
