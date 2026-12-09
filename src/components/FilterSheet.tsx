import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CountryPicker } from '@/components/CountryPicker';
import { Body, Chips, ErrorText, Field, LinkButton, PrimaryButton, Stepper } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { AGE_MAX, AGE_MIN, HEIGHT_MAX, HEIGHT_MIN, type Filters } from '@/lib/discover';
import { countryName, flagOf } from '@/lib/places';
import { COVER, MARITAL, RELOCATE, TIMING } from '@/lib/profile';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts, type Gender } from '@/theme/tokens';

/** Grundfilter: Alter, Wohnländer (mehrere, Standard alle), Zivilstand. Mit Gold: erweiterte Filter. */
export function FilterSheet({
  visible,
  initial,
  gender,
  saving,
  error,
  onApply,
  onClose,
  gold,
  onGold,
}: {
  visible: boolean;
  initial: Filters;
  /** Geschlecht der gesuchten Personen (für Zivilstand-Wörter) */
  gender: Gender;
  saving: boolean;
  error: boolean;
  onApply: (f: Filters) => void;
  onClose: () => void;
  /** Gold aktiv → erweiterte Filter bearbeitbar */
  gold: boolean;
  /** Zur Gold-Seite (wenn kein Gold) */
  onGold: () => void;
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
  const [picker, setPicker] = useState<'countries' | 'nationalities' | null>(null);
  const [nationalities, setNationalities] = useState<string[]>(initial.nationalities ?? []);
  const [children, setChildren] = useState<string[]>(initial.children ? [initial.children] : []);
  const [timing, setTiming] = useState<string[]>(initial.timing ?? []);
  const [relocate, setRelocate] = useState<string[]>(initial.relocate ?? []);
  const [cover, setCover] = useState<string[]>(initial.cover ?? []);
  const [hMin, setHMin] = useState(initial.height_min ?? HEIGHT_MIN);
  const [hMax, setHMax] = useState(initial.height_max ?? HEIGHT_MAX);
  /** Bedeckung nur, wenn Frauen gesucht werden; Grösse nur, wenn Männer gesucht werden */
  const showCover = gender === 'female';
  const showHeight = gender === 'male';

  useEffect(() => {
    if (!visible) return;
    setMin(initial.age_min ?? AGE_MIN);
    setMax(initial.age_max ?? AGE_MAX);
    setCountries(initial.countries ?? []);
    setMarital(initial.marital ?? []);
    setNationalities(initial.nationalities ?? []);
    setChildren(initial.children ? [initial.children] : []);
    setTiming(initial.timing ?? []);
    setRelocate(initial.relocate ?? []);
    setCover(initial.cover ?? []);
    setHMin(initial.height_min ?? HEIGHT_MIN);
    setHMax(initial.height_max ?? HEIGHT_MAX);
  }, [visible, initial]);

  const toggle = (set: (f: (l: string[]) => string[]) => void) => (v: string) => set((list) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]));
  const toggleMarital = toggle(setMarital);

  /** Ohne Gold nur die Grundfilter schicken (der Server lehnt Gold-Filter sonst ab) */
  const collect = (): Filters => {
    const base: Filters = { age_min: min, age_max: max, countries, marital };
    if (!gold) return base;
    return {
      ...base,
      nationalities,
      children: children[0] as Filters['children'],
      timing,
      relocate,
      ...(showCover ? { cover } : {}),
      ...(showHeight ? { height_min: hMin, height_max: hMax } : {}),
    };
  };

  const chipList = (list: { value: string; label: string }[], values: string[], onSelect: (v: string) => void) => (
    <Chips options={list} values={values} onSelect={onSelect} />
  );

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
          <LinkButton label={`+ ${t('discover.addCountry')}`} onPress={() => setPicker('countries')} />

          <Text style={[styles.section, { color: app.accent }]}>{t('discover.marital')}</Text>
          <Chips
            options={MARITAL.map((m) => ({ value: m as string, label: t(`setup.marital.${m}`, { context: gender }) }))}
            values={marital}
            onSelect={toggleMarital}
          />
          {marital.length === 0 ? <Body muted>{t('discover.allMarital')}</Body> : null}

          {/* Erweiterte Filter (Gold) */}
          <View style={[styles.goldBox, { borderColor: brand.gold }]}>
            <Text style={[styles.section, { color: brand.gold, marginTop: 0 }]}>{t('discover.goldFilters')}</Text>
            {!gold ? (
              <>
                <Body muted>{t(showCover ? 'discover.goldFiltersHint_cover' : 'discover.goldFiltersHint_height')}</Body>
                <LinkButton label={t('ghost.toGold')} onPress={onGold} />
              </>
            ) : (
              <>
                <Text style={[styles.sub, { color: app.text }]}>{t('setup.nationality')}</Text>
                {nationalities.length === 0 ? <Body muted>{t('discover.allNationalities')}</Body> : null}
                <View style={styles.countryList}>
                  {nationalities.map((c) => (
                    <Pressable
                      key={c}
                      accessibilityRole="button"
                      accessibilityLabel={t('discover.removeCountry', { country: countryName(c, i18n.language) })}
                      onPress={() => setNationalities((list) => list.filter((x) => x !== c))}
                      style={[styles.countryChip, { borderColor: app.accent, backgroundColor: app.accent }]}
                    >
                      <Text style={styles.countryText}>
                        {flagOf(c)} {countryName(c, i18n.language)}  ✕
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <LinkButton label={`+ ${t('discover.addNationality')}`} onPress={() => setPicker('nationalities')} />

                <Text style={[styles.sub, { color: app.text }]}>{t('setup.children')}</Text>
                {chipList(
                  [
                    { value: 'none', label: t('discover.childrenNone') },
                    { value: 'has', label: t('discover.childrenHas') },
                  ],
                  children,
                  (v) => setChildren((l) => (l[0] === v ? [] : [v])),
                )}

                <Text style={[styles.sub, { color: app.text }]}>{t('discover.timing')}</Text>
                {chipList(TIMING.map((v) => ({ value: v as string, label: t(`setup.timing.${v}`) })), timing, toggle(setTiming))}

                <Text style={[styles.sub, { color: app.text }]}>{t('discover.relocate')}</Text>
                {chipList(RELOCATE.map((v) => ({ value: v as string, label: t(`setup.relocateOpt.${v}`) })), relocate, toggle(setRelocate))}

                {showCover ? (
                  <>
                    <Text style={[styles.sub, { color: app.text }]}>{t('setup.cover')}</Text>
                    {chipList(COVER.map((v) => ({ value: v as string, label: t(`setup.coverOpt.${v}`) })), cover, toggle(setCover))}
                    {cover.length ? <Body muted>{t('discover.coverHint')}</Body> : null}
                  </>
                ) : null}

                {showHeight ? (
                  <View style={styles.ageRow}>
                    <View style={{ flex: 1 }}>
                      <Field label={`${t('setup.height')} ${t('discover.ageFrom')}`}>
                        <Stepper label={`${t('setup.height')} ${t('discover.ageFrom')}`} value={hMin} min={HEIGHT_MIN} max={hMax} onChange={setHMin} step={5} />
                      </Field>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field label={`${t('setup.height')} ${t('discover.ageTo')}`}>
                        <Stepper label={`${t('setup.height')} ${t('discover.ageTo')}`} value={hMax} min={hMin} max={HEIGHT_MAX} onChange={setHMax} step={5} />
                      </Field>
                    </View>
                  </View>
                ) : null}
                <Body muted>{t('discover.goldFiltersEmpty')}</Body>
              </>
            )}
          </View>

          <Body muted>{t('discover.filterHint')}</Body>
          <ErrorText>{error ? t('discover.error') : null}</ErrorText>
          <PrimaryButton label={t('discover.apply')} loading={saving} onPress={() => onApply(collect())} />
          <LinkButton
            label={t('discover.reset')}
            onPress={() => {
              setMin(AGE_MIN);
              setMax(AGE_MAX);
              setCountries([]);
              setMarital([]);
              setNationalities([]);
              setChildren([]);
              setTiming([]);
              setRelocate([]);
              setCover([]);
              setHMin(HEIGHT_MIN);
              setHMax(HEIGHT_MAX);
            }}
          />
        </ScrollView>
        <CountryPicker
          visible={!!picker}
          title={t(picker === 'nationalities' ? 'discover.addNationality' : 'discover.addCountry')}
          onSelect={(iso) => {
            const set = picker === 'nationalities' ? setNationalities : setCountries;
            set((list) => (list.includes(iso) ? list : [...list, iso]));
            setPicker(null);
          }}
          onClose={() => setPicker(null)}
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
  goldBox: { borderWidth: 2, borderRadius: 18, padding: 14, gap: 10, marginTop: 8 },
  sub: { fontFamily: fonts.bodySemiBold, fontSize: 15, marginTop: 4 },
  countryText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: '#FFFFFF' },
});
