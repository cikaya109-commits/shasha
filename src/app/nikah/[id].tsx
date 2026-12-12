/**
 * «Fragen vor der Nikah»: 12 Themen, die man vor der Ehe besprechen sollte.
 * Jede Person hakt selbst ab; die Häkchen der anderen Person sind sichtbar.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { PlaceholderCard } from '@/components/AppScreen';
import { Text } from '@/components/AppText';
import { Background } from '@/components/Background';
import { LinkButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { findMatch, loadMatches, type Match } from '@/lib/matches';
import { bothDone, loadNikah, NIKAH_TOPICS, setNikah, type NikahState, type NikahTopic } from '@/lib/nikah';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function NikahGuide() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = String(id ?? '');
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const { loading, registered, complete } = useAuth();
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [state, setState] = useState<NikahState | null | undefined>(undefined);
  const [saveError, setSaveError] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/chat/[id]', params: { id: matchId } }));

  const load = async () => {
    setState(undefined);
    const [res, s] = await Promise.all([loadMatches(), loadNikah(matchId)]);
    setMatch(res.ok ? findMatch(res.matches, matchId) : null);
    setState(s);
  };

  useEffect(() => {
    if (registered && complete && matchId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId, registered, complete]);

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const canEdit = match?.status === 'active';
  const name = match?.first_name ?? '';

  const toggle = async (topic: NikahTopic) => {
    if (!state || !canEdit) return;
    const next = !state[topic].me;
    setSaveError(false);
    setState({ ...state, [topic]: { ...state[topic], me: next } });
    const ok = await setNikah(matchId, topic, next);
    if (!ok) {
      setSaveError(true);
      setState((s) => (s ? { ...s, [topic]: { ...s[topic], me: !next } } : s));
    }
  };

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('register.back')} hitSlop={10} onPress={back} style={styles.back}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Path d="M19 12H5M12 19l-7-7 7-7" />
            </Svg>
          </Pressable>
          <Text numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>{t('nikah.title')}</Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.content}>
        {state === undefined || match === undefined ? (
          <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
        ) : state === null || match === null ? (
          <View style={{ gap: 12 }}>
            <PlaceholderCard text={t('nikah.error')} />
            <LinkButton label={t('discover.retry')} onPress={load} />
          </View>
        ) : (
          <>
            <Text style={[styles.intro, { color: app.text, textAlign: align }]}>{t('nikah.intro', { name })}</Text>
            <View style={[styles.progress, { backgroundColor: app.surface, borderColor: app.border }]}>
              <Text style={[styles.progressText, { color: app.accent, textAlign: align }]}>
                {t('nikah.progress', { count: bothDone(state), total: NIKAH_TOPICS.length })}
              </Text>
              <View style={[styles.track, { backgroundColor: app.border }]}>
                <View style={[styles.fill, { backgroundColor: app.accent, width: `${(bothDone(state) / NIKAH_TOPICS.length) * 100}%`, alignSelf: rtl ? 'flex-end' : 'flex-start' }]} />
              </View>
            </View>
            {!canEdit ? <PlaceholderCard text={t('nikah.ended')} /> : null}
            {saveError ? <Text accessibilityRole="alert" style={[styles.error, { color: app.error, textAlign: align }]}>{t('nikah.saveError')}</Text> : null}
            {NIKAH_TOPICS.map((topic, i) => {
              const s = state[topic];
              const both = s.me && s.other;
              return (
                <View key={topic} style={[styles.card, { backgroundColor: app.surface, borderColor: both ? app.accent : app.border }]}>
                  <Text accessibilityRole="header" style={[styles.topicTitle, { color: app.text, textAlign: align }]}>{`${i + 1}. ${t(`nikah.topics.${topic}.title`)}`}</Text>
                  <Text style={[styles.topicQ, { color: app.textMuted, textAlign: align }]}>{t(`nikah.topics.${topic}.q`)}</Text>
                  <View style={[styles.marks, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: s.me, disabled: !canEdit }}
                      disabled={!canEdit}
                      onPress={() => toggle(topic)}
                      hitSlop={6}
                      style={({ pressed }) => [styles.mark, { borderColor: s.me ? app.accent : app.border, backgroundColor: s.me ? app.accent : 'transparent', opacity: pressed ? 0.7 : 1, flexDirection: rtl ? 'row-reverse' : 'row' }]}
                    >
                      <Check color={s.me ? '#fff' : app.textMuted} on={s.me} />
                      <Text style={[styles.markText, { color: s.me ? '#fff' : app.text }]}>{t('nikah.meDone')}</Text>
                    </Pressable>
                    <View style={[styles.other, { flexDirection: rtl ? 'row-reverse' : 'row' }]} accessibilityLabel={s.other ? t('nikah.otherDone', { name }) : t('nikah.otherOpen', { name })}>
                      <Check color={s.other ? app.accent : app.textMuted} on={s.other} />
                      <Text numberOfLines={1} style={[styles.otherText, { color: s.other ? app.accent : app.textMuted }]}>
                        {s.other ? t('nikah.otherDone', { name }) : t('nikah.otherOpen', { name })}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
            <Text style={[styles.note, { color: app.textMuted, textAlign: align }]}>{t('nikah.privacy', { name })}</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Check({ color, on }: { color: string; on: boolean }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      {on ? <Path d="M5 12l5 5 9-11" /> : <Circle cx="12" cy="12" r="8" strokeWidth={2} />}
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1, textAlign: 'center' },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  intro: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  progress: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  progressText: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  error: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1.5, borderRadius: 18, padding: 16, gap: 8 },
  topicTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  topicQ: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  marks: { alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' },
  mark: { alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
  markText: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 18 },
  other: { alignItems: 'center', gap: 6, flexShrink: 1 },
  otherText: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 18, flexShrink: 1 },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, marginTop: 4 },
});
