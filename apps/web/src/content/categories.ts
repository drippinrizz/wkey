/**
 * Editorial copy for category landing pages (/shop/[category]).
 * Titles/SEO come from the DB (falling back to CATEGORIES); this adds the intro, FAQ and cross-links.
 */
import type { FaqItem } from '@/lib/seo';

export interface CategoryContent {
  /** short display name for the giant headline (fits on 2 lines) */
  headline: string[];
  intro: string[];
  tools: string[];
  guides: string[];
  faq: FaqItem[];
}

export const CATEGORY_CONTENT: Record<string, CategoryContent> = {
  'stream-essentials': {
    headline: ['Stream', 'essentials'],
    intro: [
      'Everything viewers see while you are live: transparent overlays that frame your camera without covering the game, webcam frames, alerts, and the screens that hold the room before, during and after a stream.',
      'Each pack is an original WKeyClub design you customize in the browser. Your handle, colors and fonts come from your Brand Vault, and everything exports for OBS, Streamlabs, Twitch, Kick and YouTube Live.',
    ],
    tools: ['overlay-builder', 'stream-screens', 'widgets'],
    guides: ['obs-overlay', 'obs-stream-screens', 'kick-setup'],
    faq: [
      {
        q: 'Do these overlays work with OBS and Streamlabs?',
        a: 'Yes. Static pieces export as transparent PNGs for an Image source, and live pieces come as hosted browser-source URLs. Both work in OBS Studio and Streamlabs Desktop.',
      },
      {
        q: 'Can I use them on Kick and YouTube as well as Twitch?',
        a: 'Yes. Overlays live in your OBS scenes, so they look the same wherever you stream. The license covers every platform you stream to.',
      },
      { q: 'Can I try before buying?', a: 'Every template opens in the studio for free, with your own handle and colors. Premium exports show a preview watermark until you buy.' },
      {
        q: 'What if my camera is a different size?',
        a: 'Webcam frames come at 4:3 and 16:9, and you can move and resize the frame in the studio. The OBS overlay guide shows how to fit your camera into it.',
      },
    ],
  },
  'content-creation': {
    headline: ['Content', 'creation'],
    intro: [
      'Thumbnails, end screens, closing cards and social graphics for the work you publish after the stream. Built for the size people actually see them — a thumbnail in a phone feed, a closing card in the last two seconds of a Short.',
      'Pair them with clips from ChatClipThat: it finds the moments, WKeyClub makes them look like your channel.',
    ],
    tools: ['thumbnail-maker', 'closing-cards', 'social-graphics'],
    guides: [],
    faq: [
      { q: 'What size are the thumbnail templates?', a: '1280×720 (16:9), the size YouTube recommends. Exports come as PNG, JPG or WebP.' },
      {
        q: 'Can I reuse a thumbnail style for a whole series?',
        a: 'Yes — that is the point. Save the project, duplicate it per episode and change only the headline and image. Your brand fields stay consistent.',
      },
      {
        q: 'Do I own the thumbnails I make?',
        a: 'You can use everything you make in your own content, including monetized videos, forever. See the license page for the details on templates and resale.',
      },
    ],
  },
  'creator-branding': {
    headline: ['Creator', 'branding'],
    intro: [
      'Full identity kits for streamers who want to look like a brand, not a template: logo lockups, color and type systems, overlays, screens, panels and banners that all share one design language.',
      'Brand kits plug straight into your Brand Vault — set it once and every generator on WKeyClub, from thumbnails to media kits, inherits it.',
    ],
    tools: ['social-graphics', 'stream-screens', 'overlay-builder'],
    guides: ['twitch-panels', 'obs-overlay'],
    faq: [
      {
        q: 'What is included in a brand kit?',
        a: 'Each kit lists its contents on the product page. Typically: overlay and webcam frame, a full stream screen set, Twitch panels, channel banners and social templates, all in one style.',
      },
      {
        q: 'Is a brand kit a logo?',
        a: 'Kits include typographic lockups you customize with your name. They are templates, so other creators can use the same design — if you need an exclusive trademark, hire a designer for an original logo.',
      },
      { q: 'Can I change the colors?', a: 'Yes. Brand kits read your Brand Vault colors and fonts, so you can keep the layout and make the palette yours.' },
    ],
  },
  business: {
    headline: ['Business &', 'sponsorships'],
    intro: [
      'Media kits, rate cards and sponsorship decks that make it easy for a brand to say yes. Put your real numbers, past partners and packages in a layout brand managers can scan in thirty seconds.',
      'Share a hosted link that is always current, or export a PDF to attach to every pitch.',
    ],
    tools: ['media-kit'],
    guides: [],
    faq: [
      {
        q: 'What should a streamer media kit include?',
        a: 'A short bio, platforms and follower counts, average concurrent viewers, audience demographics, past partners and your packages with prices. One to two pages is plenty.',
      },
      { q: 'Can I export to PDF?', a: 'Yes. Every business template exports to PDF and can also be published as a hosted page you link in emails.' },
      { q: 'Do you fill in my stats?', a: 'No. You enter your own numbers from your platform dashboards. We never estimate or invent audience data.' },
    ],
  },
  widgets: {
    headline: ['Widgets &', 'utilities'],
    intro: [
      'Hosted OBS browser sources that do one job well: countdown timers, stream goal bars, tickers, social rotators, session timers and clocks — styled to match your overlay.',
      'Paste one URL into OBS. Change settings in WKeyClub and the widget on stream updates on its own, even from your phone mid-stream.',
    ],
    tools: ['widgets'],
    guides: ['obs-widgets', 'obs-browser-source', 'streamlabs'],
    faq: [
      {
        q: 'How do I add a widget to OBS?',
        a: 'Copy the widget URL from WKeyClub and add it in OBS as a Browser source with the width and height shown. The OBS widgets guide walks through every setting.',
      },
      { q: 'Do widgets slow down my stream?', a: 'They are lightweight pages drawn at 30 fps. Turn on “Shutdown source when not visible” in OBS for widgets that only appear on some scenes.' },
      { q: 'Is my widget URL private?', a: 'URLs are long and unguessable, and you can rotate or disable them at any time. Anyone with the URL can only view the widget, never change it.' },
    ],
  },
};

export function categoryContent(slug: string): CategoryContent {
  return (
    CATEGORY_CONTENT[slug] ?? {
      headline: [slug.replace(/-/g, ' ')],
      intro: [],
      tools: [],
      guides: [],
      faq: [],
    }
  );
}
