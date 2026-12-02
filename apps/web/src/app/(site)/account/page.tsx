import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { getProfile } from '@/server/commerce/account';
import { getBalance } from '@/server/credits';
import { Container } from '@/components/ui/primitives';
import { Button, ButtonLink } from '@/components/ui/button';
import { ProfileForm } from '@/components/account/profile-form';
import { formatDate } from '@/components/account/format';

export const metadata: Metadata = { title: 'Account', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const user = await requireUserPage('/account');
  const [profile, credits] = await Promise.all([getProfile(user.id), getBalance(user.id)]);
  const email = profile?.email ?? user.email;

  return (
    <Container className="py-10 sm:py-14">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="display text-[32px] sm:text-[40px]">Account</h1>
          <p className="mt-3 text-[16px] text-bone-2">
            {email ? <>Signed in as {email}. </> : null}
            Member since {formatDate(profile?.createdAt ?? new Date())}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/plans" variant="secondary">Buddy plans</ButtonLink>
          <ButtonLink href="/buddy" variant="secondary">
            Your buddy
          </ButtonLink>
          <ButtonLink href="/credits" variant="secondary">
            AI credits: {credits.toLocaleString('en-US')}
          </ButtonLink>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      <div className="mt-12 max-w-xl">
        <section aria-labelledby="profile-title">
          <h2 id="profile-title" className="display text-2xl">
            Profile
          </h2>
          <div className="mt-5">
            <ProfileForm email={email} displayName={profile?.displayName ?? null} marketingOptIn={profile?.marketingOptIn ?? false} />
          </div>
          <p className="mt-8 text-[14px] text-mute">
            Credit purchases and their receipts live on the{' '}
            <Link href="/credits" className="text-bone-2 underline underline-offset-4 hover:text-bone">
              credits page
            </Link>
            .
          </p>
        </section>
      </div>
    </Container>
  );
}
