// Reine Hilfsfunktionen für «data-export» (ohne Netz, mit Jest testbar)

export const LINK_SECONDS = 3600; // Download-Link: 1 Stunde

export function pickKey(jsonKeys: string | undefined, legacy: string | undefined): string | undefined {
  if (jsonKeys) {
    try {
      const parsed = JSON.parse(jsonKeys) as Record<string, string>;
      const value = parsed.default ?? Object.values(parsed)[0];
      if (value) return value;
    } catch {
      /* weiter mit dem alten Namen */
    }
  }
  return legacy;
}

type Photo = { file?: unknown; path?: unknown };

/** Nur eigene Fotos: der Pfad muss im eigenen Ordner liegen, Dateiname nur photos/<Zahl>.jpg. */
export function ownPhotos(userId: string, photos: unknown): { file: string; path: string }[] {
  if (!Array.isArray(photos)) return [];
  return (photos as Photo[])
    .filter((p) => typeof p?.path === 'string' && typeof p?.file === 'string')
    .filter((p) => (p.path as string).startsWith(userId + '/') && !(p.path as string).includes('..'))
    .filter((p) => /^photos\/\d{1,2}\.jpg$/.test(p.file as string))
    .map((p) => ({ file: p.file as string, path: p.path as string }));
}

/** Interne Speicherpfade gehören nicht in die Datei der Person. */
export function withoutStoragePaths(data: Record<string, unknown>): Record<string, unknown> {
  const photos = Array.isArray(data.photos)
    ? (data.photos as Record<string, unknown>[]).map(({ path: _path, ...rest }) => rest)
    : data.photos;
  return { ...data, photos };
}

/** Zufälliger, nicht erratbarer Dateiname im eigenen Ordner. */
export function exportPath(userId: string, random: string, now: Date): string {
  const day = now.toISOString().slice(0, 10);
  return `${userId}/shayra-daten-${day}-${random}.zip`;
}

export const README = `shayra. – Deine Daten
=====================

data.json   Alle Angaben, die shayra. über dich gespeichert hat:
            Konto, Profil, Antworten, Fotos (Liste), Interessen, Matches,
            deine eigenen Nachrichten, Blockierungen, deine Meldungen,
            Empfehlungen über dich, Abo und Verifizierungen.
photos/     Deine eigenen Fotos.

Nicht enthalten: Profile und Nachrichten anderer Personen und wer
dich gemeldet hat (zum Schutz der anderen Personen).

Fragen: siehe Datenschutzerklärung in der App (Profil → Rechtliches).
`;
