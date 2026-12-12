import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { LockIcon } from '@/components/icons';
import { MultiCountryPicker } from '@/components/MultiCountryPicker';
import { Body, Chips, ErrorText, PrimaryButton, Stepper } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { AGE_MAX, AGE_MIN, cardGender, HEIGHT_MAX, HEIGHT_MIN, loadFilters, saveFilters, type Filters } from '@/lib/discover';
import { loadPlan } from '@/lib/gold';
import { countryName } from '@/lib/places';
import { COVER, MARITAL, RELOCATE, TIMING } from '@/lib/profile';
import { REGION_KEYS, regionOn, toggleRegion, type Region } from '@/lib/regions';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

const ANY = 'any';

/** Suchkriterien als eigene Seite: Alter, Wohnort (Regionen + mehrere Länder), Zivilstand, Gold-Filter. */
export default function FiltersScreen() {
  const { t: tt, i18n } = useTranslation();
  const t = tt as unknown as (key: string, opts?: object) => string;
  const { theme, gender } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const { profile } = useAuth();
  const other = cardGender(gender);
  const showCover = other === 'female';
  const showHeight = other === 'male';

  const [ready, setReady] = useState(false);
  const [gold, setGold] = useState(false);
  const [min, setMin] = useState(AGE_MIN);
  const [max, setMax] = useState(AGE_MAX);
  const [countries, setCountries] = useState<string[]>([]);
  const [marital, setMarital] = useState<string[]>([]);
  const [nationalities, setNationalities] = useState<string[]>([]);
  const [children, setChildren] = useState<string[]>([]);
  const [timing, setTiming] = useState<string[]>([]);
  const [relocate, setRelocate] = useState<string[]>([]);
  const [cover, setCover] = useState<string[]>([]);
  const [hMin, setHMin] = useState(HEIGHT_MIN);
  const [hMax, setHMax] = useState(HEIGHT_MAX);
  const [picker, setPicker] = useState<'countries' | 'nationalities' | null>(null);
  const [limit, setLimit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const fill = (f: Filters) => {
    setMin(f.age_min ?? AGE_MIN);
    setMax(f.age_max ?? AGE_MAX);
    setCountries(f.countries ?? []);
    setMarital(f.marital ?? []);
    setNationalities(f.nationalities ?? []);
    setChildren(f.children ? [f.children] : []);
    setTiming(f.timing ?? []);
    setRelocate(f.relocate ?? []);
    setCover(f.cover ?? []);
    setHMin(f.height_min ?? HEIGHT_MIN);
    setHMax(f.height_max ?? HEIGHT_MAX);
  };

  useEffect(() => {
    if (!profile?.id) return;
    Promise.all([loadFilters(profile.id), loadPlan()]).then(([f, p]) => {
      fill(f);
      setGold(!!p?.is_gold);
      setReady(true);
    });
  }, [profile?.id]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/discover'));

  const apply = async () => {
    setSaving(true);
    setError(false);
    const base: Filters = { age_min: min, age_max: max, countries, marital };
    const f: Filters = !gold
      ? base
      : {
          ...base,
          nationalities,
          children: children[0] as Filters['children'],
          timing,
          relocate,
          ...(showCover ? { cover } : {}),
          ...(showHeight ? { height_min: hMin, height_max: hMax } : {}),
        };
    const res = await saveFilters(f);
    setSaving(false);
    if (!res.ok) setError(true);
    else back();
  };

  /** Mehrfachauswahl mit «Egal» vorne (Egal = nichts gewählt) */
  const anyChips = (options: { value: string; label: string }[], values: string[], set: (v: string[]) => void, single = false) => (
    <Chips
      options={[{ value: ANY, label: t('filters.any') }, ...options]}
      values={values.length ? values : [ANY]}
      onSelect={(v) => {
        if (v === ANY) set([]);
        else if (single) set(values[0] === v ? [] : [v]);
        else set(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
      }}
    />
  );

  const locked = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('filters.locked')} – ${t('ghost.toGold')}`}
      onPress={() => router.push('/gold')}
      style={({ pressed }) => [styles.locked, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      <LockIcon color={app.text} size={18} />
      <Text style={[styles.lockedText, { color: app.text, textAlign: align }]}>{t('filters.locked')}</Text>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>GOLD</Text>
      </View>
    </Pressable>
  );

  const section = (label: string, body: ReactNode) => (
    <View style={styles.section}>
      <Text style={[styles.label, { color: app.textMuted, textAlign: align }]}>{label.toUpperCase()}</Text>
      {body}
    </View>
  );

  const names = (list: string[]) =>
    list.length <= 4 ? list.map((c) => countryName(c, i18n.language)).join(', ') : t('discover.countriesN', { n: list.length });

  const regionLabel = (r: Region) => t(`filters.regions.${r}`);

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('register.back')} hitSlop={10} onPress={back} style={styles.back}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Path d="M19 12H5M12 19l-7-7 7-7" />
            </Svg>
          </Pressable>
          <Text numberOfLines={1} style={[styles.headerTitle, { color: app.text, textAlign: align }]}>{t('filters.title')}</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              fill({});
              setLimit(false);
            }}
          >
            <Text style={[styles.reset, { color: app.text }]}>{t('discover.reset')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      {!ready ? (
        <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {section(
            t('discover.age'),
            <View style={styles.row2}>
              <View style={[styles.box, { borderColor: app.border, backgroundColor: app.surface }]}>
                <Text style={[styles.boxLabel, { color: app.textMuted }]}>{t('discover.ageFrom')}</Text>
                <Stepper label={`${t('discover.age')} ${t('discover.ageFrom')}`} value={min} min={AGE_MIN} max={max} onChange={setMin} />
              </View>
              <View style={[styles.box, { borderColor: app.border, backgroundColor: app.surface }]}>
                <Text style={[styles.boxLabel, { color: app.textMuted }]}>{t('discover.ageTo')}</Text>
                <Stepper label={`${t('discover.age')} ${t('discover.ageTo')}`} value={max} min={min} max={AGE_MAX} onChange={setMax} />
              </View>
            </View>,
          )}

          {section(
            t('filters.residence'),
            <>
              <Chips
                options={[{ value: 'world', label: t('filters.regions.world') }, ...REGION_KEYS.map((r) => ({ value: r as string, label: regionLabel(r) }))]}
                values={countries.length === 0 ? ['world'] : REGION_KEYS.filter((r) => regionOn(countries, r))}
                onSelect={(v) => {
                  if (v === 'world') {
                    setCountries([]);
                    setLimit(false);
                    return;
                  }
                  const next = toggleRegion(countries, v as Region);
                  if (next === null) setLimit(true);
                  else {
                    setLimit(false);
                    setCountries(next);
                  }
                }}
              />
              {limit ? <Body>{t('filters.limit', { max: 60 })}</Body> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => setPicker('countries')}
                style={({ pressed }) => [styles.select, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text numberOfLines={2} style={[styles.selectText, { color: app.text, textAlign: align }]}>
                  {countries.length ? names(countries) : t('discover.allCountries')}
                </Text>
                <Text style={[styles.selectAction, { color: app.accent }]}>{t('filters.pickCountries')}</Text>
              </Pressable>
            </>,
          )}

          {section(
            t('setup.nationality'),
            gold ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setPicker('nationalities')}
                style={({ pressed }) => [styles.select, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text numberOfLines={2} style={[styles.selectText, { color: app.text, textAlign: align }]}>
                  {nationalities.length ? names(nationalities) : t('discover.allNationalities')}
                </Text>
                <Text style={[styles.selectAction, { color: app.accent }]}>{t('filters.pickCountries')}</Text>
              </Pressable>
            ) : (
              locked
            ),
          )}

          {section(
            t('discover.marital'),
            anyChips(MARITAL.map((m) => ({ value: m as string, label: t(`setup.marital.${m}`, { context: other }) })), marital, setMarital),
          )}

          {section(
            t('setup.children'),
            gold
              ? anyChips(
                  [
                    { value: 'none', label: t('discover.childrenNone') },
                    { value: 'has', label: t('discover.childrenHas') },
                  ],
                  children,
                  setChildren,
                  true,
                )
              : locked,
          )}

          {section(t('discover.timing'), gold ? anyChips(TIMING.map((v) => ({ value: v as string, label: t(`setup.timing.${v}`) })), timing, setTiming) : locked)}

          {section(t('discover.relocate'), gold ? anyChips(RELOCATE.map((v) => ({ value: v as string, label: t(`setup.relocateOpt.${v}`) })), relocate, setRelocate) : locked)}

          {showCover
            ? section(
                t('setup.cover'),
                gold ? (
                  <>
                    {anyChips(COVER.map((v) => ({ value: v as string, label: t(`setup.coverOpt.${v}`) })), cover, setCover)}
                    {cover.length ? <Body muted>{t('discover.coverHint')}</Body> : null}
                  </>
                ) : (
                  locked
                ),
              )
            : null}

          {showHeight
            ? section(
                t('setup.height'),
                gold ? (
                  <View style={styles.row2}>
                    <View style={[styles.box, { borderColor: app.border, backgroundColor: app.surface }]}>
                      <Text style={[styles.boxLabel, { color: app.textMuted }]}>{t('discover.ageFrom')}</Text>
                      <Stepper label={`${t('setup.height')} ${t('discover.ageFrom')}`} value={hMin} min={HEIGHT_MIN} max={hMax} onChange={setHMin} step={5} />
                    </View>
                    <View style={[styles.box, { borderColor: app.border, backgroundColor: app.surface }]}>
                      <Text style={[styles.boxLabel, { color: app.textMuted }]}>{t('discover.ageTo')}</Text>
                      <Stepper label={`${t('setup.height')} ${t('discover.ageTo')}`} value={hMax} min={hMin} max={HEIGHT_MAX} onChange={setHMax} step={5} />
                    </View>
                  </View>
                ) : (
                  locked
                ),
              )
            : null}

          <Body muted>{t('discover.filterHint')}</Body>
        </ScrollView>
      )}

      <SafeAreaView edges={['bottom']} style={[styles.footer, { backgroundColor: app.surface, borderTopColor: app.border }]}>
        {error ? <ErrorText>{t('discover.error')}</ErrorText> : null}
        <PrimaryButton label={t('discover.apply')} loading={saving} disabled={!ready} onPress={apply} />
      </SafeAreaView>

      <MultiCountryPicker
        visible={!!picker}
        title={t(picker === 'nationalities' ? 'setup.nationality' : 'filters.residence')}
        allLabel={t(picker === 'nationalities' ? 'discover.allNationalities' : 'discover.allCountries')}
        initial={picker === 'nationalities' ? nationalities : countries}
        onDone={(list) => {
          if (picker === 'nationalities') setNationalities(list);
          else {
            setCountries(list);
            setLimit(false);
          }
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1 },
  reset: { fontFamily: fonts.bodySemiBold, fontSize: 14, paddingHorizontal: 12 },
  content: { padding: 20, gap: 22, paddingBottom: 40 },
  section: { gap: 10 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6 },
  row2: { flexDirection: 'row', gap: 12 },
  box: { flex: 1, borderWidth: 1, borderRadius: 18, paddingVertical: 8, paddingHorizontal: 8, alignItems: 'center', gap: 2 },
  boxLabel: { fontFamily: fonts.body, fontSize: 13 },
  select: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  selectText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  selectAction: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  locked: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  lockedText: { flex: 1, fontFamily: fonts.body, fontSize: 15 },
  badge: { backgroundColor: brand.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: brand.navy, letterSpacing: 0.5 },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, gap: 4 },
});
