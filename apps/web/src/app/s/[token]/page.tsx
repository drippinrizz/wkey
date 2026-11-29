import { HostedBuddy } from '@/components/buddy/hosted-buddy';

/**
 * /s/<token> — the URL creators paste into OBS / Streamlabs as a Browser Source.
 * The buddy renders fully client-side (polling GET /api/s/<token>); the server only ships the shell.
 */
export default async function HostedBuddyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <HostedBuddy token={token} />;
}
