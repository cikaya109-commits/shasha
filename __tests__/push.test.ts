import { PUSH_CHANNEL, pushLanguage, safePushUrl, shouldOfferPush } from '../src/lib/push';
import { badgeCount, buildNotification, deadTokens, langOf, parseJob, TEXTS, type PushJob } from '../supabase/functions/push/logic';
import de from '../src/i18n/locales/de.json';
import en from '../src/i18n/locales/en.json';
import fr from '../src/i18n/locales/fr.json';
import tr from '../src/i18n/locales/tr.json';
import ar from '../src/i18n/locales/ar.json';
import ur from '../src/i18n/locales/ur.json';
import id from '../src/i18n/locales/id.json';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-constants', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }));
jest.mock('../src/lib/supabase', () => ({ supabase: null }));
jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (k: string) => k } }));

const M = '2357aa93-2442-4eb4-9834-51853450882a';
const R = 'ba3b21f6-14d2-43b9-9248-1027e82d3be7';
const job = (o: Partial<PushJob> = {}): PushJob => ({ recipient: R, match: M, kind: 'message', name: null, text: null, ...o });

describe('Push: Auftrag vom Server prüfen', () => {
  it('gültiger Auftrag', () => {
    expect(parseJob({ recipient: R, match: M, kind: 'voice', name: ' Omar ', text: null })).toEqual(job({ kind: 'voice', name: 'Omar' }));
  });
  it('Unerwartetes wird nicht verschickt', () => {
    expect(parseJob(null)).toBeNull();
    expect(parseJob({ recipient: 'x', match: M, kind: 'message' })).toBeNull();
    expect(parseJob({ recipient: R, match: M, kind: 'spam' })).toBeNull();
  });
  it('Name und Text werden gekürzt, leere als null', () => {
    const j = parseJob({ recipient: R, match: M, kind: 'message', name: 'a'.repeat(60), text: '   ' })!;
    expect(j.name).toHaveLength(40);
    expect(j.text).toBeNull();
  });
});

describe('Push: Text der Benachrichtigung', () => {
  it('Standard ohne Vorschau: kein Name, kein Text', () => {
    expect(buildNotification(job({ kind: 'message' }), 'de')).toEqual({ title: 'shayra.', body: 'Neue Nachricht auf shayra', url: `/chat/${M}` });
    expect(buildNotification(job({ kind: 'voice' }), 'de').body).toBe('Neue Nachricht auf shayra');
    expect(buildNotification(job({ kind: 'match' }), 'de')).toEqual({ title: 'shayra.', body: 'Neues gegenseitiges Interesse auf shayra', url: `/match/${M}` });
  });
  it('mit Vorschau: Name und Text', () => {
    expect(buildNotification(job({ name: 'Omar', text: 'Salam!' }), 'de')).toMatchObject({ title: 'Omar', body: 'Salam!' });
    expect(buildNotification(job({ name: 'Omar', kind: 'voice' }), 'de').body).toBe('Sprachnachricht');
    expect(buildNotification(job({ name: 'Omar', text: null }), 'de').body).toBe('Neue Nachricht');
    expect(buildNotification(job({ name: 'Amina', kind: 'match' }), 'tr').body).toBe('Amina ile karşılıklı ilgi');
  });
  it('Sprache des Geräts, unbekannt → Englisch', () => {
    expect(buildNotification(job(), langOf('ar')).body).toBe('رسالة جديدة على shayra');
    expect(langOf('xx')).toBe('en');
    expect(langOf(undefined)).toBe('en');
  });
  it('alle 7 Sprachen haben alle Texte', () => {
    for (const t of Object.values(TEXTS)) {
      for (const v of Object.values(t)) if (typeof v === 'string') expect(v.length).toBeGreaterThan(3);
      expect(t.matchWith).toContain('{name}');
    }
  });
  it('abgemeldete Geräte erkennen', () => {
    expect(deadTokens(['a', 'b', 'c'], [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }, { status: 'error', details: { error: 'MessageRateExceeded' } }])).toEqual(['b']);
    expect(deadTokens(['a'], undefined)).toEqual([]);
  });
});

