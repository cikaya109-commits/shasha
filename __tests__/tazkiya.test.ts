import * as t from '../supabase/functions/tazkiya/logic';

const token = 'A'.repeat(43);
const details = {
  token,
  phone: '+41 79 123 45 67',
  firstName: 'Yusuf',
  lastName: 'Ahmadi',
  relation: 'imam_teacher',
  years: 5,
  text: 'Ich kenne sie seit Jahren als ehrliche Person.',
  notFamily: true,
};

describe('Tazkiya: Anfragen der Webseite', () => {
  it('info braucht nur einen gültigen Link', () => {
    expect(t.parseJob({ action: 'info', token })).toEqual({ action: 'info', token });
    expect(t.parseJob({ action: 'info', token: 'kurz' })).toBeNull();
    expect(t.parseJob({ action: 'info', token: token + '<script>' })).toBeNull();
    expect(t.parseJob(null)).toBeNull();
  });

  it('send: Nummer wird vereinheitlicht, Sprache gekürzt', () => {
    const j = t.parseJob({ action: 'send', lang: 'de-CH', ...details });
    expect(j).toMatchObject({ action: 'send', phone: '41791234567', lang: 'de', notFamily: true });
  });

  it('send: falsche Beziehung, Jahre oder Nummer werden abgewiesen', () => {
    expect(t.parseJob({ action: 'send', ...details, relation: 'mother' })).toBeNull();
    expect(t.parseJob({ action: 'send', ...details, years: 2.5 })).toBeNull();
    expect(t.parseJob({ action: 'send', ...details, phone: '123' })).toBeNull();
    expect(t.parseJob({ action: 'send', ...details, text: 'x'.repeat(1001) })).toBeNull();
  });

  it('«nicht Familie» muss ausdrücklich true sein', () => {
    expect(t.parseJob({ action: 'send', ...details, notFamily: 'yes' })).toMatchObject({ notFamily: false });
  });

  it('confirm braucht Bestätigungs-ID und Code', () => {
    const verification = '3f2c1a9e-1111-4222-8333-444455556666';
    expect(t.parseJob({ action: 'confirm', ...details, verification, code: ' 123456 ' })).toMatchObject({ code: '123456', verification });
    expect(t.parseJob({ action: 'confirm', ...details, verification: 'x', code: '123456' })).toBeNull();
    expect(t.parseJob({ action: 'confirm', ...details, verification, code: '12ab56' })).toBeNull();
  });

  it('Probelauf und Speichern rufen dieselbe Datenbank-Funktion', () => {
    const d = t.parseJob({ action: 'send', ...details }) as t.Details;
    expect(t.redeemArgs(d, true)).toMatchObject({ p_phone: '41791234567', p_relation: 'imam_teacher', p_dry_run: true });
    expect(t.redeemArgs(d, false).p_dry_run).toBe(false);
  });
});

describe('Tazkiya: Telefonnummern', () => {
  it.each([
    ['+41 79 123 45 67', '41791234567'],
    ['0041791234567', '41791234567'],
    ['079 123 45 67', null],
    ['+49 (151) 234-5678', '491512345678'],
    [42, null],
  ])('%s → %s', (input, out) => expect(t.normalizePhone(input)).toBe(out));
});

describe('Tazkiya: Vonage', () => {
  it('SMS in der Sprache der Webseite, Urdu auf Englisch', () => {
    expect(t.vonageStartBody('41791234567', 'de')).toMatchObject({ brand: 'shayra', locale: 'de-de', workflow: [{ channel: 'sms', to: '41791234567' }] });
    expect(t.vonageLocale('ur')).toBe('en-gb');
    expect(t.vonageStartBody('41791234567', null)).not.toHaveProperty('locale');
  });

  it('Antworten beim Verschicken', () => {
    expect(t.vonageStartResult(202, { request_id: 'abc' })).toEqual({ ok: true, requestId: 'abc' });
    expect(t.vonageStartResult(409, {})).toEqual({ ok: false, error: 'code_pending' });
    expect(t.vonageStartResult(429, {})).toEqual({ ok: false, error: 'rate_limited' });
    expect(t.vonageStartResult(422, {})).toEqual({ ok: false, error: 'invalid_phone' });
    expect(t.vonageStartResult(401, {})).toEqual({ ok: false, error: 'sms_failed' });
    expect(t.vonageStartResult(202, {})).toEqual({ ok: false, error: 'sms_failed' });
  });

  it('Antworten beim Prüfen', () => {
    expect(t.vonageCheckResult(200, { status: 'completed' })).toBe('ok');
    expect(t.vonageCheckResult(400, {})).toBe('wrong_code');
    expect(t.vonageCheckResult(404, {})).toBe('code_expired');
    expect(t.vonageCheckResult(410, {})).toBe('code_expired');
    expect(t.vonageCheckResult(429, {})).toBe('too_many_attempts');
    expect(t.vonageCheckResult(500, {})).toBe('sms_failed');
  });

  it('Testnummern nur mit dem festen Code', () => {
    expect(t.testCodeOk('123456')).toBe(true);
    expect(t.testCodeOk('654321')).toBe(false);
  });
});

