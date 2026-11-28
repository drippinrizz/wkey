'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { adminFetch, errorText } from './api';

export function RequeueButton({ id }: { id: string }) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [err, setErr] = useState<string | null>(null);
  return (
    <button
      type="button"
      disabled={state === 'busy' || state === 'done'}
      title={err ?? 'Put this job back on the render queue'}
      onClick={async () => {
        setState('busy');
        try {
          await adminFetch(`/api/admin/exports/${id}/requeue`, 'POST');
          setState('done');
          router.refresh();
        } catch (e) {
          setErr(errorText(e));
          setState('error');
        }
      }}
      className="text-[13px] font-medium text-bone-2 hover:text-bone hover:underline hover:underline-offset-4 disabled:text-mute disabled:no-underline"
    >
      {state === 'busy' ? 'Queuing…' : state === 'done' ? 'Queued' : state === 'error' ? <span className="text-danger">Couldn’t requeue</span> : 'Requeue'}
    </button>
  );
}