describe('Push in der App', () => {
  it('nur Chat- und Match-Ziele öffnen', () => {
    expect(safePushUrl(`/chat/${M}`)).toBe(`/chat/${M}`);
    expect(safePushUrl(`/match/${M}`)).toBe(`/match/${M}`);
    expect(safePushUrl(`/story/${M}`)).toBe(`/story/${M}`);
    expect(safePushUrl('https://boese.example')).toBeNull();
    expect(safePushUrl(`/chat/${M}/../../profile`)).toBeNull();
    expect(safePushUrl(42)).toBeNull();
  });
  it('Gerätesprache', () => {
    expect(pushLanguage('ur')).toBe('ur');
    expect(pushLanguage('de-CH')).toBe('de');
    expect(pushLanguage('es')).toBe('en');
    expect(pushLanguage(undefined)).toBe('en');
  });
  it('eigener Hinweis nur einmal, nur wenn das Handy noch nicht gefragt hat', () => {
    const base = { supported: true, complete: true, permission: 'undetermined', asked: false };
    expect(shouldOfferPush(base)).toBe(true);
    expect(shouldOfferPush({ ...base, asked: true })).toBe(false);
    expect(shouldOfferPush({ ...base, permission: 'denied' })).toBe(false);
    expect(shouldOfferPush({ ...base, permission: 'granted' })).toBe(false);
    expect(shouldOfferPush({ ...base, supported: false })).toBe(false);
    expect(shouldOfferPush({ ...base, complete: false })).toBe(false);
  });
  it('Texte in allen 7 Sprachen', () => {
    const keys = Object.keys(de.push).sort();
    for (const l of [en, fr, tr, ar, ur, id]) expect(Object.keys(l.push).sort()).toEqual(keys);
  });
});

describe('Push: Fokus-Regel (5b.5)', () => {
  const job = (kind: string, name: string | null = null): PushJob =>
    parseJob({ recipient: '11111111-1111-1111-1111-111111111111', match: '22222222-2222-2222-2222-222222222222', kind, name, text: 'geheim' }) as PushJob;
  it('neue Arten werden angenommen, unbekannte nicht', () => {
    for (const k of ['open', 'reminder', 'ended', 'silence']) expect(job(k)?.kind).toBe(k);
    expect(job('boese')).toBeNull();
  });
  it('ohne Vorschau: kein Name, Titel shayra, Ziel ist der Chat', () => {
    const n = buildNotification(job('ended'), 'de');
    expect(n).toEqual({ title: 'shayra.', body: 'Ein Gespräch wurde freundlich beendet', url: '/chat/22222222-2222-2222-2222-222222222222' });
  });
  it('mit Vorschau: Name, aber nie ein Nachrichtentext', () => {
    const n = buildNotification(job('reminder', 'Omar'), 'de');
    expect(n.body).toBe('Dein Gespräch mit Omar endet bald, wenn niemand schreibt');
    expect(n.body).not.toContain('geheim');
  });
  it('alle Sprachen haben alle Fokus-Texte mit {name}', () => {
    for (const t of Object.values(TEXTS)) {
      for (const [plain, withName] of Object.values(t.focus)) {
        expect(plain.length).toBeGreaterThan(5);
        expect(withName).toContain('{name}');
      }
    }
  });
});

describe('Zahl auf dem App-Symbol', () => {
  test('gültige Zahlen', () => {
    expect(badgeCount(3)).toBe(3);
    expect(badgeCount('7')).toBe(7);
    expect(badgeCount(0)).toBe(0);
    expect(badgeCount(5000)).toBe(999);
    expect(badgeCount(-2)).toBe(0);
  });
  test('unbrauchbar → Zahl nicht ändern', () => {
    expect(badgeCount(null)).toBeNull();
    expect(badgeCount('abc')).toBeNull();
    expect(badgeCount(undefined)).toBeNull();
  });
});

describe('Android-Kanal', () => {
  it('App und Serverfunktion benutzen denselben Kanal', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../supabase/functions/push/index.ts'), 'utf8');
    expect(src).toContain(`channelId: '${PUSH_CHANNEL}'`);
  });
});