describe('Tazkiya: Fehler aus der Datenbank', () => {
  it('nur bekannte Regeln gehen an die Webseite', () => {
    expect(t.dbError('own_phone')).toBe('own_phone');
    expect(t.dbError('duplicate key value violates unique constraint')).toBeNull();
    expect(t.dbError(undefined)).toBeNull();
  });
});

import * as app from '../src/lib/tazkiya';

describe('Tazkiya in der App', () => {
  const now = Date.parse('2026-12-09T12:00:00Z');
  const inv = (status: 'sent' | 'used' | 'revoked', expires: string) =>
    ({ id: status + expires, name: 'X', status, expires_at: expires, sent_at: expires }) as app.Invite;
  const end = { id: 'e', endorser_name: 'Yusuf A.', relation: 'study', years_known: 3, text: 't', is_visible: false, flagged: false, created_at: '' } as app.MyEndorsement;

  it('Status einer Einladung', () => {
    expect(app.inviteView(inv('sent', '2026-12-20T00:00:00Z'), now)).toBe('waiting');
    expect(app.inviteView(inv('sent', '2026-12-01T00:00:00Z'), now)).toBe('expired');
    expect(app.inviteView(inv('used', '2026-12-20T00:00:00Z'), now)).toBeNull();
    expect(app.inviteView(inv('revoked', '2026-12-20T00:00:00Z'), now)).toBeNull();
  });

  it('Plätze: offene Einladungen + Empfehlungen (auch ausgeblendete), abgelaufene zählen nicht', () => {
    expect(app.slotsUsed([inv('sent', '2026-12-20T00:00:00Z'), inv('sent', '2026-12-01T00:00:00Z')], [end], now)).toBe(2);
  });

  it('Link mit Teil nach #, Fehler werden erkannt', () => {
    expect(app.inviteLink('abc')).toMatch(/\/tazkiya#abc$/);
    expect(app.mapInviteError('too_many_invites')).toBe('too_many_invites');
    expect(app.mapInviteError('TypeError: Failed to fetch')).toBe('network');
    expect(app.mapInviteError('irgendwas')).toBe('unknown');
  });

  it('Link aus der Adresse: nur gültige Form', () => {
    const tok = 'b'.repeat(43);
    expect(app.tokenFrom(`#${tok}`, null)).toBe(tok);
    expect(app.tokenFrom('', tok)).toBe(tok);
    expect(app.tokenFrom('#<script>', null)).toBeNull();
  });
});

describe('Empfehlungen anderer (5b.4)', () => {
  const { cleanEndorsements } = require('@/lib/tazkiya');
  const ok = { id: 'a', endorser_name: 'Yusuf A.', relation: 'imam_teacher', years_known: 4, text: null, created_at: 'x' };
  it('behält gültige Zeilen, mit und ohne Text', () => {
    expect(cleanEndorsements([ok, { ...ok, id: 'b', text: 'Ein guter Mensch, sehr zuverlässig.' }])).toHaveLength(2);
  });
  it('verwirft kaputte Zeilen', () => {
    expect(cleanEndorsements([{ ...ok, relation: 'boss' }, { ...ok, years_known: '4' }, { ...ok, text: 5 }, null])).toEqual([]);
  });
  it('kein Array → leere Liste', () => {
    expect(cleanEndorsements(null)).toEqual([]);
    expect(cleanEndorsements({})).toEqual([]);
  });
});

describe('Sicherheit 5b: neue Fehler der Bürgen-Seite', () => {
  const { mapEndorserError, isDetailsError } = require('@/lib/tazkiya');
  it('Land nicht erlaubt und SMS-Pause werden erkannt (Nummer, nicht Angaben)', () => {
    expect(mapEndorserError('country_not_supported')).toBe('country_not_supported');
    expect(mapEndorserError('sms_paused')).toBe('sms_paused');
    expect(isDetailsError('country_not_supported')).toBe(false);
  });
});
