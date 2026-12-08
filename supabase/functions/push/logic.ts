/**
 * Reine Regeln der Serverfunktion «push» (ohne Server-Abhängigkeiten, darum testbar):
 * Auftrag aus der Datenbank prüfen und den Text in der Sprache des Geräts bauen.
 */
export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
export const LANGUAGES = ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const;
export type Lang = (typeof LANGUAGES)[number];
export type Kind = 'message' | 'voice' | 'match';

export type PushJob = { recipient: string; match: string; kind: Kind; name: string | null; text: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Auftrag prüfen. Alles Unerwartete → null (wird nicht verschickt). */
export function parseJob(body: unknown): PushJob | null {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.recipient !== 'string' || !UUID.test(b.recipient)) return null;
  if (typeof b.match !== 'string' || !UUID.test(b.match)) return null;
  if (b.kind !== 'message' && b.kind !== 'voice' && b.kind !== 'match') return null;
  const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
  return { recipient: b.recipient, match: b.match, kind: b.kind, name: str(b.name, 40), text: str(b.text, 80) };
}

type Texts = { message: string; match: string; voice: string; hidden: string; matchWith: string };

/** Ohne Vorschau steht nie ein Name oder Text auf dem Sperrbildschirm. */
export const TEXTS: Record<Lang, Texts> = {
  de: { message: 'Neue Nachricht auf shayra', match: 'Neues gegenseitiges Interesse auf shayra', voice: 'Sprachnachricht', hidden: 'Neue Nachricht', matchWith: 'Gegenseitiges Interesse mit {name}' },
  en: { message: 'New message on shayra', match: 'New mutual interest on shayra', voice: 'Voice message', hidden: 'New message', matchWith: 'Mutual interest with {name}' },
  fr: { message: 'Nouveau message sur shayra', match: 'Nouvel intérêt réciproque sur shayra', voice: 'Message vocal', hidden: 'Nouveau message', matchWith: 'Intérêt réciproque avec {name}' },
  tr: { message: "shayra'da yeni mesaj", match: "shayra'da yeni karşılıklı ilgi", voice: 'Sesli mesaj', hidden: 'Yeni mesaj', matchWith: '{name} ile karşılıklı ilgi' },
  ar: { message: 'رسالة جديدة على shayra', match: 'اهتمام متبادل جديد على shayra', voice: 'رسالة صوتية', hidden: 'رسالة جديدة', matchWith: 'اهتمام متبادل مع {name}' },
  ur: { message: 'shayra پر نیا پیغام', match: 'shayra پر نئی باہمی دلچسپی', voice: 'صوتی پیغام', hidden: 'نیا پیغام', matchWith: '{name} کے ساتھ باہمی دلچسپی' },
  id: { message: 'Pesan baru di shayra', match: 'Ketertarikan timbal balik baru di shayra', voice: 'Pesan suara', hidden: 'Pesan baru', matchWith: 'Ketertarikan timbal balik dengan {name}' },
};

export function langOf(v: unknown): Lang {
  return (LANGUAGES as readonly string[]).includes(v as string) ? (v as Lang) : 'en';
}

/** Titel, Text und Ziel in der App für eine Benachrichtigung. */
export function buildNotification(job: PushJob, lang: Lang): { title: string; body: string; url: string } {
  const t = TEXTS[lang];
  const url = job.kind === 'match' ? `/match/${job.match}` : `/chat/${job.match}`;
  if (!job.name) return { title: 'shayra.', body: job.kind === 'match' ? t.match : t.message, url };
  if (job.kind === 'match') return { title: 'shayra.', body: t.matchWith.replace('{name}', job.name), url };
  return { title: job.name, body: job.kind === 'voice' ? t.voice : job.text ?? t.hidden, url };
}

/** Geräte, die Expo als «nicht mehr registriert» meldet → löschen. */
export function deadTokens(tokens: string[], tickets: unknown): string[] {
  if (!Array.isArray(tickets)) return [];
  return tokens.filter((_, i) => {
    const t = tickets[i] as { status?: string; details?: { error?: string } } | undefined;
    return t?.status === 'error' && t.details?.error === 'DeviceNotRegistered';
  });
}

/** Neue Supabase-Schlüssel: Umgebungsvariable mit JSON {"default": "..."}; sonst der alte Name. */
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
