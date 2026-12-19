import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { Body, ErrorText, Field, Input, LinkButton, PrimaryButton, RadioRow, SwitchRow, TextArea, useAlign } from '@/components/ui';
import { aboutOther } from '@/i18n/gender';
import { useAuth } from '@/lib/auth';
import { findMatch, loadMatches, type Match } from '@/lib/matches';
import {
  answerStory,
  loadMatchStory,
  nameFor,
  startStory,
  STORY_EXTRA_MAX,
  STORY_MAX,
  storyActive,
  storyLengthOk,
  withdrawStory,
  type MatchStory,
  type NameMode,
  type StoryError,
} from '@/lib/stories';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/**
 * Erfolgsgeschichte zu einem Match: schreiben, zustimmen, zurückziehen.
 * Sichtbar erst, wenn beide zugestimmt haben und wir sie geprüft haben.
 */
export default function StoryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = String(id ?? '');
  const { t } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const align = useAlign();
  const { loading, registered, complete, profile } = useAuth();
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [story, setStory] = useState<MatchStory | null | undefined>(undefined);
  const [text, setText] = useState('');
  const [city, setCity] = useState('');
  const [nikah, setNikah] = useState('');
  const [nameMode, setNameMode] = useState<NameMode>('initial');
  const [website, setWebsite] = useState(false);
  const [busy, setBusy] = useState<'send' | 'yes' | 'no' | 'withdraw' | null>(null);
  const [error, setError] = useState<StoryError | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const reload = useCallback(async () => {
    const [m, s] = await Promise.all([loadMatches(), loadMatchStory(matchId)]);
    setMatch(m.ok ? findMatch(m.matches, matchId) : null);
    setStory(s.ok ? s.story : null);
  }, [matchId]);
  useEffect(() => {
    reload();
  }, [reload]);

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const title = t('story.title');
  if (match === undefined || story === undefined) {
    return (
      <PlainPage title={title} back>
        <ActivityIndicator color={app.accent} />
      </PlainPage>
    );
  }
  if (!match) {
    return (
      <PlainPage title={title} back>
        <Body muted>{t('story.notAvailable')}</Body>
      </PlainPage>
    );
  }

  const name = match.first_name ?? '';
  const ctx = aboutOther(profile?.gender ?? 'female');
  const myName = profile?.first_name ?? '';

  const run = async (kind: 'send' | 'yes' | 'no' | 'withdraw', fn: () => Promise<{ ok: true } | { ok: false; error: StoryError }>) => {
    setBusy(kind);
    setError(null);
    const res = await fn();
    setBusy(null);
    if (!res.ok) setError(res.error);
    setConfirmWithdraw(false);
    reload();
  };

  const nameChoice = (
    <Field label={t('story.nameLabel')}>
      <View style={{ gap: 8 }}>
        <RadioRow selected={nameMode === 'initial'} onPress={() => setNameMode('initial')} label={t('story.nameInitial', { name: nameFor(myName, 'initial') })} />
        <RadioRow selected={nameMode === 'first_name'} onPress={() => setNameMode('first_name')} label={t('story.nameFirst', { name: nameFor(myName, 'first_name') })} />
      </View>
    </Field>
  );
  const websiteSwitch = <SwitchRow title={t('story.websiteTitle')} hint={t('story.websiteHint')} value={website} onChange={setWebsite} />;
  const quote = story ? (
    <View style={[styles.quoteBox, { backgroundColor: app.surface, borderColor: app.border }]}>
      <Text style={[styles.quote, { color: app.text, textAlign: align }]}>«{story.story}»</Text>
      {story.city || story.nikah ? <Text style={[styles.meta, { color: app.textMuted, textAlign: align }]}>{[story.city, story.nikah].filter(Boolean).join(' · ')}</Text> : null}
    </View>
  ) : null;
  const withdraw = storyActive(story) ? (
    confirmWithdraw ? (
      <View style={{ gap: 8 }}>
        <Body>{t('story.withdrawConfirm')}</Body>
        <PrimaryButton label={t('story.withdrawYes')} onPress={() => run('withdraw', () => withdrawStory(matchId))} loading={busy === 'withdraw'} />
        <LinkButton label={t('story.cancel')} onPress={() => setConfirmWithdraw(false)} />
      </View>
    ) : (
      <LinkButton label={t('story.withdraw')} onPress={() => setConfirmWithdraw(true)} />
    )
  ) : null;
  const err = error ? <ErrorText>{t(`story.errors.${error}`)}</ErrorText> : null;

  // Die andere Person hat geschrieben → «Ja, teilen» / «Nein, danke»
  if (story && story.status === 'waiting' && !story.mine) {
    return (
      <PlainPage title={title} back>
        <Body>{t('story.askOther', { name, ...ctx })}</Body>
        {quote}
        {nameChoice}
        {websiteSwitch}
        <Body muted>{t('story.consentHint')}</Body>
        {err}
        <PrimaryButton label={t('story.yes')} onPress={() => run('yes', () => answerStory(matchId, true, nameMode, website))} loading={busy === 'yes'} disabled={!!busy} />
        <LinkButton label={t('story.no')} onPress={() => run('no', () => answerStory(matchId, false, nameMode, false))} disabled={!!busy} />
      </PlainPage>
    );
  }

  // Läuft schon (wartet, in Prüfung, veröffentlicht) oder abgelehnt
  if (story && (storyActive(story) || story.status === 'declined')) {
    const info =
      story.status === 'waiting'
        ? t('story.waitingOther', { name, ...ctx })
        : story.status === 'review'
          ? t('story.inReview')
          : story.status === 'approved'
            ? t('story.published')
            : story.mine
              ? t('story.declinedMine', { name, ...ctx })
              : t('story.declinedOther');
    return (
      <PlainPage title={title} back>
        <Text style={[styles.status, { color: app.text, textAlign: align }]}>{info}</Text>
        {quote}
        {story.status !== 'declined' ? <Body muted>{t('story.namesShown', { names: story.names })}</Body> : null}
        {err}
        {withdraw}
        <LinkButton label={t('story.backToChat')} onPress={() => router.replace({ pathname: '/chat/[id]', params: { id: matchId } })} />
      </PlainPage>
    );
  }

  // Neu schreiben (auch nach Zurückziehen oder Ablehnung durch uns)
  const canSend = storyLengthOk(text) && !busy;
  return (
    <PlainPage title={title} back>
      <Text style={[styles.status, { color: app.text, textAlign: align }]}>{t('story.intro')}</Text>
      <Body muted>{t('story.introHint', { name, ...ctx })}</Body>
      {story?.status === 'withdrawn' ? <Body muted>{t('story.wasWithdrawn')}</Body> : null}
      {story?.status === 'rejected' ? <Body muted>{t('story.wasRejected')}</Body> : null}
      <Field label={t('story.textLabel')}>
        <TextArea value={text} onChangeText={setText} max={STORY_MAX} label={t('story.textLabel')} placeholder={t('story.textPlaceholder')} />
      </Field>
      <Field label={t('story.cityLabel')}>
        <Input value={city} onChangeText={(v) => setCity(v.slice(0, STORY_EXTRA_MAX))} maxLength={STORY_EXTRA_MAX} accessibilityLabel={t('story.cityLabel')} style={{ textAlign: align }} />
      </Field>
      <Field label={t('story.nikahLabel')}>
        <Input value={nikah} onChangeText={(v) => setNikah(v.slice(0, STORY_EXTRA_MAX))} maxLength={STORY_EXTRA_MAX} accessibilityLabel={t('story.nikahLabel')} placeholder={t('story.nikahPlaceholder')} style={{ textAlign: align }} />
      </Field>
      {nameChoice}
      {websiteSwitch}
      <Body muted>{t('story.privacyHint', { name, ...ctx })}</Body>
      {err}
      <PrimaryButton
        label={t('story.send', { name, ...ctx })}
        onPress={() => run('send', () => startStory(matchId, { story: text, city, nikah, nameMode, website }))}
        loading={busy === 'send'}
        disabled={!canSend}
      />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  status: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 24 },
  quoteBox: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  quote: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, fontStyle: 'italic' },
  meta: { fontFamily: fonts.body, fontSize: 14 },
});
