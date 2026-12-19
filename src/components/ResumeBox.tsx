import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { FocusFullDialog } from '@/components/FocusFullDialog';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { notifyInboxChange } from '@/lib/inbox';
import { answerResume, loadFocusStatus, loadResumeStatus, requestResume, type ResumeError, type ResumeStatus } from '@/lib/matches';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/**
 * «Gespräch wieder aufnehmen» unter einem beendeten Gespräch.
 * Fragen darf nur, wer freundlich beendet hat (3 Tage, einmal); die andere Person stimmt zu.
 */
export function ResumeBox({ matchId, name, ctx, onResumed }: { matchId: string; name: string; ctx: { context: string }; onResumed: () => void }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const [status, setStatus] = useState<ResumeStatus | null>(null);
  const [busy, setBusy] = useState<'ask' | 'yes' | 'no' | null>(null);
  const [error, setError] = useState<ResumeError | null>(null);
  const [focusFull, setFocusFull] = useState<number | null>(null);

  const reload = useCallback(() => {
    loadResumeStatus(matchId).then(setStatus);
  }, [matchId]);
  useEffect(reload, [reload]);

  const fail = async (e: ResumeError) => {
    if (e === 'focus_full') setFocusFull((await loadFocusStatus())?.max ?? 3);
    else setError(e);
    reload();
  };

  const ask = async () => {
    setBusy('ask');
    setError(null);
    const res = await requestResume(matchId);
    setBusy(null);
    if (res.ok) reload();
    else await fail(res.error);
  };

  const answer = async (accept: boolean) => {
    setBusy(accept ? 'yes' : 'no');
    setError(null);
    const res = await answerResume(matchId, accept);
    setBusy(null);
    notifyInboxChange();
    if (!res.ok) return fail(res.error);
    if (res.accepted) onResumed();
    else reload();
  };

  const date = status?.until ? new Date(status.until).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' }) : '';
  const text = (s: string) => <Text style={[styles.text, { color: app.text }]}>{s}</Text>;

  let body = null;
  if (status?.pending_for_me) {
    body = (
      <>
        {text(t('resume.forMe', { ...ctx, name }))}
        <PrimaryButton label={t('resume.yes')} onPress={() => answer(true)} loading={busy === 'yes'} disabled={!!busy} />
        <LinkButton label={t('resume.no')} onPress={() => answer(false)} disabled={!!busy} />
      </>
    );
  } else if (status?.can_request) {
    body = (
      <>
        <PrimaryButton label={t('resume.ask')} onPress={ask} loading={busy === 'ask'} disabled={!!busy} />
        <Text style={[styles.hint, { color: app.textMuted }]}>{t('resume.askHint', { ...ctx, name, date })}</Text>
      </>
    );
  } else if (status?.pending_mine) {
    body = text(t('resume.pendingMine', { ...ctx, name }));
  } else if (status?.declined) {
    body = text(t('resume.declined'));
  }

  if (!body && !error) return null;
  return (
    <View style={styles.box}>
      {body}
      {error ? <ErrorText>{t(`resume.errors.${error}`, { ...ctx, name })}</ErrorText> : null}
      <FocusFullDialog visible={focusFull !== null} max={focusFull ?? 3} onClose={() => setFocusFull(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10, marginTop: 12 },
  text: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
