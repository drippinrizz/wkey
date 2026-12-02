import type { Metadata } from 'next';
import { requireUserPage } from '@/server/auth';
import { ensureBuddy } from '@/server/buddy';
import { getBalance } from '@/server/credits';
import { buddyAccess } from '@/server/buddy-plans';
import { BuddyBuilder } from '@/components/buddy/builder';

export const metadata: Metadata = { title: 'Buddy room', robots: { index: false } };

/** The control room. First visit creates the account's buddy on the spot. */
export default async function BuddyPage() {
  const user = await requireUserPage('/buddy');
  const [buddy, balance, access] = await Promise.all([ensureBuddy(user.id), getBalance(user.id),buddyAccess(user.id)]);
  return <BuddyBuilder initial={buddy} balance={balance} access={access} />;
}
