import type { Gender } from '@/theme/tokens';

import { supabase } from './supabase';

/** Fehler, die der Nutzerin als verständlicher Text gezeigt werden. */
export type RegistrationError =
  | 'notConfigured'
  | 'invalidPhone'
  | 'tooManyRequests'
  | 'smsCountry'
  | 'codeInvalid'
  | 'under18'
  | 'phoneNotConfirmed'
  | 'consentsMissing'
  | 'alreadyRegistered'
  | 'phoneBlocked'
  | 'network'
  | 'unknown';

/** Übersetzt technische Fehlermeldungen in eine unserer Kategorien. */
export function mapError(error: unknown): RegistrationError {
  const msg = String((error as { message?: string })?.message ?? error ?? '').toLowerCase();
  const code = String((error as { code?: string })?.code ?? '').toLowerCase();
  if (msg.includes('under_18')) return 'under18';
  if (msg.includes('phone_not_confirmed')) return 'phoneNotConfirmed';
  if (msg.includes('consents_missing')) return 'consentsMissing';
  if (msg.includes('already_registered')) return 'alreadyRegistered';
  if (msg.includes('phone_blocked')) return 'phoneBlocked';
  if (code === 'otp_expired' || msg.includes('expired or is invalid') || msg.includes('invalid otp')) return 'codeInvalid';
  if (code === 'over_sms_send_rate_limit' || code === 'over_request_rate_limit' || msg.includes('rate limit') || msg.includes('for security purposes'))
    return 'tooManyRequests';
  if (msg.includes('sms_country_not_supported')) return 'smsCountry';
  if (msg.includes('invalid phone') || code === 'validation_failed' || msg.includes('unable to get sms provider') || msg.includes('sms'))
    return 'invalidPhone';
  if (msg.includes('network') || msg.includes('fetch')) return 'network';
  return 'unknown';
}

type Result = { ok: true } | { ok: false; error: RegistrationError };

export async function sendCode(phoneE164: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'notConfigured' };
  const { error } = await supabase.auth.signInWithOtp({ phone: phoneE164 });
  return error ? { ok: false, error: mapError(error) } : { ok: true };
}

export async function verifyCode(phoneE164: string, code: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'notConfigured' };
  const { error } = await supabase.auth.verifyOtp({ phone: phoneE164, token: code, type: 'sms' });
  return error ? { ok: false, error: mapError(error) } : { ok: true };
}

export async function completeRegistration(gender: Gender, birthdateIso: string, lang: string): Promise<Result> {
  if (!supabase) return { ok: false, error: 'notConfigured' };
  const { error } = await supabase.rpc('complete_registration', {
    p_gender: gender,
    p_birthdate: birthdateIso,
    p_consents: ['terms', 'privacy', 'faith_data'],
    p_lang: lang,
  });
  return error ? { ok: false, error: mapError(error) } : { ok: true };
}
