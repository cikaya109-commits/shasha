/**
 * Reine Regeln der Serverfunktion «push» (ohne Server-Abhängigkeiten, darum testbar):
 * Auftrag aus der Datenbank prüfen und den Text in der Sprache des Geräts bauen.
 */
export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
export const LANGUAGES = ['de', 'en', 'fr', 'tr', 'ar', 'ur', 'id'] as const;
export type Lang = (typeof LANGUAGES)[number];
export const KINDS = ['message', 'voice', 'match', 'open', 'reminder', 'ended', 'silence', 'daily', 'note', 'resume', 'eid', 'story', 'comeback'] as const;
export type Kind = (typeof KINDS)[number];
/** Hinweise der Fokus-Regel: kommen immer von shayra (Titel), nie mit Nachrichtentext */
type FocusKind = 'open' | 'reminder' | 'ended' | 'silence' | 'resume' | 'story';

/** match ist null nur bei «daily» (tägliche Erinnerung) und «note» (Interesse mit Nachricht), beide ohne Gespräch */
export type PushJob = { recipient: string; match: string | null; kind: Kind; name: string | null; text: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Auftrag prüfen. Alles Unerwartete → null (wird nicht verschickt). */
export function parseJob(body: unknown): PushJob | null {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.recipient !== 'string' || !UUID.test(b.recipient)) return null;
  if (!(KINDS as readonly unknown[]).includes(b.kind)) return null;
  // Tägliche Erinnerung: nie mit Gespräch, Name oder Text
  // Interesse mit Nachricht: ebenfalls nie mit Gespräch, Name oder Text
  if (b.kind === 'daily' || b.kind === 'note' || b.kind === 'eid' || b.kind === 'comeback') return b.match == null ? { recipient: b.recipient, match: null, kind: b.kind, name: null, text: null } : null;
  if (typeof b.match !== 'string' || !UUID.test(b.match)) return null;
  const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
  return { recipient: b.recipient, match: b.match, kind: b.kind as Kind, name: str(b.name, 40), text: str(b.text, 80) };
}

type Texts = {
  /** tägliche Erinnerung (ohne Namen) */
  daily: string;
  comeback: string;
  /** Interesse mit Nachricht (ohne Namen, ohne Text) */
  note: string;
  /** Eid-Gruss (ohne Namen) */
  eid: string;
  message: string; match: string; voice: string; hidden: string; matchWith: string;
  /** Fokus-Regel: [ohne Namen, mit {name}] */
  focus: Record<FocusKind, [string, string]>;
};

