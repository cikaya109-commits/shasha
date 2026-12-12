import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { cancelDeletion, finalDeletionDate, formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Nach erneutem Anmelden während der 30 Tage: «Konto behalten» oder abmelden. */
export default function AccountDeleting() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile, refreshProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  if (loading) return null;
  if (!profile) return <Redirect href="/" />;
  if (!profile.deletion_requested_at) return <Redirect href="/discover" />;

  const date = formatDay(finalDeletionDate(profile.deletion_requested_at), i18n.language);

  const keep = async () => {
    setBusy(true);
    setError(false);
    const ok = await cancelDeletion();
    if (ok) {
      await refreshProfile();
      router.replace('/discover');
    } else setError(true);
    setBusy(false);
  };

  return (
    <PlainPage title={t('deleteAccount.pendingTitle')}>
      <Text style={[styles.text, { color: app.text }]}>{t('deleteAccount.pendingText', { date })}</Text>
      {error ? <ErrorText>{t('deleteAccount.error')}</ErrorText> : null}
      <PrimaryButton label={t('deleteAccount.keep')} onPress={keep} loading={busy} />
      <LinkButton
        label={t('profile.signOut')}
        onPress={async () => {
          await signOut();
          router.replace('/');
        }}
      />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 24 },
});
