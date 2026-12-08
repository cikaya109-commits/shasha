import * as links from '../supabase/functions/photo-links/logic';
import * as photos from '../supabase/functions/photos/logic';
import * as voice from '../supabase/functions/voice/logic';
import * as tazkiya from '../supabase/functions/tazkiya/logic';

describe.each([
  ['photo-links', links],
  ['photos', photos],
  ['voice', voice],
  ['tazkiya', tazkiya],
])('Herkunft (CORS) in «%s»', (_name, m) => {
  const allowed = m.allowedOrigins(undefined);
  it('Handy-App (ohne Origin) ist erlaubt', () => {
    expect(m.checkOrigin(null, allowed)).toBe('ok');
    expect(m.corsHeaders(null, allowed, 'POST')['Access-Control-Allow-Origin']).toBeUndefined();
  });
  it('eigene Vorschau ist erlaubt und bekommt genau ihre Adresse zurück', () => {
    expect(m.checkOrigin('http://localhost:4173', allowed)).toBe('ok');
    expect(m.corsHeaders('http://localhost:4173', allowed, 'POST')['Access-Control-Allow-Origin']).toBe('http://localhost:4173');
  });
  it('fremde Webseiten werden abgewiesen, nie «*»', () => {
    expect(m.checkOrigin('https://boese.example', allowed)).toBe('forbidden');
    expect(m.checkOrigin('http://localhost:4173.boese.example', allowed)).toBe('forbidden');
    expect(m.checkOrigin('null', allowed)).toBe('forbidden');
    expect(m.corsHeaders('https://boese.example', allowed, 'POST')['Access-Control-Allow-Origin']).toBeUndefined();
    expect(JSON.stringify(m.corsHeaders('http://localhost:4173', allowed, 'POST'))).not.toContain('"*"');
  });
  it('Liste aus den Server-Einstellungen; Ungültiges wird ignoriert', () => {
    expect(m.allowedOrigins('https://shayra.app, https://www.shayra.app')).toEqual(['https://shayra.app', 'https://www.shayra.app']);
    expect(m.allowedOrigins('*, javascript:alert(1)')).toEqual(m.DEFAULT_ALLOWED_ORIGINS);
  });
});

describe('Foto-Links: Grenzen', () => {
  it('60 pro Minute und 2000 pro Tag', () => {
    expect(links.LINK_RATE_LIMITS).toEqual([
      [60, 60],
      [2000, 86400],
    ]);
  });
});
