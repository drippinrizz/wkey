import { cn } from '@/lib/cn';

/**
 * Fallback tile shown wherever a preview image is missing (or still loading):
 * a quiet neutral surface with the product name and, when given, what kind of thing it is.
 * Sized with container query units so it reads from a 96px cart thumbnail to a full gallery.
 * `style` and `index` are accepted for older call sites and ignored.
 */
export function Poster({ name, label, className }: { name: string; style?: string | null; label?: string; index?: string; className?: string }) {
  const meta = label?.trim();
  return (
    <div className={cn('absolute inset-0 overflow-hidden bg-ink-3 [container-type:size]', className)} aria-hidden>
      <div className="absolute inset-x-0 bottom-0 flex flex-col p-[6cqw] text-left">
        <span className="line-clamp-2 font-semibold leading-tight text-bone-2" style={{ fontSize: 'max(11px, min(5.2cqw, 28px))' }}>
          {name}
        </span>
        {meta && (
          <span className="mt-[1.5cqw] truncate text-mute" style={{ fontSize: 'max(10px, min(3.2cqw, 17px))' }}>
            {meta}
          </span>
        )}
      </div>
    </div>
  );
}
