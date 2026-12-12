import { hasArabicScript, scriptFor, scriptStyle, SCRIPT_FONTS } from '@/lib/scriptFonts';
import { fonts } from '@/theme/tokens';

jest.mock('expo-font', () => ({ loadAsync: jest.fn(() => Promise.resolve()) }));

describe('Schrift für Arabisch und Urdu', () => {
  it('erkennt arabische Schrift, lateinischer Text bleibt in der Markenschrift', () => {
    expect(hasArabicScript('مرحبا')).toBe(true);
    expect(hasArabicScript('خوش آمدید')).toBe(true);
    expect(hasArabicScript('Elif, 28')).toBe(false);
    expect(hasArabicScript('shayra.')).toBe(false);
  });
  it('Urdu-Oberfläche → Nastaliq, sonst Naskh', () => {
    expect(scriptFor('ur')).toBe('nastaliq');
    expect(scriptFor('ar')).toBe('naskh');
    expect(scriptFor('de-CH')).toBe('naskh');
  });
  it('fett bleibt fett, keine Sperrung, genug Zeilenhöhe', () => {
    const h = scriptStyle({ fontFamily: fonts.heading, fontSize: 20, lineHeight: 24, letterSpacing: 0.6 }, 'naskh');
    expect(h.fontFamily).toBe(SCRIPT_FONTS.naskh.bold);
    expect(h.letterSpacing).toBe(0);
    expect(h.lineHeight).toBe(32);
    const b = scriptStyle({ fontFamily: fonts.body, fontSize: 15, lineHeight: 22 }, 'nastaliq');
    expect(b.fontFamily).toBe(SCRIPT_FONTS.nastaliq.regular);
    expect(b.lineHeight).toBe(30);
    expect(scriptStyle({ fontSize: 14 }, 'naskh').lineHeight).toBeUndefined();
  });
});
