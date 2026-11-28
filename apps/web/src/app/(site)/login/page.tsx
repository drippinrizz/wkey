import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { getUser } from '@/server/auth';
import { serverEnv } from '@/lib/env';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

function safeNext(next?: string) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/account';
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getUser()) redirect(next);
  const mode = serverEnv().authMode;
  return (
    <Container className="grid min-h-[70vh] items-center gap-16 py-20 lg:grid-cols-2">
      <div>
        <div className="label">[ Members ] Sign in</div>
        <h1 className="display mt-5 text-7xl sm:text-8xl">
          Join the <span className="text-acid">club.</span>
        </h1>
        <p className="mt-6 max-w-md text-bone-2">One account for your Brand Vault, saved projects, purchases and OBS sources. Free forever — pay only for what you keep.</p>
      </div>
      <LoginForm mode={mode} next={next} error={sp.error} />
    </Container>
  );
}
