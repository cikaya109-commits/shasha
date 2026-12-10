// Reine Hilfsfunktionen für «data-export» (ohne Netz, mit Jest testbar)

export const LINK_SECONDS = 3600; // Download-Link: 1 Stunde
export const MAX_VOICE_BYTES = 40 * 1024 * 1024; // höchstens 40 MB Sprachnachrichten pro ZIP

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

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

type Message = { type?: unknown; to?: unknown; at?: unknown; audio_path?: unknown };
export type VoiceFile = { index: number; path: string; file: string };

/** Vorname für einen Dateinamen: nur Buchstaben und Ziffern (jede Schrift), höchstens 30 Zeichen. */
export function safeName(name: unknown): string {
  const clean = typeof name === 'string' ? name.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 30) : '';
  return clean || 'Match';
}

/**
 * Eigene Sprachnachrichten, die neuesten zuerst. Nur Dateien im Ordner <match>/<eigene id>/,
 * Dateiname: voice/2026-12-08_14-30-05_an-Amina.m4a (Zeit in UTC; bei gleichem Namen _2, _3 …).
 */
export function ownVoice(userId: string, messages: unknown): VoiceFile[] {
  if (!Array.isArray(messages)) return [];
  const pattern = new RegExp(`^${UUID}/${userId.replace(/[^0-9a-f-]/g, '')}/${UUID}\\.(m4a|mp4|aac|webm|ogg)$`);
  const picked = (messages as Message[])
    .map((m, index) => ({ m, index }))
    .filter(({ m }) => m?.type === 'voice' && typeof m.audio_path === 'string' && pattern.test(m.audio_path))
    .sort((a, b) => String(b.m.at ?? '').localeCompare(String(a.m.at ?? '')));
  const used = new Set<string>();
  return picked.map(({ m, index }) => {
    const path = m.audio_path as string;
    const ext = path.slice(path.lastIndexOf('.') + 1);
    const at = new Date(String(m.at ?? ''));
    const stamp = isNaN(at.getTime()) ? 'unbekannt' : at.toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-');
    const base = `voice/${stamp}_an-${safeName(m.to)}`;
    let file = `${base}.${ext}`;
    for (let n = 2; used.has(file); n++) file = `${base}_${n}.${ext}`;
    used.add(file);
    return { index, path, file };
  });
}

/**
 * data.json ohne interne Speicherpfade: Fotos ohne path; Sprachnachrichten bekommen statt
 * audio_path den Dateinamen in der ZIP (oder «nicht enthalten», wenn das Limit erreicht war).
 */
export function withoutStoragePaths(data: Record<string, unknown>, voiceFiles: Map<number, string> = new Map()): Record<string, unknown> {
  const photos = Array.isArray(data.photos)
    ? (data.photos as Record<string, unknown>[]).map(({ path: _path, ...rest }) => rest)
    : data.photos;
  const messages = Array.isArray(data.messages_sent)
    ? (data.messages_sent as Record<string, unknown>[]).map(({ audio_path, ...rest }, i) =>
        rest.type === 'voice' && audio_path ? { ...rest, file: voiceFiles.get(i) ?? 'nicht enthalten' } : rest)
    : data.messages_sent;
  return { ...data, photos, messages_sent: messages };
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
voice/      Deine eigenen Sprachnachrichten (Name: Datum_Zeit in UTC, an wen).

Nicht enthalten: Profile und Nachrichten anderer Personen und wer
dich gemeldet hat (zum Schutz der anderen Personen).

Fragen: siehe Datenschutzerklärung in der App (Profil → Rechtliches).
`;

export const README_VOICE_LIMIT = `
Hinweis: Es waren mehr als 40 MB Sprachnachrichten. Enthalten sind die neuesten;
ältere sind nicht enthalten (in data.json mit «nicht enthalten» markiert).
Schreib uns, dann senden wir sie dir.
`;
