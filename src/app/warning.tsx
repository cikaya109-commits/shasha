import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { ShieldIcon } from '@/components/icons';
import { PlainPage } from '@/components/PlainPage';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { acknowledgeWarning, refreshWarning, type Warning } from '@/lib/warnings';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Verwarnung von shayra.: Grund, Satz der Verwaltung, Regeln; erst nach «Verstanden» geht es weiter. */
export default function WarningPage() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile } = useAuth();
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const [warning, setWarning] = useState<Warning | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (profile) refreshWarning().then(setWarning);
  }, [profile]);

  if (loading) return null;
  if (!profile) return <Redirect href="/" />;
  if (warning === undefined) {
    return (
      <PlainPage title={t('warning.title')}>
        <ActivityIndicator color={app.accent} />
      </PlainPage>
    );
  }
  if (warning === null) return <Redirect href="/discover" />;

  const ok = async () => {
    setBusy(true);
    setError(false);
    if (await acknowledgeWarning(warning.id)) {
      const next = await refreshWarning(); // falls es mehrere gibt: die nächste zeigen
      if (next) setWarning(next);
      else router.replace('/discover');
    } else setError(true);
    setBusy(false);
  };

  return (
    <PlainPage title={t('warning.title')}>
      <View style={[styles.icon, { backgroundColor: '#C98A00' }]}>
        <ShieldIcon color="#FFFFFF" size={34} />
      </View>
      <Text accessibilityRole="header" style={[styles.heading, { color: app.text }]}>{t('warning.heading')}</Text>
      <View style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
        <Text style={[styles.label, { color: app.textMuted, textAlign: align }]}>{t('warning.reasonLabel')}</Text>
        <Text style={[styles.reason, { color: app.text, textAlign: align }]}>{t(`warning.reasons.${warning.reason}`)}</Text>
        {warning.note ? (
          <>
            <Text style={[styles.label, { color: app.textMuted, textAlign: align }]}>{t('warning.noteLabel')}</Text>
            <Text style={[styles.note, { color: app.text, textAlign: align }]}>«{warning.note}»</Text>
          </>
        ) : null}
        {warning.created_at ? (
          <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{formatDay(new Date(warning.created_at), i18n.language)}</Text>
        ) : null}
      </View>
      <Text style={[styles.text, { color: app.text }]}>{t('warning.text')}</Text>
      {error ? <ErrorText>{t('deleteAccount.error')}</ErrorText> : null}
      <PrimaryButton label={t('warning.ok')} onPress={ok} loading={busy} />
      <LinkButton label={t('legal.rulesTitle')} onPress={() => router.push('/legal/rules')} />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  icon: { width: 72, height: 72, borderRadius: 999, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 24 },
  heading: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  box: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 6 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 4 },
  reason: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 24 },
  note: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 13, marginTop: 4 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
});
