'use client';
import { useState } from 'react';
import type { BuddyPlanId } from '@/lib/buddy/plans';
import { Button } from '@/components/ui/button';

export function PlanButton({action, plan, label}:{action:'manage'|'subscribe';plan?:BuddyPlanId;label:string}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  return <div>
    <Button disabled={busy} onClick={async () => {
      setBusy(true); setError('');
      try {
        const response=await fetch('/api/buddy/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,plan})});
        const data=await response.json();
        if (!response.ok || !data.url) throw new Error(data?.error?.message ?? 'Could not open billing.');
        window.location.assign(data.url);
      } catch(e) { setError(e instanceof Error ? e.message : 'Could not open billing.'); setBusy(false); }
    }}>{busy ? 'Opening…' : label}</Button>
    {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
  </div>;
}
