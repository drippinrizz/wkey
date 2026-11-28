/**
 * Sponsorship outreach templates filled from the kit (client-safe). Only data the creator entered is
 * used — a missing stat simply leaves its sentence out. Bracketed slots are for the creator to fill.
 *
 * Copy rules: short, plain, written the way a creator would type it. No filler openers, no em dashes,
 * no three-item sales lists.
 */
import type { KitView } from './present';

export type OutreachKind = 'cold-pitch' | 'follow-up' | 'rate-card-reply' | 'recap';

export interface OutreachContext {
  /** brand being pitched, e.g. "Razer" */
  brandName: string;
  /** person at the brand */
  contactName: string;
  /** campaign / product being discussed */
  campaign: string;
  /** public kit URL (if published) */
  kitUrl: string;
}

export interface OutreachTemplate {
  kind: OutreachKind;
  title: string;
  channel: string;
  subject: string;
  body: string;
}

const slot = (v: string, fallback: string) => (v.trim() ? v.trim() : `[${fallback}]`);

/** "A", "A and B" (two at most, so it reads like a sentence, not a list) */
const pair = (items: string[]) => (items.length > 1 ? `${items[0]} and ${items[1]}` : (items[0] ?? ''));

const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

function headlineStats(kit: KitView, max = 3): string[] {
  const lines: string[] = [];
  for (const p of kit.platforms) {
    const main = p.stats.find((s) => s.key === 'followers') ?? p.stats[0];
    if (!main) continue;
    const extra = p.stats.find((s) => s.key === 'avgLiveViewers' || s.key === 'avgViewsPerVideo');
    lines.push(`${p.label}: ${main.value} ${main.label.toLowerCase()}${extra && extra !== main ? `, ${extra.value} ${extra.label.toLowerCase()}` : ''}`);
    if (lines.length >= max) break;
  }
  return lines;
}

function signature(kit: KitView): string {
  const lines = [kit.displayName];
  if (kit.handle) lines.push(`@${kit.handle}`);
  if (kit.contact?.email) lines.push(kit.contact.email);
  return lines.join('\n');
}

/** Joins paragraphs, dropping the empty ones a missing stat leaves behind. */
const paragraphs = (...parts: (string | false | null | undefined)[]) => parts.filter((p): p is string => !!p && p.trim() !== '').join('\n\n');

export function outreachTemplates(kit: KitView, ctx: OutreachContext): OutreachTemplate[] {
  const brand = slot(ctx.brandName, 'Brand');
  const hi = ctx.contactName.trim() ? `Hi ${ctx.contactName.trim()},` : 'Hi,';
  const campaign = slot(ctx.campaign, 'product or campaign');
  const name = kit.displayName;
  const stats = headlineStats(kit);
  const asOf = kit.platforms.find((p) => p.stats.length && p.asOf)?.asOf;

  const intro = `I’m ${name}${kit.handle ? ` (@${kit.handle})` : ''}. ${
    kit.categories.length ? `I mostly stream ${pair(kit.categories)}.` : kit.tagline ? sentence(kit.tagline) : 'I stream [what you stream].'
  }`;
  const audienceLine = kit.audience?.age.length
    ? (() => {
        const top = [...kit.audience.age].sort((a, b) => b.percent - a.percent)[0];
        return `${top.display} of my audience is ${top.label}.`;
      })()
    : '';
  const statsBlock = stats.length ? `My numbers right now (self-reported${asOf ? `, as of ${asOf}` : ''}):\n${stats.map((s) => `• ${s}`).join('\n')}` : '';
  const pastPartners = kit.partnerships.slice(0, 2).map((p) => p.brand);
  const partnersLine = pastPartners.length ? `I’ve done sponsored work with ${pair(pastPartners)} before.` : '';
  const priced = (kit.rates?.items ?? []).filter((r) => r.amount !== null).sort((a, b) => (a.amount as number) - (b.amount as number));
  const lowest = priced[0];
  const rateLine = lowest ? `My rates start at ${lowest.price.replace(/^from /, '')}.` : '';
  const kitLine = ctx.kitUrl ? `My media kit, with audience numbers and rates: ${ctx.kitUrl}` : 'I’ve attached my media kit with my audience numbers and rates.';
  const rateLines = kit.rates?.items.length ? kit.rates.items.slice(0, 6).map((r) => `• ${r.deliverable}${r.platform ? ` (${r.platform})` : ''}: ${r.price}`).join('\n') : '';
  const pkgLines = kit.rates?.packages.length ? kit.rates.packages.map((p) => `• ${p.name}: ${p.price}${p.includes ? `. Includes ${p.includes}` : ''}`).join('\n') : '';
  const firstPackage = kit.rates?.packages[0];

  return [
    {
      kind: 'cold-pitch',
      title: 'First email',
      channel: 'Email',
      subject: `Sponsorship idea for ${brand}`,
      body: paragraphs(
        hi,
        [intro, audienceLine].filter(Boolean).join(' '),
        `I’d like to feature ${campaign} on my channel. Is ${brand} booking creator sponsorships this quarter?`,
        statsBlock,
        [partnersLine, rateLine].filter(Boolean).join(' '),
        kitLine,
        'Could we set up a 15-minute call next week?',
        signature(kit),
      ),
    },
    {
      kind: 'follow-up',
      title: 'Follow-up',
      channel: 'Email or DM',
      subject: `Re: Sponsorship idea for ${brand}`,
      body: paragraphs(
        hi,
        `Following up on my email about ${campaign}. If the timing’s wrong, just let me know and I’ll stop following up.`,
        'If you’d like to test it first, I can do a single sponsored segment so you can see the results before booking more.',
        ctx.kitUrl && `Here’s my media kit again: ${ctx.kitUrl}`,
        `Thanks,\n${signature(kit)}`,
      ),
    },
    {
      kind: 'rate-card-reply',
      title: 'Reply with rates',
      channel: 'Email',
      subject: `My rates for ${campaign}`,
      body: paragraphs(
        hi,
        `Thanks for getting in touch about ${campaign}. Here are my current rates${kit.rates ? ` in ${kit.rates.currency}` : ''}:`,
        rateLines || '[Add your rates in the Rates section of your media kit]',
        pkgLines && `Packages:\n${pkgLines}`,
        kit.rates?.terms,
        'I can change the deliverables to fit your budget. When do you want it to go live?',
        signature(kit),
      ),
    },
    {
      kind: 'recap',
      title: 'Results recap',
      channel: 'Email',
      subject: `${campaign} results`,
      body: paragraphs(
        hi,
        `Thanks for working with me on ${campaign}. Here’s how it went, from my platform analytics:`,
        ['• Delivered: [what you posted, and when]', '• Views or impressions: [number]', '• Clicks or code uses: [number]', '• What chat said: [two or three real comments]'].join('\n'),
        'Screenshots of the analytics are attached.',
        firstPackage ? `If you want to run it again, my ${firstPackage.name} package is ${firstPackage.price}.` : 'Let me know if you want to run it again.',
        signature(kit),
      ),
    },
  ];
}
