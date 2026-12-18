import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { PlaceholderCard } from '@/components/AppScreen';
import { Background } from '@/components/Background';
import { EndConversationDialog } from '@/components/EndConversationDialog';
import { ProfileCard } from '@/components/ProfileCard';
import { useEndorsements } from '@/lib/tazkiya';
import { BlockDialog } from '@/components/BlockDialog';
import { CommonGroundCard } from '@/components/CommonGround';
import { NikahLink } from '@/components/NikahLink';
import { commonGround } from '@/lib/commonGround';
import { useFeatures } from '@/lib/features';
import { useCaptureBlock, useScreenshotNotice } from '@/lib/screenshots';
import { bothDone, loadNikah } from '@/lib/nikah';
import { LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { cardGender } from '@/lib/discover';
import { loadMatchMahr } from '@/lib/profile';
import { findMatch, loadMatches, type Match } from '@/lib/matches';
import { loadPhotoLinks } from '@/lib/photos';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

import type { PhotoLink } from '../../../supabase/functions/photo-links/logic';

/** Ganzes Profil eines Matches mit scharfen Fotos. */
export default function MatchProfile() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { t, i18n } = useTranslation();
  const { theme, gender } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const { loading, registered, complete, profile } = useAuth();
  const features = useFeatures();
  const [nikahDone, setNikahDone] = useState<number | null>(null);
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [photos, setPhotos] = useState<PhotoLink[] | null>(null);
  /** Mahr der Frau – nur wenn sie es freigegeben hat (Server prüft) */
  const [mahr, setMahr] = useState<string | null>(null);
  const endorsements = useEndorsements(match?.id);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  // Bildschirmfoto auf dem Profil: die andere Person sieht es im Chat; optional Bildschirm schwarz
  useScreenshotNotice(match && match.status !== 'waiting' ? match.match_id : null, 'profile', features.screenshot_notice);
  useCaptureBlock('profile', features.block_capture);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/matches'));
  // Aus dem Chat gekommen: zurück in denselben Chat statt einen zweiten zu öffnen
  // (zwei Chats übereinander = zwei Sprachaufnahmen gleichzeitig → Absturz auf dem iPhone)
  const openChat = (matchId: string) =>
    from === 'chat' && router.canGoBack() ? router.back() : router.push({ pathname: '/chat/[id]', params: { id: matchId } });

  const load = async () => {
    setError(false);
    const res = await loadMatches();
    if (!res.ok) {
      setError(true);
      return;
    }
    const m = findMatch(res.matches, String(id ?? ''));
    setMatch(m);
    setMahr(null);
    if (m && m.status === 'active') loadMatchMahr(m.match_id).then(setMahr);
    if (m && m.status !== 'waiting') loadNikah(m.match_id).then((s) => setNikahDone(s ? bothDone(s) : null));
    if (m) {
      const links = await loadPhotoLinks([m.id]);
      setPhotos(links.filter((l) => l.owner === m.id).sort((a, b) => a.position - b.position));
    }
  };

  useEffect(() => {
    if (registered && complete) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, registered, complete]);

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;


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
          <Text numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>{match ? match.first_name : t('tabs.matches')}</Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.content}>
        {error ? (
          <View style={{ gap: 12 }}>
            <PlaceholderCard text={t('matches.error')} />
            <LinkButton label={t('discover.retry')} onPress={load} />
          </View>
        ) : match === undefined ? (
          <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
        ) : match === null ? (
          <View style={{ gap: 12 }}>
            <PlaceholderCard text={t('matches.notFound')} />
            <LinkButton label={t('register.back')} onPress={back} />
          </View>
        ) : (
          <>
            {match.status === 'waiting' ? <PlaceholderCard text={t('matches.waitingLong')} /> : null}
            {match.status === 'ended' ? <PlaceholderCard text={t('focus.ended')} /> : null}
            {features.common_ground && profile && match.status !== 'ended' ? <CommonGroundCard items={commonGround(profile, match)} /> : null}
            <ProfileCard card={{ ...match, rank: 0, my_action: 'interest' }} gender={cardGender(gender)} photos={photos ?? []} photosLoading={photos === null} endorsements={endorsements} compactPhoto />
            {mahr && match.status === 'active' ? <PlaceholderCard heading={t('match.mahrTitle', { name: match.first_name })} text={mahr} /> : null}
            {match.status === 'active' ? (
              <PrimaryButton label={t('match.write')} onPress={() => openChat(match.match_id)} />
            ) : null}
            {features.nikah_guide && match.status !== 'waiting' ? <NikahLink matchId={match.match_id} done={nikahDone} /> : null}
            {match.status === 'waiting' ? <LinkButton label={t('focus.endButton')} onPress={() => setEndOpen(true)} /> : null}
            <EndConversationDialog
              visible={endOpen}
              matchId={match.match_id}
              name={match.first_name}
              onClose={() => setEndOpen(false)}
              onEnded={() => {
                setEndOpen(false);
                back();
              }}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirmBlock(true)}
              hitSlop={8}
              style={({ pressed }) => [styles.blockBtn, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={styles.blockText}>{t('block.button', { name: match.first_name })}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/report/[id]', params: { id: match.id, name: match.first_name, from: 'match' } })}
              hitSlop={8}
              style={({ pressed }) => [styles.reportBtn, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.reportText, { color: app.textMuted }]}>{t('report.link', { name: match.first_name })}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      {match ? (
        <BlockDialog
          visible={confirmBlock}
          name={match.first_name}
          personId={match.id}
          onClose={() => setConfirmBlock(false)}
          onBlocked={() => {
            setConfirmBlock(false);
            router.replace('/matches');
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1, textAlign: 'center' },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  blockBtn: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 16, marginTop: 8 },
  blockText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: '#B42318' },
  reportBtn: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  reportText: { fontFamily: fonts.bodyMedium, fontSize: 14, textDecorationLine: 'underline' },
});
