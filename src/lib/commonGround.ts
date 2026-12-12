/**
 * «Darin seid ihr euch einig»: bis zu 3 Gemeinsamkeiten zweier Profile.
 * Nur Angaben, die im Profil ohnehin sichtbar sind (Sprachen, Wohnland, Nationalität, Heiratszeitpunkt, Umzug)
 * und die Themen, die der Server schon als «Gemeinsam» liefert. Keine einzelnen Glaubensantworten.
 */
import type { Profile } from './profile';
import type { Card } from './discover';

export type CommonItem =
  | { kind: 'topics'; topics: string[] }
  | { kind: 'timing'; timing: NonNullable<Profile['marriage_timing']> }
  | { kind: 'languages'; languages: string[] }
  | { kind: 'country'; country: string }
  | { kind: 'nationality'; country: string }
  | { kind: 'relocate' };

type Me = Pick<Profile, 'languages' | 'country' | 'nationality' | 'marriage_timing' | 'relocate'>;
type Other = Pick<Card, 'languages' | 'country' | 'nationality' | 'marriage_timing' | 'relocate' | 'topics'>;

export const COMMON_MAX = 3;

export function commonGround(me: Me, other: Other, max: number = COMMON_MAX): CommonItem[] {
  const out: CommonItem[] = [];
  if (other.topics?.length) out.push({ kind: 'topics', topics: other.topics.slice(0, 2) });
  if (me.marriage_timing && me.marriage_timing === other.marriage_timing && me.marriage_timing !== 'not_sure') {
    out.push({ kind: 'timing', timing: me.marriage_timing });
  }
  const langs = (me.languages ?? []).filter((l) => (other.languages ?? []).includes(l));
  if (langs.length) out.push({ kind: 'languages', languages: langs.slice(0, 2) });
  if (me.country && me.country === other.country) out.push({ kind: 'country', country: me.country });
  if (me.nationality && me.nationality === other.nationality) out.push({ kind: 'nationality', country: me.nationality });
  if (me.relocate === 'yes' && other.relocate === 'yes') out.push({ kind: 'relocate' });
  return out.slice(0, max);
}
