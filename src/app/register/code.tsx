import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { RegisterFrame } from '@/components/RegisterFrame';
import { Body, ErrorText, Field, Input, LinkButton, PrimaryButton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { sendCode, verifyCode, type RegistrationError } from '@/lib/registration';
import { supabase } from '@/lib/supabase';

const RESEND_AFTER = 60;

export default function CodeStep() {
  const { t } = useTranslation();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { refreshProfile } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RegistrationError | null>(null);
  const [wait, setWait] = useState(RESEND_AFTER);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function submit(value = code) {
    if (value.length !== 6 || !phone) return;
    setBusy(true);
    setError(null);
    const res = await verifyCode(phone, value);
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      return;
    }
    // Schon registriert (z. B. neues Handy)? Dann direkt in die App.
    const uid = (await supabase?.auth.getUser())?.data.user?.id;
    const { data } = uid ? await supabase!.from('profiles').select('id').eq('id', uid).maybeSingle() : { data: null };
    await refreshProfile();
    setBusy(false);
    router.replace(data ? '/discover' : '/register/details');
  }

  async function resend() {
    if (!phone) return;
    setError(null);
    const res = await sendCode(phone);
    if (!res.ok) setError(res.error);
    setWait(RESEND_AFTER);
  }

  return (
    <RegisterFrame step={2} title={t('register.codeTitle')}>
      <Body muted>{t('register.codeHint', { phone })}</Body>
      <Field label={t('register.codeLabel')}>
        <Input
          value={code}
          onChangeText={(v) => {
            const digits = v.replace(/\D/g, '').slice(0, 6);
            setCode(digits);
            setError(null);
            if (digits.length === 6) submit(digits);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={6}
          placeholder="123456"
          accessibilityLabel={t('register.codeLabel')}
          style={{ letterSpacing: 8, fontSize: 22, textAlign: 'center', writingDirection: 'ltr' }}
          autoFocus
        />
      </Field>
      <ErrorText>{error ? t(`register.errors.${error}`) : null}</ErrorText>
      <PrimaryButton label={t('register.confirm')} onPress={() => submit()} loading={busy} disabled={code.length !== 6} />
      <LinkButton
        label={wait > 0 ? t('register.resendIn', { seconds: wait }) : t('register.resend')}
        onPress={resend}
        disabled={wait > 0}
      />
      <LinkButton label={t('register.changeNumber')} onPress={() => router.back()} />
    </RegisterFrame>
  );
}
