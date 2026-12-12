import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { ErrorText, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { requestDataExport } from '@/lib/dataExport';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Meine Daten herunterladen: der Server stellt eine ZIP-Datei zusammen (Link 1 Stunde gültig). */
export default function MyData() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile } = useAuth();
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'limit' | 'failed' | null>(null);
  const [link, setLink] = useState<string | null>(null);

  if (loading) return null;
  if (!profile) return <Redirect href="/" />;

  const request = async () => {
    setBusy(true);
    setError(null);
    const res = await requestDataExport();
    setBusy(false);
    if (res.ok) setLink(res.url);
    else setError(res.reason);
  };

  const included = ['in1', 'in2', 'in3', 'in4'] as const;

  return (
    <PlainPage title={t('myData.title')} back>
      <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('myData.intro')}</Text>
      <View style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
        <Text style={[styles.head, { color: app.textMuted, textAlign: align }]}>{t('myData.includedTitle')}</Text>
        {included.map((p) => (
          <View key={p} style={styles.point}>
            <Text style={[styles.dot, { color: app.accent }]}>•</Text>
            <Text style={[styles.pointText, { color: app.text, textAlign: align }]}>{t(`myData.${p}`)}</Text>
          </View>
        ))}
        <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('myData.notIncluded')}</Text>
      </View>
      <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('myData.rules')}</Text>

      {link ? (
        <View style={[styles.box, styles.readyBox]}>
          <Text style={[styles.readyTitle, { textAlign: align }]}>{t('myData.readyTitle')}</Text>
          <Text style={[styles.pointText, { color: '#1F4D2E', textAlign: align }]}>{t('myData.readyText')}</Text>
          <PrimaryButton label={t('myData.download')} onPress={() => Linking.openURL(link).catch(() => setError('failed'))} />
        </View>
      ) : (
        <PrimaryButton label={t('myData.request')} onPress={request} loading={busy} disabled={error === 'limit'} />
      )}
      {error ? <ErrorText>{t(error === 'limit' ? 'myData.errorLimit' : 'myData.errorFailed')}</ErrorText> : null}
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  box: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  head: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { fontFamily: fonts.bodySemiBold, fontSize: 18, lineHeight: 22 },
  pointText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, flex: 1 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  readyBox: { backgroundColor: '#E8F5EC', borderColor: '#B7DEC3' },
  readyTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: '#1F4D2E' },
});
