import { cn } from '@/lib/cn';

/** Order status. Colour only where something needs the customer's attention. */
const TONES: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Waiting for payment', cls: 'text-warn' },
  paid: { label: 'Paid', cls: 'text-bone-2' },
  fulfilled: { label: 'Complete', cls: 'text-bone' },
  failed: { label: 'Payment failed', cls: 'text-danger' },
  expired: { label: 'Not completed', cls: 'text-mute' },
  refunded: { label: 'Refunded', cls: 'text-bone-2' },
};

export function orderStatusLabel(status: string) {
  return TONES[status]?.label ?? status.charAt(0).toUpperCase() + status.slice(1);
}

export function OrderStatusBadge({ status, className }: { status: string; className?: string }) {
  const cls = TONES[status]?.cls ?? 'text-bone-2';
  return <span className={cn('inline-flex h-6 shrink-0 items-center rounded-[4px] bg-ink-4 px-2 text-[12px] font-semibold', cls, className)}>{orderStatusLabel(status)}</span>;
}
