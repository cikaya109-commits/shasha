import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { AwardIcon, ChevronIcon, EyeIcon, FamilyIcon, HeartIcon, ShieldIcon } from '@/components/icons';
import { ErrorText, LinkButton, SwitchGroup, SwitchRow } from '@/components/ui';
import { isRTL, LANGUAGE_NAMES, LANGUAGES, type Language } from '@/i18n/languages';
import { completion } from '@/lib/completion';
import { loadPhotoLinks } from '@/lib/photos';
import { useEndorsements } from '@/lib/tazkiya';
import { useAuth } from '@/lib/auth';
import { refreshGhost, toggleGhost, useGhost } from '@/lib/ghost';
import { setReadReceipts } from '@/lib/chat';
import { openPushSettings, pushSupported, registerPush } from '@/lib/push';
import { saveProfile } from '@/lib/profile';
import { PauseDialog } from '@/components/PauseDialog';
import { loadMyAnswers, QUESTIONS } from '@/lib/values';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

export default function Profile() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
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
  // Profil pausieren: Einschalten mit Bestätigung, Ausschalten sofort
  const [pausedState, setPausedState] = useState<boolean | null>(null);
  const [pauseDialog, setPauseDialog] = useState(false);
  const [savingPause, setSavingPause] = useState(false);
  const [pauseError, setPauseError] = useState(false);
  const paused = pausedState ?? profile?.is_paused ?? false;
  const savePause = async (value: boolean): Promise<boolean> => {
    if (!profile) return false;
    setSavingPause(true);
    setPauseError(false);
    const ok = (await saveProfile(profile.id, profile.gender, { is_paused: value })) === 'ok';
    if (ok) {
      setPausedState(value);
      await refreshProfile();
    } else setPauseError(true);
    setSavingPause(false);
    return ok;
  };
  const onPause = (value: boolean) => {
    if (value) setPauseDialog(true);
    else savePause(false);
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
  const { plan, on: ghostOn, saving: savingGhost } = useGhost();
  const [ghostNote, setGhostNote] = useState<'needsGold' | 'error' | null>(null);
  const onGhost = async (value: boolean) => {
    setGhostNote(null);
    const res = await toggleGhost(value);
    if (res === 'needsGold' || res === 'error') setGhostNote(res);
  };
  const endorsements = useEndorsements(profile?.id);
  const [avatar, setAvatar] = useState<string | null>(null);
  const photoCount = profile?.photo_count ?? 0;
  useEffect(() => {
    if (!profile?.id || photoCount === 0) return setAvatar(null);
    loadPhotoLinks([profile.id]).then((list) => {
      const main = list.filter((p) => p.owner === profile.id).sort((a, b) => a.position - b.position)[0];
      setAvatar(main?.full ?? main?.blur ?? null);
    });
  }, [profile?.id, photoCount]);
  useFocusEffect(
    useCallback(() => {
      loadMyAnswers().then((list) => setAnswered(list.length));
      refreshGhost();
    }, []),
  );
  const { plan: goldPlan } = useGhost();
  const isGold = !!goldPlan?.is_gold;
  const lang = i18n.language as Language;
  const rtl = isRTL(lang);
  const app = theme.app;
  const score = completion({
    photoCount: profile?.photo_count ?? 0,
    about: profile?.about ?? null,
    idealPartner: profile?.ideal_partner ?? null,
    answered: answered ?? 0,
    totalQuestions: QUESTIONS.length,
    verified,
    endorsements: endorsements?.length ?? 0,
  });
  const chooseLanguage = (code: Language) => {
    if (code === lang) return;
    i18n.changeLanguage(code);
    // Benachrichtigungen kommen danach in der neuen Sprache
    if (pushOn) registerPush(code, false).catch(() => undefined);
  };
  const tile = (key: string, icon: ReactNode, label: string, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      {icon}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.tileText, { color: app.text }]}>{label}</Text>
      <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
        <ChevronIcon color={app.textMuted} size={16} />
      </View>
    </Pressable>
  );

  return (
    <AppScreen title={t('profile.title')}>
      {profile?.review_paused_at ? <PlaceholderCard heading={t('review.title')} text={t('review.text')} /> : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/gold')}
        style={({ pressed }) => [styles.goldBanner, { opacity: pressed ? 0.85 : 1 }]}
      >
        <View style={styles.goldIcon}>
          <AwardIcon color={brand.navy} size={22} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.goldTitle}>{t('gold.title')}</Text>
          <Text style={styles.goldText}>{isGold ? t('profile.goldActive') : t('profile.goldBanner')}</Text>
        </View>
        <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
          <ChevronIcon color={brand.yellow} size={20} />
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('preview.open')}
        onPress={() => router.push('/preview')}
        style={({ pressed }) => [styles.card, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed ? 0.85 : 1 }]}
      >
        <View style={styles.meRow}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.avatar} accessibilityIgnoresInvertColors />
          ) : (
            <View style={[styles.avatar, { backgroundColor: app.logoTile, alignItems: 'center', justifyContent: 'center' }]}>
              <Text style={styles.avatarLetter}>{(profile?.first_name ?? '?').slice(0, 1).toUpperCase()}</Text>
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <View style={styles.nameRow}>
              <Text style={[styles.meName, { color: app.text }]}>{profile?.first_name ?? t('profile.title')}</Text>
              {paused ? (
                <Text style={[styles.pausedBadge, { color: app.text, borderColor: app.border }]}>{t('pause.badge')}</Text>
              ) : null}
            </View>
            <Text style={[styles.meStatus, { color: verified ? '#1F7A4D' : '#B42318' }]}>{verified ? `✓ ${t('verify.badge')}` : t('profile.notVerified')}</Text>
          </View>
          <EyeIcon color={app.accent} size={22} />
        </View>
        <View style={styles.progressHead}>
          <Text style={[styles.progressLabel, { color: app.text }]}>{t('profile.complete')}</Text>
          <Text style={[styles.progressLabel, { color: app.text }]}>{score.percent} %</Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: app.border }]}>
          <View style={[styles.progressFill, { width: `${score.percent}%`, backgroundColor: app.accent }]} />
        </View>
        {score.next ? <Text style={[styles.rowHint, { color: app.textMuted }]}>{t(`profile.tips.${score.next}`)}</Text> : null}
        <Text style={[styles.previewLink, { color: app.accent }]}>{t('preview.open')}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/setup')}
        style={({ pressed }) => [styles.link, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.linkText, { color: app.accent }]}>{t('profile.edit')}</Text>
      </Pressable>

      <SwitchGroup>
        <SwitchRow
          grouped
          title={t('ghost.title')}
          hint={[t('ghost.hint'), plan?.ghost_free ? t('ghost.free') : plan && !plan.ghost_allowed ? t('ghost.needsGold') : null].filter(Boolean).join(' ')}
          value={ghostOn}
          onChange={onGhost}
          disabled={savingGhost}
        />
        <SwitchRow grouped title={t('pause.title')} hint={t('pause.hint')} value={paused} onChange={onPause} disabled={savingPause} />
        <SwitchRow grouped title={t('profile.protectTitle')} hint={t('profile.protectHint')} value={!showUnblurred} onChange={(v) => toggleUnblur(!v)} disabled={savingUnblur} />
        <SwitchRow grouped title={t('profile.readTitle')} hint={t('profile.readHint')} value={showRead} onChange={toggleRead} disabled={savingRead} />
        {pushSupported ? (
          <>
            <SwitchRow
              grouped
              title={t('push.title')}
              hint={pushDenied ? t('push.deniedHint') : t('push.hint')}
              value={pushOn}
              onChange={(v) => savePush({ push_enabled: v })}
              disabled={savingPush}
            />
            <SwitchRow
              grouped
              title={t('push.previewTitle')}
              hint={t('push.previewHint')}
              value={pushOn && previewOn}
              onChange={(v) => savePush({ push_preview: v })}
              disabled={savingPush || !pushOn}
            />
          </>
        ) : null}
      </SwitchGroup>
      {pauseError && !pauseDialog ? <ErrorText>{t('pause.error')}</ErrorText> : null}
      <PauseDialog
        visible={pauseDialog}
        onClose={() => setPauseDialog(false)}
        onConfirm={async () => {
          const ok = await savePause(true);
          if (ok) setPauseDialog(false);
          return ok;
        }}
      />
      {ghostNote === 'needsGold' ? (
        <>
          <Text accessibilityRole="alert" style={[styles.rowHint, { color: app.text }]}>{t('ghost.needsGoldNote')}</Text>
          <LinkButton label={t('ghost.toGold')} onPress={() => router.push('/gold')} />
        </>
      ) : ghostNote === 'error' ? (
        <ErrorText>{t('ghost.error')}</ErrorText>
      ) : null}

      <View style={[styles.card, { borderColor: app.border, backgroundColor: app.surface }]}>
        <Text style={[styles.rowTitle, { color: app.text }]}>{t('profile.language')}</Text>
        <View style={styles.langRow} accessibilityRole="radiogroup" accessibilityLabel={t('profile.language')}>
          {LANGUAGES.map((code) => {
            const on = code === lang;
            return (
              <Pressable
                key={code}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={LANGUAGE_NAMES[code]}
                onPress={() => chooseLanguage(code)}
                style={[styles.langChip, { backgroundColor: on ? app.accent : app.background[0], borderColor: on ? app.accent : app.border }]}
              >
                <Text style={[styles.langText, { color: on ? '#FFFFFF' : app.text }]}>{code.toUpperCase()}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.tiles}>
        {tile('values', <HeartIcon color={app.accent} size={20} />, t('profile.tileValues'), () => router.push({ pathname: '/values', params: { from: 'profile' } }))}
        {tile('endorse', <FamilyIcon color={app.accent} size={20} />, t('profile.tileEndorse'), () => router.push('/endorsements'))}
        {tile('verify', <ShieldIcon color={app.accent} size={20} />, t('profile.tileVerify'), () => router.push('/verify'))}
        {tile('gold', <AwardIcon color={brand.gold} size={20} />, t('profile.tileGold'), () => router.push('/gold'))}
      </View>

      <View style={[styles.legalBox, { backgroundColor: app.surface, borderColor: app.border }]}>
        <Text style={[styles.legalHead, { color: app.textMuted }]}>{t('legal.sectionTitle')}</Text>
        {(['privacy', 'terms', 'rules', 'imprint'] as const).map((d) => (
          <Pressable key={d} accessibilityRole="link" onPress={() => router.push(`/legal/${d}`)} style={({ pressed }) => [styles.legalRow, { borderTopColor: app.border, opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.legalText, { color: app.text }]}>{t(`legal.${d}Title`)}</Text>
            <Text style={[styles.legalText, { color: app.textMuted }]}>›</Text>
          </Pressable>
        ))}
        {profile?.gender === 'female' ? (
          <Pressable accessibilityRole="link" onPress={() => router.push('/guardians')} style={({ pressed }) => [styles.legalRow, { borderTopColor: app.border, opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.legalText, { color: app.text }]}>{t('wali.profileRow')}</Text>
            <Text style={[styles.legalText, { color: app.textMuted }]}>›</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="link" onPress={() => router.push('/faith-consent')} style={({ pressed }) => [styles.legalRow, { borderTopColor: app.border, opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.legalText, { color: app.text }]}>{t('faith.title')}</Text>
          <Text style={[styles.legalText, { color: app.textMuted }]}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push('/my-data')} style={({ pressed }) => [styles.legalRow, { borderTopColor: app.border, opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.legalText, { color: app.text }]}>{t('myData.title')}</Text>
          <Text style={[styles.legalText, { color: app.textMuted }]}>›</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await signOut();
          router.replace('/');
        }}
        style={({ pressed }) => [styles.link, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.linkText, { color: app.accent }]}>{t('profile.signOut')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/delete-account')} style={({ pressed }) => [styles.deleteLink, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={[styles.linkText, { color: app.error }]}>{t('deleteAccount.title')}</Text>
      </Pressable>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  link: { height: 48, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  linkText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  deleteLink: { height: 44, alignItems: 'center', justifyContent: 'center' },
  legalBox: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 16, paddingTop: 12 },
  legalHead: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', paddingBottom: 6 },
  legalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, borderTopWidth: 1 },
  legalText: { fontFamily: fonts.body, fontSize: 15 },
  row: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 4 },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
  rowHint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  goldBanner: { borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: brand.navy },
  goldIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: brand.gold, alignItems: 'center', justifyContent: 'center' },
  goldTitle: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: '#FFFFFF' },
  goldText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: '#D8DEE9' },
  meRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  avatarLetter: { fontFamily: fonts.heading, fontSize: 24, color: '#FFFFFF' },
  meName: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pausedBadge: { fontFamily: fonts.bodySemiBold, fontSize: 12, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden', backgroundColor: '#F1F0F3' },
  meStatus: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  previewLink: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  langChip: { borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 8, minWidth: 38, alignItems: 'center' },
  langText: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileText: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 14 },
});