/** Ohne Vorschau steht nie ein Name oder Text auf dem Sperrbildschirm. */
export const TEXTS: Record<Lang, Texts> = {
  de: { comeback: 'Schön, dass es dich gibt 🌙 Es warten neue Vorschläge auf dich.', eid: 'Eid Mubarak! 🌙 Das ganze shayra.-Team wünscht dir und deiner Familie ein gesegnetes Fest.', note: 'Jemand hat dir eine Nachricht mit Interesse geschickt ✉️', daily: 'Deine Vorschläge für heute sind da 🌙', message: 'Neue Nachricht auf shayra', match: 'Neues gegenseitiges Interesse auf shayra', voice: 'Sprachnachricht', hidden: 'Neue Nachricht', matchWith: 'Gegenseitiges Interesse mit {name}',
    focus: { open: ["Ein wartendes Gespräch ist jetzt offen", "Dein Gespräch mit {name} ist jetzt offen"], reminder: ["Ein Gespräch endet bald, wenn niemand schreibt", "Dein Gespräch mit {name} endet bald, wenn niemand schreibt"], ended: ["Ein Gespräch wurde freundlich beendet", "{name} hat das Gespräch freundlich beendet"], silence: ["Ein Gespräch wurde nach längerer Stille beendet", "Dein Gespräch mit {name} wurde nach längerer Stille beendet"], resume: ['Jemand möchte ein Gespräch wieder aufnehmen', '{name} möchte das Gespräch wieder aufnehmen'], story: ['Jemand möchte eure Geschichte teilen 💍', '{name} möchte eure Geschichte teilen 💍'] } },
  en: { comeback: 'Good to have you 🌙 New suggestions are waiting for you.', eid: 'Eid Mubarak! 🌙 The whole shayra. team wishes you and your family a blessed Eid.', note: 'Someone sent you a message with their interest ✉️', daily: 'Your suggestions for today are here 🌙', message: 'New message on shayra', match: 'New mutual interest on shayra', voice: 'Voice message', hidden: 'New message', matchWith: 'Mutual interest with {name}',
    focus: { open: ["A waiting conversation is now open", "Your conversation with {name} is now open"], reminder: ["A conversation will end soon if nobody writes", "Your conversation with {name} will end soon if nobody writes"], ended: ["A conversation was ended kindly", "{name} has kindly ended the conversation"], silence: ["A conversation ended after a long silence", "Your conversation with {name} ended after a long silence"], resume: ['Someone would like to resume a conversation', '{name} would like to resume your conversation'], story: ['Someone would like to share your story 💍', '{name} would like to share your story 💍'] } },
  fr: { comeback: 'Ravi de te revoir 🌙 De nouvelles suggestions t’attendent.', eid: "Aïd Moubarak ! 🌙 Toute l'équipe shayra. te souhaite, à toi et à ta famille, une fête bénie.", note: "Quelqu'un t'a envoyé un message avec son intérêt ✉️", daily: 'Tes suggestions du jour sont là 🌙', message: 'Nouveau message sur shayra', match: 'Nouvel intérêt réciproque sur shayra', voice: 'Message vocal', hidden: 'Nouveau message', matchWith: 'Intérêt réciproque avec {name}',
    focus: { open: ["Une conversation en attente est maintenant ouverte", "Ta conversation avec {name} est maintenant ouverte"], reminder: ["Une conversation se terminera bientôt si personne n'écrit", "Ta conversation avec {name} se terminera bientôt si personne n'écrit"], ended: ["Une conversation a été terminée avec bienveillance", "{name} a terminé la conversation avec bienveillance"], silence: ["Une conversation s'est terminée après un long silence", "Ta conversation avec {name} s'est terminée après un long silence"], resume: ["Quelqu'un souhaite reprendre une conversation", '{name} souhaite reprendre votre conversation'], story: ['Quelqu’un souhaite partager votre histoire 💍', '{name} souhaite partager votre histoire 💍'] } },
  tr: { comeback: 'İyi ki varsın 🌙 Seni yeni öneriler bekliyor.', eid: 'Bayramın mübarek olsun! 🌙 Tüm shayra. ekibi sana ve ailene hayırlı bayramlar diler.', note: 'Biri sana ilgisiyle birlikte bir mesaj gönderdi ✉️', daily: 'Bugünkü önerilerin hazır 🌙', message: "shayra'da yeni mesaj", match: "shayra'da yeni karşılıklı ilgi", voice: 'Sesli mesaj', hidden: 'Yeni mesaj', matchWith: '{name} ile karşılıklı ilgi',
    focus: { open: ["Bekleyen bir sohbet artık açık", "{name} ile sohbetin artık açık"], reminder: ["Kimse yazmazsa bir sohbet yakında sona erecek", "Kimse yazmazsa {name} ile sohbetin yakında sona erecek"], ended: ["Bir sohbet nazikçe sonlandırıldı", "{name} sohbeti nazikçe sonlandırdı"], silence: ["Bir sohbet uzun bir sessizlikten sonra sona erdi", "{name} ile sohbetin uzun bir sessizlikten sonra sona erdi"], resume: ['Biri bir sohbeti yeniden başlatmak istiyor', '{name} sohbetinizi yeniden başlatmak istiyor'], story: ['Biri hikâyenizi paylaşmak istiyor 💍', '{name} hikâyenizi paylaşmak istiyor 💍'] } },
  ar: { comeback: 'يسعدنا وجودك 🌙 اقتراحات جديدة بانتظارك.', eid: 'عيد مبارك! 🌙 يتمنى لك فريق shayra. ولعائلتك عيدًا سعيدًا مباركًا.', note: 'أرسل لك أحدهم رسالة مع اهتمامه ✉️', daily: 'اقتراحاتك لليوم وصلت 🌙', message: 'رسالة جديدة على shayra', match: 'اهتمام متبادل جديد على shayra', voice: 'رسالة صوتية', hidden: 'رسالة جديدة', matchWith: 'اهتمام متبادل مع {name}',
    focus: { open: ["أصبحت محادثة منتظرة مفتوحة الآن", "أصبحت محادثتك مع {name} مفتوحة الآن"], reminder: ["ستنتهي محادثة قريبًا إن لم يكتب أحد", "ستنتهي محادثتك مع {name} قريبًا إن لم يكتب أحد"], ended: ["أُنهيت محادثة بلطف", "انتهت المحادثة مع {name} بلطف"], silence: ["انتهت محادثة بعد صمت طويل", "انتهت محادثتك مع {name} بعد صمت طويل"], resume: ['طلب لاستئناف محادثة', 'طلب من {name} لاستئناف محادثتكما'], story: ['طلب لمشاركة قصتكما 💍', 'طلب من {name} لمشاركة قصتكما 💍'] } },
  ur: { comeback: 'آپ کا ہونا خوشی کی بات ہے 🌙 نئی تجاویز آپ کی منتظر ہیں۔', eid: 'عید مبارک! 🌙 پوری shayra. ٹیم کی طرف سے آپ اور آپ کے خاندان کو بابرکت عید۔', note: 'کسی نے دلچسپی کے ساتھ آپ کو ایک پیغام بھیجا ہے ✉️', daily: 'آج کی آپ کی تجاویز آ گئی ہیں 🌙', message: 'shayra پر نیا پیغام', match: 'shayra پر نئی باہمی دلچسپی', voice: 'صوتی پیغام', hidden: 'نیا پیغام', matchWith: '{name} کے ساتھ باہمی دلچسپی',
    focus: { open: ["ایک منتظر گفتگو اب کھل گئی ہے", "{name} کے ساتھ آپ کی گفتگو اب کھل گئی ہے"], reminder: ["اگر کوئی نہ لکھے تو ایک گفتگو جلد ختم ہو جائے گی", "اگر کوئی نہ لکھے تو {name} کے ساتھ آپ کی گفتگو جلد ختم ہو جائے گی"], ended: ["ایک گفتگو خوش اسلوبی سے ختم کی گئی", "{name} نے گفتگو خوش اسلوبی سے ختم کر دی"], silence: ["ایک گفتگو طویل خاموشی کے بعد ختم ہو گئی", "{name} کے ساتھ آپ کی گفتگو طویل خاموشی کے بعد ختم ہو گئی"], resume: ['کوئی ایک گفتگو دوبارہ شروع کرنا چاہتا ہے', '{name} آپ کی گفتگو دوبارہ شروع کرنا چاہتا ہے'], story: ['آپ کی کہانی شیئر کرنے کی درخواست 💍', '{name} کی طرف سے آپ کی کہانی شیئر کرنے کی درخواست 💍'] } },
  id: { comeback: 'Senang kamu ada di sini 🌙 Saran baru menunggumu.', eid: 'Selamat Hari Raya! 🌙 Seluruh tim shayra. mengucapkan selamat hari raya yang penuh berkah untukmu dan keluarga.', note: 'Seseorang mengirimimu pesan bersama ketertarikannya ✉️', daily: 'Saran untukmu hari ini sudah ada 🌙', message: 'Pesan baru di shayra', match: 'Ketertarikan timbal balik baru di shayra', voice: 'Pesan suara', hidden: 'Pesan baru', matchWith: 'Ketertarikan timbal balik dengan {name}',
    focus: { open: ["Percakapan yang menunggu kini terbuka", "Percakapanmu dengan {name} kini terbuka"], reminder: ["Sebuah percakapan akan segera berakhir jika tidak ada yang menulis", "Percakapanmu dengan {name} akan segera berakhir jika tidak ada yang menulis"], ended: ["Sebuah percakapan diakhiri dengan baik", "{name} mengakhiri percakapan dengan baik"], silence: ["Sebuah percakapan berakhir setelah lama tidak ada kabar", "Percakapanmu dengan {name} berakhir setelah lama tidak ada kabar"], resume: ['Seseorang ingin melanjutkan percakapan', '{name} ingin melanjutkan percakapan kalian'], story: ['Seseorang ingin membagikan kisah kalian 💍', '{name} ingin membagikan kisah kalian 💍'] } },
};

