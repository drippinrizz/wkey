import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/env', () => ({ serverEnv: () => ({ supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'anon' }) }));
const { enabledProviders } = await import('@/server/auth-providers');

const settings = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

describe('login page OAuth providers', () => {
  it('shows Google only when the Supabase dashboard has it enabled', async () => {
    expect(await enabledProviders(settings({ external: { google: true, email: true } }))).toEqual({ google: true });
    expect(await enabledProviders(settings({ external: { google: false, email: true } }))).toEqual({ google: false });
  });

  it('hides it when the settings call fails, so a dead button never shows', async () => {
    expect(await enabledProviders(settings({}, false))).toEqual({ google: false });
    expect(await enabledProviders((async () => { throw new Error('down'); }) as unknown as typeof fetch)).toEqual({ google: false });
  });
});
