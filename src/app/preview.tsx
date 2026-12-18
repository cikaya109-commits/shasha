/**
 * «Mein Profil ansehen» (Design-Etappe D2): die eigene Karte so, wie andere sie sehen.
 * Eigene Fotos immer scharf; ein Hinweis sagt, ob andere sie vor dem Match unscharf sehen.
 */
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { PlaceholderCard } from '@/components/AppScreen';
import { Background } from '@/components/Background';
import { ProfileCard } from '@/components/ProfileCard';
import { LinkButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { ageOn } from '@/lib/completion';
import { useGhost } from '@/lib/ghost';
import type { Card } from '@/lib/discover';
import { loadPhotoLinks } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { useEndorsements } from '@/lib/tazkiya';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

import type { PhotoLink } from '../../supabase/functions/photo-links/logic';

export default function Preview() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const { loading, registered, complete, profile } = useAuth();
  const [photos, setPhotos] = useState<PhotoLink[] | null>(null);
  const [age, setAge] = useState<number | null | undefined>(undefined);
  const endorsements = useEndorsements(profile?.id);
  const { plan: goldPlan } = useGhost();

  useEffect(() => {
    if (!profile || !supabase) return;
    loadPhotoLinks([profile.id]).then((list) => setPhotos(list.filter((p) => p.owner === profile.id).sort((a, b) => a.position - b.position)));
    supabase
      .from('profiles')
      .select('birthdate')
      .eq('id', profile.id)
      .maybeSingle()
      .then(({ data }) => setAge(ageOn((data as { birthdate?: string } | null)?.birthdate)));
  }, [profile]);

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete || !profile) return <Redirect href="/setup" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const card: Card = {
    id: profile.id,
    first_name: profile.first_name ?? '',
    age: age ?? 0,
    city: profile.city,
    country: profile.country,
    nationality: profile.nationality,
    job: profile.job,
    education: profile.education,
    height_cm: profile.height_cm,
    weight_kg: profile.weight_kg,
    marital_status: profile.marital_status,
    children: profile.children,
    marriage_timing: profile.marriage_timing,
    relocate: profile.relocate,
    languages: profile.languages,
    about: profile.about,
    ideal_partner: profile.ideal_partner,
    cover: profile.cover,
    income_range: profile.income_range,
    verified_level: profile.verified_level ?? 0,
    is_new: false,
    is_demo: false,
    is_gold: !!goldPlan?.is_gold,
    percent: null,
    topics: [],
    rank: 0,
    my_action: 'interest',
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
          <Text numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>{t('preview.title')}</Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.content}>
        <PlaceholderCard text={profile.show_photos_unblurred ? t('preview.sharpForOthers') : t('preview.blurForOthers')} />
        {age === undefined ? (
          <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
        ) : (
          <ProfileCard card={card} gender={profile.gender} photos={photos ?? []} photosLoading={photos === null} endorsements={endorsements} compactPhoto />
        )}
        <LinkButton label={t('profile.edit')} onPress={() => router.push('/setup')} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1, textAlign: 'center' },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
});
