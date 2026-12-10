// «Meine Daten herunterladen»: der Server stellt eine ZIP-Datei zusammen und gibt einen
// Link zurück, der 1 Stunde gilt. Höchstens 1 Anforderung pro Tag.
import { supabase } from '@/lib/supabase';

export type ExportResult = { ok: true; url: string } | { ok: false; reason: 'limit' | 'failed' };

/** Fehler der Serverfunktion in einen einfachen Grund übersetzen. */
export function exportReason(status: number | undefined, code: unknown): 'limit' | 'failed' {
  return status === 429 || code === 'export_limit' ? 'limit' : 'failed';
}

export async function requestDataExport(): Promise<ExportResult> {
  if (!supabase) return { ok: false, reason: 'failed' };
  const { data, error } = await supabase.functions.invoke('data-export', { method: 'POST', body: {} });
  if (error) {
    const res = (error as { context?: Response }).context;
    let code: unknown;
    try {
      code = (await res?.json())?.error;
    } catch {
      /* ohne Text */
    }
    return { ok: false, reason: exportReason(res?.status, code) };
  }
  const url = (data as { url?: unknown })?.url;
  return typeof url === 'string' && url.startsWith('https://') ? { ok: true, url } : { ok: false, reason: 'failed' };
}
