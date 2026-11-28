'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/primitives';
import { adminFetch, errorText } from '@/components/admin/api';
import { cn } from '@/lib/cn';

/** Verified-purchase reviews on a product page. Reads are public; writing needs ownership. */

interface Review {
  id: string;
  rating: number;
  body: string;
  authorName: string;
  createdAt: string;
  mine: boolean;
}

interface ReviewsPayload {
  reviews: Review[];
  rating: { average: number; count: number } | null;
  canReview: boolean;
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-[14px] leading-none', className)} aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden className={i <= Math.round(value) ? 'text-acid' : 'text-ink-4'}>
          ★
        </span>
      ))}
    </span>
  );
}

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? 's' : ''}`}
          onClick={() => onChange(i)}
          className={cn('text-[22px] leading-none transition-colors', i <= value ? 'text-acid' : 'text-ink-4 hover:text-bone-2')}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export function ProductReviews({ slug }: { slug: string }) {
  const [data, setData] = useState<ReviewsPayload | null>(null);
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await adminFetch<ReviewsPayload>(`/api/products/${encodeURIComponent(slug)}/reviews`));
    } catch {
      setData({ reviews: [], rating: null, canReview: false });
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) return <div className="h-24 animate-pulse rounded-[8px] bg-ink-2" aria-hidden />;
  const mine = data.reviews.find((r) => r.mine);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await adminFetch(`/api/products/${encodeURIComponent(slug)}/reviews`, 'POST', { rating, body });
      setWriting(false);
      setBody('');
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="reviews-title" className="display text-3xl">
            Reviews
          </h2>
          {data.rating ? (
            <p className="mt-2 flex items-center gap-2 text-[15px] text-bone-2">
              <Stars value={data.rating.average} />
              <span className="font-semibold text-bone">{data.rating.average.toFixed(1)}</span>
              from {data.rating.count} buyer{data.rating.count === 1 ? '' : 's'}
            </p>
          ) : (
            <p className="mt-2 text-[15px] text-mute">No reviews yet.</p>
          )}
        </div>
        {data.canReview && !writing && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (mine) {
                setRating(mine.rating);
                setBody(mine.body);
              }
              setWriting(true);
            }}
          >
            {mine ? 'Edit your review' : 'Write a review'}
          </Button>
        )}
      </div>

      {writing && (
        <form
          className="mt-5 flex max-w-xl flex-col gap-4 rounded-[8px] bg-ink-2 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <StarPicker value={rating} onChange={setRating} />
          <Field label="Your review" hint="What did you use it for, and how did it hold up?">
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={4} />
          </Field>
          {error && <p className="text-[13px] text-danger">{error}</p>}
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} type="submit">
              {busy ? 'Posting…' : 'Post review'}
            </Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => setWriting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {data.reviews.length > 0 && (
        <ul className="mt-6 max-w-2xl border-t border-line">
          {data.reviews.map((r) => (
            <li key={r.id} className="border-b border-line py-4">
              <div className="flex items-center gap-3">
                <Stars value={r.rating} />
                <span className="text-[14px] font-semibold text-bone">{r.authorName}</span>
                {r.mine && <span className="text-[12px] text-mute">(you)</span>}
                <span className="ml-auto text-[13px] text-mute">{new Date(r.createdAt).toLocaleDateString()}</span>
              </div>
              {r.body && <p className="mt-2 whitespace-pre-wrap text-[15px] text-bone-2">{r.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "Report this asset" — one-shot form for creator listings. */
export function ReportAsset({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('stolen_content');
  const [description, setDescription] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  if (state === 'done') return <p className="text-[13px] text-mute">Thanks — the report is with our moderators.</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-[13px] text-mute underline decoration-line-2 underline-offset-4 hover:text-bone-2">
        Report this asset
      </button>
    );
  return (
    <form
      className="flex max-w-md flex-col gap-3 rounded-[8px] bg-ink-2 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setState('busy');
        try {
          await adminFetch(`/api/products/${encodeURIComponent(slug)}/report`, 'POST', { reason, description });
          setState('done');
        } catch (err) {
          setError(errorText(err));
          setState('error');
        }
      }}
    >
      <div className="text-[14px] font-semibold">Report this asset</div>
      <select value={reason} onChange={(e) => setReason(e.target.value)} className="h-9 rounded-[6px] border border-line bg-ink-2 px-2 text-[14px] text-bone">
        <option value="stolen_content">Stolen or reposted content</option>
        <option value="malware">Suspicious or unsafe files</option>
        <option value="misleading">Misleading listing</option>
        <option value="inappropriate">Inappropriate content</option>
        <option value="other">Something else</option>
      </select>
      <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={3} placeholder="Anything that helps us check it (links, details)" />
      {state === 'error' && <p className="text-[13px] text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" type="submit" disabled={state === 'busy'}>
          {state === 'busy' ? 'Sending…' : 'Send report'}
        </Button>
        <Button size="sm" variant="ghost" type="button" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
