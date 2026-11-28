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
      className="font-mono text-[10px] uppercase tracking-[0.1em] text-bone-2 hover:text-acid disabled:text-mute"
    >
      {state === 'busy' ? '…' : state === 'done' ? 'Queued' : state === 'error' ? <span className="text-signal">Failed</span> : 'Requeue'}
    </button>
  );
}
