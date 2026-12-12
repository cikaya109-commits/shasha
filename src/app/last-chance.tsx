import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { ShieldIcon } from '@/components/icons';
import { PlainPage } from '@/components/PlainPage';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { acknowledgeLastChance } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Neuanmeldung nach einer Sperre: Warnung «letzte Chance», einmal bestätigen. */
export default function LastChance() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile, complete, refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  if (loading) return null;
  if (!profile) return <Redirect href="/" />;
  if (!profile.last_chance || profile.last_chance_seen_at) return <Redirect href={complete ? '/discover' : '/setup'} />;

  const ok = async () => {
    setBusy(true);
    setError(false);
    if (await acknowledgeLastChance()) {
      await refreshProfile();
      router.replace(complete ? '/discover' : '/setup');
    } else setError(true);
    setBusy(false);
  };

  return (
    <PlainPage title={t('lastChance.title')}>
      <View style={[styles.icon, { backgroundColor: app.error }]}>
        <ShieldIcon color="#FFFFFF" size={34} />
      </View>
      <Text style={[styles.text, { color: app.text }]}>{t('lastChance.text')}</Text>
      {error ? <ErrorText>{t('deleteAccount.error')}</ErrorText> : null}
      <PrimaryButton label={t('lastChance.ok')} onPress={ok} loading={busy} />
      <LinkButton label={t('legal.rulesTitle')} onPress={() => router.push('/legal/rules')} />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  icon: { width: 72, height: 72, borderRadius: 999, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 24 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
});
