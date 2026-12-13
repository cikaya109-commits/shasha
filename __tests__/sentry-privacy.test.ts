jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  wrap: (c: unknown) => c,
  reactNavigationIntegration: () => ({ registerNavigationContainer: jest.fn() }),
}));

import { cleanBreadcrumb, cleanEvent, scrubText, stripQuery, tracesRate, SENTRY_DSN } from '@/lib/sentry';

describe('Sentry: keine Personendaten', () => {
  it('ersetzt Telefonnummern, E-Mails und Schlüssel', () => {
    expect(scrubText('Ruf +41 79 000 00 02 an')).toBe('Ruf [nummer] an');
    expect(scrubText('mail a.b@example.ch')).toBe('mail [email]');
    expect(scrubText('Bearer abc.def-123')).toBe('Bearer [token]');
    expect(scrubText('x eyJhbGc.eyJzdWI.sig_1 y')).toBe('x [token] y');
    expect(scrubText('Fehler 404 bei Seite 3')).toBe('Fehler 404 bei Seite 3');
  });

  it('entfernt Abfrage-Teil und Anker aus Adressen', () => {
    expect(stripQuery('https://x.supabase.co/rest/v1/profiles?id=eq.123')).toBe('https://x.supabase.co/rest/v1/profiles');
    expect(stripQuery('/chat/1#a')).toBe('/chat/1');
    expect(stripQuery('/plain')).toBe('/plain');
  });

  it('wirft Konsolen-Einträge weg und kürzt Netz-Adressen', () => {
    expect(cleanBreadcrumb({ category: 'console', message: 'Hallo Elif' })).toBeNull();
    const c = cleanBreadcrumb({ category: 'fetch', data: { url: 'https://a.b/c?phone=41790000002', method: 'GET' } });
    expect(c?.data).toEqual({ url: 'https://a.b/c', method: 'GET' });
  });

  it('entfernt Person, Kopfzeilen, Cookies und Inhalte aus Ereignissen', () => {
    const e = cleanEvent({
      message: 'kaputt für +41 79 000 00 09',
      user: { id: 'u1', ip_address: '1.2.3.4' },
      request: { url: 'https://x/y?token=1', headers: { Authorization: 'Bearer z' }, cookies: 'c', data: 'body' },
      exception: { values: [{ value: 'Fehler bei a@b.ch' }] },
      breadcrumbs: [{ category: 'console', message: 'x' }, { category: 'navigation', data: { to: '/chat/5?x=1' } }],
    });
    expect(e.user).toBeUndefined();
    expect(e.message).toBe('kaputt für [nummer]');
    expect(e.request).toEqual({ url: 'https://x/y' });
    expect(e.exception?.values?.[0].value).toBe('Fehler bei [email]');
    expect(e.breadcrumbs).toEqual([{ category: 'navigation', data: { to: '/chat/5' } }]);
  });

  it('misst im Betrieb nur 10 %', () => {
    expect(tracesRate(false)).toBe(0.1);
    expect(tracesRate(true)).toBe(1);
  });

  it('sendet in die EU (Frankfurt)', () => {
    expect(SENTRY_DSN).toContain('.ingest.de.sentry.io/');
  });
});
