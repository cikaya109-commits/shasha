// Serverfunktion «push»: verschickt Benachrichtigungen über Expo an die Geräte einer Person.
// Wird nur von der Datenbank aufgerufen (Trigger über pg_net) – mit geheimem Passwort aus dem Vault.
// Ob benachrichtigt wird (offener Chat, Schalter, 1 pro Minute), entscheidet die Datenbank.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { badgeCount, buildNotification, deadTokens, EXPO_PUSH_URL, langOf, parseJob, pickKey } from './logic.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = pickKey(Deno.env.get('SUPABASE_SECRET_KEYS'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const secret = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: valid } = secret ? await admin.rpc('push_hook_valid', { p_secret: secret }) : { data: false };
  if (valid !== true) return json({ error: 'forbidden' }, 403);

  const job = parseJob(await req.json().catch(() => null));
  if (!job) return json({ error: 'bad_request' }, 400);

  const { data: devices, error } = await admin.from('push_tokens').select('token, language').eq('user_id', job.recipient);
  if (error) {
    console.error('push tokens', error.message);
    return json({ error: 'db_failed' }, 500);
  }
  if (!devices?.length) return json({ sent: 0 });

  // Rote Zahl auf dem App-Symbol (gleich wie im Tab «Matches»); bei Fehler ohne Zahl senden
  const { data: badgeData } = await admin.rpc('push_badge', { p_user: job.recipient });
  const badge = badgeCount(badgeData);

  const messages = devices.map((d) => {
    const n = buildNotification(job, langOf(d.language));
    return {
      to: d.token,
      title: n.title,
      body: n.body,
      data: { url: n.url },
      sound: 'default',
      priority: 'high',
      channelId: 'messages',
      threadId: job.match ?? job.kind,
      ...(badge === null ? {} : { badge }),
    };
  });

  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(10_000),
    });
    const out = await res.json().catch(() => null);
    const dead = deadTokens(devices.map((d) => d.token), out?.data);
    if (dead.length) await admin.from('push_tokens').delete().in('token', dead);
    if (!res.ok) console.error('expo push', res.status, JSON.stringify(out?.errors ?? null));
    return json({ sent: res.ok ? messages.length - dead.length : 0 });
  } catch (e) {
    console.error('expo push', e instanceof Error ? e.name : e);
    return json({ error: 'send_failed' }, 502);
  }
});
