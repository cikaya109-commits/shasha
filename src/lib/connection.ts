export type ConnectionStatus = 'checking' | 'ok' | 'error' | 'notConfigured';

type Fetch = (input: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number }>;

/**
 * Prüft, ob die App Supabase erreicht UND der öffentliche Schlüssel gültig ist.
 * Fragt dafür die öffentlichen Login-Einstellungen ab – dafür braucht es
 * noch keine Tabelle und keine Anmeldung.
 */
export async function checkSupabaseConnection(
  url: string,
  anonKey: string,
  fetchFn: Fetch = fetch as unknown as Fetch,
  timeoutMs = 8000,
): Promise<Exclude<ConnectionStatus, 'checking'>> {
  if (!url || !anonKey) return 'notConfigured';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(`${url.replace(/\/+$/, '')}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      signal: controller.signal,
    });
    return res.ok ? 'ok' : 'error';
  } catch {
    return 'error';
  } finally {
    clearTimeout(timer);
  }
}
