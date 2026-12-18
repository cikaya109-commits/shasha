import { createHmac } from 'node:crypto';
import { webcrypto } from 'node:crypto';

import { callBody, parseRequest, signJwt, TOKEN_SECONDS, userTokenPayload, VIDEO_RESOLUTION } from '../supabase/functions/call-token/logic';

if (!globalThis.crypto?.subtle) (globalThis as unknown as { crypto: unknown }).crypto = webcrypto;

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const row = { call_id: A, kind: 'video' as const, caller_id: A, callee_id: B, status: 'ringing' as const, max_seconds: 1800, caller_name: 'Yusuf', callee_name: 'Elif' };

describe('call-token: Regeln', () => {
  it('nimmt nur «connect» oder «call» mit gültiger ID an', () => {
    expect(parseRequest({ mode: 'connect' })).toEqual({ ok: true, mode: 'connect' });
    expect(parseRequest({ mode: 'call', call_id: A.toUpperCase() })).toEqual({ ok: true, mode: 'call', callId: A });
    expect(parseRequest({ mode: 'call', call_id: 'x' }).ok).toBe(false);
    expect(parseRequest({ mode: 'admin' }).ok).toBe(false);
    expect(parseRequest(null).ok).toBe(false);
  });

  it('Anruf bei Stream: genau zwei Mitglieder, Höchstdauer, keine Aufnahme, Video in HD', () => {
    const b = callBody(row, true);
    expect(b.ring).toBe(true);
    expect(b.video).toBe(true);
    expect(b.data.members).toEqual([{ user_id: A }, { user_id: B }]);
    expect(b.data.settings_override.limits).toEqual({ max_duration_seconds: 1800, max_participants: 2 });
    expect(b.data.settings_override.recording.mode).toBe('disabled');
    expect(b.data.settings_override.transcription.mode).toBe('disabled');
    expect(b.data.settings_override.video.target_resolution).toEqual(VIDEO_RESOLUTION);
    expect(VIDEO_RESOLUTION.height).toBeLessThanOrEqual(720);
  });

  it('Audioanruf: Video aus', () => {
    const b = callBody({ ...row, kind: 'audio' }, true);
    expect(b.video).toBe(false);
    expect(b.data.settings_override.video.enabled).toBe(false);
    expect(b.data.settings_override.video.camera_default_on).toBe(false);
  });

  it('Schlüssel läuft nach 2 Stunden ab', () => {
    const p = userTokenPayload(A, 1000);
    expect(p.user_id).toBe(A);
    expect(p.exp - 1000).toBe(TOKEN_SECONDS);
  });

  it('Signatur ist echtes HS256', async () => {
    const jwt = await signJwt({ user_id: A }, 'geheim');
    const [h, p, s] = jwt.split('.');
    const expected = createHmac('sha256', 'geheim').update(`${h}.${p}`).digest('base64url');
    expect(s).toBe(expected);
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'HS256', typ: 'JWT' });
  });
});
