import { describe, expect, it } from 'vitest';
import { strayAuthRedirect } from '@/lib/auth-redirect';

const CODE = '3f2c9a1e-7b4d-4c2a-9e1f-0a1b2c3d4e5f';
const at = (path: string) => strayAuthRedirect(new URL(path, 'https://wkeyclub.com'));

describe('stray Supabase auth codes', () => {
  it('sends a code that landed on the homepage to the callback, then to the buddy', () => {
    const to = at(`/?code=${CODE}`)!;
    expect(to.pathname).toBe('/auth/callback');
    expect(to.searchParams.get('code')).toBe(CODE);
    expect(to.searchParams.get('next')).toBe('/buddy');
    expect(to.origin).toBe('https://wkeyclub.com');
  });

  it('keeps the page it landed on (minus the code) as where to go next', () => {
    const to = at(`/credits?pack=big&code=${CODE}`)!;
    expect(to.searchParams.get('next')).toBe('/credits?pack=big');
  });

  it('turns a Supabase auth error on any page into the login error', () => {
    const to = at('/?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')!;
    expect(`${to.pathname}${to.search}`).toBe('/login?error=callback');
  });

  it('leaves the callback itself, ordinary pages and non-Supabase codes alone', () => {
    expect(at(`/auth/callback?code=${CODE}`)).toBeNull();
    expect(at('/buddy')).toBeNull();
    expect(at('/?code=abc123')).toBeNull();
    expect(at('/?error=nope')).toBeNull();
  });
});
