/**
 * Wer hat Interesse gezeigt (Etappe 6.5). Anzahl sieht jede Person, die Liste nur mit Gold.
 * Mit Gold kann man direkt antworten: Interesse → Match, oder überspringen.
 * Fotos wie bei Vorschlägen (unscharf bis zum Match, ausser die Person hat sie freigegeben).
 */
import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { useFeatures } from '@/lib/features';
import { maybeAskForReview } from '@/lib/review';
import { MatchCelebration, type CelebrationMatch } from '@/components/MatchCelebration';
import { ProfileCard } from '@/components/ProfileCard';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { cardGender, expressInterest, loadAdmirerCount, loadAdmirers, skipProfile, type Admirer } from '@/lib/discover';
import { loadPlan } from '@/lib/gold';
import { loadInterestNotes, markNotesSeen } from '@/lib/notes';
import { notifyInboxChange } from '@/lib/inbox';
import { loadFocusStatus } from '@/lib/matches';
import { FocusFullDialog } from '@/components/FocusFullDialog';
import { loadPhotoLinks } from '@/lib/photos';
import { useEndorsements } from '@/lib/tazkiya';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

import type { PhotoLink } from '../../supabase/functions/photo-links/logic';

export default function Admirers() {
  const { t, i18n } = useTranslation();
  const { theme, gender } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const { loading, registered, complete } = useAuth();

  const [gold, setGold] = useState<boolean | null>(null);
  const [count, setCount] = useState<number | null>(null);
  /** Zuerst Interesse mit Nachricht (für alle sichtbar), danach – nur mit Gold – alle anderen */
  const [list, setList] = useState<(Admirer & { note?: string })[] | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<'interest' | 'skip' | null>(null);
  const [photos, setPhotos] = useState<Record<string, PhotoLink[]>>({});
  const [celebration, setCelebration] = useState<CelebrationMatch | null>(null);
  const features = useFeatures();
  const [focusFull, setFocusFull] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(false);
    const [plan, n, notes] = await Promise.all([loadPlan(), loadAdmirerCount(), loadInterestNotes()]);
    setGold(!!plan?.is_gold);
    setCount(n);
    const withNote = notes ?? [];
    // Nachrichten sind jetzt gesehen → grüne Zahl und Zahl am App-Symbol aktualisieren
    if (withNote.length > 0) markNotesSeen().then(notifyInboxChange, () => undefined);
    if (!plan?.is_gold) {
      setList(withNote);
      if (!notes) setError(true);
      return;
    }
    const res = await loadAdmirers();
    const noted = new Set(withNote.map((a) => a.id));
    if (res.ok) setList([...withNote, ...res.list.filter((a) => !noted.has(a.id))]);
    else {
      setList(withNote);
      setError(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const current = list?.[0] ?? null;
  const endorsements = useEndorsements(current?.id);

  useEffect(() => {
    const id = current?.id;
    if (!id || photos[id]) return;
    loadPhotoLinks([id]).then((l) => setPhotos((old) => ({ ...old, [id]: l.filter((p) => p.owner === id).sort((a, b) => a.position - b.position) })));
  }, [current?.id, photos]);

  const next = () => {
    setList((l) => (l ? l.slice(1) : l));
    setCount((c) => (c ? c - 1 : c));
  };

  const onInterest = async () => {
    if (!current || busy) return;
    setBusy('interest');
    setError(false);
    const who = current;
    const res = await expressInterest(who.id);
    setBusy(null);
    if (!res.ok) {
      if (res.error === 'not_available') next();
      else if (res.error === 'focus_full') setFocusFull((await loadFocusStatus())?.max ?? 3);
      else setError(true);
      return;
    }
    if (res.matched && res.matchId) {
      setCelebration({ matchId: res.matchId, name: who.first_name, percent: who.percent, photo: null });
      loadPhotoLinks([who.id]).then((l) => {
        const cover = l.filter((p) => p.owner === who.id).sort((a, b) => a.position - b.position)[0];
        const uri = cover?.full ?? cover?.blur ?? null;
        setCelebration((c) => (c && c.matchId === res.matchId ? { ...c, photo: uri } : c));
      });
    }
    next();
  };

  const onSkip = async () => {
    if (!current || busy) return;
    setBusy('skip');
    setError(false);
    const res = await skipProfile(current.id);
    setBusy(null);
    if (!res.ok && res.error !== 'not_available') {
      setError(true);
      return;
    }
    next();
  };

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const total = list?.length ?? 0;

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
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/matches'))}
            style={styles.back}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Path d="M19 12H5M12 19l-7-7 7-7" />
            </Svg>
          </Pressable>
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>
            {t('admirers.title')}
          </Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content}>
        {gold === null || list === null ? (
          <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
        ) : !gold && !current ? (
          <View style={[styles.card, { backgroundColor: app.surface, borderColor: brand.gold }]}>
            <Text style={[styles.big, { color: app.text, textAlign: align }]}>{t('admirers.count', { count: (count ?? 0) > 99 ? '99+' : count ?? 0 })}</Text>
            <Text style={[styles.body, { color: app.textMuted, textAlign: align }]}>{t('admirers.goldOnly')}</Text>
            <PrimaryButton label={t('admirers.toGold')} onPress={() => router.push('/gold')} />
          </View>
        ) : !current ? (
          <View style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]}>
            <Text style={[styles.body, { color: app.text, textAlign: align }]}>{error ? t('discover.error') : t('admirers.empty')}</Text>
            {error ? <LinkButton label={t('discover.retry')} onPress={load} /> : null}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {gold ? <Text style={[styles.counter, { color: app.textMuted }]}>{t('admirers.left', { count: total })}</Text> : null}
            {current.note ? (
              <View style={[styles.note, { backgroundColor: app.surface, borderColor: brand.gold }]}>
                <Text style={[styles.noteHead, { color: app.textMuted, textAlign: align }]}>{t('note.received', { name: current.first_name })}</Text>
                <Text selectable style={[styles.noteText, { color: app.text, textAlign: align }]}>«{current.note}»</Text>
              </View>
            ) : null}
            <ProfileCard
              card={{ ...current, rank: 0, my_action: null }}
              gender={cardGender(gender)}
              photos={photos[current.id] ?? []}
              photosLoading={!photos[current.id]}
              onInterest={onInterest}
              busy={busy === 'interest'}
              endorsements={endorsements}
            />
            {error ? <ErrorText>{t('discover.error')}</ErrorText> : null}
            <Pressable accessibilityRole="button" disabled={!!busy} onPress={onSkip} style={({ pressed }) => [styles.skip, { opacity: pressed || busy ? 0.5 : 1 }]}>
              <Text style={[styles.skipText, { color: app.textMuted }]}>✕  {t('discover.skip')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/report/[id]', params: { id: current.id, name: current.first_name, from: 'discover' } })}
              hitSlop={8}
              style={({ pressed }) => [styles.skip, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Text style={[styles.report, { color: app.textMuted }]}>{t('report.link', { name: current.first_name })}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <FocusFullDialog visible={focusFull !== null} max={focusFull ?? 3} onClose={() => setFocusFull(null)} />
      <MatchCelebration
        match={celebration}
        onLater={() => {
          setCelebration(null);
          maybeAskForReview(features.review_prompt);
        }}
        onWrite={() => {
          const id = celebration?.matchId;
          setCelebration(null);
          if (id) router.push({ pathname: '/chat/[id]', params: { id } });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1, textAlign: 'center' },
  content: { padding: 20, gap: 14, paddingBottom: 48, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 12 },
  big: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  counter: { fontFamily: fonts.bodySemiBold, fontSize: 14, textAlign: 'center' },
  skip: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 24 },
  skipText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  note: { borderWidth: 2, borderRadius: 18, padding: 16, gap: 6 },
  noteHead: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.4 },
  noteText: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25 },
  report: { fontFamily: fonts.bodyMedium, fontSize: 13, textDecorationLine: 'underline' },
});
