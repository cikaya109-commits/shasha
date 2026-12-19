import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { CityPicker } from '@/components/CityPicker';
import { CountryPicker } from '@/components/CountryPicker';
import { PhotoGrid } from '@/components/PhotoGrid';
import { RegisterFrame } from '@/components/RegisterFrame';
import { Body, Chips, ContactWarning, ErrorText, Field, Input, LinkButton, PrimaryButton, SelectButton, Stepper, SwitchRow, TextArea } from '@/components/ui';
import { hasContact } from '@/lib/contact';
import { aboutMe } from '@/i18n/gender';
import { useAuth } from '@/lib/auth';
import { useFaithConsent } from '@/lib/faithConsent';
import { cityNeedsChoice } from '@/lib/cities';
import { countryName, flagOf, LANGUAGE_OPTIONS } from '@/lib/places';
import { loadMyAnswers } from '@/lib/values';
import { canCancelSetup, setupBack, setupDone } from '@/lib/setupNav';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';
import {
  ABOUT_MIN,
  CHILDREN_MAX,
  COVER,
  HEIGHT,
  INCOME,
  loadMahr,
  MARITAL,
  RELOCATE,
  saveMahr,
  saveProfile,
  TEXT_MAX,
  TIMING,
  WEIGHT,
  parseIntInRange,
  toggleLanguage,
  type Profile,
  type ProfilePatch,
} from '@/lib/profile';

const STEPS = 6;
const CHILD_CHIPS = ['0', '1', '2', '3', '4', '5+'] as const;

/** Profil-Assistent: 6 Schritte, jeder Schritt wird sofort gespeichert. */
export default function ProfileSetup() {
  const { loading, profile } = useAuth();
  if (loading) return null;
  if (!profile) return <Redirect href="/" />;
  if (profile.deletion_requested_at) return <Redirect href="/account-deleting" />;
  if (profile.last_chance && !profile.last_chance_seen_at) return <Redirect href="/last-chance" />;
  return <Wizard profile={profile} />;
}

