/**
 * Landing-page content for each free WKeyClub editor (/tools/*).
 * Copy targets the search intent of each tool; specs reflect what the studio actually exports.
 * Rules for this copy are in docs/DESIGN.md: plain titles, facts over adjectives, no em dashes.
 */
import type { TemplateKind, ToolKey } from '@wkey/templates';
import type { FaqItem } from '@/lib/seo';

export interface ToolContent {
  slug: string;
  tool: ToolKey;
  /** template kinds shown in the gallery */
  kinds: TemplateKind[];
  /** short name used in nav, cards and links (sentence case) */
  name: string;
  /** what it makes, one line */
  makes: string;
  metaTitle: string;
  metaDescription: string;
  /** the page's h1: one plain line that says what the tool makes */
  title: string;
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
}

export const TOOLS: ToolContent[] = [
  {
    slug: 'thumbnail-maker',
    tool: 'thumbnail',
    kinds: ['thumbnail'],
    name: 'Thumbnail maker',
    makes: 'YouTube gaming thumbnails at 1280 × 720',
    metaTitle: 'Free YouTube gaming thumbnail maker, with no watermark on free templates',
    metaDescription:
      'Make YouTube gaming thumbnails in your browser. Templates in 10 styles, headlines that shrink to fit, and your brand colors filled in. Download a 1280 × 720 PNG, JPG or WebP.',
    title: 'YouTube thumbnail maker',
    intro:
      'Pick a layout, type your headline and add a screenshot or a cut-out of your face. Your channel name and colors come from your brand vault. Download a 1280 × 720 PNG, JPG or WebP and upload it in YouTube Studio.',
    cta: { href: '/studio/new?tool=thumbnail', label: 'Make a thumbnail' },
    whatYouGet: [
      { title: 'Readable at small sizes', body: 'Each layout is checked at the size YouTube shows in search and suggested videos, about 120 pixels wide.' },
      { title: 'Headlines that fit', body: 'If your headline gets longer, the text shrinks to stay inside its box.' },
      { title: 'Your brand on every thumbnail', body: 'Your handle, colors and heading font come from your brand vault, so a series looks consistent.' },
      { title: 'Timestamp guide', body: 'The bottom-right corner is marked, so nothing important sits under the video length badge.' },
    ],
    steps: [
      { title: 'Pick a layout', body: 'Start from a free template or a premium one. You can edit premium templates for free.' },
      { title: 'Add your text and images', body: 'Type the headline and episode number. Upload a screenshot or a photo of your face.' },
      { title: 'Download', body: 'Save a 1280 × 720 PNG, JPG or WebP and upload it as your custom thumbnail.' },
    ],
    specs: [
      { label: 'Size', value: '1280 × 720 (16:9), or 2560 × 1440 at 2×' },
      { label: 'Formats', value: 'PNG, JPG, WebP' },
      { label: 'Fonts', value: '20 open-licensed font families, the same in the editor and the download' },
      { label: 'Price', value: 'Free templates download without a watermark. Premium templates are free to edit.' },
    ],
    faq: [
      {
        q: 'What size should a YouTube thumbnail be?',
        a: 'YouTube recommends 1280 × 720 pixels, a 16:9 ratio. Every WKeyClub thumbnail template uses that size, so you don’t need to resize or crop.',
      },
      {
        q: 'Is the thumbnail maker free?',
        a: 'Yes. Free templates download without a watermark and without limits. Premium templates are free to edit; you pay only if you want to download one without the preview watermark.',
      },
      { q: 'Can I use my own face or gameplay screenshot?', a: 'Upload any image you have the rights to use. It stays private to your account and is only used in your own projects.' },
      { q: 'Do I need Photoshop?', a: 'No. Everything runs in your browser, and the download is made by the same renderer as the preview, so you get exactly what you see.' },
    ],
    category: 'content-creation',
    guides: [],
  },
  {
    slug: 'stream-screens',
    tool: 'stream-screens',
    kinds: ['stream-screen'],
    name: 'Stream screen generator',
    makes: 'Starting Soon, BRB, Ending and Offline screens',
    metaTitle: 'Starting Soon screen generator and stream ending screen maker',
    metaDescription:
      'Make a matching set of Starting Soon, Be Right Back, Intermission, Just Chatting, Ending and Offline screens. Add a live countdown as an OBS browser source. Free for Twitch, Kick and YouTube.',
    title: 'Starting Soon, BRB and ending screens',
    intro:
      'Design one screen and you get all six: Starting Soon, Be Right Back, Intermission, Just Chatting, Stream Ending and Offline. They share one layout and only the headline changes. Add a live countdown and paste one URL into OBS.',
    cta: { href: '/studio/new?tool=stream-screens', label: 'Make stream screens' },
    whatYouGet: [
      { title: 'Six screens from one design', body: 'Switching the screen type changes the headline and keeps the layout, fonts and colors, so your scenes match.' },
      { title: 'Live countdowns', body: 'Countdown and clock widgets run inside OBS as a browser source. You don’t need a plugin or a script.' },
      { title: 'Your schedule', body: 'The stream schedule saved in your brand vault appears on the Offline and Ending screens.' },
      { title: 'Image or live link', body: 'Download PNGs for an OBS Image source, or use the hosted URL when the screen has a countdown.' },
    ],
    steps: [
      { title: 'Choose a style', body: 'Ten styles, including tactical, cozy, cyberpunk and editorial. Each one has all six screens.' },
      { title: 'Set your details', body: 'Add your handle, schedule and countdown. Switch between screen types to check each one.' },
      { title: 'Add them to OBS', body: 'Download 1920 × 1080 PNGs, or copy the browser source URL for a live countdown.' },
    ],
    specs: [
      { label: 'Size', value: '1920 × 1080' },
      { label: 'Screens', value: 'Starting Soon, Be Right Back, Intermission, Just Chatting, Stream Ending, Offline' },
      { label: 'Formats', value: 'PNG, JPG, WebM video, OBS browser source' },
      { label: 'Works with', value: 'OBS Studio, Streamlabs Desktop, Twitch, Kick, YouTube Live' },
    ],
    faq: [
      {
        q: 'How do I add a Starting Soon screen to OBS?',
        a: 'Create a scene called Starting Soon and add an Image source with the PNG, or a Browser source with your hosted URL if you want a live countdown. Set it to 1920 × 1080. The OBS stream screens guide goes through it step by step.',
      },
      {
        q: 'Does the countdown keep running if I switch scenes?',
        a: 'A countdown set to a target time always shows the right time left. A countdown set as a duration restarts when OBS reloads the source, so use a target time for your start-of-stream timer.',
      },
      {
        q: 'Can I put my socials on the ending screen?',
        a: 'Yes. The Ending and Offline screens use the socials and schedule from your brand vault. Change them there once and every screen updates.',
      },
      {
        q: 'Are these screens free?',
        a: 'The generator and the free templates are free, and they download without a watermark. Premium styles are free to edit and preview; buy the pack to download them without the watermark.',
      },
    ],
    category: 'stream-essentials',
    guides: ['obs-stream-screens', 'obs-browser-source'],
  },
  {
    slug: 'closing-cards',
    tool: 'closing-cards',
    kinds: ['closing-card'],
    name: 'Closing card maker',
    makes: 'End screens and closing cards for YouTube and Shorts',
    metaTitle: 'Closing card and YouTube end screen maker with free templates',
    metaDescription: 'Make YouTube end screens and closing cards for Shorts and TikTok, with spaces lined up for YouTube’s end screen elements. Templates use your brand colors. Download as PNG.',
    title: 'Closing card and end screen maker',
    intro:
      'Make a 16:9 end screen with spaces that line up with YouTube’s video and subscribe elements, or a 9:16 closing card for Shorts, TikTok and Reels. Put it on the last 5 to 20 seconds of your video.',
    cta: { href: '/studio/new?tool=closing-cards', label: 'Make a closing card' },
    whatYouGet: [
      { title: 'Spaces for YouTube elements', body: 'The video and subscribe positions are marked as guides, so YouTube’s clickable elements sit on your design.' },
      { title: 'Landscape and vertical', body: '16:9 end screens for long videos, 9:16 closing cards for Shorts, TikTok and Reels, and 1:1 for posts.' },
      { title: 'Your sign-off', body: 'Your handle and accent color come from your brand vault. You write the closing line.' },
    ],
    steps: [
      { title: 'Pick a card', body: 'Choose a landscape end screen or a vertical closing card.' },
      { title: 'Write the sign-off', body: 'One line and one call to action. Keep the marked spaces clear for YouTube’s elements.' },
      { title: 'Add it to your video', body: 'Put the PNG on the last 5 to 20 seconds of your timeline, then add end screen elements in YouTube Studio.' },
    ],
    specs: [
      { label: 'Sizes', value: '1920 × 1080 end screens, 1080 × 1920 closing cards' },
      { label: 'Formats', value: 'PNG, JPG, WebM video' },
      { label: 'Guides', value: 'Positions of YouTube’s video and subscribe elements' },
      { label: 'Pairs with', value: 'Clips cut in ChatClipThat' },
    ],
    faq: [
      {
        q: 'How long is a YouTube end screen?',
        a: 'A YouTube end screen runs for 5 to 20 seconds and appears in the last 20 seconds of a video. Place your closing card on that part of your timeline.',
      },
      {
        q: 'Can I add clickable elements to the card?',
        a: 'The card is the background. You add the clickable video, playlist and subscribe elements in YouTube Studio. The templates mark where those elements go so they line up.',
      },
      { q: 'Do closing cards work for Shorts and TikTok?', a: 'Yes. Use a 1080 × 1920 closing card as the last second of your vertical clip to point viewers at your channel or your next video.' },
    ],
    category: 'content-creation',
    guides: [],
  },
  {
    slug: 'overlay-builder',
    tool: 'overlay',
    kinds: ['overlay', 'webcam-frame', 'alert'],
    name: 'OBS overlay builder',
    makes: 'Transparent overlays, webcam frames and alerts',
    metaTitle: 'Free Twitch overlay maker and OBS stream overlay builder for Kick and YouTube',
    metaDescription:
      'Make transparent stream overlays and webcam frames for Twitch, Kick and YouTube. Add a PNG to OBS as an Image source or use a hosted browser source URL. Free templates included.',
    title: 'Twitch overlay maker for OBS',
    intro:
      'Make a transparent 1920 × 1080 overlay that frames your webcam and leaves your gameplay clear. Add it to OBS as a PNG or as a live browser source. The same overlay works on Twitch, Kick and YouTube.',
    cta: { href: '/studio/new?tool=overlay', label: 'Make an overlay' },
    whatYouGet: [
      { title: 'Transparent background', body: 'Overlays download with transparency, so your gameplay shows through wherever the design is empty.' },
      { title: 'Webcam and chat guides', body: 'The editor marks where your camera and chat go, so your camera fits the frame.' },
      { title: 'Hosted browser source', body: 'Copy one URL into OBS. Changes you make in the editor appear on stream without importing files again.' },
      { title: 'Any platform', body: 'Twitch, Kick and YouTube all receive the same OBS output, so one overlay covers all three.' },
    ],
    steps: [
      { title: 'Pick a frame', body: 'Full overlays, webcam frames and alert boxes in ten styles.' },
      { title: 'Add your details', body: 'Set your handle, colors and labels. Turn off the parts you don’t need.' },
      { title: 'Add it to OBS', body: 'Use the PNG as an Image source above your camera, or paste the hosted URL into a Browser source.' },
    ],
    specs: [
      { label: 'Canvas', value: '1920 × 1080 with transparency; webcam frames at 4:3 and 16:9' },
      { label: 'Formats', value: 'PNG with transparency, WebM video, OBS browser source' },
      { label: 'Browser source', value: 'A URL you can turn off at any time, 30 fps, transparent background' },
      { label: 'Works with', value: 'OBS Studio, Streamlabs Desktop, Twitch, Kick, YouTube Live' },
    ],
    faq: [
      {
        q: 'How do I add an overlay in OBS?',
        a: 'Add an Image source with the transparent PNG and drag it above your camera and game capture in the Sources list. Sources higher in the list draw on top. The OBS overlay guide covers the layer order and fitting your camera into the frame.',
      },
      { q: 'Do these overlays work on Kick?', a: 'Yes. Kick takes a stream from OBS over RTMP like Twitch does, so the overlay is part of your OBS scene and looks the same on every platform.' },
      {
        q: 'Should I use an Image source or a Browser source?',
        a: 'Use an Image source for a static frame. It uses the least CPU. Use a Browser source when the overlay has live parts like a clock or rotating socials, or when you want edits to appear without importing the file again.',
      },
      { q: 'Is the overlay maker free?', a: 'Yes. Free templates download without a watermark. Premium overlays are free to edit and preview; you buy them only to remove the preview watermark.' },
    ],
    category: 'stream-essentials',
    guides: ['obs-overlay', 'obs-browser-source', 'kick-setup'],
  },
  {
    slug: 'widgets',
    tool: 'widgets',
    kinds: ['widget'],
    name: 'OBS widgets',
    makes: 'Countdown timers, goal bars, tickers and rotators',
    metaTitle: 'OBS countdown timer and stream goal widget as a free browser source',
    metaDescription:
      'Free OBS countdown timer, stream goal bar, social rotator, ticker and session timer widgets. Paste one URL into OBS or Streamlabs, then change the widget from WKeyClub while you’re live.',
    title: 'OBS countdown timer and goal widgets',
    intro:
      'Countdowns, goal bars, tickers, social rotators, session timers and clocks. Each widget is a hosted browser source: paste the URL into OBS once, then change its settings here and the widget on stream updates within a few seconds.',
    cta: { href: '/studio/widgets', label: 'Make a widget' },
    whatYouGet: [
      { title: 'Countdown timer', body: 'Count down to a time or for a set duration, and choose the text that shows at zero.' },
      { title: 'Stream goal bar', body: 'Follower, sub or donation goals. Update the number and the bar moves on stream without refreshing anything in OBS.' },
      { title: 'Ticker and rotator', body: 'Scroll announcements, or rotate through the socials saved in your brand vault.' },
      { title: 'Session timer and clock', body: 'Show how long you’ve been live, or the local time.' },
    ],
    steps: [
      { title: 'Pick a widget', body: 'Countdown, goal bar, ticker, rotator, session timer or clock, styled to match your overlay.' },
      { title: 'Set it up', body: 'Set the target time, the goal or the messages, and watch it run in the preview.' },
      { title: 'Paste it into OBS', body: 'Add a Browser source with the URL and the width and height shown next to the widget. Change it here whenever you like.' },
    ],
    specs: [
      { label: 'Delivery', value: 'Hosted OBS browser source, transparent, 30 fps' },
      { label: 'Updates', value: 'Changes appear on stream within a few seconds' },
      { label: 'Security', value: 'A long random URL you can replace or turn off at any time' },
      { label: 'Works with', value: 'OBS Studio, Streamlabs Desktop and any app with a browser source' },
    ],
    faq: [
      {
        q: 'How do I add a countdown timer to OBS?',
        a: 'Make the countdown in WKeyClub and copy its URL. In OBS, add a Browser source, paste the URL and set the width and height shown next to the widget. The OBS widgets guide covers every setting.',
      },
      { q: 'Can I update my stream goal while I’m live?', a: 'Yes. Change the current number in WKeyClub from any device and the goal bar on stream updates within a few seconds. You don’t need to touch OBS.' },
      {
        q: 'What happens if someone gets my widget URL?',
        a: 'They can view the widget and nothing else. If a URL leaks, rotate it in WKeyClub: the old link stops working straight away, and you paste the new one into OBS.',
      },
      { q: 'Do the widgets cost anything?', a: 'The widget builder and two styled templates (a countdown and a goal bar) are free. Premium widget styles are sold individually, in style packs or as one bundle.' },
      {
        q: 'What is the difference between a widget and a widget template?',
        a: 'The widget builder makes a plain countdown, goal bar, ticker or rotator. Widget templates put the same live widgets in a designed frame that matches an overlay style. Open one, then use Get OBS URL in the editor.',
      },
    ],
    category: 'widgets',
    guides: ['obs-widgets', 'obs-browser-source', 'streamlabs'],
  },
  {
    slug: 'sponsorship-deck',
    tool: 'business',
    kinds: ['pitch-deck', 'rate-card', 'media-kit', 'resume', 'content-calendar', 'report'],
    name: 'Sponsorship deck maker',
    makes: 'Sponsorship decks, rate cards, proposals, media kits and reports as PDF',
    metaTitle: 'Twitch sponsorship deck and streamer rate card maker with PDF templates',
    metaDescription:
      'Make a Twitch sponsorship deck, streamer rate card, media kit, brand proposal or campaign report in your browser. Templates use your brand vault. Download one multi-page PDF.',
    title: 'Sponsorship deck and rate card maker',
    intro:
      'Pick a deck, rate card or proposal, type in your own numbers and prices, and download one PDF to attach to your pitch email. Every stat starts as a placeholder, so a brand only sees numbers you wrote.',
    cta: { href: '/studio/new?tool=business', label: 'Make a sponsorship deck' },
    whatYouGet: [
      { title: 'Sponsorship decks', body: 'Seven or eight 1920 × 1080 slides: cover, about, audience, content, partners, packages, rates and contact.' },
      { title: 'Rate cards', body: 'A 4:5 card for DMs and socials and a US Letter page, with six deliverables and your prices.' },
      { title: 'Proposals and reports', body: 'A three-page collaboration proposal for after the first call, and a four-slide report for after the campaign.' },
      { title: 'Media kit, résumé and calendar', body: 'One-page media kits, a creator résumé and a content calendar with a weekly schedule story.' },
    ],
    steps: [
      { title: 'Pick a template', body: 'The rate card and content calendar are free. Premium decks come in the Clean Professional, Dark Editorial, Minimalist and Tactical styles.' },
      { title: 'Add your numbers', body: 'Followers, average viewers, audience shares and prices from your own dashboards. Add partner logos only for brands you’ve worked with.' },
      { title: 'Download the PDF', body: 'Every page is rendered at print resolution into one PDF. Single pages download as PNG or JPG.' },
    ],
    specs: [
      { label: 'Slides', value: '1920 × 1080, 4 to 8 per deck or report' },
      { label: 'Pages', value: 'US Letter, 1275 × 1650 (8.5 × 11 in at 150 dpi)' },
      { label: 'Formats', value: 'Multi-page PDF, PNG, JPG' },
      { label: 'Price', value: 'Rate card and calendar are free. Decks start at $24.' },
    ],
    faq: [
      {
        q: 'What should a Twitch sponsorship deck include?',
        a: 'A cover with your name and handle, a short about section, audience numbers with their source, the kind of content you make, brands you’ve worked with, packages with starting prices, and how to reach you. Our decks follow that order over seven or eight slides.',
      },
      {
        q: 'Do the templates come with example stats?',
        a: 'No. Every stat, price and result starts as a placeholder such as 00K or $0,000. You type the figures from your Twitch, YouTube or TikTok analytics, and a source line under the numbers tells brands where they come from.',
      },
      {
        q: 'How do I download the deck as a PDF?',
        a: 'Open Export and choose Export PDF. Every slide or page is rendered at print resolution into one PDF file. It counts as one export toward your daily limit.',
      },
      {
        q: 'How is this different from the media kit builder?',
        a: 'The media kit builder makes a structured kit with a hosted link. These templates are designed documents you edit freely on a canvas, for when you want a deck or a styled PDF to attach to emails.',
      },
      {
        q: 'Can I change the colors and fonts?',
        a: 'Yes. Your brand vault fills in your name, handle, logo, avatar, colors and contact details, and you can edit any text on any page.',
      },
    ],
    category: 'business',
    guides: [],
  },
  {
    slug: 'media-kit',
    tool: 'media-kit',
    kinds: ['media-kit', 'rate-card'],
    name: 'Media kit builder',
    makes: 'Streamer media kits, rate cards and sponsor decks',
    metaTitle: 'Free streamer media kit template, sponsorship rate card and Twitch sponsorship deck',
    metaDescription: 'Build a streamer media kit and sponsorship rate card with your own numbers. Share it as a link or download a PDF. For Twitch, YouTube and Kick creators.',
    title: 'Media kit and rate card builder',
    intro:
      'Put your audience numbers, past partners and sponsorship packages on one page. Share it as a link that stays up to date, or download a PDF to attach to a pitch.',
    cta: { href: '/studio/media-kit', label: 'Build a media kit' },
    whatYouGet: [
      { title: 'A one-page media kit', body: 'Who you are, who watches, who you’ve worked with and what it costs, in the order a brand manager reads it.' },
      { title: 'Rate card', body: 'Packages such as dedicated streams, integrations and Shorts, each with its deliverables and price.' },
      { title: 'Link and PDF', body: 'Send a hosted page that updates when you edit it, or download a PDF for email attachments.' },
      { title: 'Only your numbers', body: 'You enter your own stats. WKeyClub never estimates or fills in audience data for you.' },
    ],
    steps: [
      { title: 'Add your numbers', body: 'Followers, average viewers, audience regions and past partners, taken from your platform dashboards.' },
      { title: 'Set your packages', body: 'Name each deliverable and give it a price. Add usage rights and turnaround times.' },
      { title: 'Share it', body: 'Publish a link, or download a PDF to attach to your sponsorship pitch.' },
    ],
    specs: [
      { label: 'Formats', value: 'Hosted page, PDF (A4 or US Letter)' },
      { label: 'Includes', value: 'Media kit, rate card, sponsorship deck layout' },
      { label: 'Branding', value: 'Logo, colors and fonts from your brand vault' },
      { label: 'For', value: 'Twitch, YouTube, Kick and TikTok creators pitching brands' },
    ],
    faq: [
      {
        q: 'What should a streamer media kit include?',
        a: 'A short bio, your platforms and follower counts, average concurrent viewers, audience demographics and regions, past brand partners, and your packages with prices or a starting price. Keep it to one or two pages.',
      },
      {
        q: 'How much should I charge for a sponsored stream?',
        a: 'Rates vary a lot by niche, average viewers and deliverables. Start from your average concurrent viewers and the hours of exposure, compare with creators of a similar size, and list a starting price so brands can open a conversation.',
      },
      { q: 'Is the media kit builder free?', a: 'Yes. The builder, the hosted link and the PDF download are free. More layouts are for sale in the shop.' },
      { q: 'Can I keep my media kit private?', a: 'Your kit stays unpublished until you publish it, and you can unpublish the link at any time.' },
    ],
    category: 'business',
    guides: [],
  },
  {
    slug: 'social-graphics',
    tool: 'social',
    kinds: ['social-banner', 'social-post', 'panel'],
    name: 'Social graphics',
    makes: 'Twitch panels, channel banners and social posts',
    metaTitle: 'Twitch panel maker, channel banners and social graphics for streamers',
    metaDescription: 'Make Twitch panels, Twitch and YouTube channel banners, X headers and going-live posts that match your overlay. Templates use your brand vault and are free to use.',
    title: 'Twitch panels, banners and social posts',
    intro:
      'Make Twitch panels, channel banners for Twitch, YouTube and X, and going-live posts. They use the same brand vault as your overlay, so your channel page matches your stream.',
    cta: { href: '/studio/new?tool=social', label: 'Make social graphics' },
    whatYouGet: [
      { title: 'Twitch panels', body: 'About, Schedule, Rules, Discord and Socials as a matching set, at the width Twitch shows them.' },
      { title: 'Channel banners', body: 'Twitch profile banners, YouTube channel art with the safe area marked, and X headers.' },
      { title: 'Going-live posts', body: 'Square and vertical posts with your next stream time, for X, Instagram and Discord.' },
    ],
    steps: [
      { title: 'Choose a set', body: 'Panels, banners or posts. Every style has all three.' },
      { title: 'Fill in the words', body: 'Panel titles, your schedule and the game you’re playing tonight.' },
      { title: 'Upload them', body: 'Download PNGs and add them to your channel. The Twitch panels guide shows where they go.' },
    ],
    specs: [
      { label: 'Twitch panels', value: '320 px wide on Twitch, downloaded at 2× so they stay sharp' },
      { label: 'Banners', value: 'Twitch 1200 × 480, YouTube 2560 × 1440 with safe area, X 1500 × 500' },
      { label: 'Posts', value: '1080 × 1080, 1080 × 1350, 1080 × 1920' },
      { label: 'Formats', value: 'PNG, JPG' },
    ],
    faq: [
      {
        q: 'What size are Twitch panels?',
        a: 'Twitch shows panels 320 pixels wide. We download them at 640 pixels wide so they stay sharp on high-density screens, and Twitch scales them down.',
      },
      {
        q: 'How do I add panels to my Twitch channel?',
        a: 'Open your channel page, go to About, turn on Edit Panels, then add an image panel and upload each PNG. The Twitch panels guide covers links and ordering.',
      },
      {
        q: 'What size is a YouTube banner?',
        a: 'Upload 2560 × 1440. Only the center 1546 × 423 shows on every device, so our YouTube banner templates keep your name and schedule inside that area.',
      },
    ],
    category: 'creator-branding',
    guides: ['twitch-panels'],
  },
];

export const TOOL_BY_SLUG = Object.fromEntries(TOOLS.map((t) => [t.slug, t])) as Record<string, ToolContent>;

/** The six tools featured in the homepage strip (in order). */
export const FEATURED_TOOL_SLUGS = ['thumbnail-maker', 'stream-screens', 'closing-cards', 'overlay-builder', 'widgets', 'media-kit'];
