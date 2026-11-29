import 'server-only';
import { serverEnv } from '@/lib/env';

/**
 * Which OAuth providers are switched on in the Supabase dashboard, read from GoTrue's public
 * /auth/v1/settings (anon key, cached 5 minutes). The login page shows a provider button only when it
 * is enabled, so a provider that is off never shows a button that fails with "Unsupported provider".
 */
export async function enabledProviders(fetcher: typeof fetch = fetch): Promise<{ google: boolean }> {
  const { supabaseUrl, supabaseAnonKey } = serverEnv();
  if (!supabaseUrl || !supabaseAnonKey) return { google: false };
  try {
    const res = await fetcher(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    } as RequestInit);
    if (!res.ok) return { google: false };
    const body = (await res.json()) as { external?: Record<string, unknown> };
    return { google: body.external?.google === true };
  } catch {
    return { google: false };
  }
}
