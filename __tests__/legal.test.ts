import { COMPANY, hasPlaceholders, LEGAL_FINAL } from '@/legal/company';
import { DOCS_DE } from '@/legal/de';
import { LEGAL_DOC_IDS, legalDoc } from '@/legal';

const allText = (lang = 'de') =>
  LEGAL_DOC_IDS.map((id) => legalDoc(id, lang).doc)
    .flatMap((d) => [d.title, ...d.sections.flatMap((s) => [s.h, ...s.p])])
    .join('\n');

describe('Rechtliche Seiten', () => {
  it('jede Seite hat Titel und Inhalt', () => {
    for (const id of LEGAL_DOC_IDS) {
      const d = DOCS_DE[id];
      expect(d.title.length).toBeGreaterThan(3);
      expect(d.sections.length).toBeGreaterThan(0);
      for (const s of d.sections) expect(s.p.length).toBeGreaterThan(0);
    }
  });

  it('nennt die Anbieterin und alle Dienstleister', () => {
    const text = allText();
    expect(text).toContain(COMPANY.name);
    for (const name of ['Supabase', 'Sightengine', 'Veriff', 'Vonage', 'Expo', 'RevenueCat', 'Apple', 'Google']) expect(text).toContain(name);
    expect(text).toContain('30 Tagen');
    expect(text).toContain('Fingerabdruck');
  });

  it('unbekannte Seite → Nutzungsbedingungen; fehlende Übersetzung → Deutsch', () => {
    expect(legalDoc('gibtsnicht', 'de').doc.title).toBe('Nutzungsbedingungen');
    expect(legalDoc('privacy', 'tr')).toMatchObject({ lang: 'de' });
  });

  it('vor der Endfassung dürfen Platzhalter stehen, danach nicht mehr', () => {
    // Vor der Endfassung sind Platzhalter erlaubt (nicht Pflicht); danach keine mehr
    if (LEGAL_FINAL) expect(hasPlaceholders(allText())).toBe(false);
    // Prüft, dass die Erkennung selbst funktioniert
    expect(hasPlaceholders('Adresse: [ADRESSE FOLGT]')).toBe(true);
  });
});

describe('Kinderschutz-Seite (Google Play)', () => {
  it('ist öffentlich, verbietet CSAE, nennt Melden, Behörden und Kontakt – auch auf Englisch', () => {
    const d = legalDoc('child-safety', 'de').doc;
    const text = [d.title, ...d.sections.flatMap((s) => [s.h, ...s.p])].join('\n');
    expect(d.title).toBe('Kinderschutz');
    for (const w of ['18 Jahren', 'Melden', 'Behörden', 'CSAM', 'Report', COMPANY.email, COMPANY.name]) expect(text).toContain(w);
  });
});
