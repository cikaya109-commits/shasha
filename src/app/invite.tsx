/**
 * Freunde einladen: eigener Code zum Teilen, Stand der Belohnungen, und (nur neue Personen, erste 7 Tage)
 * das Feld für den Code der Person, die eingeladen hat.
 * Geteilter Link …/invite#CODE öffnet auf der Webseite eine Erklärung mit dem Code.
 */
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Share, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { WebHead } from '@/components/WebHead';
import { ErrorText, Field, Input, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import {
  inviteCodeFrom,
  inviteLink,
  loadMyInvite,
  normalizeInviteCode,
  submitInviteCode,
  type InviteError,
  type MyInvite,
} from '@/lib/invite';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function InvitePage() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const lang = i18n.language;
  const align = isRTL(lang as Language) ? 'right' : 'left';
  const { loading, registered, complete } = useAuth();
  const params = useLocalSearchParams<{ code?: string }>();
  const [fromLink] = useState(() =>
    inviteCodeFrom(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash : null, typeof params.code === 'string' ? params.code : null),
  );
  const [mine, setMine] = useState<MyInvite | null>(null);
  const [failed, setFailed] = useState(false);
  const [code, setCode] = useState(fromLink ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<InviteError | null>(null);
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    if (Platform.OS === 'web' || !registered || !complete) return;
    const m = await loadMyInvite();
    setMine(m);
    setFailed(!m);
  }, [registered, complete]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) return null;

  // Webseite: Code zeigen und erklären, wie es weitergeht
  if (Platform.OS === 'web') {
    return (
      <PlainPage title={t('invite.webTitle')}>
        <WebHead>
          <meta name="robots" content="noindex" />
        </WebHead>
        <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('invite.webIntro')}</Text>
        {fromLink ? <Text selectable style={[styles.code, { color: app.text }]}>{fromLink}</Text> : null}
        <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('invite.webSteps')}</Text>
        {fromLink ? <PrimaryButton label={t('invite.openApp')} onPress={() => Linking.openURL(`shayra://invite?code=${fromLink}`)} /> : null}
      </PlainPage>
    );
  }

  // App, noch nicht angemeldet: zuerst anmelden, Code danach unter Profil eingeben
  if (!registered) {
    return (
      <PlainPage title={t('invite.title')} back>
        <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('invite.signInFirst')}</Text>
        {fromLink ? <Text selectable style={[styles.code, { color: app.text }]}>{fromLink}</Text> : null}
        <PrimaryButton label={t('invite.toStart')} onPress={() => router.replace('/')} />
      </PlainPage>
    );
  }
  if (!complete) return <Redirect href="/setup" />;

  const share = async () => {
    if (!mine) return;
    try {
      await Share.share({ message: t('invite.shareText', { code: mine.code, link: inviteLink(mine.code) }) });
    } catch {
      /* Code steht zum Abschreiben auf der Seite */
    }
  };

  const onSubmit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await submitInviteCode(code);
    setBusy(false);
    if (res.ok) {
      setDone(true);
      load();
    } else setError(res.error);
  };

  return (
    <PlainPage title={t('invite.title')} back>
      <Text style={[styles.text, { color: app.text, textAlign: align }]}>
        {t('invite.intro', { days: mine?.reward_days ?? 7, max: mine?.max_per_year ?? 5 })}
      </Text>

      {failed ? <ErrorText>{t('invite.errors.generic')}</ErrorText> : null}
      {!mine && !failed ? <ActivityIndicator color={app.accent} /> : null}

      {mine ? (
        <>
          <View style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]}>
            <Text style={[styles.label, { color: app.textMuted, textAlign: align }]}>{t('invite.yourCode')}</Text>
            <Text selectable style={[styles.code, { color: app.text }]}>{mine.code}</Text>
            <PrimaryButton tone="gender" label={t('invite.share')} onPress={share} />
            <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>
              {t('invite.count', { n: mine.rewarded_this_year, max: mine.max_per_year })}
            </Text>
          </View>
          <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('invite.rules', { days: mine.reward_days, max: mine.max_per_year })}</Text>

          {done ? (
            <View style={[styles.card, styles.readyBox]}>
              <Text accessibilityRole="alert" style={[styles.name, { color: '#1F4D2E', textAlign: align }]}>{t('invite.thanks')}</Text>
            </View>
          ) : mine.can_enter_code ? (
            <>
              <Text style={[styles.head, { color: app.textMuted, textAlign: align }]}>{t('invite.wereInvited')}</Text>
              <Text style={[styles.small, { color: app.text, textAlign: align }]}>{t('invite.enterIntro')}</Text>
              <Field label={t('invite.codeLabel')}>
                <Input
                  value={code}
                  onChangeText={(v) => setCode(normalizeInviteCode(v) ?? v.toUpperCase().slice(0, 40))}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  placeholder="ABCD-EFGH"
                  accessibilityLabel={t('invite.codeLabel')}
                />
              </Field>
              <PrimaryButton tone="gender" label={t('invite.confirm')} onPress={onSubmit} loading={busy} disabled={!normalizeInviteCode(code) || busy} />
              {error ? <ErrorText>{t(`invite.errors.${error}`)}</ErrorText> : null}
            </>
          ) : mine.was_invited ? (
            <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('invite.wasInvited')}</Text>
          ) : null}
        </>
      ) : null}
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  head: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  readyBox: { backgroundColor: '#E8F5EC', borderColor: '#B7DEC3' },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  code: { fontFamily: fonts.bodySemiBold, fontSize: 26, letterSpacing: 3, textAlign: 'center', writingDirection: 'ltr' },
});