describe('Push: tägliche Erinnerung', () => {
  it('nur ohne Gespräch, nie mit Name oder Text', () => {
    expect(parseJob({ recipient: R, match: null, kind: 'daily', name: 'Omar', text: 'Hallo' })).toEqual({ recipient: R, match: null, kind: 'daily', name: null, text: null });
    expect(parseJob({ recipient: R, kind: 'daily' })).toEqual({ recipient: R, match: null, kind: 'daily', name: null, text: null });
    expect(parseJob({ recipient: R, match: M, kind: 'daily' })).toBeNull();
    expect(parseJob({ recipient: R, match: null, kind: 'message' })).toBeNull();
  });
  it('öffnet Entdecken, Text in allen Sprachen ohne Namen', () => {
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const) {
      const n = buildNotification({ recipient: R, match: null, kind: 'daily', name: null, text: null }, l);
      expect(n).toEqual({ title: 'shayra.', body: TEXTS[l].daily, url: '/discover' });
      expect(TEXTS[l].daily.length).toBeGreaterThan(5);
    }
  });
  it('App öffnet /discover, sonst nichts Neues', () => {
    expect(safePushUrl('/discover')).toBe('/discover');
    expect(safePushUrl('/discover/x')).toBeNull();
    expect(safePushUrl('/gold')).toBeNull();
  });
  it('Schalter-Texte in allen Sprachen', () => {
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id']) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const loc = require(`../src/i18n/locales/${l}.json`);
      expect(loc.push.dailyTitle).toBeTruthy();
      expect(loc.push.dailyHint).toBeTruthy();
    }
  });
});

describe('Push: Interesse mit Nachricht', () => {
  it('nur ohne Gespräch, nie mit Name oder Text', () => {
    expect(parseJob({ recipient: R, match: null, kind: 'note', name: 'Omar', text: 'Hallo' })).toEqual({ recipient: R, match: null, kind: 'note', name: null, text: null });
    expect(parseJob({ recipient: R, match: M, kind: 'note' })).toBeNull();
  });
  it('öffnet «Wer hat Interesse gezeigt», Text in allen Sprachen ohne Namen', () => {
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const) {
      const n = buildNotification({ recipient: R, match: null, kind: 'note', name: null, text: null }, l);
      expect(n).toEqual({ title: 'shayra.', body: TEXTS[l].note, url: '/admirers' });
      expect(TEXTS[l].note.length).toBeGreaterThan(5);
    }
    expect(safePushUrl('/admirers')).toBe('/admirers');
    expect(safePushUrl('/admirers/x')).toBeNull();
  });
});

describe('Push: Gespräch wieder aufnehmen', () => {
  it('öffnet den Chat, Name nur mit Vorschau', () => {
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const) {
      expect(buildNotification({ recipient: R, match: M, kind: 'resume', name: null, text: null }, l)).toEqual({ title: 'shayra.', body: TEXTS[l].focus.resume[0], url: `/chat/${M}` });
      expect(buildNotification({ recipient: R, match: M, kind: 'resume', name: 'Omar', text: null }, l).body).toContain('Omar');
    }
    expect(parseJob({ recipient: R, match: null, kind: 'resume' })).toBeNull();
  });
});

describe('Push: Eid-Gruss', () => {
  it('ohne Gespräch, Name, Text; öffnet Entdecken; 7 Sprachen', () => {
    expect(parseJob({ recipient: R, match: null, kind: 'eid', name: 'Omar', text: 'x' })).toEqual({ recipient: R, match: null, kind: 'eid', name: null, text: null });
    expect(parseJob({ recipient: R, match: M, kind: 'eid' })).toBeNull();
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const) {
      expect(buildNotification({ recipient: R, match: null, kind: 'eid', name: null, text: null }, l)).toEqual({ title: 'shayra.', body: TEXTS[l].eid, url: '/discover' });
    }
  });
});

describe('Push: Erfolgsgeschichte', () => {
  it('öffnet die Geschichte, Name nur mit Vorschau', () => {
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const) {
      expect(buildNotification({ recipient: R, match: M, kind: 'story', name: null, text: null }, l)).toEqual({ title: 'shayra.', body: TEXTS[l].focus.story[0], url: `/story/${M}` });
      expect(buildNotification({ recipient: R, match: M, kind: 'story', name: 'Elif', text: null }, l).body).toContain('Elif');
    }
    expect(parseJob({ recipient: R, match: null, kind: 'story' })).toBeNull();
    expect(safePushUrl(`/story/${M}`)).toBe(`/story/${M}`);
  });
});

describe('Push: Zurückholen', () => {
  it('ohne Namen und Gespräch, öffnet Entdecken', () => {
    for (const l of ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const) {
      expect(buildNotification({ recipient: R, match: null, kind: 'comeback', name: null, text: null }, l)).toEqual({ title: 'shayra.', body: TEXTS[l].comeback, url: '/discover' });
    }
    expect(parseJob({ recipient: R, match: M, kind: 'comeback' })).toBeNull();
    expect(parseJob({ recipient: R, match: null, kind: 'comeback', name: 'Omar' })?.name).toBeNull();
  });
});
