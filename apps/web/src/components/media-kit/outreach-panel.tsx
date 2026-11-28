'use client';
import { useMemo, useState } from 'react';
import type { KitView } from '@/lib/media-kit/present';
import { outreachTemplates, type OutreachContext } from '@/lib/media-kit/outreach';
import { copyText } from '@/components/widgets/api';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
      className="h-8 rounded-xs border border-line-2 px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-bone-2 transition-colors hover:border-acid hover:text-acid"
    >
      {done ? 'Copied' : label}
    </button>
  );
}

/** Sponsorship email / DM templates filled from the kit — only data the creator entered is used. */
export function OutreachPanel({ kit, kitUrl }: { kit: KitView; kitUrl: string | null }) {
  const [ctx, setCtx] = useState<Omit<OutreachContext, 'kitUrl'>>({ brandName: '', contactName: '', campaign: '' });
  const templates = useMemo(() => outreachTemplates(kit, { ...ctx, kitUrl: kitUrl ?? '' }), [kit, ctx, kitUrl]);
  const [active, setActive] = useState(0);
  const t = templates[active];
  const input = 'h-10 w-full min-w-0 rounded-xs border border-line bg-ink-2 px-3 text-sm text-bone placeholder:text-mute-2 outline-none focus:border-acid';

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="label">Brand</span>
          <input className={input} value={ctx.brandName} placeholder="e.g. Acme Peripherals" onChange={(e) => setCtx({ ...ctx, brandName: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Contact name</span>
          <input className={input} value={ctx.contactName} placeholder="optional" onChange={(e) => setCtx({ ...ctx, contactName: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Product / campaign</span>
          <input className={input} value={ctx.campaign} placeholder="e.g. their new headset" onChange={(e) => setCtx({ ...ctx, campaign: e.target.value })} />
        </label>
      </div>
      {!kitUrl && <p className="text-xs text-mute">Publish your kit to include its link automatically; otherwise attach the PDF.</p>}
      <div role="tablist" aria-label="Templates" className="flex flex-wrap gap-1 border-b border-line">
        {templates.map((x, i) => (
          <button
            key={x.kind}
            role="tab"
            aria-selected={i === active}
            type="button"
            onClick={() => setActive(i)}
            className={`-mb-px border-b-2 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${i === active ? 'border-acid text-bone' : 'border-transparent text-mute hover:text-bone'}`}
          >
            {x.title}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="label">{t.channel}</span>
          <div className="flex gap-1.5">
            <CopyButton text={t.subject} label="Copy subject" />
            <CopyButton text={t.body} label="Copy message" />
          </div>
        </div>
        <div className="rounded-xs border border-line bg-ink-2 px-3 py-2 text-sm">
          <span className="text-mute">Subject: </span>
          {t.subject}
        </div>
        <textarea readOnly value={t.body} rows={16} className="w-full rounded-xs border border-line bg-ink-2 p-3 font-mono text-[12.5px] leading-relaxed text-bone-2 outline-none focus:border-acid" />
        <p className="text-xs text-mute">[Bracketed] parts are for you to fill in. Stats come only from what you entered in the kit.</p>
      </div>
    </div>
  );
}
