/**
 * Sponsorship outreach templates filled from the kit (client-safe). Only data the creator entered is
 * used — a missing stat simply leaves its sentence out. Bracketed slots are for the creator to fill.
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

export function outreachTemplates(kit: KitView, ctx: OutreachContext): OutreachTemplate[] {
  const brand = slot(ctx.brandName, 'Brand');
  const hi = ctx.contactName.trim() ? `Hi ${ctx.contactName.trim()},` : 'Hi there,';
  const campaign = slot(ctx.campaign, 'product / campaign');
  const stats = headlineStats(kit);
  const what = kit.categories.length ? kit.categories.slice(0, 3).join(', ') : kit.tagline || '[what you stream]';
  const kitLine = ctx.kitUrl ? `My media kit (audience, rates, past partners): ${ctx.kitUrl}` : 'I’ve attached my media kit with audience details and rates.';
  const statsBlock = stats.length ? `\nA quick snapshot (self-reported${kit.platforms[0]?.asOf ? `, as of ${kit.platforms[0].asOf}` : ''}):\n${stats.map((s) => `• ${s}`).join('\n')}\n` : '';
  const audienceLine = kit.audience?.age.length
    ? (() => {
        const top = [...kit.audience.age].sort((a, b) => b.percent - a.percent)[0];
        return ` ${top.display} of my audience is ${top.label}.`;
      })()
    : '';
  const pastPartners = kit.partnerships.slice(0, 3).map((p) => p.brand);
  const partnersLine = pastPartners.length ? `I’ve previously worked with ${pastPartners.join(', ')}.` : '';
  const priced = (kit.rates?.items ?? []).filter((r) => r.amount !== null).sort((a, b) => (a.amount as number) - (b.amount as number));
  const lowest = priced[0];
  const rateLines = kit.rates?.items.length ? kit.rates.items.slice(0, 6).map((r) => `• ${r.deliverable}${r.platform ? ` (${r.platform})` : ''}: ${r.price}`).join('\n') : '';
  const pkgLines = kit.rates?.packages.length ? kit.rates.packages.map((p) => `• ${p.name}: ${p.price}${p.includes ? ` — ${p.includes}` : ''}`).join('\n') : '';
  const name = kit.displayName;

  return [
    {
      kind: 'cold-pitch',
      title: 'Cold pitch',
      channel: 'Email',
      subject: `${name} × ${brand} — partnership idea`,
      body: `${hi}

I’m ${name}${kit.handle ? ` (@${kit.handle})` : ''}, a creator focused on ${what}.${audienceLine} I think ${campaign} would land naturally with my community, and I’d love to explore a partnership with ${brand}.
${statsBlock}
${partnersLine ? `${partnersLine}\n\n` : ''}${lowest ? `Sponsored placements start at ${lowest.price.replace(/^from /, '')}; ` : ''}happy to shape something around your goals — a dedicated segment, an integration, or a longer run.

${kitLine}

Would you be open to a quick call next week?

${signature(kit)}`,
    },
    {
      kind: 'follow-up',
      title: 'Follow-up',
      channel: 'Email / DM',
      subject: `Re: ${name} × ${brand}`,
      body: `${hi}

Following up on my note about ${campaign}. I know inboxes get busy — if partnerships aren’t a fit right now, no worries at all.

If it’s useful, I can put together a one-off test (a single sponsored segment) so you can see how my audience responds before committing to more.

${ctx.kitUrl ? `Kit again for reference: ${ctx.kitUrl}\n\n` : ''}Thanks,
${signature(kit)}`,
    },
    {
      kind: 'rate-card-reply',
      title: 'Rate card reply',
      channel: 'Email',
      subject: `Rates — ${name} × ${brand}`,
      body: `${hi}

Thanks for reaching out about ${campaign}! Here are my current rates${kit.rates ? ` (${kit.rates.currency})` : ''}:

${rateLines || '[add your rates in the Rate card section]'}
${pkgLines ? `\nPackages:\n${pkgLines}\n` : ''}${kit.rates?.terms ? `\n${kit.rates.terms}\n` : ''}
Every campaign is a little different, so I’m happy to adjust deliverables to fit your budget and timeline. What dates are you targeting?

${signature(kit)}`,
    },
    {
      kind: 'recap',
      title: 'Post-campaign recap',
      channel: 'Email',
      subject: `${campaign} recap — ${name}`,
      body: `${hi}

Thanks again for partnering with me on ${campaign} — it was a great fit for the community.

Results (from my platform analytics):
• Deliverables completed: [list]
• Views / impressions: [number]
• Clicks / code uses: [number]
• Notable chat & community reactions: [highlights]

Screenshots of the analytics are attached. I’d love to talk about what a next round could look like${kit.rates?.packages.length ? ` — my ${kit.rates.packages[0].name} package would be a natural next step` : ''}.

${signature(kit)}`,
    },
  ];
}
