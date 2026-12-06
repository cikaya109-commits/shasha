import { contactKind } from '../src/lib/contact';

// Dieselben Fälle wie supabase/tests/070_kontakt_filter.sql (plus weitere)
describe('Kontaktangaben in Profiltexten', () => {
  test.each([
    ['Ruf mich an: 079 123 45 67', 'phone'],
    ['+41 79 123 45 67', 'phone'],
    ['0049-170-1234567', 'phone'],
    ['٠٧٩١٢٣٤٥٦٧', 'phone'],
    ['۰۳۰۰۱۲۳۴۵۶۷', 'phone'],
    ['(079) 123.45.67', 'phone'],
    ['amina@mail.ch', 'email'],
    ['amina (at) gmail (dot) com', 'email'],
    ['AMINA＠MAIL．CH', 'email'],
    ['www.meinprofil.ch', 'link'],
    ['https://x.y/abc', 'link'],
    ['schreib mir auf instagram.com', 'link'],
    ['Insta: @amina_92', 'link'],
    ['wa.me/41791234567', 'link'],
    ['t.me/amina', 'link'],
  ])('%s → %s', (text, kind) => {
    expect(contactKind(text)).toBe(kind);
  });

  test.each([
    'Ich bin 30 Jahre alt, 1.80 m gross und habe 2 Kinder.',
    'Studium 2010-2015 in Zürich',
    'Geboren am 12.03.1990',
    'Familie, Glaube und Humor, z.B. Wandern usw.',
    'Ingenieur bei der SBB',
    'أحب العائلة والسفر',
    'Ich arbeite als Ingenieur.Es macht mir Freude.',
    '',
  ])('erlaubt: %s', (text) => {
    expect(contactKind(text)).toBeNull();
  });

  test('leer oder null ist erlaubt', () => {
    expect(contactKind(null)).toBeNull();
    expect(contactKind(undefined)).toBeNull();
  });
});
