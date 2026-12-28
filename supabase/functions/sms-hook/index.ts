// Serverfunktion «sms-hook»: Supabase Auth ruft sie auf, statt selbst eine SMS zu schicken («Send SMS Hook»).
// Ablauf: Unterschrift von Supabase prüfen → Regeln in der Datenbank (Land, Sperre, Grenzen) → SMS über Vonage.
// Den Code erzeugt Supabase; er wird hier nur weitergegeben und nirgends gespeichert oder geloggt.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Webhook } from 'npm:standardwebhooks@1.0.0';
import { parsePhoneNumberFromString } from 'npm:libphonenumber-js@1.13.19/max';

import { asCheck, hookError, pickKey, smsAllowedFor, VONAGE_SMS_URL, vonageSent, vonageSmsBody } from './logic.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const hookSecret = (Deno.env.get('SEND_SMS_HOOK_SECRET') ?? '').replace('v1,whsec_', '');
const vonageKey = Deno.env.get('VONAGE_API_KEY')?.trim() ?? '';
const vonageSecret = Deno.env.get('VONAGE_API_SECRET')?.trim() ?? '';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
// Supabase Auth liest den Fehler aus der Antwort; mit Status 200 kommt die Nachricht unverändert in der App an
const fail = (e: { status: number; message: string }) => json({ error: { http_code: e.status, message: e.message } }, 200);

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !hookSecret) return json({ error: { http_code: 400, message: 'bad request' } }, 400);
  const raw = await req.text();
  let payload: { user?: { phone?: string }; sms?: { otp?: string } };
  try {
    payload = new Webhook(hookSecret).verify(raw, Object.fromEntries(req.headers)) as typeof payload;
  } catch {
    return json({ error: { http_code: 401, message: 'invalid signature' } }, 401);
  }
  const phone = String(payload.user?.phone ?? '');
  const code = String(payload.sms?.otp ?? '');
  if (!phone || !/^\d{4,10}$/.test(code)) return fail(hookError('invalid'));

  // Festnetz- und Fantasienummern: keine SMS, kein Zählen; die App zeigt «Nummer ungültig»
  const parsed = parsePhoneNumberFromString('+' + phone.replace(/\D/g, '').replace(/^00/, ''));
  if (!smsAllowedFor(parsed ? { valid: parsed.isValid(), type: parsed.getType() } : null)) return fail(hookError('invalid'));

  const { data, error } = await admin.rpc('sms_login_check', { p_phone: phone });
  if (error) {
    console.error('check', error.message);
    return fail(hookError('send_failed'));
  }
  const check = asCheck(data);
  if (check !== 'ok') return fail(hookError(check));

  try {
    const res = await fetch(VONAGE_SMS_URL, { method: 'POST', body: vonageSmsBody(vonageKey, vonageSecret, phone, code) });
    const body = await res.json().catch(() => null);
    if (res.ok && vonageSent(body)) return json({});
    const st = (body as { messages?: { status?: string; 'error-text'?: string }[] } | null)?.messages?.[0];
    console.error('vonage', res.status, st?.status, st?.['error-text']);
  } catch (e) {
    console.error('vonage', String(e));
  }
  await admin.rpc('sms_login_undo', { p_phone: phone });
  return fail(hookError('send_failed'));
});
