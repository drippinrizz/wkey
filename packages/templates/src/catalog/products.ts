/**
 * Storefront product seeds, derived from the template catalog.
 *
 * Per style:
 *   - one product per template group (thumbnails, stream screens, overlay, closing card, banners, panels)
 *     that contains at least one premium template
 *   - one free product per free template (the SEO / acquisition funnel)
 *   - a brand kit bundle of everything in the style (compare-at = sum of its parts)
 *
 * Naming: products are "<style> <what it is>" in sentence case ("Tactical stream screens",
 * "Retro arcade brand kit"). Template names are short proper names ("Sitrep"); the UI shows kind and style next to them.
 * Copy rules: docs/DESIGN.md (no em dashes, no hype words, say what is in the product). Every claim here is derived
 * from the template definitions (sizes, fields, export formats, guides), so it stays true when templates change.
 *
 * Prices are starting hypotheses; admins edit them in the dashboard (the DB is the price source of truth).
 */
import type { StyleKey, Template, TemplateKind } from '../schema';
import { STYLE_MAP, STREAM_SCREEN_TYPES } from '../styles';
import { previewPath, type CategorySlug, type ProductSeed, type ToolKey } from './types';

type Group = 'thumbnails' | 'screens' | 'overlay' | 'closing' | 'banners' | 'panels';

const GROUP_OF: Partial<Record<TemplateKind, Group>> = {
  thumbnail: 'thumbnails',
  'stream-screen': 'screens',
  overlay: 'overlay',
  'webcam-frame': 'overlay',
  'closing-card': 'closing',
  'social-banner': 'banners',
  panel: 'panels',
};

const GROUP_META: Record<Group, { slug: string; category: CategorySlug; tool: ToolKey; installGuide?: string }> = {
  thumbnails: { slug: 'thumbnail-pack', category: 'content-creation', tool: 'thumbnail' },
  screens: { slug: 'stream-screens', category: 'stream-essentials', tool: 'stream-screens', installGuide: 'obs-stream-screens' },
  overlay: { slug: 'overlay-pack', category: 'stream-essentials', tool: 'overlay', installGuide: 'obs-overlay' },
  closing: { slug: 'closing-cards', category: 'content-creation', tool: 'closing-cards' },
  banners: { slug: 'social-banners', category: 'content-creation', tool: 'social' },
  panels: { slug: 'twitch-panels', category: 'stream-essentials', tool: 'social', installGuide: 'twitch-panels' },
};

const KIND_SLUG: Partial<Record<TemplateKind, string>> = {
  thumbnail: 'thumbnail',
  'stream-screen': 'stream-screens',
  overlay: 'overlay',
  'webcam-frame': 'webcam-frame',
  'closing-card': 'closing-card',
  'social-banner': 'social-banners',
  panel: 'twitch-panels',
};

/** What a single template of each kind is called inside a product name or alt text. */
const KIND_NOUN: Partial<Record<TemplateKind, string>> = {
  thumbnail: 'thumbnail',
  'stream-screen': 'stream screens',
  overlay: 'stream overlay',
  'webcam-frame': 'webcam frame',
  'closing-card': 'closing card',
  'social-banner': 'channel banners',
  panel: 'Twitch panels',
};

/** Per style: what it looks like and who it suits, as short plain phrases. */
const VOICE: Record<StyleKey, { look: string; for: string }> = {
  tactical: { look: 'stencil type and HUD brackets on olive black', for: 'shooter, extraction and milsim channels' },
  minimalist: { look: 'one typeface and a single accent dot', for: 'talk streams, essays and setup channels' },
  cyberpunk: { look: 'glitchy pink and cyan neon', for: 'sci-fi, open-world and late-night streams' },
  'retro-arcade': { look: 'pixel type over CRT scanlines', for: 'retro games, speedruns and indie streams' },
  'competitive-fps': { look: 'slanted type and red accents', for: 'ranked and tournament streams' },
  'japanese-streetwear': { look: 'poster layouts, Japanese type and a red hanko stamp', for: 'anime, JRPG and fashion channels' },
  vaporwave: { look: 'chrome type over a sunset grid', for: 'chill, music and driving-game streams' },
  'clean-professional': { look: 'white cards and navy type', for: 'educators, reviewers and sponsored shows' },
  cozy: { look: 'warm paper colors, leaves and washi tape', for: 'cozy games, art streams and just chatting' },
  'dark-editorial': { look: 'serif headlines on black', for: 'video essays, retrospectives and podcasts' },
  scrapbook: { look: 'stickers, photo corners and doodles on pastel paper', for: 'just chatting, art streams and fan communities' },
  'comic-book': { look: 'halftone dots, speech bubbles and inked panels', for: 'action games, fighting games and highlight channels' },
  'hand-drawn': { look: 'crayon strokes, paper cutouts and stick figures', for: 'family streams, doodle artists and casual co-op nights' },
  paint: { look: 'hard shapes and primary colors like a 90s paint program', for: 'meme channels, indie games and chaotic variety streams' },
  'fireplace-ghost': { look: 'a felt ghost on a patched couch by a cardboard fire', for: 'cozy games, late chats and slow nights' },
  'technical-difficulties': { look: 'a grumpy pencil-drawn TV fixing its own antenna', for: 'variety streams, retro games and anyone who starts late' },
  'the-aquarium': { look: 'a pixel fish shop with a bored cashier and a passing jellyfish', for: 'pixel games, chill streams and long breaks' },
  'motel-after-midnight': { look: 'a rainy motel sign, a flamingo and a dripping air conditioner', for: 'late-night streams, road trips and indie games' },
};

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const words = (n: number) => NUMBER_WORDS[n] ?? String(n);

