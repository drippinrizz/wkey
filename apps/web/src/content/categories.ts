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
    headline: ['Overlays and', 'stream screens'],
    intro: [
      'What viewers see while you’re live: transparent overlays that frame your camera and leave the game visible, webcam frames, Twitch panels, and the screens you show before, between and after streams.',
      'Each pack is an original WKeyClub design you edit in the browser. Your handle, colors and fonts come from your brand vault, and everything works in OBS Studio and Streamlabs for Twitch, Kick and YouTube.',
    ],
    tools: ['overlay-builder', 'stream-screens', 'widgets'],
    guides: ['obs-overlay', 'obs-stream-screens', 'kick-setup'],
    faq: [
      {
        q: 'Do these overlays work with OBS and Streamlabs?',
        a: 'Yes. Static pieces export as transparent PNGs for an image source, and live pieces come as hosted browser-source URLs. Both work in OBS Studio and Streamlabs Desktop.',
      },
      {
        q: 'Can I use them on Kick and YouTube as well as Twitch?',
        a: 'Yes. Overlays live in your OBS scenes, so they look the same wherever you stream. The license covers every platform you stream to.',
      },
      { q: 'Can I try before buying?', a: 'Yes. Every template opens in the editor for free, with your own handle and colors. Paid templates export with a preview watermark until you buy.' },
      {
        q: 'What if my camera is a different shape?',
        a: 'The editor marks the camera area on every overlay and webcam frame. In OBS, crop and scale your camera source to fill that area. The OBS overlay guide shows how.',
      },
    ],
  },
  'content-creation': {
    headline: ['Thumbnails and', 'end cards'],
    intro: [
      'Thumbnails, closing cards and channel banners for what you publish after the stream. Each one is laid out for the size people see it at: a thumbnail in a phone feed, a closing card in the last seconds of a Short.',
      'If you cut clips with ChatClipThat, these templates give them the same look as your channel.',
    ],
    tools: ['thumbnail-maker', 'closing-cards', 'social-graphics'],
    guides: [],
    faq: [
      { q: 'What size are the thumbnail templates?', a: '1280 × 720 (16:9), the size YouTube recommends. You can download a PNG, JPG or WebP.' },
      {
        q: 'Can I reuse a thumbnail style for a whole series?',
        a: 'Yes. Save the project, duplicate it for each episode and change only the headline and image. Your brand fields stay the same.',
      },
      {
        q: 'Do I own the thumbnails I make?',
        a: 'You can use everything you make in your own content, including monetized videos, with no time limit. The license page explains what you can do with the templates themselves.',
      },
    ],
  },
  'creator-branding': {
    headline: ['Brand', 'kits'],
    intro: [
      'A brand kit is every template in one style, sold together for less than the packs cost on their own. Depending on the style, that means an overlay, six stream screens, thumbnails, a closing card, channel banners and Twitch panels.',
      'Kits use your brand vault. Set your colors, fonts and handle once and every template in the kit picks them up, as do the other tools on WKeyClub.',
    ],
    tools: ['social-graphics', 'stream-screens', 'overlay-builder'],
    guides: ['twitch-panels', 'obs-overlay'],
    faq: [
      {
        q: 'What is included in a brand kit?',
        a: 'Each kit lists its templates on the product page. Most include an overlay and webcam frame, a set of six stream screens, thumbnails, a closing card, channel banners and Twitch panels, all in one style.',
      },
      {
        q: 'Is a brand kit a logo?',
        a: 'No. Kits show your name and logo from your brand vault, but they are templates that other creators can buy too. If you need a mark that is yours alone, hire a designer for an original logo.',
      },
      { q: 'Can I change the colors?', a: 'Yes. Kits read the colors and fonts in your brand vault, so you keep the layout and use your own palette.' },
    ],
  },
  business: {
    headline: ['Sponsorship and', 'media kits'],
    intro: [
      'Media kits, rate cards, sponsorship decks, proposals and campaign reports for working with brands. You add your own numbers, past partners and prices. Every figure starts as a placeholder, and nothing is filled in for you.',
      'Export a PDF to attach to your pitch email. The free media kit builder can also publish your kit as a page you link to.',
    ],
    tools: ['media-kit'],
    guides: [],
    faq: [
      {
        q: 'What should a streamer media kit include?',
        a: 'A short bio, platforms and follower counts, average concurrent viewers, audience demographics, past partners and your packages with prices. One to two pages is plenty.',
      },
      { q: 'Can I export to PDF?', a: 'Yes. Every sponsorship template exports to PDF, and multi-page documents export as one file. The media kit builder can also publish your kit as a hosted page.' },
      { q: 'Do you fill in my stats?', a: 'No. You enter your own numbers from your platform dashboards. We never estimate or invent audience data.' },
    ],
  },
  widgets: {
    headline: ['OBS', 'widgets'],
    intro: [
      'Hosted OBS browser sources: countdown timers, stream goal bars, tickers, a socials rotator, a session timer and a clock. Each widget comes in the look of one of the overlay styles.',
      'Add one URL to OBS. When you change a widget in WKeyClub, the one on stream updates too, even if you make the change from your phone.',
    ],
    tools: ['widgets'],
    guides: ['obs-widgets', 'obs-browser-source', 'streamlabs'],
    faq: [
      {
        q: 'How do I add a widget to OBS?',
        a: 'Copy the widget URL from WKeyClub and add it in OBS as a Browser source with the width and height shown. The OBS widgets guide covers each setting.',
      },
      { q: 'Do widgets slow down my stream?', a: 'They are small pages drawn at 30 fps. Turn on “Shutdown source when not visible” in OBS for widgets that only appear in some scenes.' },
      { q: 'Is my widget URL private?', a: 'URLs are long and hard to guess, and you can rotate or turn them off at any time. Anyone with the URL can only view the widget, never change it.' },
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
