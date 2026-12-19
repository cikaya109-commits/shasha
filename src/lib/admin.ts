/**
 * Verwaltung (Etappe 7.2): Hilfen für die Admin-Webseite.
 * Alle Rechte prüft der Server (Admin + zweiter Schritt); die Seite ruft nur Funktionen auf.
 */
import { supabase } from './supabase';

export type PersonStatus = 'active' | 'paused' | 'banned' | 'deleting';
export type Person = {
  id: string;
  first_name: string | null;
  gender: 'female' | 'male';
  age: number | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  created_at: string;
  status: PersonStatus;
  is_demo: boolean;
  verified_level: number;
  reports_open: number;
  reports_total: number;
  strikes: number;
  warnings?: number;
  warnings_unseen?: number;
};
export type Report = {
  id: string;
  reason: string;
  note: string | null;
  blocked: boolean;
  match_id: string | null;
  created_at: string;
  cnt: number;
  reported: Person;
  reporter: { id: string; first_name: string | null };
  /** Interesse mit Nachricht der gemeldeten an die meldende Person */
  interest_note?: { text: string; hidden: boolean; at: string } | null;
};
export type AdminAction = 'pause' | 'unpause' | 'ban' | 'unban' | 'delete';

export const REASON_LABELS: Record<string, string> = {
  fake: 'Falsches Profil',
  photos: 'Unpassende Fotos',
  harassment: 'Belästigung',
  money: 'Fragt nach Geld',
  contact: 'Kontaktdaten / Links',
  underage: 'Minderjährig',
  other: 'Anderes',
};

export const STATUS_LABELS: Record<PersonStatus, string> = {
  active: 'Aktiv',
  paused: 'Pausiert (Prüfung)',
  banned: 'Gesperrt',
  deleting: 'In Löschung',
};

export const ACTION_LABELS: Record<string, string> = {
  pause: 'Pausiert',
  unpause: 'Pause aufgehoben',
  ban: 'Gesperrt',
  unban: 'Entsperrt',
  delete: 'Löschung eingeleitet',
  report_dismiss: 'Meldung: kein Verstoss',
  report_pause: 'Meldung: pausiert',
  report_ban: 'Meldung: gesperrt',
  photo_approve: 'Foto freigegeben',
  photo_reject: 'Foto abgelehnt',
  read_chat: 'Chat einer Meldung gelesen',
  warn: 'Verwarnt',
  story_approve: 'Erfolgsgeschichte freigegeben',
  story_reject: 'Erfolgsgeschichte abgelehnt',
};

/** Gründe für eine Verwarnung (die Person sieht den Grund in ihrer Sprache). */
export type WarnReason = 'messages' | 'photos' | 'rude' | 'money' | 'other';
export const WARN_REASONS: WarnReason[] = ['messages', 'photos', 'rude', 'money', 'other'];
export const WARN_REASON_LABELS: Record<WarnReason, string> = {
  messages: 'Unpassende Nachrichten',
  photos: 'Unpassende Fotos',
  rude: 'Unhöflich / respektlos',
  money: 'Geld oder Kontaktdaten verlangt',
  other: 'Sonstiges (Satz nötig)',
};
export const WARN_NOTE_MAX = 300;

/** Was fehlt noch? null = kann geschickt werden. «Sonstiges» braucht einen Satz; höchstens 300 Zeichen. */
export function warnProblem(reason: WarnReason | null, note: string): string | null {
  if (!reason) return 'Bitte zuerst oben einen Grund wählen.';
  const n = note.trim();
  if (n.length > WARN_NOTE_MAX) return 'Der Satz ist zu lang (höchstens 300 Zeichen).';
  if (reason === 'other' && !n) return 'Bei «Sonstiges» bitte einen kurzen Satz schreiben.';
  return null;
}

export function warnReady(reason: WarnReason | null, note: string): boolean {
  return warnProblem(reason, note) === null;
}

/** Welche Knöpfe zu einem Konto passen. */
export function actionsFor(status: PersonStatus): AdminAction[] {
  switch (status) {
    case 'active':
      return ['pause', 'ban', 'delete'];
    case 'paused':
      return ['unpause', 'ban', 'delete'];
    case 'banned':
      return ['unban', 'delete'];
    case 'deleting':
      return [];
  }
}

export const BUTTON_LABELS: Record<AdminAction, string> = {
  pause: 'Pausieren',
  unpause: 'Pause aufheben',
  ban: 'Sperren',
  unban: 'Entsperren',
  delete: 'Löschung einleiten',
};

