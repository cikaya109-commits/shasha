import { cleanText, contactKind, stripInvisible } from '../src/lib/contact';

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

describe('Erweiterung 4.7 (gleich wie supabase/tests/090_sicherheit_chat.sql)', () => {
  test.each([
    ['079​123​45​67', 'phone'],
    ['079 123 45 67', 'phone'],
    ['0⁠7⁠9⁠ 123 45 67', 'phone'],
    ['amina‍@gmail.com', 'email'],
    ['www‌.example.com', 'link'],
    ['amina at gmail dot com', 'email'],
    ['amina punkt meier at bluewin punkt ch', 'email'],
    ['schreib mir auf gmail: amina.meier', 'email'],
    ['insta: amina', 'link'],
    ['snap amina92', 'link'],
    ['amina_92 auf Instagram', 'link'],
    ['telegram @ amina92', 'link'],
    ['null sieben neun eins zwei drei vier fünf sechs sieben', 'phone'],
    ['zero seven nine one two three four five', 'phone'],
    ['sıfır yedi dokuz bir iki üç dört beş', 'phone'],
    ['O79 l23 45 67', 'phone'],
  ])('erkennt %s', (text, kind) => {
    expect(contactKind(text)).toBe(kind);
  });

  test.each([
    'Ich arbeite von 2010-2015 in Zürich und bin 1990 geboren, 2015 in Bern',
    'Mein Outlook aufs Leben ist positiv',
    'Ich nutze kein Instagram und kein Snapchat',
    'Instagram ist mir nicht wichtig',
    'Ich habe ein Kind und zwei Geschwister, drei Neffen',
    'Signal: ich antworte meistens abends',
    'Wir treffen uns am 12.03.2025 um 14 Uhr',
    'Ich war 2 Jahre in Tunis',
    'Bir iki gün sonra görüşürüz',
    'Ich lebe mit 2 Katzen, 1 Hund und oft 3 Gästen',
    'Ich bin oil-frei und liebe Olivenöl 100%',
    'میں‌آپ سے ملنا چاہتا ہوں',
    '👨‍👩‍👧 Familie ist mir wichtig ❤️',
  ])('lässt zu: %s', (text) => {
    expect(contactKind(text)).toBeNull();
  });

  test('cleanText entfernt Tricks, lässt Emojis und Urdu ganz', () => {
    expect(cleanText('Salam​ ‮amina')).toBe('Salam amina');
    expect(cleanText('👨‍👩‍👧')).toBe('👨‍👩‍👧');
    expect(stripInvisible('‌️ ').trim()).toBe('');
  });
});
