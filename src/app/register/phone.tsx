import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { RegisterFrame } from '@/components/RegisterFrame';
import { Body, ErrorText, Field, Input, LinkButton, PrimaryButton } from '@/components/ui';
import { COUNTRIES, DEFAULT_COUNTRY, toE164, type Country } from '@/lib/phone';
import { sendCode, type RegistrationError } from '@/lib/registration';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function PhoneStep() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [number, setNumber] = useState('');
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RegistrationError | null>(null);

  const e164 = toE164(country.dial, number);
  const regionName = (iso: string) => {
    try {
      return new Intl.DisplayNames([t('meta.locale')], { type: 'region' }).of(iso) ?? iso;
    } catch {
      return iso;
    }
  };

  async function submit() {
    if (!e164) {
      setError('invalidPhone');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await sendCode(e164);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push({ pathname: '/register/code', params: { phone: e164 } });
  }

  return (
    <RegisterFrame step={1} title={t('register.phoneTitle')}>
      <Body muted>{t('register.phoneHint')}</Body>
      <Field label={t('register.phoneLabel')}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('register.country')}: ${regionName(country.iso)} +${country.dial}`}
            onPress={() => setPicker(true)}
            style={[styles.countryBtn, { borderColor: theme.register.border, backgroundColor: theme.register.surface }]}
          >
            <Text style={[styles.countryText, { color: theme.register.text }]}>
              {country.flag} +{country.dial}
            </Text>
          </Pressable>
          <Input
            style={{ flex: 1, writingDirection: 'ltr' }}
            value={number}
            onChangeText={(v) => {
              setNumber(v);
              setError(null);
            }}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            placeholder="79 123 45 67"
            accessibilityLabel={t('register.phoneLabel')}
            onSubmitEditing={submit}
          />
        </View>
      </Field>
      <ErrorText>{error ? t(`register.errors.${error}`) : null}</ErrorText>
      <PrimaryButton label={t('register.sendCode')} onPress={submit} loading={busy} disabled={!number.trim()} />

      <Modal visible={picker} animationType="slide" onRequestClose={() => setPicker(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.register.surface }}>
          <View style={styles.modalHead}>
            <Text style={[styles.modalTitle, { color: theme.register.text }]}>{t('register.country')}</Text>
            <LinkButton label={t('register.close')} onPress={() => setPicker(false)} />
          </View>
          <FlatList
            data={COUNTRIES}
            keyExtractor={(c) => c.iso}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setCountry(item);
                  setPicker(false);
                }}
                style={[styles.countryRow, { borderBottomColor: theme.register.border }]}
              >
                <Text style={styles.countryText}>{item.flag}</Text>
                <Text style={[styles.countryName, { color: theme.register.text }]}>{regionName(item.iso)}</Text>
                <Text style={[styles.countryText, { color: theme.register.textMuted }]}>+{item.dial}</Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </RegisterFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  countryBtn: { height: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, justifyContent: 'center' },
  countryText: { fontFamily: fonts.bodyMedium, fontSize: 17 },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 },
  modalTitle: { fontFamily: fonts.heading, fontSize: 24 },
  countryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1 },
  countryName: { flex: 1, fontFamily: fonts.body, fontSize: 16 },
});
