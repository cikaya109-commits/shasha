import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';


import { Background } from '@/components/Background';
import { ConnectionBadge } from '@/components/ConnectionBadge';
import { FamilyIcon, HeartIcon, LockIcon, ShieldIcon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { BRAND_WORDMARK } from '@/lib/brand';
import { LANGUAGES, isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeContext';
import { fonts, type Gender } from '@/theme/tokens';

export default function Welcome() {
  const { t, i18n } = useTranslation();
  const { theme, gender, setGender } = useTheme();
  const { session, registered, complete } = useAuth();

  // Loslegen: angemeldet → App (oder Profil-Assistent, falls unvollständig); Code bestätigt, aber noch nicht fertig → letzter Schritt; sonst → Telefonnummer
  const start = () => router.push(registered ? (complete ? '/discover' : '/setup') : session ? '/register/details' : '/register/phone');

  const language = i18n.language as Language;
  const rtl = isRTL(language);
  const textAlign = rtl ? 'right' : 'left';

  const points = [
    { Icon: HeartIcon, key: 'welcome.pointMarriage' },
    { Icon: LockIcon, key: 'welcome.pointPhotos' },
    { Icon: FamilyIcon, key: 'welcome.pointWali' },
    { Icon: ShieldIcon, key: 'welcome.pointVerified' },
  ] as const;

  const genders: { value: Gender; label: string }[] = [
    { value: 'female', label: t('welcome.iAmWoman') },
    { value: 'male', label: t('welcome.iAmMan') },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style={theme.statusBar} />
      <Background colors={theme.background} />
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
                    on
                      ? { backgroundColor: theme.chip.onBackground, borderColor: theme.chip.onBackground }
                      : { borderColor: theme.chip.offBorder },
                  ]}
                >
                  <Text style={[styles.chipText, { color: on ? theme.chip.onText : theme.chip.offText }]}>
                    {code.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Logo und Name nebeneinander, oben und gross */}
          <View style={styles.brandRow}>
            <Logo key={gender} size={84} tileColor={theme.logoTile} inkColor={theme.logoInk} />
            <Text style={[styles.wordmark, { color: gender === 'female' ? theme.accent : theme.text }]}>{BRAND_WORDMARK}</Text>
          </View>

          {/* Slogan und Punkte */}
          <View style={styles.main}>
            <Text style={[styles.slogan, { color: theme.slogan, textAlign }]}>
              {t('welcome.sloganStart')} <Text style={{ color: theme.sloganHighlight }}>{t('welcome.sloganEnd')}</Text>
            </Text>

            <View style={styles.points}>
              {points.map(({ Icon, key }) => (
                <View key={key} style={styles.point}>
                  <Icon color={theme.accent} />
                  <Text style={[styles.pointText, { color: theme.text, textAlign }]}>{t(key)}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.spacer} />

          {/* Frau / Mann, Loslegen */}
          <View style={styles.footer}>
            <View
              style={[styles.segment, { backgroundColor: theme.segment.trackBackground, borderColor: theme.segment.trackBorder }]}
              accessibilityRole="radiogroup"
            >
              {genders.map(({ value, label }) => {
                const on = value === gender;
                return (
                  <Pressable
                    key={value}
                    onPress={() => setGender(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.segmentItem, on && { backgroundColor: theme.segment.activeBackground }]}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[styles.segmentText, { color: on ? theme.segment.activeText : theme.segment.inactiveText }]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={start}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primary,
                { backgroundColor: theme.primaryButton.background, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.primaryText, { color: theme.primaryButton.text }]}>{t('welcome.getStarted')}</Text>
            </Pressable>

            <Text style={[styles.small, { color: theme.textMuted }]}>{t('welcome.footer')}</Text>

            <ConnectionBadge textColor={theme.textMuted} />
          </View>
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
  segment: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, padding: 4, gap: 4 },
  segmentItem: { flex: 1, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center' },
  segmentText: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20 },
  primary: { height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  primaryText: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2, textAlign: 'center' },
});
