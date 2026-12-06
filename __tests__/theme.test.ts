import { brand, themeFor } from '@/theme/tokens';

describe('Design-Tokens aus SPEC.md', () => {
  it('Männer: Navy und Weiss, gelber Hauptbutton', () => {
    const t = themeFor('male');
    expect(t.background).toEqual(['#1B2A41']);
    expect(t.text).toBe('#FFFFFF');
    expect(t.primaryButton.background).toBe('#F6C445');
  });

  it('Frauen: Hellrosa mit Altrosa-Akzent, gelber Hauptbutton', () => {
    const t = themeFor('female');
    expect(t.background[0]).toBe('#F2B8C6');
    expect(t.accent).toBe('#B5657E');
    expect(t.logoTile).toBe('#B5657E');
    expect(t.primaryButton.background).toBe('#F6C445');
  });

  it('feste Markenfarben stimmen', () => {
    expect(brand.gold).toBe('#C9A24A');
    expect(brand.red).toBe('#E5484D');
    expect(brand.roseAccentText).toBe('#9A4F67');
  });
});