function Wizard({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation();
  const { refreshProfile, complete, signOut } = useAuth();
  // Beim Öffnen merken, ob ein fertiges Profil bearbeitet wird (ändert sich nach dem Speichern)
  const wasComplete = useRef(complete).current;
  const { theme } = useTheme();
  const [cancelAsk, setCancelAsk] = useState(false);
  // Kopftuch/Niqab ist eine Glaubensangabe: nur mit aktiver Zustimmung (null = lädt / offline → zeigen)
  const { consent } = useFaithConsent();
  const faithOk = consent?.active !== false;
  const g = profile.gender;
  const ctx = aboutMe(g);
  const lang = i18n.language;

  // Aus einem Tipp der Profil-Stärke direkt zum passenden Schritt (nur beim Bearbeiten)
  const { step: startStep } = useLocalSearchParams<{ step?: string }>();
  const [step, setStep] = useState(() => {
    const n = Number(startStep);
    return complete && Number.isInteger(n) && n >= 1 && n <= STEPS ? n : 1;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<'nationality' | 'country' | 'city' | null>(null);

  // Entwurf (Zahlen als Text, solange getippt wird)
  const [firstName, setFirstName] = useState(profile.first_name ?? '');
  const [nationality, setNationality] = useState(profile.nationality);
  const [country, setCountry] = useState(profile.country);
  const [city, setCity] = useState(profile.city ?? '');
  const [cityId, setCityId] = useState<number | null>(profile.city_id ?? null);
  const [job, setJob] = useState(profile.job ?? '');
  const [education, setEducation] = useState(profile.education ?? '');
  const [height, setHeight] = useState(profile.height_cm?.toString() ?? '');
  const [weight, setWeight] = useState(profile.weight_kg?.toString() ?? '');
  const [marital, setMarital] = useState(profile.marital_status);
  const [children, setChildren] = useState(profile.children);
  const [timing, setTiming] = useState(profile.marriage_timing);
  const [relocate, setRelocate] = useState(profile.relocate);
  const [languages, setLanguages] = useState<string[]>(profile.languages ?? []);
  const [cover, setCover] = useState(profile.cover);
  const [income, setIncome] = useState(profile.income_range);
  const [mahr, setMahr] = useState('');
  const [mahrShare, setMahrShare] = useState(false);
  const [about, setAbout] = useState(profile.about ?? '');
  const [ideal, setIdeal] = useState(profile.ideal_partner ?? '');
  const [photoCount, setPhotoCount] = useState(profile.photo_count);

  useEffect(() => {
    if (g === 'female') loadMahr(profile.id).then((m) => { setMahr(m.note); setMahrShare(m.share); });
  }, [g, profile.id]);

  const heightN = parseIntInRange(height, HEIGHT.min, HEIGHT.max);
  const weightN = parseIntInRange(weight, WEIGHT.min, WEIGHT.max);

  // Keine Telefonnummern, E-Mails oder Links in Texten (prüft auch der Server)
  const clean = (...texts: string[]) => texts.every((x) => !hasContact(x));

  const valid: Record<number, boolean> = {
    1: firstName.trim() !== '' && !!nationality && !!country && !cityNeedsChoice(cityId) && clean(firstName),
    2: job.trim() !== '' && education.trim() !== '' && typeof heightN === 'number' && weightN !== null && clean(job, education),
    3: !!marital && children != null && !!timing && !!relocate,
    4: languages.length > 0 && clean(mahr),
    5: about.trim().length >= ABOUT_MIN && clean(about, ideal),
    6: photoCount > 0,
  };

  function patchFor(s: number): ProfilePatch {
    switch (s) {
      case 1:
        return { first_name: firstName.trim(), nationality, country, city, city_id: cityId };
      case 2:
        return { job: job.trim(), education: education.trim(), height_cm: heightN ?? null, weight_kg: weightN ?? null };
      case 3:
        return { marital_status: marital, children, marriage_timing: timing, relocate };
      case 4:
        return g === 'female' ? (faithOk ? { languages, cover } : { languages }) : { languages, income_range: income };
      case 5:
        return { about: about.trim(), ideal_partner: ideal.trim() === '' ? null : ideal.trim() };
      default:
        return {}; // Fotos werden schon beim Hochladen gespeichert
    }
  }

  async function next() {
    setBusy(true);
    setError(null);
    let res = await saveProfile(profile.id, g, patchFor(step));
    if (res === 'ok' && step === 4 && g === 'female') res = await saveMahr(profile.id, mahr, mahrShare);
    if (res !== 'ok') {
      setBusy(false);
      setError(res === 'contact' ? t('setup.contactError') : res === 'text' ? t('setup.textError') : res === 'city' ? t('setup.cityMismatch') : t('setup.saveError'));
      return;
    }
    if (step < STEPS) {
      setBusy(false);
      setStep(step + 1);
      return;
    }
    await refreshProfile();
    // Bearbeiten: zurück zum Profil. Neu dabei: Fragebogen, solange noch keine Frage beantwortet ist.
    const answered = wasComplete ? 0 : (await loadMyAnswers()).length;
    setBusy(false);
    router.replace(setupDone(wasComplete, answered));
  }

  const title = (t as unknown as (key: string) => string)(`setup.s${step}Title`);
  // Schlüssel werden aus Listen zusammengesetzt, darum ohne Typ-Prüfung der Schlüssel
  const tKey = t as unknown as (key: string, opts?: object) => string;
  const options = <T extends string>(list: readonly T[], prefix: string, withCtx = false) =>
    list.map((v) => ({ value: v, label: tKey(`setup.${prefix}.${v}`, withCtx ? ctx : undefined) }));

  return (
    <RegisterFrame step={step} total={STEPS} title={title} onBack={() => {
        const b = setupBack(step, complete);
        if (b === 'previous') setStep(step - 1);
        else if (b === 'profile') router.replace('/profile');
        else setCancelAsk(true);
      }}>
      {step === 1 && (
        <>
          <Field label={t('setup.firstName')}>
            <Input value={firstName} onChangeText={(v) => setFirstName(v.slice(0, 40))} autoComplete="given-name" textContentType="givenName" accessibilityLabel={t('setup.firstName')} />
            <ContactWarning text={firstName} />
            <Body muted style={styles.hint}>{t('setup.firstNameHint')}</Body>
          </Field>
          <Field label={t('setup.nationality')}>
            <SelectButton
              label={t('setup.nationality')}
              placeholder={t('setup.choose')}
              text={nationality ? `${flagOf(nationality)}  ${countryName(nationality, lang)}` : undefined}
              onPress={() => setPicker('nationality')}
            />
          </Field>
          <Field label={t('setup.country')}>
            <SelectButton
              label={t('setup.country')}
              placeholder={t('setup.choose')}
              text={country ? `${flagOf(country)}  ${countryName(country, lang)}` : undefined}
              onPress={() => setPicker('country')}
            />
          </Field>
          <Field label={t('setup.city')}>
            <SelectButton
              label={t('setup.city')}
              placeholder={country ? t('setup.cityChoose') : t('setup.cityCountryFirst')}
              text={!cityNeedsChoice(cityId) && city ? city : undefined}
              onPress={() => (country ? setPicker('city') : setPicker('country'))}
            />
            {cityNeedsChoice(cityId) && city ? <Body muted style={styles.hint}>{t('setup.cityReselect', { city })}</Body> : null}
          </Field>
          <CountryPicker
            visible={picker === 'nationality' || picker === 'country'}
            title={picker === 'nationality' ? t('setup.nationality') : t('setup.country')}
            selected={picker === 'nationality' ? nationality : country}
            onSelect={(iso) => {
              if (picker === 'nationality') return setNationality(iso);
              if (iso !== country) {
                // Anderes Land: Wohnort muss neu gewählt werden
                setCityId(null);
                setCity('');
              }
              setCountry(iso);
            }}
            onClose={() => setPicker(null)}
          />
          {country ? (
            <CityPicker
              visible={picker === 'city'}
              country={country}
              selected={cityId}
              onSelect={(p) => {
                setCityId(p.id);
                setCity(p.name);
              }}
              onClose={() => setPicker(null)}
            />
          ) : null}
        </>
      )}

      {step === 2 && (
        <>
          <Field label={t('setup.job')}>
            <Input value={job} onChangeText={(v) => setJob(v.slice(0, 80))} accessibilityLabel={t('setup.job')} />
            <ContactWarning text={job} />
          </Field>
          <Field label={t('setup.education')}>
            <Input value={education} onChangeText={(v) => setEducation(v.slice(0, 80))} accessibilityLabel={t('setup.education')} placeholder={t('setup.educationExample')} />
            <ContactWarning text={education} />
          </Field>
          <Field label={t('setup.height')}>
            <Input value={height} onChangeText={(v) => setHeight(v.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" accessibilityLabel={t('setup.height')} placeholder="170" style={styles.short} />
            {heightN === null ? <ErrorText>{t('setup.invalidHeight')}</ErrorText> : null}
          </Field>
          <Field label={`${t('setup.weight')} · ${t('setup.optional')}`}>
            <Input value={weight} onChangeText={(v) => setWeight(v.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" accessibilityLabel={t('setup.weight')} style={styles.short} />
            {weightN === null ? <ErrorText>{t('setup.invalidWeight')}</ErrorText> : null}
          </Field>
        </>
      )}

      {step === 3 && (
        <>
          <Body muted>{t('setup.s3Hint')}</Body>
          <Field label={t('setup.maritalStatus')}>
            <Chips options={options(MARITAL, 'marital', true)} value={marital} onSelect={setMarital} />
          </Field>
          <Field label={t('setup.children')}>
            <Chips
              options={CHILD_CHIPS.map((c) => ({ value: c, label: c === '0' ? t('setup.noChildren') : c }))}
              value={children == null ? null : children >= 5 ? '5+' : (String(children) as (typeof CHILD_CHIPS)[number])}
              onSelect={(c) => setChildren(c === '5+' ? Math.max(5, children ?? 5) : Number(c))}
            />
            {children != null && children >= 5 ? (
              <Stepper value={children} onChange={setChildren} min={5} max={CHILDREN_MAX} label={t('setup.children')} />
            ) : null}
          </Field>
          <Field label={t('setup.marriageTiming')}>
            <Chips options={options(TIMING, 'timing')} value={timing} onSelect={setTiming} />
          </Field>
          <Field label={t('setup.relocate')}>
            <Chips options={options(RELOCATE, 'relocateOpt')} value={relocate} onSelect={setRelocate} />
          </Field>
        </>
      )}

      {step === 4 && (
        <>
          <Field label={t('setup.languages')}>
            <Body muted style={styles.hint}>{t('setup.languagesHint')}</Body>
            <Chips
              options={LANGUAGE_OPTIONS.map((l) => ({ value: l.code, label: l.name }))}
              values={languages}
              onSelect={(code) => setLanguages(toggleLanguage(languages, code))}
            />
          </Field>
          {g === 'female' ? (
            <>
              {faithOk ? (
                <Field label={`${t('setup.cover')} · ${t('setup.optional')}`}>
                  <Body muted style={styles.hint}>{t('setup.coverHint')}</Body>
                  <Chips options={options(COVER, 'coverOpt')} value={cover} onSelect={(v) => setCover(v === cover ? null : v)} />
                </Field>
              ) : null}
              <Field label={`${t('setup.mahr')} · ${t('setup.optional')}`}>
                <Body muted style={styles.hint}>{t('setup.mahrHint')}</Body>
                <TextArea value={mahr} onChangeText={setMahr} max={TEXT_MAX} label={t('setup.mahr')} />
                <ContactWarning text={mahr} />
                <SwitchRow title={t('setup.mahrShare')} hint={t('setup.mahrShareHint')} value={mahrShare} onChange={setMahrShare} />
              </Field>
            </>
          ) : (
            <Field label={`${t('setup.income')} · ${t('setup.optional')}`}>
              <Body muted style={styles.hint}>{t('setup.incomeHint')}</Body>
              <Chips options={options(INCOME, 'incomeOpt')} value={income} onSelect={(v) => setIncome(v === income ? null : v)} />
            </Field>
          )}
        </>
      )}

      {step === 5 && (
        <>
          <Field label={t('setup.about')}>
            <Body muted style={styles.hint}>{t('setup.aboutHint', { min: ABOUT_MIN })}</Body>
            <TextArea value={about} onChangeText={setAbout} max={TEXT_MAX} label={t('setup.about')} />
            <ContactWarning text={about} />
          </Field>
          <Field label={`${t('profile.idealPartner', ctx)} · ${t('setup.optional')}`}>
            <TextArea value={ideal} onChangeText={setIdeal} max={TEXT_MAX} label={t('profile.idealPartner', ctx)} />
            <ContactWarning text={ideal} />
          </Field>
        </>
      )}

      {step === 6 && <PhotoGrid onCountChange={setPhotoCount} />}

      <ErrorText>{error}</ErrorText>
      <View style={styles.footer}>
        <PrimaryButton label={step < STEPS ? t('setup.next') : t('setup.finish')} onPress={next} loading={busy} disabled={!valid[step]} />
      </View>
      {canCancelSetup(complete) ? (
        cancelAsk ? (
          <View style={styles.askBox}>
            <Text style={[styles.askText, { color: theme.app.text }]}>{t('setup.cancelAsk')}</Text>
            <PrimaryButton
              label={t('setup.cancelYes')}
              onPress={async () => {
                await signOut();
                router.replace('/');
              }}
            />
            <LinkButton label={t('setup.cancelNo')} onPress={() => setCancelAsk(false)} />
          </View>
        ) : (
          <LinkButton label={t('setup.cancel')} onPress={() => setCancelAsk(true)} />
        )
      ) : null}
    </RegisterFrame>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 13 },
  short: { width: 120 },
  footer: { marginTop: 4 },
  askBox: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10, backgroundColor: '#FFF4E5', borderColor: '#F0D3A8' },
  askText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
});
