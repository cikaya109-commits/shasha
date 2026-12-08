// Serverfunktion «tazkiya»: die Webseite für Bürgende (ohne Anmeldung, nur mit dem persönlichen Link).
//   info    – gilt der Link? Vorname der Person
//   send    – alle Angaben prüfen (ohne zu speichern), dann SMS-Code über Vonage Verify
//   confirm – Code prüfen, dann die Empfehlung speichern
// Telefonnummern werden nie gespeichert (nur ein geheimer Fingerabdruck in der Datenbank).
import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  allowedOrigins,
  checkOrigin,
  corsHeaders,
  dbError,
  type Job,
  type KnownError,
  parseJob,
  pickKey,
  redeemArgs,
  SMS_RATE_LIMITS,
  testCodeOk,
  VONAGE_VERIFY_URL,
  vonageCheckResult,
  vonageStartBody,
  vonageStartResult,
} from './logic.ts';

const origins = allowedOrigins(Deno.env.get('ALLOWED_ORIGINS'));
const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const vonageKey = Deno.env.get('VONAGE_API_KEY')?.trim() ?? '';
const vonageSecret = Deno.env.get('VONAGE_API_SECRET')?.trim() ?? '';
const vonageAuth = 'Basic ' + btoa(`${vonageKey}:${vonageSecret}`);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (error: KnownError, status = 400) => json({ error }, status);

/** Fehler aus einer Datenbank-Funktion: bekannte Regel → Hinweis für die Webseite, sonst 500 */
function fromDb(where: string, error: { message?: string } | null): Response | null {
  if (!error) return null;
  const known = dbError(error.message);
  if (known) return fail(known, 422);
  console.error(where, error.message);
  return json({ error: 'db_failed' }, 500);
}

async function info(token: string): Promise<Response> {
  const { data, error } = await admin.rpc('endorsement_invite_info', { p_token: token });
  if (error) return fromDb('info', error) as Response;
  const row = (data ?? [])[0] as { first_name: string | null; lang: string | null; state: string } | undefined;
  if (!row) return json({ state: 'invalid' });
  return json({ state: row.state, firstName: row.state === 'open' ? row.first_name : null, lang: row.lang });
}

async function send(job: Extract<Job, { action: 'send' }>): Promise<Response> {
  // 1. Alle Regeln prüfen, bevor eine SMS etwas kostet
  const dry = await admin.rpc('redeem_endorsement', redeemArgs(job, true));
  const bad = fromDb('dry run', dry.error);
  if (bad) return bad;

  // 2. Land erlaubt? Tagesgrenze erreicht? Testnummer (nur bei Testkonten)?
  const check = await admin.rpc('tazkiya_sms_check', { p_token: job.token, p_phone: job.phone });
  const badCheck = fromDb('sms check', check.error);
  if (badCheck) return badCheck;
  const isTest = check.data === 'test';

  // 3. Bremse pro einladender Person (nur wer einen gültigen Link hat, kommt bis hier)
  const { data: inv } = await admin.rpc('endorsement_invite_info', { p_token: job.token });
  const owner = (inv ?? [])[0]?.owner_id as string | undefined;
  if (!owner) return fail('invalid_invite', 422);
  for (const [limit, seconds] of SMS_RATE_LIMITS) {
    const { data: allowed, error } = await admin.rpc('rate_limit_hit', { p_user: owner, p_action: 'tazkiya_sms', p_limit: limit, p_window_seconds: seconds });
    if (error) return fromDb('rate limit', error) as Response;
    if (allowed !== true) return fail('rate_limited', 429);
  }

  // 4. Testnummer: keine SMS. Sonst Code über Vonage
  let requestId: string | null = null;
  if (!isTest) {
    if (!vonageKey || !vonageSecret) {
      console.error('vonage not configured');
      return fail('sms_failed', 503);
    }
    const start = async (lang: string | null) => {
      const res = await fetch(VONAGE_VERIFY_URL, {
        method: 'POST',
        headers: { Authorization: vonageAuth, 'Content-Type': 'application/json' },
        body: JSON.stringify(vonageStartBody(job.phone, lang)),
        signal: AbortSignal.timeout(15_000),
      });
      const body = await res.json().catch(() => null);
      if (res.status >= 400) console.error('vonage start', res.status, (body as { title?: string } | null)?.title ?? '');
      return vonageStartResult(res.status, body);
    };
    let result = await start(job.lang);
    // Sprache nicht unterstützt → ohne Sprachwahl nochmals
    if (!result.ok && result.error === 'invalid_phone') result = await start(null);
    if (!result.ok) return fail(result.error, result.error === 'rate_limited' ? 429 : 422);
    requestId = result.requestId;
  }

  const { data: verification, error } = await admin.rpc('tazkiya_save_verification', {
    p_token: job.token,
    p_phone: job.phone,
    p_request_id: requestId,
  });
  if (error) return fromDb('save verification', error) as Response;
  return json({ verification });
}

async function confirm(job: Extract<Job, { action: 'confirm' }>): Promise<Response> {
  const { data, error } = await admin.rpc('tazkiya_use_verification', {
    p_id: job.verification,
    p_token: job.token,
    p_phone: job.phone,
  });
  if (error) return fromDb('use verification', error) as Response;
  const v = (data ?? [])[0] as { request_id: string | null; is_test: boolean } | undefined;
  if (!v) return fail('verification_invalid', 422);

  if (v.is_test) {
    if (!testCodeOk(job.code)) return fail('wrong_code', 422);
  } else {
    const res = await fetch(`${VONAGE_VERIFY_URL}/${encodeURIComponent(v.request_id!)}`, {
      method: 'POST',
      headers: { Authorization: vonageAuth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: job.code }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await res.json().catch(() => null);
    const result = vonageCheckResult(res.status, body);
    if (result !== 'ok') {
      if (result === 'sms_failed') console.error('vonage check', res.status);
      return fail(result, 422);
    }
  }

  const { error: redeemError } = await admin.rpc('redeem_endorsement', redeemArgs(job, false));
  const bad = fromDb('redeem', redeemError);
  if (bad) return bad;
  await admin.rpc('tazkiya_finish_verification', { p_id: job.verification });
  return json({ ok: true });
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok');
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const job = parseJob(await req.json().catch(() => null));
  if (!job) return fail('bad_request');
  if (job.action === 'info') return await info(job.token);
  if (job.action === 'send') return await send(job);
  return await confirm(job);
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (checkOrigin(origin, origins) === 'forbidden') {
    return new Response(JSON.stringify({ error: 'forbidden_origin' }), { status: 403, headers: { 'Content-Type': 'application/json', Vary: 'Origin' } });
  }
  const cors = corsHeaders(origin, origins, 'POST, OPTIONS');
  let res: Response;
  try {
    res = await handle(req);
  } catch (e) {
    console.error(e);
    res = json({ error: 'unknown' }, 500);
  }
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
});
