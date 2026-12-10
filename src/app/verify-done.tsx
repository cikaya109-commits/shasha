/**
 * Wegweiser nach der Veriff-Prüfung (Etappe 5.5).
 * Veriff nimmt als Rücksprung nur https-Adressen an. Darum schickt Veriff die Person hierher
 * (https://…/verify-done), und diese Seite leitet sofort in die App weiter (shayra://verify-done).
 * Dann schliesst sich das Veriff-Fenster in der App. Die Seite liest und speichert nichts.
 * In der App selbst (falls das Betriebssystem den Link hierher öffnet) geht es direkt zur Prüfseite.
 */
import { Redirect } from 'expo-router';
import { WebHead } from '@/components/WebHead';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Body, PrimaryButton } from '@/components/ui';
import { APP_RETURN_URL } from '@/lib/verify';
import { useTheme } from '@/theme/ThemeContext';

export default function VerifyDone() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const web = Platform.OS === 'web';

  useEffect(() => {
    if (web && typeof window !== 'undefined') window.location.replace(APP_RETURN_URL);
  }, [web]);

  if (!web) return <Redirect href="/verify" />;

  return (
    <View style={[styles.page, { backgroundColor: theme.app.background[0] }]}>
      <WebHead>
        <title>shayra.</title>
        <meta name="robots" content="noindex" />
        <meta name="referrer" content="no-referrer" />
      </WebHead>
      <View style={styles.box}>
        <Body>{t('verify.doneText')}</Body>
        <PrimaryButton label={t('verify.backToApp')} onPress={() => window.location.replace(APP_RETURN_URL)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 420, gap: 20 },
});
