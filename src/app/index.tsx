import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';


import { Background } from '@/components/Background';
import { ConnectionBadge } from '@/components/ConnectionBadge';
import { FamilyIcon, HeartIcon, LockIcon, ShieldIcon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { BRAND_WORDMARK } from '@/lib/brand';
import { LANGUAGES, isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { COMPANY } from '@/legal/company';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts, type Gender } from '@/theme/tokens';

/** Neutrale Farben: die Willkommensseite sieht für alle gleich aus.
 *  Erst nach der Wahl Frau/Mann bekommt die App ihre Farben. */
const neutral = {
  background: ['#FFFFFF', '#F4F2F6'] as const,
  text: brand.navy,
  textMuted: '#44474D',
  border: '#D5D3D8',
  highlight: brand.roseAccent,
};

export default function Welcome() {
  const { t, i18n } = useTranslation();
  const { setGender } = useTheme();
  const { session, registered, complete, profile, signOut } = useAuth();

  // Loslegen: angemeldet → App (oder Profil-Assistent, falls unvollständig); Code bestätigt, aber noch nicht fertig → letzter Schritt; sonst → Telefonnummer
  const start = () => router.push(registered ? (complete ? '/discover' : '/setup') : session ? '/register/details' : '/register/phone');
  // Wer schon registriert ist, behält die Farben aus dem Profil
  const choose = (g: Gender) => {
    if (!registered) setGender(g);
    start();
  };

  const language = i18n.language as Language;
  const rtl = isRTL(language);
  const textAlign = rtl ? 'right' : 'left';

  const points = [
    { Icon: HeartIcon, key: 'welcome.pointMarriage' },
    { Icon: LockIcon, key: 'welcome.pointPhotos' },
    { Icon: FamilyIcon, key: 'welcome.pointWali' },
    { Icon: ShieldIcon, key: 'welcome.pointVerified' },
  ] as const;

  const legalRows: { key: string; label: string; href?: Href; onPress?: () => void }[] = [
    ...(['privacy', 'terms', 'rules', 'imprint'] as const).map((d) => ({ key: d, label: t(`legal.${d}Title`), href: `/legal/${d}` as Href })),
    ...(registered && profile
      ? [
          ...(profile.gender === 'female' ? [{ key: 'wali', label: t('wali.profileRow'), href: '/guardians' as Href }] : []),
          { key: 'faith', label: t('faith.title'), href: '/faith-consent' as Href },
          { key: 'myData', label: t('myData.title'), href: '/my-data' as Href },
        ]
      : []),
    { key: 'support', label: t('legal.supportTitle'), onPress: () => Linking.openURL(`mailto:${COMPANY.email}`).catch(() => undefined) },
  ];

  const genders: { value: Gender; label: string }[] = [
    { value: 'female', label: t('welcome.iAmWoman') },
    { value: 'male', label: t('welcome.iAmMan') },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Background colors={neutral.background} />
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={[styles.content, { direction: rtl ? 'rtl' : 'ltr' }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Sprachwahl */}
          <View style={styles.languages} accessibilityRole="radiogroup" accessibilityLabel={t('welcome.chooseLanguage')}>
            {LANGUAGES.map((code) => {
              const on = code === language;
              return (
                <Pressable
                  key={code}
                  onPress={() => i18n.changeLanguage(code)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  hitSlop={6}
                  style={[
                    styles.chip,
                    on ? { backgroundColor: neutral.text, borderColor: neutral.text } : { borderColor: neutral.border },
                  ]}
                >
                  <Text style={[styles.chipText, { color: on ? '#FFFFFF' : neutral.text }]}>
                    {code.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Logo und Name nebeneinander, oben und gross */}
          <View style={styles.brandRow}>
            <Logo size={84} tileColor={brand.navy} inkColor="#FFFFFF" />
            <Text style={[styles.wordmark, { color: neutral.text }]}>{BRAND_WORDMARK}</Text>
          </View>

          {/* Slogan und Punkte */}
          <View style={styles.main}>
            <Text style={[styles.slogan, { color: neutral.text, textAlign }]}>
              {t('welcome.sloganStart')} <Text style={{ color: neutral.highlight }}>{t('welcome.sloganEnd')}</Text>
            </Text>

            <View style={styles.points}>
              {points.map(({ Icon, key }) => (
                <View key={key} style={styles.point}>
                  <Icon color={neutral.text} />
                  <Text style={[styles.pointText, { color: neutral.text, textAlign }]}>{t(key)}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.spacer} />

          {/* Frau / Mann, Loslegen */}
          <View style={styles.footer}>
            {/* Schon angemeldet: weiter im eigenen Konto oder abmelden – statt Frau/Mann, die sonst ins alte Konto führen */}
            {registered && profile ? (
              <>
                <Pressable
                  onPress={start}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.genderButton,
                    { backgroundColor: profile.gender === 'female' ? brand.roseAccentText : brand.heartBlue, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <Text style={[styles.genderText, { color: profile.gender === 'female' ? '#FFFFFF' : brand.navy }]}>
                    {t('welcome.continueAs', { name: profile.first_name ?? '' })}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => signOut()}>
                  <Text style={[styles.switchText, { color: neutral.text }]}>{t('welcome.switchAccount')}</Text>
                </Pressable>
              </>
            ) : null}
            {registered && profile ? null : genders.map(({ value, label }) => (
              <Pressable
                key={value}
                onPress={() => choose(value)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.genderButton,
                  { backgroundColor: value === 'female' ? brand.roseAccentText : brand.heartBlue, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Text style={[styles.genderText, { color: value === 'female' ? '#FFFFFF' : brand.navy }]}>{label}</Text>
              </Pressable>
            ))}

            {session && !(registered && profile) ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => signOut()}>
                <Text style={[styles.switchText, { color: neutral.text }]}>{t('welcome.switchAccount')}</Text>
              </Pressable>
            ) : null}

            <Text style={[styles.small, { color: neutral.textMuted }]}>{t('welcome.footer')}</Text>

            <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/wali')}>
              <Text style={[styles.small, { color: neutral.textMuted, textDecorationLine: 'underline' }]}>{t('wali.welcomeLink')}</Text>
            </Pressable>

            {__DEV__ ? <ConnectionBadge textColor={neutral.textMuted} /> : null}
          </View>

          {/* Rechtliches (für alle) und – wenn angemeldet – Daten und Konto */}
          <View style={[styles.legalBox, { borderColor: neutral.border }]}>
            <Text style={[styles.legalHead, { color: neutral.textMuted, textAlign }]}>{t('legal.sectionTitle')}</Text>
            {legalRows.map(({ key, label, href, onPress }) => (
              <Pressable
                key={key}
                accessibilityRole="link"
                onPress={() => (onPress ? onPress() : href && router.push(href))}
                style={({ pressed }) => [styles.legalRow, { borderTopColor: neutral.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.legalText, { color: neutral.text, textAlign }]}>{label}</Text>
                <Text style={[styles.legalText, { color: neutral.textMuted }]}>{rtl ? '‹' : '›'}</Text>
              </Pressable>
            ))}
          </View>
          {registered && profile ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/delete-account')} style={({ pressed }) => [styles.deleteLink, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={styles.deleteText}>{t('deleteAccount.title')}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  content: { flexGrow: 1, padding: 20, gap: 24 },
  languages: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, minWidth: 40, alignItems: 'center' },
  chipText: { fontFamily: fonts.bodySemiBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  main: { gap: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 28 },
  wordmark: { fontFamily: fonts.heading, fontSize: 56, lineHeight: 64, letterSpacing: -1.4 },
  slogan: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, letterSpacing: -0.25 },
  spacer: { flexGrow: 1 },
  points: { gap: 16 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pointText: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 21 },
  footer: { gap: 16 },
  genderButton: { height: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  switchText: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
  genderText: { fontFamily: fonts.bodySemiBold, fontSize: 19, lineHeight: 24 },
  legalBox: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#FFFFFF' },
  legalHead: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', paddingBottom: 6 },
  legalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, borderTopWidth: 1 },
  legalText: { fontFamily: fonts.body, fontSize: 15 },
  deleteLink: { height: 44, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: '#B42318', textAlign: 'center' },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2, textAlign: 'center' },
});