/** Telefonnummer lesbar: +41 79 123 45 67 */
export function formatPhone(phone: string | null): string {
  if (!phone) return '–';
  const d = phone.replace(/\D/g, '');
  if (d.startsWith('41') && d.length === 11) return `+41 ${d.slice(2, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`;
  return `+${d}`;
}

/** Fehler verständlich */
export function adminError(e: unknown): string {
  const msg = String((e as { message?: string })?.message ?? e ?? '');
  if (msg.includes('mfa_required')) return 'Bitte zuerst den Code aus der Authenticator-App eingeben.';
  if (msg.includes('admin_required')) return 'Dieses Konto hat keinen Zugang zur Verwaltung.';
  if (msg.includes('email_signup_not_allowed') || msg.toLowerCase().includes('database error saving new user')) return 'Diese E-Mail-Adresse ist für die Verwaltung nicht freigegeben.';
  if (msg.toLowerCase().includes('invalid login credentials')) return 'E-Mail oder Passwort stimmt nicht.';
  if (msg.toLowerCase().includes('email not confirmed')) return 'Bitte zuerst die E-Mail-Adresse bestätigen (Link in der E-Mail).';
  if (msg.toLowerCase().includes('invalid totp') || msg.toLowerCase().includes('invalid code')) return 'Der Code stimmt nicht. Bitte den aktuellen Code eingeben.';
  if (msg.includes('note_required')) return 'Bei «Sonstiges» bitte einen kurzen Satz schreiben.';
  if (msg.includes('story_length')) return 'Die Geschichte muss 20 bis 600 Zeichen haben.';
  if (msg.includes('note_too_long')) return 'Der Satz ist zu lang (höchstens 300 Zeichen).';
  if (msg.toLowerCase().includes('password')) return 'Das Passwort muss mindestens 12 Zeichen haben.';
  return 'Das hat nicht geklappt. Bitte nochmal versuchen.';
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('not_configured');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const adminApi = {
  whoami: () => rpc<boolean>('admin_whoami'),
  reports: () => rpc<Report[]>('admin_reports'),
  profile: (id: string) => rpc<Record<string, unknown> & Person>('admin_profile', { p_id: id }),
  chat: (reportId: string) => rpc<{ sender: string; type: string; body: string | null; hidden: string | null; duration: number | null; flag: string | null; created_at: string }[]>('admin_chat', { p_report: reportId }),
  search: (q: string) => rpc<Person[]>('admin_search', { p_query: q }),
  photoQueue: () => rpc<{ id: string; position: number; created_at: string; person: Person }[]>('admin_photo_queue'),
  decidePhoto: (id: string, approve: boolean) => rpc<void>('admin_photo_decide', { p_photo: id, p_approve: approve }),
  setStatus: (id: string, action: AdminAction, note?: string) => rpc<Person>('admin_set_status', { p_user: id, p_action: action, p_note: note ?? null }),
  hideInterestNote: (from: string, to: string) => rpc<void>('admin_hide_interest_note', { p_from: from, p_to: to }),
  resolve: (reportId: string, action: 'dismiss' | 'pause' | 'ban', note?: string) => rpc<void>('admin_resolve_report', { p_report: reportId, p_action: action, p_note: note ?? null }),
  warn: (id: string, reason: WarnReason, note?: string, reportId?: string) =>
    rpc<Person>('admin_warn', { p_user: id, p_reason: reason, p_note: note?.trim() || null, p_report: reportId ?? null }),
  stories: () =>
    rpc<{ id: string; status: 'review' | 'approved'; names: string; story: string; city: string | null; nikah: string | null; website: boolean; created_at: string; a: Person | null; b: Person | null }[]>(
      'admin_success_stories',
    ),
  reviewStory: (id: string, approve: boolean, story?: string) => rpc<{ ok?: boolean; error?: string }>('admin_review_story', { p_id: id, p_approve: approve, p_story: story?.trim() || null }),
  log: () => rpc<{ action: string; created_at: string; note: string | null; target: string | null; target_name: string | null }[]>('admin_actions_log', { p_limit: 200 }),
  async photoUrls(ids: string[]): Promise<Record<string, string>> {
    if (!supabase || !ids.length) return {};
    const { data, error } = await supabase.functions.invoke('admin-photos', { body: { ids } });
    if (error) throw error;
    const out: Record<string, string> = {};
    for (const p of (data?.photos ?? []) as { id: string; url: string | null }[]) if (p.url) out[p.id] = p.url;
    return out;
  },
};
