import { cn } from '@/lib/cn';

const TONES: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'border border-warn/60 text-warn' },
  paid: { label: 'Paid', cls: 'border border-acid/60 text-acid' },
  fulfilled: { label: 'Complete', cls: 'bg-acid text-acid-ink' },
  failed: { label: 'Failed', cls: 'border border-danger/60 text-danger' },
  expired: { label: 'Abandoned', cls: 'border border-line-2 text-mute' },
  refunded: { label: 'Refunded', cls: 'border border-line-2 text-bone-2' },
};

export function OrderStatusBadge({ status, className }: { status: string; className?: string }) {
  const t = TONES[status] ?? { label: status, cls: 'border border-line-2 text-mute' };
  return <span className={cn('inline-flex h-5 items-center rounded-xs px-1.5 font-mono text-[10px] uppercase tracking-[0.12em]', t.cls, className)}>{t.label}</span>;
}
