import { DOCS_DE, type LegalDoc, type LegalDocId } from './de';

export type { LegalDoc, LegalDocId };

export const LEGAL_DOC_IDS: LegalDocId[] = ['privacy', 'terms', 'rules', 'imprint', 'delete', 'child-safety'];

/** Übersetzungen kommen hier dazu, sobald die deutsche Fassung geprüft ist. */
const BY_LANG: Partial<Record<string, Record<LegalDocId, LegalDoc>>> = { de: DOCS_DE };

/** Text in der App-Sprache, sonst Deutsch (Originalfassung). Unbekannte Seite → Nutzungsbedingungen. */
export function legalDoc(id: string | undefined, lang: string): { doc: LegalDoc; lang: string } {
  const key = (LEGAL_DOC_IDS as string[]).includes(id ?? '') ? (id as LegalDocId) : 'terms';
  const short = (lang || 'de').slice(0, 2);
  const docs = BY_LANG[short];
  return docs ? { doc: docs[key], lang: short } : { doc: DOCS_DE[key], lang: 'de' };
}