/** "Competitive FPS" and "Japanese streetwear" keep their capital mid-sentence; "Retro arcade" becomes "retro arcade". */
function mid(name: string): string {
  return /^([A-Z]{2}|Japanese\b)/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const px = (w: number, h: number) => `${w} × ${h}`;

const PLATFORM_NAMES: Record<string, string> = { obs: 'OBS', twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube', tiktok: 'TikTok', reels: 'Reels', shorts: 'Shorts', x: 'X', 'twitch-clips': 'Twitch Clips' };

function platformsOf(templates: Template[]): string[] {
  const set = new Set<string>();
  for (const t of templates) for (const a of t.artboards) for (const p of a.platforms) set.add(p);
  return [...set].filter((p) => p in PLATFORM_NAMES);
}

function priceFor(group: Group, templates: Template[]): number {
  switch (group) {
    case 'thumbnails':
      return templates.length > 1 ? 1700 : 1200;
    case 'screens':
      return templates.every(fullSet) ? 1600 : 900;
    case 'overlay':
      return templates.length > 1 ? 3200 : 2400;
    case 'closing':
      return 1100;
    case 'banners':
      return 800;
    case 'panels':
      return 600;
  }
}

const hasField = (templates: Template[], key: string) => templates.some((t) => t.fields.some((f) => f.key === key));

/** The screens a stream-screen template covers, in the standard order (all six for a full set). */
export function screensOf(t: Template): { value: string; label: string }[] {
  const opts = t.fields.find((f) => f.key === 'screen' && f.type === 'select')?.options;
  return STREAM_SCREEN_TYPES.filter((s) => !opts || opts.some((o) => o.value === s.value)).map((s) => ({ value: s.value, label: s.label }));
}
const fullSet = (t: Template) => screensOf(t).length === STREAM_SCREEN_TYPES.length;
/** "starting soon screen", "BRB screen": a scene product's noun. */
function sceneNoun(t: Template): string {
  const s = screensOf(t);
  if (s.length !== 1) return 'stream screens';
  return s[0].value === 'brb' ? 'BRB screen' : `${s[0].label.toLowerCase()} screen`;
}
const animated = (templates: Template[]) => templates.some((t) => t.artboards.some((a) => a.layers.some((l) => l.animation)));

/** "6-second" or "6- to 7-second", from the closing card artboard durations. */
function durationOf(templates: Template[]): string {
  const secs = templates.flatMap((t) => t.artboards.map((a) => Math.round(a.durationMs / 1000))).filter((s) => s > 0);
  const lo = Math.min(...secs);
  const hi = Math.max(...secs);
  return lo === hi ? `${lo}-second` : `${lo}- to ${hi}-second`;
}

/** Product name: "<style> <what it is>". */
function nameFor(group: Group, style: StyleKey, templates: Template[]): string {
  const s = STYLE_MAP[style].name;
  const has = (k: TemplateKind) => templates.some((t) => t.kind === k);
  switch (group) {
    case 'thumbnails':
      return templates.length > 1 ? `${s} thumbnail pack` : `${s} thumbnail`;
    case 'screens':
      // "pack" when it holds more than one design (also keeps the name distinct from a free single-design product)
      if (templates.length === 1 && !fullSet(templates[0])) return `${s} ${sceneNoun(templates[0])}`;
      return templates.length > 1 ? `${s} stream screen pack` : `${s} stream screens`;
    case 'overlay':
      if (has('overlay') && has('webcam-frame')) return `${s} overlay and webcam frame`;
      return has('overlay') ? `${s} stream overlay` : `${s} webcam frame`;
    case 'closing':
      return `${s} closing card`;
    case 'banners':
      return `${s} channel banners`;
    case 'panels':
      return `${s} Twitch panels`;
  }
}

function includedFor(group: Group, templates: Template[]): string[] {
  const has = (k: TemplateKind) => templates.some((t) => t.kind === k);
  const names = list(templates.map((t) => t.name));
  const transparent = templates.every((t) => t.artboards.every((a) => a.transparent));
  switch (group) {
    case 'thumbnails': {
      const n = templates.length;
      const scale = Math.max(...templates.map((t) => t.maxExportScale));
      return [
        n > 1 ? `${n} YouTube thumbnails at ${px(1280, 720)}: ${names}` : `YouTube thumbnail at ${px(1280, 720)}`,
        `Download as PNG, JPG or WebP, up to ${px(1280 * scale, 720 * scale)}`,
        'Guide for the corner YouTube covers with the video length',
        'Uses the colors in your brand vault',
      ];
    }
    case 'screens':
      if (!templates.every(fullSet)) {
        const screens = [...new Set(templates.flatMap((t) => screensOf(t).map((s) => s.label)))];
        return [
          `${list(screens)} ${screens.length > 1 ? 'screens' : 'screen'} at ${px(1920, 1080)}, painted as one scene`,
          ...(screens.includes('Starting Soon') ? ['Live countdown set into the scene'] : []),
          'Your socials from your brand vault, on rotation',
          `Hosted OBS browser source, or ${px(1920, 1080)} PNG and JPG`,
        ];
      }
      return [
        templates.length > 1 ? `${templates.length} designs (${names}), each with 6 screens: ${STREAM_SCREEN_TYPES.map((s) => s.label).join(', ')}` : `6 screens: ${STREAM_SCREEN_TYPES.map((s) => s.label).join(', ')}`,
        'Live countdown on Starting Soon, your schedule on Offline',
        'Your socials from your brand vault, on rotation',
        `Hosted OBS browser source, or ${px(1920, 1080)} PNG and JPG`,
        ...(animated(templates) ? ['Animation plays in the OBS browser source'] : []),
      ];
    case 'overlay':
      return [
        ...(has('overlay') ? [`Gameplay overlay, ${px(1920, 1080)} with a transparent background`] : []),
        ...(has('webcam-frame') ? [`Webcam frame, ${px(1920, 1080)} with a transparent background`] : []),
        ...(hasField(templates, 'latestSub') ? ['Latest follower and subscriber labels'] : hasField(templates, 'latestFollow') ? ['Latest follower label'] : []),
        ...(hasField(templates, 'socials') ? ['Your socials, on rotation'] : []),
        'Hosted OBS browser source or transparent PNG',
      ];
    case 'closing':
      return [
        `3 sizes: ${px(1920, 1080)}, ${px(1080, 1920)} and ${px(1080, 1080)}`,
        `${durationOf(templates)} animation as WebM, or a still PNG or JPG`,
        'Guides for YouTube end-screen video slots',
        'Guides for the TikTok, Reels and Shorts buttons',
        transparent ? 'Transparent background, to lay over your last shot' : 'Avatar, handle and call to action from your brand vault',
      ];
    case 'banners':
      return [
        `Twitch ${px(1200, 480)}, YouTube ${px(2560, 1440)} and X ${px(1500, 500)}`,
        'Guide for the part of YouTube channel art that shows on every device',
        'Name, tagline and schedule from your brand vault',
        'Download as PNG or JPG',
      ];
    case 'panels': {
      const scale = Math.max(...templates.map((t) => t.maxExportScale));
      return [
        '7 panels: About, Schedule, Rules, Donate, Setup, Discord, Sponsors',
        `${px(320, 100)} PNG, or up to ${px(320 * scale, 100 * scale)} for sharper text`,
        'A matching icon on each panel, with an editable title',
      ];
    }
  }
}

/** How a buyer uses the product, after the template descriptions. */
function useFor(group: Group, style: StyleKey, templates: Template[]): string {
  const v = VOICE[style];
  switch (group) {
    case 'thumbnails':
      return `Made for ${v.for}. Change the text and images in the browser, then download the thumbnail and upload it in YouTube Studio.`;
    case 'screens':
      if (!templates.every(fullSet))
        return `Made for ${v.for}. Add the hosted URL to OBS as a browser source so the countdown and socials stay live, or download the screen as an image. Your name is optional: leave the handle empty and the scene stays as painted.`;
      return `Made for ${v.for}. Pick a screen in the editor and the headline, countdown and schedule change with it. Add the hosted URL to OBS as a browser source so the countdown and socials stay live, or download each screen as an image.`;
    case 'overlay':
      return hasField(templates, 'latestFollow')
        ? `Made for ${v.for}. Add the hosted URL to OBS as a browser source at ${px(1920, 1080)} and the follower labels update while you stream. You can also download a transparent PNG.`
        : `Made for ${v.for}. Add the hosted URL to OBS as a browser source at ${px(1920, 1080)}, or download a transparent PNG and add it as an image source.`;
    case 'closing':
      return `Made for ${v.for}. Download the animated WebM or a still image for each size and put it at the end of your video.`;
    case 'banners':
      return `Made for ${v.for}. Download each size and upload it to Twitch, YouTube and X.`;
    case 'panels':
      return `Made for ${v.for}. Pick a panel, set its title and download it. Add the panels in the About section of your Twitch channel.`;
  }
}

/**
 * One hand-written line per product, keyed by its template ids ("a+b" for packs). Says what you see, briefly;
 * the description carries the detail. Products without an entry fall back to a generated line.
 */
const TAGLINES: Record<string, string> = {
  'thumb-tactical-breach': 'Stencil headline, a callout plate and a bracketed HUD reticle, with an optional cutout photo.',
  'thumb-tactical-breach+thumb-tactical-debrief': 'A stencil headline layout and a side-by-side versus layout.',
  'screens-tactical-sitrep': 'Six HUD-style screens with a live countdown and a running clock.',
  'overlay-tactical-overwatch+webcam-tactical-scope': 'A bracketed gameplay overlay with event labels, plus a matching camera frame.',
  'closing-tactical-exfil': 'An animated stencil outro with marked end-screen slots.',
  'banner-tactical-perimeter': 'Stencil banners with your name, tagline and schedule.',
  'panels-tactical-fieldkit': 'Seven stencil panels with matching icons.',
  'thumb-fps-clutch+thumb-fps-rankup': 'A clutch highlight layout and a rank-change layout.',
  'screens-fps-lobby': 'Six screens laid out like a tournament broadcast.',
  'screens-fps-lobby+screens-fps-gamertag': 'A tournament-broadcast layout, plus a set with your gamertag slanted across the full screen.',
  'overlay-fps-killcam': 'A cut-corner webcam with kill-feed style follower and sub alerts.',
  'overlay-fps-killcam+webcam-fps-frag': 'Kill-feed style alerts on a gameplay overlay, plus a camera frame with a session timer.',
  'closing-fps-gg': 'An animated GG WP outro with cut-corner end-screen slots.',
  'panels-fps-loadout': 'Seven slanted panels with red slash marks.',
  'thumb-cyberpunk-glitch+thumb-cyberpunk-overclock': 'An RGB-split headline layout and a one-word neon layout.',
  'screens-cyberpunk-uplink': 'Six neon screens over a rainy skyline, with falling code.',
  'overlay-cyberpunk-netrunner': 'A neon-framed webcam with terminal-style follower and sub lines.',
  'closing-cyberpunk-signal': 'A glitching neon outro with a glowing subscribe pill.',
  'banner-cyberpunk-skyline': 'Neon skyline banners with a glitching name.',
  'panels-cyberpunk-neon': 'Seven panels that glow like neon signs.',
  'thumb-retro-highscore': 'Pixel headline, a player-select photo card and a score line.',
  'screens-retro-insertcoin': 'Six screens styled like an arcade attract mode.',
  'overlay-retro-playerone': 'A pixel-framed webcam with a P1 tag and a 1UP header.',
  'closing-retro-gameover': 'A pixel Game Over outro with a blinking prompt.',
  'panels-retro-cartridge': 'Seven pixel-bordered panels in coin yellow.',
  'thumb-jp-drop': 'A duotone photo, vertical Japanese type and a red hanko stamp.',
  'screens-jp-poster': 'Six poster-layout screens with headlines in English and Japanese.',
  'overlay-jp-street': 'A webcam with a hard offset shadow and a vertical 配信中 tag.',
  'closing-jp-arigato': 'An outro in English and Japanese with a subscribe stamp.',
  'banner-jp-poster': 'Red duotone poster banners with vertical Japanese type.',
  'panels-jp-tags': 'Seven panels with English labels and Japanese subtitles.',
  'thumb-vapor-sunsetdrive': 'A chrome headline over a striped sun, with your screenshot in a retro window.',
  'screens-vapor-dreamwave': 'Six sunset-grid screens with chrome headlines and palm silhouettes.',
  'overlay-vapor-plaza': 'Your webcam in a retro desktop window, with a pop-up for new followers.',
  'closing-vapor-afterglow': 'A striped sun rising behind a chrome “Thanks for watching”.',
  'banner-vapor-horizon': 'Sunset-grid banners with your name in chrome type.',
  'thumb-clean-briefing': 'A photo card, number badge and underlined headline for guides and reviews.',
  'screens-clean-studio': 'Six light screens with an optional slot for a sponsor logo.',
  'overlay-clean-desk': 'A rounded 4:3 camera card with your name, your title and a partner card.',
  'closing-clean-outro': 'A transparent name card with a subscribe button for the end of a video.',
  'banner-clean-profile': 'Banners with your logo, a schedule chip and a photo panel.',
  'panels-clean-cards': 'Seven white panels with a cobalt icon circle.',
  'thumb-cozy-sunday': 'A taped-in photo on warm paper with a sticker badge.',
  'screens-cozy-hearth': 'Six warm screens with a paper card over a lamp-lit room.',
  'webcam-cozy-polaroid': 'An instant-photo webcam frame with a caption strip.',
  'overlay-cozy-nook+webcam-cozy-polaroid': 'A rounded camera frame with washi tape, plus an instant-photo webcam frame.',
  'closing-cozy-goodnight': 'A transparent outro card that springs in with your avatar.',
  'banner-cozy-cottage': 'Banners with leaves, a greeting and a schedule pill.',
  'panels-cozy-buttons': 'Seven rounded panels with lowercase titles.',
  'thumb-editorial-cover+thumb-editorial-feature': 'A magazine-cover layout and a large-numeral ranking layout.',
  'screens-editorial-issue': 'Six screens laid out like a magazine spread.',
  'screens-editorial-issue+screens-editorial-frontpage': 'A magazine-spread layout, plus a set with your name as a serif masthead.',
  'overlay-editorial-byline': 'A 3:2 camera in a hairline frame with an italic serif byline.',
  'closing-editorial-colophon': 'An italic serif sign-off with hairline end-screen frames.',
  'banner-editorial-masthead': 'Your name set like a magazine masthead.',
  'thumb-scrap-diary': 'A taped-in photo with photo corners, a lowercase handwritten headline and stickers.',
  'screens-scrap-moodboard': 'Six pastel collage screens with tape, stickers and a lowercase countdown pill.',
  'webcam-scrap-photobooth': 'A photo-strip webcam frame with photo corners and a handwritten caption.',
  'closing-scrap-xoxo': 'A taped outro card with photo corners and a lowercase subscribe button.',
  'banner-scrap-pinboard': 'Pastel banners with a taped-in avatar photo and checker ribbons.',
  'panels-scrap-stickers': 'Seven sticker-sheet panels with dashed borders and lowercase titles.',
  'thumb-comic-splash': 'A tilted inked photo panel, an outlined headline and an action burst.',
  'screens-comic-issue': 'Six comic-page screens with speech bubbles and a countdown burst.',
  'overlay-comic-kapow': 'An inked camera panel with caption-box alerts and a new-sub burst.',
  'closing-comic-continued': 'An outro panel that snaps in like a comic frame, with a yellow subscribe button.',
  'banner-comic-coverstory': 'Comic cover banners with an outlined masthead name and halftone shading.',
  'panels-comic-strips': 'Seven inked panels with hard offset shadows.',
  'thumb-drawn-showtell': 'A crayon-framed photo, a handwritten headline and a stick figure presenter.',
  'screens-drawn-recess': 'Six construction-paper screens with crayon frames, doodles and stick figures.',
  'webcam-drawn-scribble': 'A wobbly crayon webcam frame with a stick figure peeking over the top.',
  'closing-drawn-theend': 'A torn-paper outro with a crayon subscribe button and a waving stick figure.',
  'banner-drawn-fridge': 'Banners that look like drawings stuck to a fridge, schedule included.',
  'panels-drawn-crayons': 'Seven construction-paper panels with wobbly crayon borders.',
  'thumb-paint-untitled': 'A white canvas with a title bar, a crude outlined headline and a selection marquee.',
  'screens-paint-canvas': 'Six screens drawn in a full paint-program window with spray speckle.',
  'overlay-paint-toolbox': 'Your camera in a chrome window, with a follower dialog and a palette status bar.',
  'closing-paint-savechanges': 'An outro styled as a save dialog with subscribe and watch-again buttons.',
  'banner-paint-bitmap': 'Canvas-grid banners with a crude outlined name and spray speckle.',
  'panels-paint-palette': 'Seven chrome-window panels with beveled edges and a palette strip.',
  'thumb-minimal-plain': 'A single word over a full photo.',
  'screens-minimal-air': 'Six screens in one typeface, with a countdown and a pulsing dot.',
  'screens-tactical-sitrep+screens-tactical-callsign': 'A HUD briefing layout, plus a set with your name as a huge stencil callsign in brackets.',
  'screens-cyberpunk-uplink+screens-cyberpunk-hologram': 'A rainy-skyline layout, plus a set with your name in glowing RGB-split neon.',
  'screens-retro-insertcoin+screens-retro-marquee': 'An attract-mode layout, plus a set with your name in pixel type on a cabinet marquee.',
  'screens-jp-poster+screens-jp-hanko': 'A bilingual poster layout, plus a set with your name huge between print rules and a hanko stamp.',
  'screens-vapor-dreamwave+screens-vapor-chrome': 'A sunset-grid layout, plus a set with your name in chrome type over a striped sun.',
  'screens-clean-studio+screens-clean-keynote': 'A light studio layout, plus a set with your name very large on a white card.',
  'screens-cozy-hearth+screens-cozy-welcome': 'A lamp-lit paper card layout, plus a set with your name in big rounded type on a taped card.',
  'screens-scrap-moodboard+screens-scrap-nametag': 'A pastel collage layout, plus a set with your name handwritten large on a ruled card.',
  'screens-comic-issue+screens-comic-headliner': 'A comic-page layout, plus a set with your name as a giant outlined cover title.',
  'screens-drawn-recess+screens-drawn-fansign': 'A construction-paper layout, plus a set with your name on a crayon sign held up by stick figures.',
  'screens-paint-canvas+screens-paint-selectall': 'A paint-window layout, plus a set with your name drawn huge inside a selection box.',
  'screens-minimal-air+screens-minimal-nameplate': 'A quiet one-typeface layout, plus a set with your name very large in the centre.',
  'overlay-minimal-frame': 'A hairline camera frame with a small handle label.',
  'closing-minimal-quiet': 'A transparent end card that fades in over your last shot.',
  'panels-minimal-line': 'Seven hairline panels, each with a small icon and an arrow.',
  'screens-ghost-fireside': 'A felt ghost under a knitted blanket by a cardboard fire, counting down on a paper tag.',
  'screens-tv-antenna': 'A grumpy TV fixing its own antenna, with a hand-lettered countdown on the wall.',
  'screens-aquarium-nightshift': 'A bored fish cashier and a passing jellyfish, with your socials in pixel type.',
  'screens-motel-vacancy': 'A rainy motel sign that counts down to your stream while a flamingo watches.',
};

function copyFor(group: Group, style: StyleKey, templates: Template[], free: boolean): { name: string; tagline: string; description: string; seoTitle: string; seoDescription: string } {
  const s = STYLE_MAP[style].name;
  const sm = mid(s);
  const v = VOICE[style];
  const has = (k: TemplateKind) => templates.some((t) => t.kind === k);
  const name = nameFor(group, style, templates);
  const body = templates.length > 1 ? templates.map((t) => `**${t.name}**: ${t.description}`) : [templates[0].description];
  const description = [...body, useFor(group, style, templates)].join('\n\n');
  const lead = free ? `Free ${sm}` : s;
  const line = TAGLINES[templates.map((t) => t.id).join('+')];
  switch (group) {
    case 'thumbnails':
      return {
        name,
        tagline: line ?? (templates.length > 1 ? `${words(templates.length)} ${px(1280, 720)} YouTube thumbnails with ${v.look}.` : `A ${px(1280, 720)} YouTube thumbnail with ${v.look}.`),
        description,
        seoTitle: `${lead} YouTube thumbnail template${templates.length > 1 ? 's' : ''}`,
        seoDescription: `${lead} YouTube thumbnail template${templates.length > 1 ? 's' : ''} with ${v.look}. Download a ${px(1280, 720)} PNG or JPG.`,
      };
    case 'screens':
      if (!templates.every(fullSet)) {
        const label = list([...new Set(templates.flatMap((t) => screensOf(t).map((x) => x.label)))]);
        // search snippets cut at 155 characters: keep the closing line only when it fits
        const seoBase = `${lead} ${label} screen for OBS: ${v.look}.`;
        const seoFull = `${seoBase} Live countdown and socials as a browser source.`;
        return {
          name,
          tagline: line ?? `A ${label} screen with ${v.look}.`,
          description,
          seoTitle: `${lead} ${label} screen for OBS`,
          seoDescription: seoFull.length <= 155 ? seoFull : seoBase,
        };
      }
      return {
        name,
        tagline: line ?? `Six stream screens with ${v.look}, from Starting Soon to Offline.`,
        description,
        seoTitle: `${lead} Starting Soon, BRB and Offline screens`,
        seoDescription: `${lead} Starting Soon screen with a live countdown, plus BRB, Intermission, Just Chatting, Ending and Offline screens for OBS.`,
      };
    case 'overlay': {
      const what = has('overlay') && has('webcam-frame') ? 'stream overlay and webcam frame' : has('overlay') ? 'stream overlay' : 'webcam frame';
      return {
        name,
        tagline: line ?? (has('overlay') && has('webcam-frame') ? `A gameplay overlay and a webcam frame with ${v.look}.` : has('overlay') ? `A transparent gameplay overlay with ${v.look}.` : `A transparent webcam frame with ${v.look}.`),
        description,
        seoTitle: `${lead} ${what} for OBS`,
        seoDescription: `${lead} ${what} for Twitch, Kick and YouTube. Add it to OBS as a hosted browser source or as a transparent PNG.`,
      };
    }
    case 'closing':
      return {
        name,
        tagline: line ?? `An animated outro with ${v.look}, in 16:9, 9:16 and 1:1.`,
        description,
        seoTitle: `${lead} YouTube end screen template`,
        seoDescription: `${lead} end screen template for YouTube, Shorts, TikTok and Reels. An animated outro with a subscribe prompt in 16:9, 9:16 and 1:1.`,
      };
    case 'banners':
      return {
        name,
        tagline: line ?? `Twitch, YouTube and X banners with ${v.look}.`,
        description,
        seoTitle: `${lead} Twitch and YouTube banner templates`,
        seoDescription: `${lead} Twitch banner, YouTube channel art and X header in the right sizes, with the YouTube safe area marked. Edit online.`,
      };
    case 'panels':
      return {
        name,
        tagline: line ?? `Seven Twitch panels with ${v.look}.`,
        description,
        seoTitle: `${lead} Twitch panels for your About page`,
        seoDescription: `${lead} Twitch panels for your About section: About, Schedule, Rules, Donate, Setup, Discord and Sponsors, with matching icons.`,
      };
  }
}

function mediaFor(templates: Template[]): NonNullable<ProductSeed['media']> {
  const out: NonNullable<ProductSeed['media']> = [];
  const img = (url: string, alt: string) => out.push({ url, alt, kind: 'image' });
  for (const t of templates) {
    const def = t.artboards[0];
    const label = `${t.name} ${KIND_NOUN[t.kind] ?? 'template'}`;
    if (t.kind === 'stream-screen') {
      // the main preview is the default (first) screen; every other screen has its own image
      const [first, ...rest] = screensOf(t);
      img(previewPath(t.id), `${label}: ${first.label}`);
      for (const s of rest) img(`/previews/${t.id}--${s.value}.webp`, `${label}: ${s.label}`);
      continue;
    }
    if (def.transparent) img(`/previews/${t.id}--scene.webp`, `${label} shown over a sample scene`);
    if (t.artboards.length > 1) for (const a of t.artboards) img(previewPath(t.id, a.id), `${label}: ${a.label}`);
    else img(previewPath(t.id), label);
  }
  return out;
}

const FEATURED = new Set([
  'tactical-complete-kit',
  'cyberpunk-complete-kit',
  'competitive-fps-complete-kit',
  'cozy-complete-kit',
  'dark-editorial-complete-kit',
  'free-competitive-fps-overlay',
  'free-minimalist-stream-screens',
  'free-japanese-streetwear-thumbnail',
]);

const GROUP_ORDER: Group[] = ['screens', 'overlay', 'thumbnails', 'closing', 'banners', 'panels'];

/** One "what's included" line per group, for the brand kit. */
function kitLine(group: Group, own: Template[]): string {
  const list = own.filter((t) => GROUP_OF[t.kind] === group);
  const names = list.map((t) => t.name).join(', ');
  const has = (k: TemplateKind) => list.some((t) => t.kind === k);
  switch (group) {
    case 'screens':
      return `Stream screens (${names}): Starting Soon, BRB, Intermission, Just Chatting, Ending, Offline`;
    case 'overlay':
      if (has('overlay') && has('webcam-frame')) return `Gameplay overlay and webcam frame (${names})`;
      return has('overlay') ? `Gameplay overlay (${names})` : `Webcam frame (${names})`;
    case 'thumbnails':
      return list.length > 1 ? `${list.length} YouTube thumbnails (${names})` : `YouTube thumbnail (${names})`;
    case 'closing':
      return `Closing card in 16:9, 9:16 and 1:1 (${names})`;
    case 'banners':
      return `Twitch, YouTube and X banners (${names})`;
    case 'panels':
      return `7 Twitch panels (${names})`;
  }
}

/** Short noun for a group in the kit tagline and SEO text. */
function kitNoun(group: Group, own: Template[]): string {
  const list = own.filter((t) => GROUP_OF[t.kind] === group);
  const has = (k: TemplateKind) => list.some((t) => t.kind === k);
  switch (group) {
    case 'screens':
      return 'stream screens';
    case 'overlay':
      return has('overlay') && has('webcam-frame') ? 'overlay, webcam frame' : has('overlay') ? 'overlay' : 'webcam frame';
    case 'thumbnails':
      return list.length > 1 ? 'thumbnails' : 'thumbnail';
    case 'closing':
      return 'end screen';
    case 'banners':
      return 'banners';
    case 'panels':
      return 'Twitch panels';
  }
}

export function buildProducts(all: Template[]): ProductSeed[] {
  // style kits cover the stream / content kinds; business documents and widgets have their own products
  const templates = all.filter((t) => GROUP_OF[t.kind]);
  const out: ProductSeed[] = [];
  const styles = [...new Set(templates.map((t) => t.style))];
  styles.forEach((style, si) => {
    const styleName = STYLE_MAP[style].name;
    const own = templates.filter((t) => t.style === style);
    const paid: ProductSeed[] = [];
    const free: ProductSeed[] = [];
    const covered = new Set<string>();

    GROUP_ORDER.forEach((group, gi) => {
      const list = own.filter((t) => GROUP_OF[t.kind] === group);
      if (!list.length) return;
      const meta = GROUP_META[group];
      // paid product: every template in the group, if at least one is premium
      if (list.some((t) => t.license.tier === 'premium')) {
        const c = copyFor(group, style, list, false);
        const scene = group === 'screens' && list.length === 1 && !fullSet(list[0]);
        const p: ProductSeed = {
          slug: scene ? `${style}-${screensOf(list[0]).map((s) => s.value).join('-')}-screen` : `${style}-${meta.slug}`,
          name: c.name,
          tagline: c.tagline,
          description: c.description,
          category: meta.category,
          kind: list.length > 1 || group === 'screens' || group === 'panels' || group === 'banners' || group === 'closing' ? 'template_pack' : 'template',
          style,
          priceCents: priceFor(group, list),
          templateIds: list.map((t) => t.id),
          platforms: platformsOf(list),
          included: includedFor(group, list),
          tool: meta.tool,
          sort: si * 100 + gi * 10 + 1,
          media: mediaFor(list),
          ...(meta.installGuide ? { installGuide: meta.installGuide } : {}),
          seoTitle: c.seoTitle,
          seoDescription: c.seoDescription,
        };
        paid.push(p);
        list.forEach((t) => covered.add(t.id));
      }
      // free product per free template
      for (const t of list.filter((x) => x.license.tier === 'free')) {
        const c = copyFor(group, style, [t], true);
        free.push({
          slug: `free-${style}-${KIND_SLUG[t.kind]}`,
          name: c.name,
          tagline: c.tagline,
          description: c.description,
          category: GROUP_META[group].category,
          kind: 'template',
          style,
          priceCents: 0,
          templateIds: [t.id],
          platforms: platformsOf([t]),
          included: [...includedFor(group, [t]), 'Free, including on monetized channels'],
          tool: meta.tool,
          sort: si * 100 + gi * 10,
          media: mediaFor([t]),
          ...(meta.installGuide ? { installGuide: meta.installGuide } : {}),
          seoTitle: c.seoTitle,
          seoDescription: c.seoDescription,
        });
      }
    });

    const parts = [...paid, ...free.filter((f) => !f.templateIds.every((id) => covered.has(id)))];
    // a brand kit needs at least two things to bundle (a single painted scene is sold on its own)
    if (parts.length < 2) {
      out.push(...paid, ...free);
      return;
    }
    const sum = paid.reduce((n, p) => n + p.priceCents, 0);
    const kitPrice = Math.min(7900, Math.max(3900, Math.round((sum * 0.62) / 1000) * 1000 - 100));
    const v = VOICE[style];
    const groups = GROUP_ORDER.filter((g) => own.some((t) => GROUP_OF[t.kind] === g));
    const nouns = groups.map((g) => kitNoun(g, own));
    out.push({
      slug: `${style}-complete-kit`,
      name: `${styleName} brand kit`,
      tagline: `All ${own.length} ${mid(styleName)} templates in one purchase: ${list(nouns)}.`,
      description: [
        `Every ${mid(styleName)} template, for ${v.for}. They share one look, ${v.look}, so your stream, videos and channel pages match.`,
        `The kit has ${own.length} templates: ${list(own.map((t) => `${t.name} (${KIND_NOUN[t.kind] ?? t.kind})`))}.`,
        'Set your handle, colors and socials once in your brand vault and every template in the kit uses them. Buying the kit costs less than buying each pack.',
      ].join('\n\n'),
      category: 'creator-branding',
      kind: 'bundle',
      style,
      priceCents: kitPrice,
      compareAtCents: sum,
      templateIds: own.map((t) => t.id),
      bundleOf: parts.map((p) => p.slug),
      platforms: platformsOf(own),
      included: [
        ...groups.map((g) => kitLine(g, own)),
        'Uses your brand vault on every template',
        ...(groups.includes('screens') || groups.includes('overlay') ? [`Hosted OBS browser sources for the ${list(groups.filter((g) => g === 'screens' || g === 'overlay').map((g) => (g === 'screens' ? 'stream screens' : 'overlay')))}`] : []),
        'Standard license: your own channels, monetized included',
      ],
      tool: 'overlay',
      sort: si * 100,
      media: mediaFor(own).slice(0, 10),
      installGuide: 'obs-overlay',
      seoTitle: `${styleName} stream overlay pack and brand kit`,
      seoDescription: `Every ${mid(styleName)} template for Twitch, Kick and YouTube: ${list(nouns)}.`,
    });
    out.push(...paid, ...free);
  });
  for (const p of out) if (FEATURED.has(p.slug)) p.featured = true;
  return out;
}
