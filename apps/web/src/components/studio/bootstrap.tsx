'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, errorMessage, uploadImage } from '@/lib/studio/client';
import { clearDraft, migrateLocalImages, readDraft } from '@/lib/studio/local-store';
import { KeycapMark } from '@/components/site/logo';
import { Btn, Spinner } from './ui';

/**
 * Creates the cloud project (optionally from the anonymous local draft — local images are
 * uploaded first) and replaces the URL with the editor. Runs client-side so link prefetching
 * can never create projects.
 */
export function ProjectBootstrap({ templateId, templateName, migrate }: { templateId: string; templateName: string; migrate: boolean }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [step, setStep] = useState(migrate ? 'Moving your draft into your account…' : 'Opening the studio…');
  const started = useRef(false);

  const run = async () => {
    setError('');
    try {
      const draft = migrate ? readDraft(templateId) : null;
      let document = draft?.document;
      if (document) {
        setStep('Uploading your images…');
        document = await migrateLocalImages(document, async (blob) => (await uploadImage(blob, 'upload', 'draft-image')).url);
      }
      setStep(draft ? 'Saving your project…' : 'Opening the studio…');
      const { id } = await api<{ id: string }>('/api/projects', { method: 'POST', json: { templateId, name: draft?.name || undefined, document } });
      if (draft) clearDraft(templateId);
      router.replace(`/studio/${id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid h-dvh place-items-center bg-ink px-6 text-center" data-testid="bootstrap">
      <div className="flex max-w-sm flex-col items-center gap-5">
        <KeycapMark size={40} />
        <div className="display text-4xl">{templateName}</div>
        {error ? (
          <>
            <p className="text-sm text-danger" role="alert">{error}</p>
            <div className="flex gap-2">
              <Btn variant="primary" onClick={() => void run()}>Try again</Btn>
              <Link href="/projects" className="inline-flex h-7 items-center rounded-xs border border-line-2 px-2.5 font-mono text-[10.5px] uppercase tracking-[0.1em] hover:border-bone-2">My projects</Link>
            </div>
          </>
        ) : (
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-mute">
            <Spinner className="text-acid" /> {step}
          </p>
        )}
      </div>
    </div>
  );
}
