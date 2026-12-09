import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { ErrorText, LinkButton, SwitchRow } from '@/components/ui';
import { aboutMe } from '@/i18n/gender';
import { useAuth } from '@/lib/auth';
import { loadPlan, setGhost, type Plan } from '@/lib/gold';
import { setReadReceipts } from '@/lib/chat';
import { openPushSettings, pushSupported, registerPush } from '@/lib/push';
import { saveProfile } from '@/lib/profile';
import { loadMyAnswers, QUESTIONS } from '@/lib/values';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

export default function Profile() {
  const { t, i18n } = useTranslation();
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
  // Benachrichtigungen: Schalter im Profil (gilt für alle Geräte). Einschalten fragt bei Bedarf das Handy.
  const [push, setPush] = useState<{ enabled?: boolean; preview?: boolean }>({});
  const [savingPush, setSavingPush] = useState(false);
  const [pushDenied, setPushDenied] = useState(false);
  const pushOn = push.enabled ?? profile?.push_enabled ?? true;
  const previewOn = push.preview ?? profile?.push_preview ?? false;
  const savePush = async (patch: { push_enabled?: boolean; push_preview?: boolean }) => {
    if (!profile) return;
    setSavingPush(true);
    setPush((p) => ({ enabled: patch.push_enabled ?? p.enabled, preview: patch.push_preview ?? p.preview }));
    const ok = (await saveProfile(profile.id, profile.gender, patch)) === 'ok';
    if (!ok) setPush({});
    else await refreshProfile();
    if (ok && patch.push_enabled) {
      const res = await registerPush(i18n.language, true);
      setPushDenied(res === 'denied');
      if (res === 'denied') openPushSettings();
    }
    if (patch.push_enabled === false) setPushDenied(false);
    setSavingPush(false);
  };
  // Ghost-Modus (Etappe 6.4): ob er erlaubt ist, entscheidet der Server (Gold, oder Frau in CH/GCC)
  const verified = (profile?.verified_level ?? 0) >= 1;
  const [plan, setPlan] = useState<Plan | null>(null);
  const [ghostOn, setGhostOn] = useState<boolean | null>(null);
  const [savingGhost, setSavingGhost] = useState(false);
  const [ghostNote, setGhostNote] = useState<'needsGold' | 'error' | null>(null);
  const toggleGhost = async (value: boolean) => {
    if (!plan || savingGhost) return;
    setGhostNote(null);
    if (value && !plan.ghost_allowed) {
      setGhostNote('needsGold');
      return;
    }
    setGhostOn(value);
    setSavingGhost(true);
    const res = await setGhost(value);
    if (res !== 'ok') {
      setGhostOn(!value);
      setGhostNote(res === 'not_allowed' ? 'needsGold' : 'error');
    }
    const p = await loadPlan();
    if (p) {
      setPlan(p);
      setGhostOn(p.is_ghost);
    }
    setSavingGhost(false);
  };
  useFocusEffect(
    useCallback(() => {
      loadMyAnswers().then((list) => setAnswered(list.length));
      loadPlan().then((p) => {
        if (!p) return;
        setPlan(p);
        setGhostOn(p.is_ghost);
      });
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
      {plan ? (
        <>
          <SwitchRow
            title={t('ghost.title')}
            hint={[t('ghost.hint'), plan.ghost_free ? t('ghost.free') : !plan.ghost_allowed ? t('ghost.needsGold') : null].filter(Boolean).join(' ')}
            value={!!ghostOn}
            onChange={toggleGhost}
            disabled={savingGhost}
          />
          {ghostNote === 'needsGold' ? (
            <>
              <Text accessibilityRole="alert" style={[styles.rowHint, { color: theme.app.text }]}>{t('ghost.needsGoldNote')}</Text>
              <LinkButton label={t('ghost.toGold')} onPress={() => router.push('/gold')} />
            </>
          ) : ghostNote === 'error' ? (
            <ErrorText>{t('ghost.error')}</ErrorText>
          ) : null}
        </>
      ) : null}
      {pushSupported ? (
        <>
          <SwitchRow
            title={t('push.title')}
            hint={pushDenied ? t('push.deniedHint') : t('push.hint')}
            value={pushOn}
            onChange={(v) => savePush({ push_enabled: v })}
            disabled={savingPush}
          />
          <SwitchRow
            title={t('push.previewTitle')}
            hint={t('push.previewHint')}
            value={pushOn && previewOn}
            onChange={(v) => savePush({ push_preview: v })}
            disabled={savingPush || !pushOn}
          />
        </>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/verify')}
        style={({ pressed }) => [styles.row, { borderColor: theme.app.border, backgroundColor: theme.app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.rowTitle, { color: theme.app.accent }]}>
          {verified ? `✓ ${t('verify.badge')}` : t('verify.profileRow')}
        </Text>
        <Text style={[styles.rowHint, { color: theme.app.textMuted }]}>{verified ? t('verify.profileDone') : t('verify.profileHint')}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/gold')}
        style={({ pressed }) => [styles.row, { borderColor: brand.gold, backgroundColor: theme.app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.rowTitle, { color: brand.gold }]}>{t('gold.profileRow')}</Text>
        <Text style={[styles.rowHint, { color: theme.app.textMuted }]}>{t('gold.profileHint')}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/endorsements')}
        style={({ pressed }) => [styles.row, { borderColor: theme.app.border, backgroundColor: theme.app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.rowTitle, { color: theme.app.accent }]}>{t('tazkiya.profileRow')}</Text>
        <Text style={[styles.rowHint, { color: theme.app.textMuted }]}>{t('tazkiya.profileHint', { max: 3 })}</Text>
      </Pressable>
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
  row: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 4 },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
  rowHint: { fontFamily: fonts.body, fontSize: 14 },
});
