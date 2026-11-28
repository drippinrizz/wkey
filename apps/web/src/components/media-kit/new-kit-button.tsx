'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/components/widgets/api';

export function NewKitButton({ disabled, label = 'New media kit' }: { disabled?: boolean; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await apiFetch<{ kit: { id: string } }>('/api/media-kits', { method: 'POST', body: {} });
          if (res.ok) router.push(`/studio/media-kit/${res.data.kit.id}`);
          else {
            setError(res.error);
            setBusy(false);
          }
        }}
      >
        {busy ? 'Creating…' : label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
