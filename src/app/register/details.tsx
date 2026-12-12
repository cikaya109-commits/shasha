import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { RegisterFrame } from '@/components/RegisterFrame';
import { Body, Checkbox, ErrorText, Field, Input, LinkButton, PrimaryButton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { parseBirthdate } from '@/lib/birthdate';
import { completeRegistration, type RegistrationError } from '@/lib/registration';
import { useTheme } from '@/theme/ThemeContext';
import { fonts, type Gender } from '@/theme/tokens';

type Err = RegistrationError | 'invalidBirthdate';

export default function DetailsStep() {
  const { t, i18n } = useTranslation();
  const { theme, gender, setGender } = useTheme();
  const { refreshProfile, signOut } = useAuth();
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [faith, setFaith] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Err | null>(null);

  const allConsents = terms && privacy && faith;
  const dateComplete = day.length > 0 && month.length > 0 && year.length === 4;

  async function submit() {
    const parsed = parseBirthdate(day, month, year);
    if (!parsed.ok) {
      setError(parsed.reason === 'under18' ? 'under18' : 'invalidBirthdate');
      return;
    }
    if (!allConsents) {
      setError('consentsMissing');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await completeRegistration(gender, parsed.iso, i18n.language);
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      return;
    }
    await refreshProfile();
    setBusy(false);
    router.replace('/setup');
  }

  const genders: { value: Gender; label: string }[] = [
    { value: 'female', label: t('welcome.iAmWoman') },
    { value: 'male', label: t('welcome.iAmMan') },
  ];

  const digits = (v: string, n: number) => v.replace(/\D/g, '').slice(0, n);

  return (
    <RegisterFrame step={3} title={t('register.detailsTitle')}>
      <Field label={t('register.iAm')}>
        <View style={[styles.segment, { borderColor: theme.register.border, backgroundColor: theme.register.surface }]} accessibilityRole="radiogroup">
          {genders.map(({ value, label }) => {
            const on = value === gender;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setGender(value)}
                style={[styles.segmentItem, on && { backgroundColor: theme.register.accent }]}
              >
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.segmentText, { color: on ? theme.register.onAccent : theme.register.text }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Body muted style={{ fontSize: 13 }}>{t('register.genderFinal')}</Body>
      </Field>

      <Field label={t('register.birthdate')}>
        <View style={[styles.dateRow, { direction: 'ltr' }]}>
          <Input value={day} onChangeText={(v) => setDay(digits(v, 2))} keyboardType="number-pad" placeholder={t('register.day')} maxLength={2} accessibilityLabel={t('register.dayLabel')} style={styles.dateSmall} />
          <Input value={month} onChangeText={(v) => setMonth(digits(v, 2))} keyboardType="number-pad" placeholder={t('register.month')} maxLength={2} accessibilityLabel={t('register.monthLabel')} style={styles.dateSmall} />
          <Input value={year} onChangeText={(v) => setYear(digits(v, 4))} keyboardType="number-pad" placeholder={t('register.year')} maxLength={4} accessibilityLabel={t('register.yearLabel')} style={styles.dateYear} />
        </View>
        <Body muted style={{ fontSize: 13 }}>{t('register.birthdateHint')}</Body>
      </Field>

      <View style={styles.consents}>
        <Checkbox checked={terms} onToggle={() => setTerms(!terms)} testID="consent-terms">
          <Body>{t('register.consentTerms')}</Body>
          <LinkButton label={t('register.read')} onPress={() => router.push('/legal/terms')} />
        </Checkbox>
        <Checkbox checked={privacy} onToggle={() => setPrivacy(!privacy)} testID="consent-privacy">
          <Body>{t('register.consentPrivacy')}</Body>
          <LinkButton label={t('register.read')} onPress={() => router.push('/legal/privacy')} />
        </Checkbox>
        <Checkbox checked={faith} onToggle={() => setFaith(!faith)} testID="consent-faith">
          <Body>{t('register.consentFaith')}</Body>
        </Checkbox>
      </View>

      <ErrorText>{error ? t(`register.errors.${error}`) : null}</ErrorText>
      <PrimaryButton label={t('register.finish')} onPress={submit} loading={busy} disabled={!dateComplete || !allConsents} />
      {/* Falsche Nummer bestätigt (oder Wali-Nummer): abmelden und neu beginnen */}
      <LinkButton
        label={t('register.otherNumber')}
        onPress={async () => {
          await signOut();
          router.replace('/register/phone');
        }}
      />
    </RegisterFrame>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, padding: 4, gap: 4 },
  segmentItem: { flex: 1, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center' },
  segmentText: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  dateRow: { flexDirection: 'row', gap: 8 },
  dateSmall: { width: 72, textAlign: 'center' },
  dateYear: { width: 100, textAlign: 'center' },
  consents: { gap: 12 },
});
