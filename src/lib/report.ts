/**
 * Melden: läuft nur über report_user(). Meldungen sieht nur die Moderation;
 * die gemeldete Person erfährt nicht, wer gemeldet hat.
 */
import { supabase } from './supabase';

export const REPORT_REASONS = ['fake', 'photos', 'harassment', 'money', 'contact', 'underage', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_NOTE_MAX = 500;

export type ReportError = 'not_available' | 'note_too_long' | 'too_many_reports' | 'network' | 'unknown';

export function mapReportError(message: string | undefined): ReportError {
  const m = message ?? '';
  for (const code of ['not_available', 'note_too_long', 'too_many_reports'] as const) {
    if (m.includes(code)) return code;
  }
  if (/network|fetch/i.test(m)) return 'network';
  return 'unknown';
}

export const isReportReason = (v: unknown): v is ReportReason => typeof v === 'string' && (REPORT_REASONS as readonly string[]).includes(v);

/** Senden ist möglich, sobald ein Grund gewählt ist und der Text nicht zu lang ist. */
export const canSendReport = (reason: ReportReason | null, note: string) => reason !== null && note.length <= REPORT_NOTE_MAX;

export async function reportUser(id: string, reason: ReportReason, note: string, block: boolean): Promise<{ ok: true } | { ok: false; error: ReportError }> {
  if (!supabase) return { ok: false, error: 'unknown' };
  const text = note.trim();
  const { error } = await supabase.rpc('report_user', { p_id: id, p_reason: reason, p_note: text === '' ? null : text, p_block: block });
  return error ? { ok: false, error: mapReportError(error.message) } : { ok: true };
}
