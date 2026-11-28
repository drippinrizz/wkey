import { HostedSource } from '@/components/widgets/hosted-source';

/**
 * /s/<token> — the URL creators paste into OBS / Streamlabs as a Browser Source.
 * Rendering is fully client-side (polling GET /api/s/<token>); the server only ships the shell.
 */
export default async function HostedSourcePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <HostedSource token={token} />;
}
