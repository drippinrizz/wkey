/**
 * Landing-page content for each free WKeyClub generator (/tools/*).
 * Copy targets the search intent of each tool; specs reflect what the studio actually exports.
 */
import type { TemplateKind, ToolKey } from '@wkey/templates';
import type { FaqItem } from '@/lib/seo';

export interface ToolContent {
  slug: string;
  tool: ToolKey;
  /** template kinds shown in the gallery */
  kinds: TemplateKind[];
  /** short name used in nav / cards */
  name: string;
  /** what it makes, one line */
  makes: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  /** H1 lines; the last line is highlighted */
  h1: string[];
  intro: string;
  cta: { href: string; label: string };
  whatYouGet: { title: string; body: string }[];
  steps: { title: string; body: string }[];
  specs: { label: string; value: string }[];
  faq: FaqItem[];
  /** related shop category slug */
  category: string;
  /** related guide slugs */
  guides: string[];
  accent: 'acid' | 'signal' | 'cobalt' | 'bubble';
}

export const TOOLS: ToolContent[] = [
  {
    slug: 'thumbnail-maker',
    tool: 'thumbnail',
    kinds: ['thumbnail'],
    name: 'Thumbnail Maker',
    makes: 'YouTube gaming thumbnails at 1280×720',
    metaTitle: 'Free YouTube Gaming Thumbnail Maker — Online, No Watermark on Free Templates',
    metaDescription:
      'Make YouTube gaming thumbnails in your browser. Original templates in 10 styles, auto-fitting headlines, your brand colors applied automatically. Export 1280×720 PNG, JPG or WebP.',
    eyebrow: 'Free tool · Thumbnails',
    h1: ['YouTube gaming', 'thumbnail maker'],
    intro: 'Headlines that read at phone size, faces that pop, colors that are actually yours. Pick a layout, type the hook, drop in a screenshot — your Brand Vault fills in the rest.',
    cta: { href: '/studio/new?tool=thumbnail', label: 'Make a thumbnail' },
    whatYouGet: [
      { title: 'Layouts that survive 120px', body: 'Every template is tested at the size YouTube shows in search and suggested — big type, high contrast, one idea.' },
      { title: 'Auto-fitting headlines', body: 'Type a longer hook and the headline shrinks to fit its box instead of spilling off the edge.' },
      { title: 'Brand-aware by default', body: 'Your handle, colors and display font come from your Brand Vault, so a series of thumbnails looks like one channel.' },
      { title: 'Safe-area guides', body: 'The timestamp corner is marked so nothing important hides under the video length badge.' },
    ],
    steps: [
      { title: 'Pick a layout', body: 'Start from a free template or a premium style pack. Previews are always free to customize.' },
      { title: 'Type your hook', body: 'Headline, kicker, episode number. Upload a screenshot or a cut-out of your face.' },
      { title: 'Export', body: 'Download a 1280×720 PNG, JPG or WebP and upload it as your custom thumbnail.' },
    ],
    specs: [
      { label: 'Size', value: '1280×720 (16:9), export up to 2× for sharp previews' },
      { label: 'Formats', value: 'PNG · JPG · WebP' },
      { label: 'Fonts', value: '20 open-licensed families, rendered identically in preview and export' },
      { label: 'Price', value: 'Free templates export clean, unlimited. Premium styles preview free.' },
    ],
    faq: [
      {
        q: 'What size should a YouTube thumbnail be?',
        a: 'YouTube recommends 1280×720 pixels at a 16:9 ratio. Every WKeyClub thumbnail template is built on that canvas, so you never need to resize or crop.',
      },
      {
        q: 'Is the thumbnail maker really free?',
        a: 'Yes. Free templates export without a watermark and without limits. Premium templates are fully editable for free; you only pay if you want to export one without the preview watermark.',
      },
      { q: 'Can I use my own face or gameplay screenshot?', a: 'Upload any image you have the rights to use. It stays private to your account and is only used in your own projects.' },
      { q: 'Do I need Photoshop?', a: 'No. Everything runs in the browser, and the same renderer produces your export, so what you see in the editor is exactly what you download.' },
    ],
    category: 'content-creation',
    guides: [],
    accent: 'signal',
  },
  {
    slug: 'stream-screens',
    tool: 'stream-screens',
    kinds: ['stream-screen'],
    name: 'Stream Screens',
    makes: 'Starting Soon, BRB, Ending and Offline screens',
    metaTitle: 'Stream Starting Soon Screen Generator & Stream Ending Screen Maker',
    metaDescription:
      'Generate a matching set of Starting Soon, Be Right Back, Intermission, Just Chatting, Ending and Offline screens. Live countdowns as OBS browser sources. Free for Twitch, Kick and YouTube.',
    eyebrow: 'Free tool · Stream screens',
    h1: ['Starting Soon', '& ending screens', 'in one set'],
    intro:
      'Design one screen and get the whole set: Starting Soon, Be Right Back, Intermission, Just Chatting, Stream Ending and Offline — same frame, same type, swapped headline. Add a live countdown and paste one URL into OBS.',
    cta: { href: '/studio/new?tool=stream-screens', label: 'Generate my screens' },
    whatYouGet: [
      { title: 'Six screens, one system', body: 'Switching the screen type swaps the headline and keeps everything else locked, so your scenes always match.' },
      { title: 'Real countdowns', body: 'Countdown and clock widgets tick live inside OBS as a browser source — no plugin, no script.' },
      { title: 'Schedule built in', body: 'Your stream schedule from the Brand Vault drops onto Offline and Ending screens automatically.' },
      { title: 'Still or live', body: 'Export PNGs for an Image source, or use the hosted URL when you want moving parts.' },
    ],
    steps: [
      { title: 'Choose a style', body: 'Tactical, cozy, cyberpunk, editorial — ten styles, each with a full screen set.' },
      { title: 'Set your details', body: 'Handle, schedule and countdown length. Flip between screen types to check each one.' },
      { title: 'Add to OBS', body: 'Export 1920×1080 PNGs or copy the browser-source URL for a live countdown.' },
    ],
    specs: [
      { label: 'Size', value: '1920×1080, transparent where the design calls for it' },
      { label: 'Screens', value: 'Starting Soon · BRB · Intermission · Just Chatting · Ending · Offline' },
      { label: 'Formats', value: 'PNG · hosted OBS browser source' },
      { label: 'Works with', value: 'OBS Studio, Streamlabs Desktop, Twitch Studio, Kick, YouTube Live' },
    ],
    faq: [
      {
        q: 'How do I add a Starting Soon screen to OBS?',
        a: 'Create a scene called Starting Soon, add an Image source with the PNG (or a Browser source with your hosted URL for a live countdown) and size it to 1920×1080. The OBS stream screens guide walks through it step by step.',
      },
      {
        q: 'Does the countdown keep running if I switch scenes?',
        a: 'A countdown set to a target time always shows the right time left. A countdown set as a duration restarts when OBS reloads the source, so use a target time for your start-of-stream timer.',
      },
      {
        q: 'Can I make a stream ending screen with my socials?',
        a: 'Yes. The Ending and Offline screens pull your socials and schedule from the Brand Vault, so they update everywhere when you change them once.',
      },
      {
        q: 'Are these screens free?',
        a: 'The generator and free templates are free with clean exports. Premium styles are free to customize and preview; buy the pack to export without the watermark.',
      },
    ],
    category: 'stream-essentials',
    guides: ['obs-stream-screens', 'obs-browser-source'],
    accent: 'acid',
  },
  {
    slug: 'closing-cards',
    tool: 'closing-cards',
    kinds: ['closing-card'],
    name: 'Closing Cards',
    makes: 'End screens and closing cards for YouTube and Shorts',
    metaTitle: 'Closing Card & YouTube End Screen Maker — Free Templates',
    metaDescription: 'Make YouTube end screens and Shorts or TikTok closing cards with slots sized for YouTube end-screen elements. Brand-aware templates, PNG export, free.',
    eyebrow: 'Free tool · Closing cards',
    h1: ['Closing card &', 'end screen maker'],
    intro:
      'The last twenty seconds decide whether a viewer watches the next video. Build an end screen with slots that line up with YouTube’s video and subscribe elements, or a vertical closing card for Shorts and TikTok.',
    cta: { href: '/studio/new?tool=closing-cards', label: 'Make a closing card' },
    whatYouGet: [
      { title: 'Element-ready layouts', body: 'Video and subscribe slots are marked as guides, so YouTube’s clickable elements land exactly on your design.' },
      { title: 'Horizontal and vertical', body: '16:9 end screens for long-form, 9:16 closing cards for Shorts, TikTok and Reels.' },
      { title: 'Sign off in your voice', body: 'Your handle and accent color come from the Brand Vault; the sign-off line is yours to write.' },
    ],
    steps: [
      { title: 'Pick a card', body: 'Choose a horizontal end screen or a vertical closing card.' },
      { title: 'Write the sign-off', body: 'One line, one call to action. Keep the slots clear for YouTube’s elements.' },
      { title: 'Export and edit in', body: 'Drop the PNG on the last 5–20 seconds of your timeline, then add end-screen elements in YouTube Studio.' },
    ],
    specs: [
      { label: 'Sizes', value: '1920×1080 end screens · 1080×1920 closing cards' },
      { label: 'Formats', value: 'PNG · JPG' },
      { label: 'Guides', value: 'YouTube video and subscribe element positions' },
      { label: 'Pairs with', value: 'Clips cut in ChatClipThat' },
    ],
    faq: [
      {
        q: 'How long is a YouTube end screen?',
        a: 'YouTube end screens can run for 5 to 20 seconds and appear in the final 20 seconds of a video. Place your closing card on that stretch of your timeline.',
      },
      {
        q: 'Can I add clickable elements to the card?',
        a: 'The card is the background; the clickable video, playlist and subscribe elements are added in YouTube Studio. Our templates mark where those elements go so they line up.',
      },
      { q: 'Do closing cards work for Shorts and TikTok?', a: 'Yes. Use a 1080×1920 closing card as the last second of your vertical clip to point viewers at your channel or your next video.' },
    ],
    category: 'content-creation',
    guides: [],
    accent: 'bubble',
  },
  {
    slug: 'overlay-builder',
    tool: 'overlay',
    kinds: ['overlay', 'webcam-frame', 'alert'],
    name: 'OBS Overlay Builder',
    makes: 'Transparent overlays, webcam frames and alerts',
    metaTitle: 'Free Twitch Overlay Maker & OBS Stream Overlay Generator (Kick Ready)',
    metaDescription:
      'Build transparent stream overlays and webcam frames for Twitch, Kick and YouTube. Export a PNG for an OBS Image source or use a hosted browser-source URL. Free templates included.',
    eyebrow: 'Free tool · Overlays',
    h1: ['Free Twitch', 'overlay maker', 'for OBS & Kick'],
    intro:
      'A transparent overlay that frames your webcam, labels your stream and stays off your gameplay. Customize it in the browser, then add it to OBS as an image or a live browser source — the same overlay works on Twitch, Kick and YouTube.',
    cta: { href: '/studio/new?tool=overlay', label: 'Build my overlay' },
    whatYouGet: [
      { title: 'Transparent by design', body: 'Overlays export with alpha, so your gameplay shows through everywhere the design doesn’t need to be.' },
      { title: 'Webcam and chat zones', body: 'Guides show where your camera and chat sit, so the frame fits the hole the first time.' },
      { title: 'Hosted browser source', body: 'Prefer live? Copy one URL into OBS; edits in the studio show up on stream without re-importing files.' },
      { title: 'Platform-agnostic', body: 'Twitch, Kick and YouTube all take the same OBS output — design once, stream anywhere.' },
    ],
    steps: [
      { title: 'Pick a frame', body: 'Full overlays, webcam frames and alert boxes in ten styles.' },
      { title: 'Make it yours', body: 'Handle, colors, labels. Toggle the pieces you don’t need.' },
      { title: 'Add to OBS', body: 'Use the PNG as an Image source above your camera, or paste the hosted URL into a Browser source.' },
    ],
    specs: [
      { label: 'Canvas', value: '1920×1080 transparent; webcam frames at 4:3 and 16:9' },
      { label: 'Formats', value: 'Transparent PNG · hosted OBS browser source' },
      { label: 'Browser source', value: 'Revocable URL, 30 fps, transparent background' },
      { label: 'Works with', value: 'OBS Studio, Streamlabs Desktop, Twitch, Kick, YouTube Live' },
    ],
    faq: [
      {
        q: 'How do I add an overlay in OBS?',
        a: 'Add an Image source with the transparent PNG and drag it above your camera and game capture in the Sources list. Sources at the top of the list draw on top. Our OBS overlay guide covers layering and fitting your camera into the frame.',
      },
      { q: 'Do these overlays work on Kick?', a: 'Yes. Kick streams from OBS over RTMP like Twitch does, so the overlay is part of your OBS scene and looks identical on every platform.' },
      {
        q: 'Image source or browser source — which should I use?',
        a: 'Use an Image source for a static frame: it is the lightest option. Use a Browser source when the overlay has live parts like a clock or rotating socials, or when you want edits to appear without re-importing.',
      },
      { q: 'Is the overlay maker free?', a: 'Yes. Free templates export clean. Premium overlays are free to customize and preview; you buy them only to remove the preview watermark.' },
    ],
    category: 'stream-essentials',
    guides: ['obs-overlay', 'obs-browser-source', 'kick-setup'],
    accent: 'cobalt',
  },
  {
    slug: 'widgets',
    tool: 'widgets',
    kinds: ['widget'],
    name: 'OBS Widgets',
    makes: 'Countdown timers, goal bars, tickers and rotators',
    metaTitle: 'OBS Countdown Timer & Stream Goal Widget — Free Browser Source',
    metaDescription: 'Free OBS countdown timer, stream goal bar, social rotator, ticker and session timer widgets. Hosted browser sources: paste one URL into OBS or Streamlabs and update them live.',
    eyebrow: 'Free tool · Widgets',
    h1: ['OBS countdown', 'timer & goal', 'widgets'],
    intro:
      'Countdowns that actually count, goal bars you update from your phone, tickers and social rotators that match your overlay. Each widget is a hosted browser source: paste the URL into OBS once and change it from WKeyClub whenever you like.',
    cta: { href: '/studio/widgets', label: 'Create a widget' },
    whatYouGet: [
      { title: 'Countdown timer', body: 'Count down to a time or for a duration, with your own end text when it hits zero.' },
      { title: 'Stream goal bar', body: 'Follower, sub or donation goals with live updates — no page refresh, no re-adding sources.' },
      { title: 'Ticker and rotator', body: 'Scroll announcements or rotate your socials, pulled from your Brand Vault.' },
      { title: 'Session timer and clock', body: 'Show how long you have been live, or the local time for your viewers.' },
    ],
    steps: [
      { title: 'Pick a widget', body: 'Countdown, goal, ticker, rotator, timer or clock — styled to match your overlay.' },
      { title: 'Configure', body: 'Set the target time, goal or messages. Preview it running in the studio.' },
      { title: 'Paste into OBS', body: 'Add a Browser source with the URL and the widget’s width and height. Update it from WKeyClub any time.' },
    ],
    specs: [
      { label: 'Delivery', value: 'Hosted OBS browser source (transparent, 30 fps)' },
      { label: 'Updates', value: 'Live — config changes appear on stream within seconds' },
      { label: 'Security', value: 'Unguessable URL you can rotate or disable at any time' },
      { label: 'Works with', value: 'OBS Studio, Streamlabs Desktop, any app with a browser source' },
    ],
    faq: [
      {
        q: 'How do I add a countdown timer to OBS?',
        a: 'Create the countdown in WKeyClub, copy its URL, then in OBS add a Browser source, paste the URL and set the width and height shown next to the widget. The OBS widgets guide walks through every setting.',
      },
      { q: 'Can I update my stream goal while live?', a: 'Yes. Change the current value in WKeyClub (from any device) and the goal bar on stream updates within a few seconds without touching OBS.' },
      {
        q: 'What happens if someone gets my widget URL?',
        a: 'They could view the widget, nothing more. If a URL leaks, rotate it in WKeyClub: the old link stops working immediately and you paste the new one into OBS.',
      },
      { q: 'Do the widgets cost anything?', a: 'The widget builder and two styled templates (a countdown and a goal bar) are free. Premium widget styles are sold individually, in style packs or as one bundle.' },
      {
        q: 'What is the difference between a widget and a widget template?',
        a: 'The widget builder makes a plain countdown, goal, ticker or rotator. Widget templates wrap the same live widgets in a designed frame that matches an overlay style. Open one, then use Get OBS URL in the studio.',
      },
    ],
    category: 'widgets',
    guides: ['obs-widgets', 'obs-browser-source', 'streamlabs'],
    accent: 'acid',
  },
  {
    slug: 'sponsorship-deck',
    tool: 'business',
    kinds: ['pitch-deck', 'rate-card', 'media-kit', 'resume', 'content-calendar', 'report'],
    name: 'Sponsorship Deck & Rate Card Maker',
    makes: 'Sponsorship decks, rate cards, proposals, media kits and reports as PDF',
    metaTitle: 'Twitch Sponsorship Deck & Streamer Rate Card Maker (PDF Templates)',
    metaDescription:
      'Make a Twitch sponsorship deck, streamer rate card, media kit, brand proposal or campaign report in your browser. Designed templates with your Brand Vault applied. Export one multi-page PDF.',
    eyebrow: 'Free tool · Business',
    h1: ['Twitch sponsorship deck', 'and rate card maker'],
    intro:
      'Pick a deck, rate card or proposal, type in your own numbers and prices, and export one PDF to attach to your pitch email. Every stat starts as a placeholder, so nothing goes to a brand that you did not write.',
    cta: { href: '/studio/new?tool=business', label: 'Make a sponsorship deck' },
    whatYouGet: [
      { title: 'Sponsorship pitch decks', body: 'Seven or eight 1920×1080 slides: cover, about, audience, content, partners, packages, rates and contact.' },
      { title: 'Rate cards', body: 'A 4:5 card for DMs and socials plus a US Letter page, with six deliverables and your prices.' },
      { title: 'Proposals and reports', body: 'A three-page collaboration proposal for after the first call, and a four-slide report for after the campaign.' },
      { title: 'Media kit, résumé, calendar', body: 'One-page media kits, a creator résumé and a content calendar with a weekly schedule story.' },
    ],
    steps: [
      { title: 'Pick a template', body: 'Free rate card and content calendar, premium decks in Clean Professional, Dark Editorial, Minimalist and Tactical styles.' },
      { title: 'Add your numbers', body: 'Followers, average viewers, audience shares and prices from your own dashboards. Partner logos only for brands you have worked with.' },
      { title: 'Export the PDF', body: 'One click renders every page at print resolution into a single PDF. Single pages export as PNG or JPG.' },
    ],
    specs: [
      { label: 'Slides', value: '1920 × 1080, 4 to 8 per deck or report' },
      { label: 'Pages', value: 'US Letter 1275 × 1650 (8.5 × 11 in at 150 dpi)' },
      { label: 'Formats', value: 'Multi-page PDF, PNG, JPG' },
      { label: 'Price', value: 'Rate card and calendar free. Decks from $24.' },
    ],
    faq: [
      {
        q: 'What should a Twitch sponsorship deck include?',
        a: 'A cover with your name and handle, a short about section, audience numbers with their source, the kind of content you make, brands you have worked with, packages with starting prices and a clear way to reach you. Our decks follow that order across seven or eight slides.',
      },
      {
        q: 'Do the templates come with example stats?',
        a: 'No. Every stat, price and result starts as a placeholder such as 00K or $0,000. You type the figures from your Twitch, YouTube or TikTok analytics, and a source line under the numbers tells brands where they come from.',
      },
      {
        q: 'How do I export the deck as a PDF?',
        a: 'Open Export and choose Export PDF. The server renders every slide or page at print resolution and returns one PDF file. It counts as a single export toward your daily limit.',
      },
      {
        q: 'What is the difference between this and the media kit builder?',
        a: 'The media kit builder makes a structured kit with a hosted link. These templates are designed documents you edit freely on a canvas, for creators who want a deck or a styled PDF to attach to emails.',
      },
      {
        q: 'Can I change the colors and fonts?',
        a: 'Yes. Your Brand Vault fills in your name, handle, logo, avatar, colors and contact details, and you can edit any text on any page.',
      },
    ],
    category: 'business',
    guides: [],
    accent: 'cobalt',
  },
  {
    slug: 'media-kit',
    tool: 'media-kit',
    kinds: ['media-kit', 'rate-card'],
    name: 'Media Kit Builder',
    makes: 'Streamer media kits, rate cards and sponsor decks',
    metaTitle: 'Free Streamer Media Kit Template, Sponsorship Rate Card & Twitch Sponsorship Deck',
    metaDescription: 'Build a streamer media kit and sponsorship rate card with your real numbers. Professional templates, a shareable link and PDF export for Twitch, YouTube and Kick creators.',
    eyebrow: 'Free tool · Business',
    h1: ['Streamer media kit', '& rate card builder'],
    intro: 'Brands reply to creators who make it easy to say yes. Put your audience, past partners and packages on one clean page, share it as a link, and attach the PDF to every pitch.',
    cta: { href: '/studio/media-kit', label: 'Build my media kit' },
    whatYouGet: [
      { title: 'Media kit that reads in 30 seconds', body: 'Who you are, who watches, what you have done, what it costs — in the order a brand manager scans.' },
      { title: 'Rate card', body: 'Packages like dedicated streams, integrations and Shorts, with clear deliverables and prices.' },
      { title: 'Shareable link + PDF', body: 'Send a hosted page that is always up to date, or export a PDF for decks and email attachments.' },
      { title: 'Your real numbers only', body: 'You enter your stats; we never invent or estimate audience data on your behalf.' },
    ],
    steps: [
      { title: 'Add your numbers', body: 'Followers, average viewers, audience regions, past partners. Use what your platform dashboards show.' },
      { title: 'Set your packages', body: 'Name each deliverable and price it. Add usage rights and turnaround.' },
      { title: 'Share it', body: 'Publish a link, or export a PDF to attach to your sponsorship pitch.' },
    ],
    specs: [
      { label: 'Formats', value: 'Hosted page · PDF (A4 / Letter)' },
      { label: 'Includes', value: 'Media kit · rate card · sponsorship deck layout' },
      { label: 'Branding', value: 'Logo, colors and fonts from your Brand Vault' },
      { label: 'Best for', value: 'Twitch, YouTube, Kick and TikTok creators pitching brands' },
    ],
    faq: [
      {
        q: 'What should a streamer media kit include?',
        a: 'A short bio, your platforms and follower counts, average concurrent viewers, audience demographics and regions, past brand partners, and your packages with prices or a “from” price. Keep it to one or two pages.',
      },
      {
        q: 'How much should I charge for a sponsored stream?',
        a: 'Rates vary widely by niche, average viewers and deliverables. Start from your average concurrent viewers and the hours of exposure, compare with creators of similar size, and list a “from” price so brands can open a conversation.',
      },
      { q: 'Is the media kit builder free?', a: 'Yes. The builder, the hosted link and PDF export are free. Premium layouts are available in the shop.' },
      { q: 'Can I keep my media kit private?', a: 'Your kit stays unpublished until you choose to publish it. You can unpublish the link at any time.' },
    ],
    category: 'business',
    guides: [],
    accent: 'cobalt',
  },
  {
    slug: 'social-graphics',
    tool: 'social',
    kinds: ['social-banner', 'social-post', 'panel'],
    name: 'Social Graphics',
    makes: 'Twitch panels, channel banners and social posts',
    metaTitle: 'Twitch Panel Maker, Channel Banners & Social Graphics for Streamers',
    metaDescription: 'Make Twitch panels, Twitch and YouTube channel banners, X headers and "going live" posts that match your overlay. Brand-aware templates, free to use.',
    eyebrow: 'Free tool · Social',
    h1: ['Twitch panels,', 'banners & socials'],
    intro:
      'The rest of your channel should look like your stream. Make panels, banners and “going live” posts from the same Brand Vault, so your profile, your overlay and your posts read as one brand.',
    cta: { href: '/studio/new?tool=social', label: 'Make social graphics' },
    whatYouGet: [
      { title: 'Twitch panels', body: 'About, Schedule, Rules, Discord, Socials — a matching set at the width Twitch displays.' },
      { title: 'Channel banners', body: 'Twitch profile banners, YouTube channel art with safe areas, X headers.' },
      { title: 'Going-live posts', body: 'Square and vertical posts with your next stream time, ready for X, Instagram and Discord.' },
    ],
    steps: [
      { title: 'Choose a set', body: 'Panels, banners or posts — every style has all three.' },
      { title: 'Fill in the words', body: 'Panel titles, schedule, the game you are playing tonight.' },
      { title: 'Upload', body: 'Export PNGs and add them to your channel. The Twitch panels guide shows where they go.' },
    ],
    specs: [
      { label: 'Twitch panels', value: '320 px display width, exported at 2× for sharpness' },
      { label: 'Banners', value: 'Twitch 1200×480 · YouTube 2560×1440 with safe area · X 1500×500' },
      { label: 'Posts', value: '1080×1080 · 1080×1350 · 1080×1920' },
      { label: 'Formats', value: 'PNG · JPG' },
    ],
    faq: [
      {
        q: 'What size are Twitch panels?',
        a: 'Twitch displays panels at 320 pixels wide. We export them at 640 pixels wide so they stay sharp on high-density screens; Twitch scales them down automatically.',
      },
      {
        q: 'How do I add panels to my Twitch channel?',
        a: 'Open your channel page, go to About, switch on Edit Panels, then add an image panel and upload each PNG. Our Twitch panels guide covers links and ordering.',
      },
      {
        q: 'What size is a YouTube banner?',
        a: 'Upload 2560×1440. Only the center 1546×423 is guaranteed to show on every device, so our YouTube banner templates keep your name and schedule inside that safe area.',
      },
    ],
    category: 'creator-branding',
    guides: ['twitch-panels'],
    accent: 'bubble',
  },
];

export const TOOL_BY_SLUG = Object.fromEntries(TOOLS.map((t) => [t.slug, t])) as Record<string, ToolContent>;

/** The six tools featured in the homepage strip (in order). */
export const FEATURED_TOOL_SLUGS = ['thumbnail-maker', 'stream-screens', 'closing-cards', 'overlay-builder', 'widgets', 'media-kit'];
