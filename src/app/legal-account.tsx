import { Redirect, router, type Href } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { COMPANY } from '@/legal/company';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

type Row = { key: string; label: string; href?: Href; onPress?: () => void };

/**
 * Rechtliches, Daten und Konto für angemeldete Personen (aus dem Profil).
 * Gleiche Punkte wie auf der Startseite, aber ohne den Umweg über die Startseite
 * (die sah aus wie abgemeldet und hatte «Abmelden» gross in der Mitte).
 */
export default function LegalAccount() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile, signOut } = useAuth();
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';

  if (loading) return null;
  if (!profile) return <Redirect href="/" />;

  const legal: Row[] = (['privacy', 'terms', 'rules', 'imprint'] as const).map((d) => ({ key: d, label: t(`legal.${d}Title`), href: `/legal/${d}` as Href }));
  const account: Row[] = [
    ...(profile.gender === 'female' ? [{ key: 'wali', label: t('wali.profileRow'), href: '/guardians' as Href }] : []),
    { key: 'faith', label: t('faith.title'), href: '/faith-consent' as Href },
    { key: 'myData', label: t('myData.title'), href: '/my-data' as Href },
    { key: 'support', label: t('legal.supportTitle'), onPress: () => Linking.openURL(`mailto:${COMPANY.email}`).catch(() => undefined) },
  ];

  const box = (rows: Row[]) => (
    <View style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
      {rows.map(({ key, label, href, onPress }, i) => (
        <Pressable
          key={key}
          accessibilityRole="link"
          onPress={() => (onPress ? onPress() : href && router.push(href))}
          style={({ pressed }) => [styles.row, { borderTopColor: app.border, borderTopWidth: i === 0 ? 0 : 1, opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.text, { color: app.text, textAlign: align }]}>{label}</Text>
          <Text style={[styles.text, { color: app.textMuted }]}>{rtl ? '‹' : '›'}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <PlainPage title={t('profile.legalAndAccount')} back>
      <Text style={[styles.head, { color: app.textMuted, textAlign: align }]}>{t('legal.sectionTitle')}</Text>
      {box(legal)}
      {box(account)}
      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await signOut();
          router.replace('/');
        }}
        style={({ pressed }) => [styles.signOut, { backgroundColor: app.surface, borderColor: app.border, opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={[styles.signOutText, { color: app.text }]}>{t('profile.signOut')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/delete-account')} style={({ pressed }) => [styles.delete, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={styles.deleteText}>{t('deleteAccount.title')}</Text>
      </Pressable>
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  head: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
  box: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, gap: 12 },
  text: { flexShrink: 1, fontFamily: fonts.body, fontSize: 15 },
  signOut: { minHeight: 50, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  delete: { height: 44, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: '#B42318', textAlign: 'center' },
});
