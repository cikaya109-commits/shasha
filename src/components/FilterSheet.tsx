import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CountryPicker } from '@/components/CountryPicker';
import { Body, Chips, ErrorText, Field, LinkButton, PrimaryButton, Stepper } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { AGE_MAX, AGE_MIN, type Filters } from '@/lib/discover';
import { countryName, flagOf } from '@/lib/places';
import { MARITAL } from '@/lib/profile';
import { useTheme } from '@/theme/ThemeContext';
import { fonts, type Gender } from '@/theme/tokens';

/** Grundfilter: Alter, Wohnländer (mehrere, Standard alle), Zivilstand. */
export function FilterSheet({
  visible,
  initial,
  gender,
  saving,
  error,
  onApply,
  onClose,
}: {
  visible: boolean;
  initial: Filters;
  /** Geschlecht der gesuchten Personen (für Zivilstand-Wörter) */
  gender: Gender;
  saving: boolean;
  error: boolean;
  onApply: (f: Filters) => void;
  onClose: () => void;
}) {
  const { t: tt, i18n } = useTranslation();
  const t = tt as unknown as (key: string, opts?: object) => string;
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const [min, setMin] = useState(initial.age_min ?? AGE_MIN);
  const [max, setMax] = useState(initial.age_max ?? AGE_MAX);
  const [countries, setCountries] = useState<string[]>(initial.countries ?? []);
  const [marital, setMarital] = useState<string[]>(initial.marital ?? []);
  const [picker, setPicker] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMin(initial.age_min ?? AGE_MIN);
    setMax(initial.age_max ?? AGE_MAX);
    setCountries(initial.countries ?? []);
    setMarital(initial.marital ?? []);
  }, [visible, initial]);

  const toggleMarital = (m: string) => setMarital((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: app.text }]}>{t('discover.filterTitle')}</Text>
          <LinkButton label={t('register.close')} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.section, { color: app.accent }]}>{t('discover.age')}</Text>
          <View style={styles.ageRow}>
            <View style={{ flex: 1 }}>
              <Field label={t('discover.ageFrom')}>
                <Stepper label={`${t('discover.age')} ${t('discover.ageFrom')}`} value={min} min={AGE_MIN} max={max} onChange={setMin} />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t('discover.ageTo')}>
                <Stepper label={`${t('discover.age')} ${t('discover.ageTo')}`} value={max} min={min} max={AGE_MAX} onChange={setMax} />
              </Field>
            </View>
          </View>

          <Text style={[styles.section, { color: app.accent }]}>{t('discover.countries')}</Text>
          {countries.length === 0 ? <Body muted>{t('discover.allCountries')}</Body> : null}
          <View style={styles.countryList}>
            {countries.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={t('discover.removeCountry', { country: countryName(c, i18n.language) })}
                onPress={() => setCountries((list) => list.filter((x) => x !== c))}
                style={[styles.countryChip, { borderColor: app.accent, backgroundColor: app.accent }]}
              >
                <Text style={styles.countryText}>
                  {flagOf(c)} {countryName(c, i18n.language)}  ✕
                </Text>
              </Pressable>
            ))}
          </View>
          <LinkButton label={`+ ${t('discover.addCountry')}`} onPress={() => setPicker(true)} />

          <Text style={[styles.section, { color: app.accent }]}>{t('discover.marital')}</Text>
          <Chips
            options={MARITAL.map((m) => ({ value: m as string, label: t(`setup.marital.${m}`, { context: gender }) }))}
            values={marital}
            onSelect={toggleMarital}
          />
          {marital.length === 0 ? <Body muted>{t('discover.allMarital')}</Body> : null}

          <Body muted>{t('discover.filterHint')}</Body>
          <ErrorText>{error ? t('discover.error') : null}</ErrorText>
          <PrimaryButton label={t('discover.apply')} loading={saving} onPress={() => onApply({ age_min: min, age_max: max, countries, marital })} />
          <LinkButton
            label={t('discover.reset')}
            onPress={() => {
              setMin(AGE_MIN);
              setMax(AGE_MAX);
              setCountries([]);
              setMarital([]);
            }}
          />
        </ScrollView>
        <CountryPicker
          visible={picker}
          title={t('discover.addCountry')}
          onSelect={(iso) => {
            setCountries((list) => (list.includes(iso) ? list : [...list, iso]));
            setPicker(false);
          }}
          onClose={() => setPicker(false)}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  title: { fontFamily: fonts.heading, fontSize: 22, flex: 1 },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  section: { fontFamily: fonts.heading, fontSize: 18, marginTop: 8 },
  ageRow: { flexDirection: 'row', gap: 16 },
  countryList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  countryChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  countryText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: '#FFFFFF' },
});
