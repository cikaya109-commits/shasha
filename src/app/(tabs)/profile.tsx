import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { AwardIcon, ChevronIcon, EyeIcon, FamilyIcon, HeartIcon, InviteIcon, ShieldIcon } from '@/components/icons';
import { ErrorText, LinkButton, SwitchGroup, SwitchRow } from '@/components/ui';
import { isRTL, LANGUAGE_NAMES, LANGUAGES, type Language } from '@/i18n/languages';
import { completion, COMPLETION_WEIGHTS, STEP_TARGET } from '@/lib/completion';
import { loadPhotoLinks } from '@/lib/photos';
import { useEndorsements } from '@/lib/tazkiya';
import { useAuth } from '@/lib/auth';
import { refreshGhost, toggleGhost, useGhost } from '@/lib/ghost';
import { setReadReceipts } from '@/lib/chat';
import { setCompanionHints } from '@/lib/companion';
import { setCallsAllowed } from '@/lib/calls';
import { CALLS_SUPPORTED } from '@/components/calls/CallLayer';
import { openPushSettings, pushSupported, registerPush } from '@/lib/push';
import { saveProfile } from '@/lib/profile';
import { PauseDialog } from '@/components/PauseDialog';
import { loadMyAnswers, QUESTIONS } from '@/lib/values';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

export default function Profile() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { profile, refreshProfile, complete } = useAuth();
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
  const [callsOn, setCallsOn] = useState<boolean | null>(null);
  const [savingCalls, setSavingCalls] = useState(false);
  const allowCalls = callsOn ?? profile?.calls_allowed ?? true;
  const toggleCalls = async (value: boolean) => {
    if (!profile) return;
    setCallsOn(value);
    setSavingCalls(true);
    const ok = await setCallsAllowed(profile.id, value);
    if (!ok) setCallsOn(!value);
    else await refreshProfile();
    setSavingCalls(false);
  };
  const [hintsOn, setHintsOn] = useState<boolean | null>(null);
  const [savingHints, setSavingHints] = useState(false);
  const companionOn = hintsOn ?? profile?.companion_hints ?? true;
  const toggleHints = async (value: boolean) => {
    if (!profile) return;
    setHintsOn(value);
    setSavingHints(true);
    const ok = await setCompanionHints(profile.id, value);
    if (!ok) setHintsOn(!value);
    else await refreshProfile();
    setSavingHints(false);
  };
  // Benachrichtigungen: Schalter im Profil (gilt für alle Geräte). Einschalten fragt bei Bedarf das Handy.
  const [push, setPush] = useState<{ enabled?: boolean; preview?: boolean; daily?: boolean; eid?: boolean; comeback?: boolean }>({});
  const [savingPush, setSavingPush] = useState(false);
  const [pushDenied, setPushDenied] = useState(false);
  const pushOn = push.enabled ?? profile?.push_enabled ?? true;
  const previewOn = push.preview ?? profile?.push_preview ?? false;
  const dailyOn = push.daily ?? profile?.daily_reminder ?? true;
  const eidOn = push.eid ?? profile?.eid_greeting ?? true;
  const comebackOn = push.comeback ?? profile?.comeback_reminder ?? true;
  const savePush = async (patch: { push_enabled?: boolean; push_preview?: boolean; daily_reminder?: boolean; eid_greeting?: boolean; comeback_reminder?: boolean }) => {
    if (!profile) return;
    setSavingPush(true);
    setPush((p) => ({ enabled: patch.push_enabled ?? p.enabled, preview: patch.push_preview ?? p.preview, daily: patch.daily_reminder ?? p.daily, eid: patch.eid_greeting ?? p.eid, comeback: patch.comeback_reminder ?? p.comeback }));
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
    complete,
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
  // fill: Kachel ausgefüllt (z. B. «Freunde einladen»: dunkles Pink bei Frauen, dunkles Blau bei Männern, weisse Schrift)
  const tile = (key: string, icon: ReactNode, label: string, onPress: () => void, fill?: string) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { borderColor: fill ?? app.border, backgroundColor: fill ?? app.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      {icon}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.tileText, { color: fill ? brand.white : app.text }]}>{label}</Text>
      <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
        <ChevronIcon color={fill ? brand.white : app.textMuted} size={16} />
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
        {score.tips.length === 0 ? <Text style={[styles.rowHint, { color: app.textMuted }]}>{t('profile.strengthDone')}</Text> : null}
        <Text style={[styles.previewLink, { color: app.accent }]}>{t('preview.open')}</Text>
      </Pressable>

      {/* Profil-Stärke: höchstens 3 Tipps mit dem meisten Gewinn (nur für mich sichtbar) */}
      {score.tips.length > 0 ? (
        <View style={[styles.tips, { borderColor: app.border, backgroundColor: app.surface }]}>
          <Text style={[styles.tipsTitle, { color: app.text }]}>{t('profile.strengthTips')}</Text>
          {score.tips.map((step, i) => (
            <Pressable
              key={step}
              accessibilityRole="button"
              onPress={() => router.push(STEP_TARGET[step] as never)}
              style={({ pressed }) => [styles.tipRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: app.border }, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.tipText, { color: app.text }]}>{t(`profile.tips.${step}`)}</Text>
              <Text style={[styles.tipGain, { color: brand.gold }]}>{`+${COMPLETION_WEIGHTS[step]} %`}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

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
        {CALLS_SUPPORTED ? (
          <SwitchRow grouped title={t('call.allowTitle')} hint={t('call.allowHint')} value={allowCalls} onChange={toggleCalls} disabled={savingCalls} />
        ) : null}
        <SwitchRow grouped title={t('companion.switchTitle')} hint={t('companion.switchHint')} value={companionOn} onChange={toggleHints} disabled={savingHints} />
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
            <SwitchRow
              grouped
              title={t('push.dailyTitle')}
              hint={t('push.dailyHint')}
              value={pushOn && dailyOn}
              onChange={(v) => savePush({ daily_reminder: v })}
              disabled={savingPush || !pushOn}
            />
            <SwitchRow
              grouped
              title={t('push.eidTitle')}
              hint={t('push.eidHint')}
              value={pushOn && eidOn}
              onChange={(v) => savePush({ eid_greeting: v })}
              disabled={savingPush || !pushOn}
            />
            <SwitchRow
              grouped
              title={t('push.comebackTitle')}
              hint={t('push.comebackHint')}
              value={pushOn && comebackOn}
              onChange={(v) => savePush({ comeback_reminder: v })}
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
        {tile('invite', <InviteIcon color={brand.white} size={20} />, t('profile.tileInvite'), () => router.push('/invite'), theme.gender === 'female' ? brand.roseDeep : brand.navy)}
      </View>

      {/* Rechtliches, Daten und Konto: eigene Seite (nicht mehr über die Startseite) */}
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push('/legal-account')}
        style={({ pressed }) => [styles.row, styles.legalLinkRow, { backgroundColor: app.surface, borderColor: app.border, opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.rowTitle, { color: app.text }]}>{t('profile.legalAndAccount')}</Text>
          <Text style={[styles.rowHint, { color: app.textMuted }]}>{t('profile.legalAndAccountHint')}</Text>
        </View>
        <Text style={[styles.legalText, { color: app.textMuted }]}>›</Text>
      </Pressable>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  link: { height: 48, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  linkText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  legalText: { fontFamily: fonts.body, fontSize: 15 },
  legalLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  tips: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 6 },
  tipsTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15, paddingTop: 10, paddingBottom: 4 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  tipText: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  tipGain: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  langChip: { borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 8, minWidth: 38, alignItems: 'center' },
  langText: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileText: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 14 },
});
