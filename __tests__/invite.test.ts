import { inviteCodeFrom, inviteErrorOf, inviteLink, normalizeInviteCode } from '@/lib/invite';
import de from '@/i18n/locales/de.json';

describe('Freunde einladen: Code', () => {
  it('säubert Eingaben (klein, ohne Strich, Leerzeichen)', () => {
    expect(normalizeInviteCode('abcd-efgh')).toBe('ABCD-EFGH');
    expect(normalizeInviteCode(' ABCD EFGH ')).toBe('ABCD-EFGH');
    expect(normalizeInviteCode('ABCD2345')).toBe('ABCD-2345');
  });
  it('findet den Code in der ganzen geteilten Nachricht', () => {
    const msg = de.invite.shareText.replace('{{code}}', 'QWER-TZUP').replace('{{link}}', inviteLink('QWER-TZUP'));
    expect(normalizeInviteCode(msg)).toBe('QWER-TZUP');
  });
  it('verwechselt keinen Geschenk-Code mit einem Einladungs-Code', () => {
    expect(normalizeInviteCode('Dein Code: QWER-TZUP-ASDF')).toBeNull();
  });
  it('lehnt falsche Codes ab', () => {
    expect(normalizeInviteCode('ABCD-EFG')).toBeNull();
    expect(normalizeInviteCode('ABCD-EFG0')).toBeNull();
    expect(normalizeInviteCode('ABCD-EFGHJ')).toBeNull();
    expect(normalizeInviteCode('')).toBeNull();
    expect(normalizeInviteCode(undefined)).toBeNull();
  });
  it('Link trägt den Code nach «#» (nicht in Server-Protokollen)', () => {
    expect(inviteLink('ABCD-EFGH')).toBe('https://shasha.expo.app/invite#ABCD-EFGH');
    expect(inviteCodeFrom('#abcd-efgh', null)).toBe('ABCD-EFGH');
    expect(inviteCodeFrom('', 'ABCD-EFGH')).toBe('ABCD-EFGH');
    expect(inviteCodeFrom(null, null)).toBeNull();
  });
  it('ordnet Server-Fehler zu', () => {
    expect(inviteErrorOf('invite_not_new')).toBe('invite_not_new');
    expect(inviteErrorOf('ERROR: too_many_attempts')).toBe('too_many_attempts');
    expect(inviteErrorOf('irgendwas')).toBe('generic');
    expect(inviteErrorOf(null)).toBe('generic');
  });
  it('Texte in allen 7 Sprachen vollständig', () => {
    const keys = (o: object, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    const want = keys(de.invite).sort();
    for (const l of ['en', 'ar', 'fr', 'tr', 'ur', 'id']) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const loc = require(`@/i18n/locales/${l}.json`);
      expect(keys(loc.invite).sort()).toEqual(want);
      expect(loc.profile.tileInvite).toBeTruthy();
      for (const k of want) {
        const v = k.split('.').reduce((o: Record<string, unknown>, x) => o[x] as Record<string, unknown>, loc.invite) as unknown as string;
        const vars = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
        const dv = k.split('.').reduce((o: Record<string, unknown>, x) => o[x] as Record<string, unknown>, de.invite) as unknown as string;
        expect([l, k, vars(v)]).toEqual([l, k, vars(dv)]);
      }
    }
  });
});
