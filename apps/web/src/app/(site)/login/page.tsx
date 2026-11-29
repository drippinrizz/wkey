import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { getUser } from '@/server/auth';
import { enabledProviders } from '@/server/auth-providers';
import { serverEnv } from '@/lib/env';
import { safeNextPath } from '@/lib/site';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  if (await getUser()) redirect(next);
  const mode = serverEnv().authMode;
  const { google } = mode === 'supabase' ? await enabledProviders() : { google: false };
  return (
    <Container className="grid gap-10 py-12 sm:py-20 lg:grid-cols-12 lg:gap-14">
      <div className="lg:col-span-5 lg:pt-4">
        <h1 className="display text-[32px] sm:text-[40px]">Sign in or create an account</h1>
        <p className="mt-4 max-w-md text-[16px] text-bone-2">
          Your account is your buddy: its look, its personality, its private OBS link and its AI credits. An account is free — you only pay for the credits its AI quips run on.
        </p>
        <p className="mt-4 max-w-md text-[14px] text-mute">You can play with the demo buddy on the homepage without an account. You need one to put a buddy on your stream.</p>
      </div>
      <div className="lg:col-span-5 lg:col-start-8">
        <LoginForm mode={mode} google={google} next={next} error={sp.error} />
      </div>
    </Container>
  );
}
