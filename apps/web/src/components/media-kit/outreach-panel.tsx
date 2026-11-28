'use client';
import { useMemo, useState } from 'react';
import type { KitView } from '@/lib/media-kit/present';
import { outreachTemplates, type OutreachContext } from '@/lib/media-kit/outreach';
import { copyText } from '@/components/widgets/api';
import { buttonClass } from '@/components/ui/button';
import { cn } from '@/lib/cn';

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
      className={buttonClass('secondary', 'sm')}
    >
      {done ? 'Copied' : label}
    </button>
  );
}

/** Sponsorship email / DM templates filled from the kit. Only data the creator entered is used. */
export function OutreachPanel({ kit, kitUrl }: { kit: KitView; kitUrl: string | null }) {
  const [ctx, setCtx] = useState<Omit<OutreachContext, 'kitUrl'>>({ brandName: '', contactName: '', campaign: '' });
  const templates = useMemo(() => outreachTemplates(kit, { ...ctx, kitUrl: kitUrl ?? '' }), [kit, ctx, kitUrl]);
  const [active, setActive] = useState(0);
  const t = templates[active];
  const input = 'h-10 w-full min-w-0 rounded-[6px] border border-line bg-ink-2 px-3 text-[14px] text-bone placeholder:text-mute-2 outline-none focus:border-bone-2';
  const labelCls = 'text-[13px] font-medium text-bone-2';

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[14px] text-bone-2">Fill in who you’re writing to, pick an email, then copy it into your mail app. The numbers come from your kit.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Brand</span>
          <input className={input} value={ctx.brandName} placeholder="Acme Peripherals" onChange={(e) => setCtx({ ...ctx, brandName: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Contact’s first name</span>
          <input className={input} value={ctx.contactName} placeholder="Optional" onChange={(e) => setCtx({ ...ctx, contactName: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Product or campaign</span>
          <input className={input} value={ctx.campaign} placeholder="Their new headset" onChange={(e) => setCtx({ ...ctx, campaign: e.target.value })} />
        </label>
      </div>
      {!kitUrl && <p className="-mt-2 text-[13px] text-mute">Your kit isn’t published, so the emails say the PDF is attached. Publish it to put the link in instead.</p>}
      <div role="tablist" aria-label="Email templates" className="flex flex-wrap gap-1 self-start rounded-[6px] bg-ink-2 p-0.5">
        {templates.map((x, i) => (
          <button
            key={x.kind}
            role="tab"
            aria-selected={i === active}
            type="button"
            onClick={() => setActive(i)}
            className={cn('h-8 rounded-[5px] px-3 text-[14px] font-medium transition-colors', i === active ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}
          >
            {x.title}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-mute">{t.channel}</span>
          <div className="flex gap-1.5">
            <CopyButton text={t.subject} label="Copy subject" />
            <CopyButton text={t.body} label="Copy email" />
          </div>
        </div>
        <div className="rounded-[6px] bg-ink-2 px-3 py-2.5 text-[14px]">
          <span className="text-mute">Subject: </span>
          {t.subject}
        </div>
        <textarea readOnly value={t.body} rows={18} aria-label="Email text" className="w-full rounded-[6px] bg-ink-2 p-3 text-[14px] leading-relaxed text-bone-2 outline-none focus:ring-1 focus:ring-bone-2" />
        <p className="text-[13px] text-mute">Replace the parts in [brackets] before you send.</p>
      </div>
    </div>
  );
}