export function langOf(v: unknown): Lang {
  return (LANGUAGES as readonly string[]).includes(v as string) ? (v as Lang) : 'en';
}

/** Titel, Text und Ziel in der App für eine Benachrichtigung. */
export function buildNotification(job: PushJob, lang: Lang): { title: string; body: string; url: string } {
  const t = TEXTS[lang];
  if (job.kind === 'eid') return { title: 'shayra.', body: t.eid, url: '/discover' };
  if (job.kind === 'comeback') return { title: 'shayra.', body: t.comeback, url: '/discover' };
  if (job.kind === 'note') return { title: 'shayra.', body: t.note, url: '/admirers' };
  if (job.kind === 'daily' || !job.match) return { title: 'shayra.', body: t.daily, url: '/discover' };
  const url = job.kind === 'match' ? `/match/${job.match}` : job.kind === 'story' ? `/story/${job.match}` : `/chat/${job.match}`;
  if (job.kind !== 'message' && job.kind !== 'voice' && job.kind !== 'match') {
    const [plain, withName] = t.focus[job.kind as FocusKind];
    return { title: 'shayra.', body: job.name ? withName.replace('{name}', job.name) : plain, url };
  }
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

/** Zahl für das App-Symbol aus der Datenbank-Antwort (0–999), sonst null = Zahl nicht ändern. */
export function badgeCount(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.min(999, Math.max(0, Math.floor(n)));
}
