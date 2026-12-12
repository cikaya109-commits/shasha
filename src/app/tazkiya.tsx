/**
 * Webseite für Bürgende (Tazkiya). Aufruf über den persönlichen Link …/tazkiya#TOKEN.
 * Ohne Anmeldung: Angaben → Telefon → SMS-Code → gespeichert.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { WebHead } from '@/components/WebHead';
import { useEffect, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { RegisterFrame } from '@/components/RegisterFrame';
import { Body, Checkbox, ContactWarning, ErrorText, Field, Input, LinkButton, PrimaryButton, RadioRow, Stepper, TextArea } from '@/components/ui';
import { contactKind } from '@/lib/contact';
import { COUNTRIES, DEFAULT_COUNTRY, toE164, type Country } from '@/lib/phone';
import {
  confirmEndorsement,
  inviteInfo,
  isDetailsError,
  nameOk,
  RELATIONS,
  sendEndorserCode,
  TEXT_MAX,
  TEXT_MIN,
  textOk,
  tokenFrom,
  YEARS_MAX,
  YEARS_MIN,
  type EndorsementDraft,
  type EndorserError,
  type InviteState,
  type Relation,
} from '@/lib/tazkiya';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

type Step = 'loading' | 'closed' | 'intro' | 'details' | 'phone' | 'code' | 'done';

export default function TazkiyaPage() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const params = useLocalSearchParams<{ t?: string }>();
  const [token] = useState(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return tokenFrom(null, params.t);
    // Den Link nur für diesen Tab merken, damit Neuladen funktioniert, obwohl er aus der Adresszeile verschwindet
    const fromUrl = tokenFrom(window.location.hash, params.t);
    try {
      if (fromUrl) window.sessionStorage.setItem('tazkiya-token', fromUrl);
      return fromUrl ?? tokenFrom(null, window.sessionStorage.getItem('tazkiya-token'));
    } catch {
      return fromUrl;
    }
  });

  const [step, setStep] = useState<Step>('loading');
  const [closedState, setClosedState] = useState<Exclude<InviteState, 'open'>>('invalid');
  const [name, setName] = useState('');
  const [notFamily, setNotFamily] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [relation, setRelation] = useState<Relation | null>(null);
  const [years, setYears] = useState(3);
  const [text, setText] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [number, setNumber] = useState('');
  const [picker, setPicker] = useState(false);
  const [verification, setVerification] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<EndorserError | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(Date.now());

  // Link prüfen
  useEffect(() => {
    if (!token) {
      setStep('closed');
      return;
    }
    // Den Link sofort aus der Adresszeile nehmen (nicht im Verlauf oder in Bildschirmfotos sichtbar)
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.history.replaceState(null, '', window.location.pathname);
    inviteInfo(token).then((res) => {
      if (!res.ok || res.data.state !== 'open') {
        setClosedState(res.ok && res.data.state !== 'open' ? res.data.state : 'invalid');
        setStep('closed');
        return;
      }
      setName(res.data.firstName ?? '');
      setStep('intro');
    });
  }, [token]);

  // Für «Code erneut senden» (nach 60 Sekunden)
  useEffect(() => {
    if (step !== 'code') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  const e164 = toE164(country.dial, number);
  const draft = (): EndorsementDraft | null =>
    token && e164 && relation
      ? { token, phone: e164, firstName: firstName.trim(), lastName: lastName.trim(), relation, years, text: text.trim(), notFamily }
      : null;

  const regionName = (iso: string) => {
    try {
      return new Intl.DisplayNames([t('meta.locale')], { type: 'region' }).of(iso) ?? iso;
    } catch {
      return iso;
    }
  };

  function showError(e: EndorserError) {
    setError(e);
    if (isDetailsError(e)) setStep('details');
    if (e === 'family_not_allowed') setStep('intro');
    if (e === 'invalid_invite' || e === 'invite_expired') {
      setClosedState(e === 'invite_expired' ? 'expired' : 'invalid');
      setStep('closed');
    }
  }

  async function sendCode() {
    const d = draft();
    if (!d) {
      setError('invalid_phone');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await sendEndorserCode(d, i18n.language);
    setBusy(false);
    if (!res.ok) return showError(res.error);
    setVerification(res.data.verification);
    setCode('');
    setSentAt(Date.now());
    setNow(Date.now());
    setStep('code');
  }

  async function confirm() {
    const d = draft();
    if (!d || !verification) return;
    setBusy(true);
    setError(null);
    const res = await confirmEndorsement(d, verification, code.trim());
    setBusy(false);
    if (!res.ok) {
      if (res.error === 'code_expired' || res.error === 'too_many_attempts' || res.error === 'verification_invalid') setVerification(null);
      return showError(res.error);
    }
    setStep('done');
  }

  const err = error ? <ErrorText>{t(`tazkiya.web.errors.${error}`)}</ErrorText> : null;
  const head = (
    <WebHead>
      <title>{t('tazkiya.web.pageTitle')}</title>
      <meta name="robots" content="noindex" />
      <meta name="referrer" content="no-referrer" />
    </WebHead>
  );

  if (step === 'loading') {
    return (
      <RegisterFrame title={t('tazkiya.web.pageTitle')} onBack={null}>
        {head}
        <Body muted>{t('tazkiya.web.loading')}</Body>
      </RegisterFrame>
    );
  }

  if (step === 'closed') {
    return (
      <RegisterFrame title={t(`tazkiya.web.closed.${closedState}Title`)} onBack={null}>
        {head}
        <Body>{t(`tazkiya.web.closed.${closedState}`)}</Body>
      </RegisterFrame>
    );
  }

  if (step === 'intro') {
    return (
      <RegisterFrame title={t('tazkiya.web.introTitle', { name })} onBack={null}>
        {head}
        <Body>{t('tazkiya.web.intro1', { name })}</Body>
        <Body>{t('tazkiya.web.intro2', { name })}</Body>
        <Body muted>{t('tazkiya.web.privacy')}</Body>
        <Body muted>{t('tazkiya.web.deleteHint')}</Body>
        <Checkbox checked={notFamily} onToggle={() => setNotFamily((v) => !v)}>
          <Body>{t('tazkiya.web.notFamily', { name })}</Body>
        </Checkbox>
        {err}
        <PrimaryButton label={t('tazkiya.web.next')} disabled={!notFamily} onPress={() => { setError(null); setStep('details'); }} />
      </RegisterFrame>
    );
  }

  if (step === 'details') {
    const contact = contactKind(text) ?? contactKind(firstName) ?? contactKind(lastName);
    const ok = nameOk(firstName, 30) && nameOk(lastName, 40) && relation !== null && textOk(text) && !contact;
    return (
      <RegisterFrame step={1} total={3} title={t('tazkiya.web.detailsTitle')} onBack={() => setStep('intro')}>
        {head}
        <Field label={t('tazkiya.web.firstName')}>
          <Input value={firstName} onChangeText={setFirstName} maxLength={30} autoComplete="given-name" accessibilityLabel={t('tazkiya.web.firstName')} />
        </Field>
        <Field label={t('tazkiya.web.lastName')}>
          <Input value={lastName} onChangeText={setLastName} maxLength={40} autoComplete="family-name" accessibilityLabel={t('tazkiya.web.lastName')} />
        </Field>
        <Body muted>{t('tazkiya.web.nameHint')}</Body>
        <Field label={t('tazkiya.web.relation', { name })}>
          <View style={{ gap: 8 }} accessibilityRole="radiogroup">
            {RELATIONS.map((r) => (
              <RadioRow key={r} selected={relation === r} onPress={() => setRelation(r)} label={t(`tazkiya.relations.${r}`)} />
            ))}
          </View>
        </Field>
        <Field label={t('tazkiya.web.years', { name })}>
          <Stepper value={years} onChange={setYears} min={YEARS_MIN} max={YEARS_MAX} label={t('tazkiya.web.years', { name })} />
        </Field>
        <Field label={t('tazkiya.web.text', { name })}>
          <TextArea value={text} onChangeText={setText} max={TEXT_MAX} label={t('tazkiya.web.text', { name })} placeholder={t('tazkiya.web.textPlaceholder', { name })} />
        </Field>
        <Body muted>{t('tazkiya.web.textHint', { min: TEXT_MIN })}</Body>
        {contact ? <ContactWarning text={t('tazkiya.web.errors.contact_not_allowed')} /> : null}
        {err}
        <PrimaryButton label={t('tazkiya.web.next')} disabled={!ok} onPress={() => { setError(null); setStep('phone'); }} />
      </RegisterFrame>
    );
  }

  if (step === 'phone') {
    return (
      <RegisterFrame step={2} total={3} title={t('tazkiya.web.phoneTitle')} onBack={() => setStep('details')}>
        {head}
        <Body muted>{t('tazkiya.web.phoneHint')}</Body>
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
              onChangeText={(v) => { setNumber(v); setError(null); }}
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholder="79 123 45 67"
              accessibilityLabel={t('register.phoneLabel')}
              onSubmitEditing={sendCode}
            />
          </View>
        </Field>
        {err}
        <PrimaryButton label={t('register.sendCode')} onPress={sendCode} loading={busy} disabled={!number.trim()} />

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
                  onPress={() => { setCountry(item); setPicker(false); }}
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

  if (step === 'code') {
    const wait = Math.max(0, 60 - Math.floor((now - sentAt) / 1000));
    return (
      <RegisterFrame step={3} total={3} title={t('tazkiya.web.codeTitle')} onBack={() => setStep('phone')}>
        {head}
        <Body muted>{t('tazkiya.web.codeHint', { phone: e164 ?? '' })}</Body>
        <Input
          value={code}
          onChangeText={(v) => { setCode(v.replace(/\D/g, '').slice(0, 6)); setError(null); }}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          placeholder="123456"
          accessibilityLabel={t('tazkiya.web.codeTitle')}
          style={{ writingDirection: 'ltr', letterSpacing: 6, fontSize: 22 }}
          onSubmitEditing={confirm}
        />
        {err}
        <PrimaryButton label={t('tazkiya.web.submit')} onPress={confirm} loading={busy} disabled={code.length !== 6 || !verification} />
        <LinkButton
          label={wait > 0 ? t('tazkiya.web.resendIn', { seconds: wait }) : t('tazkiya.web.resend')}
          disabled={wait > 0 || busy}
          onPress={sendCode}
        />
      </RegisterFrame>
    );
  }

  return (
    <RegisterFrame title={t('tazkiya.web.doneTitle')} onBack={null}>
      {head}
      <Body>{t('tazkiya.web.done', { name })}</Body>
      <Body muted>{t('tazkiya.web.doneHint')}</Body>
      <Body muted>{t('tazkiya.web.deleteHint')}</Body>
      <LinkButton label={t('legal.privacyTitle')} onPress={() => router.push('/legal/privacy')} />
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
