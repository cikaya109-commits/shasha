import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { SwitchRow } from '@/components/ui';
import { aboutMe } from '@/i18n/gender';
import { useAuth } from '@/lib/auth';
import { setReadReceipts } from '@/lib/chat';
import { saveProfile } from '@/lib/profile';
import { loadMyAnswers, QUESTIONS } from '@/lib/values';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function Profile() {
  const { t } = useTranslation();
  const { theme, gender } = useTheme();
  const { signOut, profile, refreshProfile } = useAuth();
  const [answered, setAnswered] = useState<number | null>(null);
  const [unblurred, setUnblurred] = useState<boolean | null>(null);
  const [savingUnblur, setSavingUnblur] = useState(false);
  const showUnblurred = unblurred ?? profile?.show_photos_unblurred ?? false;
  const toggleUnblur = async (value: boolean) => {
    if (!profile) return;
    setUnblurred(value);
    setSavingUnblur(true);
    const ok = (await saveProfile(profile.id, profile.gender, { show_photos_unblurred: value })) === 'ok';
    if (!ok) setUnblurred(!value);
    else await refreshProfile();
    setSavingUnblur(false);
  };
  const [readReceipts, setReadReceiptsState] = useState<boolean | null>(null);
  const [savingRead, setSavingRead] = useState(false);
  const showRead = readReceipts ?? profile?.read_receipts ?? true;
  const toggleRead = async (value: boolean) => {
    if (!profile) return;
    setReadReceiptsState(value);
    setSavingRead(true);
    const ok = await setReadReceipts(profile.id, value);
    if (!ok) setReadReceiptsState(!value);
    else await refreshProfile();
    setSavingRead(false);
  };
  useFocusEffect(
    useCallback(() => {
      loadMyAnswers().then((list) => setAnswered(list.length));
    }, []),
  );
  return (
    <AppScreen title={t('profile.title')}>
      {profile?.review_paused_at ? <PlaceholderCard heading={t('review.title')} text={t('review.text')} /> : null}
      <PlaceholderCard heading={t('setup.about')} text={profile?.about || t('profile.empty')} />
      <PlaceholderCard heading={t('profile.idealPartner', aboutMe(gender))} text={profile?.ideal_partner || t('profile.empty')} />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/setup')}
        style={({ pressed }) => [styles.link, { borderColor: theme.app.border, backgroundColor: theme.app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.linkText, { color: theme.app.accent }]}>{t('profile.edit')}</Text>
      </Pressable>
      <SwitchRow title={t('profile.unblurTitle')} hint={t('profile.unblurHint')} value={showUnblurred} onChange={toggleUnblur} disabled={savingUnblur} />
      <SwitchRow title={t('profile.readTitle')} hint={t('profile.readHint')} value={showRead} onChange={toggleRead} disabled={savingRead} />
      <PlaceholderCard
        heading={t('values.card.title')}
        text={answered === null ? '…' : t('values.card.answered', { count: answered, total: QUESTIONS.length })}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/values', params: { from: 'profile' } })}
        style={({ pressed }) => [styles.link, { borderColor: theme.app.border, backgroundColor: theme.app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.linkText, { color: theme.app.accent }]}>{answered ? t('values.card.edit') : t('values.card.fill')}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await signOut();
          router.replace('/');
        }}
        style={({ pressed }) => [styles.link, { borderColor: theme.app.border, backgroundColor: theme.app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.linkText, { color: theme.app.accent }]}>{t('profile.signOut')}</Text>
      </Pressable>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  link: { height: 48, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  linkText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
});
