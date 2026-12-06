import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { PlaceholderCard } from '@/components/AppScreen';
import { Background } from '@/components/Background';
import { ProfileCard } from '@/components/ProfileCard';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { cardGender } from '@/lib/discover';
import { blockUser, findMatch, loadMatches, type Match } from '@/lib/matches';
import { loadPhotoLinks } from '@/lib/photos';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

import type { PhotoLink } from '../../../supabase/functions/photo-links/logic';

/** Ganzes Profil eines Matches mit scharfen Fotos. Der Chat folgt in Etappe 4. */
export default function MatchProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { theme, gender } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const { loading, registered, complete } = useAuth();
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [photos, setPhotos] = useState<PhotoLink[] | null>(null);
  const [chatInfo, setChatInfo] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [blockError, setBlockError] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/matches'));

  const onBlock = async () => {
    if (!match || blocking) return;
    setBlocking(true);
    setBlockError(false);
    const ok = await blockUser(match.id);
    setBlocking(false);
    if (!ok) {
      setBlockError(true);
      return;
    }
    setConfirmBlock(false);
    back(); // Liste lädt beim Zurückkehren neu

  };

  const load = async () => {
    setError(false);
    const res = await loadMatches();
    if (!res.ok) {
      setError(true);
      return;
    }
    const m = findMatch(res.matches, String(id ?? ''));
    setMatch(m);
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
            <ProfileCard card={{ ...match, rank: 0, my_action: 'interest' }} gender={cardGender(gender)} photos={photos ?? []} photosLoading={photos === null} />
            <PrimaryButton label={t('match.write')} onPress={() => setChatInfo(true)} />
            {chatInfo ? <PlaceholderCard text={t('matches.chatSoon')} stage={4} /> : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirmBlock(true)}
              hitSlop={8}
              style={({ pressed }) => [styles.blockBtn, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={styles.blockText}>{t('block.button', { name: match.first_name })}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <Modal visible={confirmBlock && !!match} transparent animationType="fade" onRequestClose={() => setConfirmBlock(false)}>
        <View style={styles.overlay}>
          <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={[styles.dialogTitle, { color: app.text }]}>{t('block.title', { name: match?.first_name ?? '' })}</Text>
            <Text style={[styles.dialogText, { color: app.text }]}>{t('block.text', { name: match?.first_name ?? '' })}</Text>
            {blockError ? <ErrorText>{t('block.error')}</ErrorText> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: blocking }}
              disabled={blocking}
              onPress={onBlock}
              style={({ pressed }) => [styles.dangerBtn, { opacity: blocking ? 0.6 : pressed ? 0.85 : 1 }]}
            >
              {blocking ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.dangerText}>{t('block.confirm')}</Text>}
            </Pressable>
            <LinkButton label={t('block.cancel')} onPress={() => setConfirmBlock(false)} disabled={blocking} />
          </View>
        </View>
      </Modal>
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
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { borderRadius: 20, padding: 24, gap: 14, width: '100%', maxWidth: 420 },
  dialogTitle: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  dialogText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  dangerBtn: { height: 52, borderRadius: 999, backgroundColor: brand.red, alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: '#FFFFFF' },
});
