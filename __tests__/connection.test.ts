import { checkSupabaseConnection } from '@/lib/connection';

describe('Supabase-Verbindungstest', () => {
  it('meldet «nicht eingerichtet», wenn Adresse oder Schlüssel fehlen', async () => {
    const fetchFn = jest.fn();
    expect(await checkSupabaseConnection('', 'key', fetchFn)).toBe('notConfigured');
    expect(await checkSupabaseConnection('https://x.supabase.co', '', fetchFn)).toBe('notConfigured');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('meldet OK bei gültiger Antwort und schickt nur den öffentlichen Schlüssel mit', async () => {
    const fetchFn = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    expect(await checkSupabaseConnection('https://x.supabase.co/', 'public-key', fetchFn)).toBe('ok');
    expect(fetchFn).toHaveBeenCalledWith(
      'https://x.supabase.co/auth/v1/settings',
      expect.objectContaining({ headers: { apikey: 'public-key' } }),
    );
  });

  it('meldet Fehler bei falschem Schlüssel', async () => {
    const fetchFn = jest.fn().mockResolvedValue({ ok: false, status: 401 });
    expect(await checkSupabaseConnection('https://x.supabase.co', 'wrong', fetchFn)).toBe('error');
  });

  it('meldet Fehler ohne Internet', async () => {
    const fetchFn = jest.fn().mockRejectedValue(new Error('Network request failed'));
    expect(await checkSupabaseConnection('https://x.supabase.co', 'key', fetchFn)).toBe('error');
  });
});
