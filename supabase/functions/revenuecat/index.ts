// Serverfunktion «revenuecat»: nimmt Abo-Meldungen von RevenueCat entgegen.
// Schutz: geheimes Passwort im Authorization-Header (RevenueCat → Webhook → «Authorization header value»).
// Der Inhalt der Meldung wird NICHT geglaubt: Für jede betroffene Person wird der echte Stand
// bei RevenueCat abgefragt und dann über apply_subscription / clear_subscription gespeichert.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { pickKey, planFrom, RC_API, sameSecret, userIdsOf } from './logic.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const hookSecret = Deno.env.get('REVENUECAT_WEBHOOK_AUTH');
const rcKey = Deno.env.get('REVENUECAT_SECRET_KEY');

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function refresh(userId: string): Promise<'gold' | 'none' | 'unknown_user' | 'error'> {
  const res = await fetch(RC_API + encodeURIComponent(userId), {
    headers: { Authorization: `Bearer ${rcKey}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    console.error('revenuecat api', res.status);
    return 'error';
  }
  const plan = planFrom(await res.json().catch(() => null));
  if (!plan) {
    const { error } = await admin.rpc('clear_subscription', { p_user: userId });
    if (error) console.error('clear', error.message);
    return error ? 'error' : 'none';
  }
  const { data, error } = await admin.rpc('apply_subscription', {
    p_user: userId,
    p_product: plan.product,
    p_store: plan.store,
    p_status: plan.status,
    p_expires_at: plan.expiresAt,
    p_will_renew: plan.willRenew,
    p_sandbox: plan.sandbox,
  });
  if (error) {
    if (error.message.includes('unknown_user')) return 'unknown_user';
    console.error('apply', error.message);
    return 'error';
  }
  return data ? 'gold' : 'none';
}

// App nach Kauf/«Wiederherstellen»: angemeldete Person lässt ihren eigenen Stand nachschauen
async function sync(authHeader: string | null): Promise<Response> {
  const jwt = authHeader?.replace(/^Bearer\s+/i, '') ?? '';
  const { data } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
  const user = data.user;
  if (!user) return json({ error: 'forbidden' }, 403);
  if (!rcKey) return json({ error: 'not_configured' }, 503);
  const { data: allowed } = await admin.rpc('rate_limit_hit', { p_user: user.id, p_action: 'gold_sync', p_limit: 20, p_window_seconds: 3600 });
  if (allowed !== true) return json({ error: 'rate_limited' }, 429);
  const r = await refresh(user.id);
  if (r === 'error') return json({ error: 'retry' }, 502);
  return json({ ok: true, gold: r === 'gold' });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const auth = req.headers.get('Authorization');
  const body = await req.json().catch(() => null);
  const isHook = sameSecret(auth, hookSecret);
  const isSync = !isHook && (body as { action?: unknown } | null)?.action === 'sync';
  if (!isHook && !isSync) return json({ error: 'forbidden' }, 403);
  if (isSync) return sync(auth);
  if (!rcKey) {
    console.error('REVENUECAT_SECRET_KEY fehlt');
    return json({ error: 'not_configured' }, 503);
  }
  const ids = userIdsOf(body);
  if (ids.length === 0) return json({ ok: true, users: 0 }); // z. B. Testmeldung aus dem Dashboard
  const results: string[] = [];
  for (const id of ids) results.push(await refresh(id));
  // Fehler → 500, damit RevenueCat die Meldung später nochmals schickt
  if (results.includes('error')) return json({ error: 'retry' }, 500);
  return json({ ok: true, users: ids.length });
});
