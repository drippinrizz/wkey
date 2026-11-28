'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { adminFetch, errorText } from '@/components/admin/api';

/** Inline decision controls for the creator-market admin page. */

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function DecideButtons({ productId, reviewStatus }: { productId: string; reviewStatus: string }) {
  const { busy, error, run } = useAction();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  if (reviewStatus === 'approved') {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={() => {
            const r = prompt('Delist this listing? Buyers keep their downloads. Reason (shown to the creator):');
            if (r === null) return;
            void run(() => adminFetch('/api/admin/market/decide', 'POST', { productId, decision: 'delisted', reason: r || undefined }));
          }}
        >
          Delist
        </Button>
        {error && <span className="text-[12px] text-danger">{error}</span>}
      </div>
    );
  }

  if (reviewStatus !== 'pending_review') return null;

  if (rejecting) {
    return (
      <form
        className="flex flex-col items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => adminFetch('/api/admin/market/decide', 'POST', { productId, decision: 'rejected', reason }));
        }}
      >
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="What must the creator fix?"
          required
          rows={2}
          className="w-64 rounded-[6px] border border-line bg-ink px-2.5 py-1.5 text-[13px] text-bone outline-none focus:border-bone-2"
        />
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" type="submit" disabled={busy || !reason.trim()}>
            {busy ? 'Sending…' : 'Reject with reason'}
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => setRejecting(false)}>
            Cancel
          </Button>
        </div>
        {error && <span className="text-[12px] text-danger">{error}</span>}
      </form>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => void run(() => adminFetch('/api/admin/market/decide', 'POST', { productId, decision: 'approved' }))}>
          {busy ? 'Working…' : 'Approve'}
        </Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => setRejecting(true)}>
          Reject
        </Button>
      </div>
      {error && <span className="text-[12px] text-danger">{error}</span>}
    </div>
  );
}

export function ReportActions({ reportId, status }: { reportId: string; status: string }) {
  const { busy, error, run } = useAction();
  if (status === 'resolved' || status === 'dismissed') return null;
  const act = (next: 'investigating' | 'resolved' | 'dismissed') => {
    const notes = next === 'investigating' ? undefined : (prompt('Resolution notes (optional):') ?? undefined);
    void run(() => adminFetch('/api/admin/market/reports', 'POST', { reportId, status: next, notes }));
  };
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-1.5">
        {status === 'open' && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('investigating')}>
            Investigate
          </Button>
        )}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => act('resolved')}>
          Resolve
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('dismissed')}>
          Dismiss
        </Button>
      </div>
      {error && <span className="text-[12px] text-danger">{error}</span>}
    </div>
  );
}

export function CreatorAppActions({ userId, status }: { userId: string; status: string }) {
  const { busy, error, run } = useAction();
  const act = (decision: 'approved' | 'rejected' | 'suspended' | 'reinstated', needsReason: boolean) => {
    const reason = needsReason ? prompt('Reason (shown to the creator):') : undefined;
    if (needsReason && reason === null) return;
    if (needsReason && !reason?.trim()) return;
    void run(() => adminFetch('/api/admin/market/creators', 'POST', { userId, decision, reason: reason || undefined }));
  };
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-1.5">
        {status === 'pending' && (
          <>
            <Button size="sm" disabled={busy} onClick={() => act('approved', false)}>
              {busy ? 'Working…' : 'Approve'}
            </Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => act('rejected', true)}>
              Reject
            </Button>
          </>
        )}
        {(status === 'active' || status === 'pending') && (
          <Button size="sm" variant="danger" disabled={busy} onClick={() => act('suspended', true)}>
            Suspend
          </Button>
        )}
        {status === 'suspended' && (
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => act('reinstated', false)}>
            Reinstate
          </Button>
        )}
      </div>
      {error && <span className="text-[12px] text-danger">{error}</span>}
    </div>
  );
}

/** Compact AI verdict line for queue cards. */
export function AiVerdict({ ai }: { ai: { reviewer: string; verdict: string; riskScore: number | null; reasons: string[]; summary: string } | null }) {
  if (!ai) return <span className="text-[12px] text-mute">AI: not screened</span>;
  const tone = ai.verdict === 'rejected' ? 'text-danger' : ai.verdict === 'flagged' || ai.verdict === 'error' ? 'text-warn' : 'text-bone-2';
  return (
    <div className="text-[12px]">
      <span className={tone}>
        AI {ai.reviewer === 'heuristic' ? '(baseline)' : ''}: {ai.verdict}
        {ai.riskScore !== null ? ` · risk ${ai.riskScore}` : ''}
      </span>
      {ai.reasons.length > 0 && <span className="text-mute"> · {ai.reasons.slice(0, 4).join(', ')}</span>}
      {ai.summary && <div className="mt-0.5 text-mute">{ai.summary}</div>}
    </div>
  );
}

export function PayoutActions({ payoutId, status }: { payoutId: string; status: string }) {
  const { busy, error, run } = useAction();
  if (status !== 'requested') return null;
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-1.5">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => {
            if (!confirm('Mark this payout as sent? (Send it from PayPal test mode first.)')) return;
            void run(() => adminFetch('/api/admin/market/payouts', 'POST', { payoutId, status: 'paid' }));
          }}
        >
          Mark paid
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            const note = prompt('Why did it fail? (shown to the creator)') ?? undefined;
            void run(() => adminFetch('/api/admin/market/payouts', 'POST', { payoutId, status: 'failed', note }));
          }}
        >
          Mark failed
        </Button>
      </div>
      {error && <span className="text-[12px] text-danger">{error}</span>}
    </div>
  );
}
