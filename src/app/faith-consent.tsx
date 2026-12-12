import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { giveFaithConsent, useFaithConsent, withdrawFaithConsent } from '@/lib/faithConsent';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Glaubensangaben: was gespeichert ist, Zustimmung widerrufen oder wieder geben. */
export default function FaithConsentPage() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile, refreshProfile } = useAuth();
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const { consent, reload } = useFaithConsent(!!profile);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [done, setDone] = useState<'withdrawn' | 'given' | null>(null);

  if (loading) return null;
  if (!profile) return <Redirect href="/" />;

  const run = async (fn: () => Promise<boolean>, result: 'withdrawn' | 'given') => {
    setBusy(true);
    setError(false);
    const ok = await fn();
    setBusy(false);
    setConfirm(false);
    if (!ok) return setError(true);
    setDone(result);
    await Promise.all([reload(), refreshProfile()]);
  };

  const items = profile.gender === 'female' ? (['item1', 'item2'] as const) : (['item1'] as const);
  const date = (iso: string | null) => (iso ? formatDay(new Date(iso), i18n.language) : '');

  return (
    <PlainPage title={t('faith.title')} back>
      <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('faith.intro')}</Text>
      <View style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
        <Text style={[styles.head, { color: app.textMuted, textAlign: align }]}>{t('faith.whatTitle')}</Text>
        {items.map((k) => (
          <View key={k} style={styles.point}>
            <Text style={[styles.dot, { color: app.accent }]}>•</Text>
            <Text style={[styles.pointText, { color: app.text, textAlign: align }]}>{t(`faith.${k}`)}</Text>
          </View>
        ))}
        <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('faith.why')}</Text>
        {profile.gender === 'female' ? <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('faith.whyCover')}</Text> : null}
      </View>

      {consent ? (
        <View style={[styles.box, consent.active ? styles.okBox : { backgroundColor: app.surface, borderColor: app.border }]}>
          <Text style={[styles.status, { color: consent.active ? '#1F4D2E' : app.text, textAlign: align }]}>
            {consent.active ? t('faith.statusActive', { date: date(consent.acceptedAt) }) : t('faith.statusWithdrawn', { date: date(consent.withdrawnAt) })}
          </Text>
          {done ? <Text style={[styles.small, { color: app.text, textAlign: align }]}>{t(done === 'withdrawn' ? 'faith.doneWithdrawn' : 'faith.doneGiven')}</Text> : null}
        </View>
      ) : null}

      {consent?.active ? (
        confirm ? (
          <View style={[styles.box, styles.warnBox]}>
            <Text style={[styles.pointText, { color: app.text, textAlign: align }]}>{t('faith.confirm')}</Text>
            <PrimaryButton label={t('faith.confirmYes')} onPress={() => run(withdrawFaithConsent, 'withdrawn')} loading={busy} />
            <LinkButton label={t('faith.confirmNo')} onPress={() => setConfirm(false)} />
          </View>
        ) : (
          <>
            <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('faith.effect')}</Text>
            <LinkButton label={t('faith.withdraw')} onPress={() => setConfirm(true)} />
          </>
        )
      ) : null}

      {consent && !consent.active ? (
        <>
          <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('faith.giveHint')}</Text>
          <PrimaryButton label={t('faith.give')} onPress={() => run(giveFaithConsent, 'given')} loading={busy} />
        </>
      ) : null}
      {done === 'given' && consent?.active ? (
        <LinkButton label={t('faith.toValues')} onPress={() => router.push({ pathname: '/values', params: { from: 'profile' } })} />
      ) : null}
      {error ? <ErrorText>{t('faith.error')}</ErrorText> : null}
      <LinkButton label={t('faith.privacy')} onPress={() => router.push('/legal/privacy')} />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  box: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  okBox: { backgroundColor: '#E8F5EC', borderColor: '#B7DEC3' },
  warnBox: { backgroundColor: '#FFF4E5', borderColor: '#F0D3A8' },
  head: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { fontFamily: fonts.bodySemiBold, fontSize: 18, lineHeight: 22 },
  pointText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, flex: 1 },
  status: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
});
