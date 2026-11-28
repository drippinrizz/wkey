/** Editorial copy for the ten style landing pages (/styles/[style]). Keys match STYLES in @wkey/templates. */
export const STYLE_COPY: Record<string, { intro: string; bestFor: string[]; fonts: string }> = {
  tactical: {
    intro: 'Stencil type, HUD corner brackets and hazard stripes on an olive-black grid, with a green primary and an orange accent. It looks like equipment labels and mission screens.',
    bestFor: ['Extraction shooters', 'Milsim and battle royale', 'Long grind streams'],
    fonts: 'Bebas Neue, JetBrains Mono',
  },
  minimalist: {
    intro: 'One typeface on an off-white background, lots of empty space and a single accent dot. The overlay is a hairline camera frame and a small label, so your camera and gameplay fill the screen.',
    bestFor: ['Just Chatting', 'Speedruns', 'Creators who rebrand often'],
    fonts: 'Space Grotesk',
  },
  cyberpunk: {
    intro: 'Pink and cyan neon over a rainy city, with glitch slices, falling code and terminal-style text.',
    bestFor: ['Night-city RPGs', 'Rhythm and music streams', 'Late-night streams'],
    fonts: 'Orbitron, JetBrains Mono',
  },
  'retro-arcade': {
    intro: 'Pixel type, CRT scanlines and a neon checker floor, with arcade details like a 1UP header, a high-score line and a blinking prompt.',
    bestFor: ['Retro and indie games', 'Fighting game communities', 'Variety streams'],
    fonts: 'Press Start 2P',
  },
  'competitive-fps': {
    intro: 'Slanted type, red accents and cut-corner plates, laid out like a tournament broadcast. Alerts and socials are styled as a kill feed.',
    bestFor: ['Valorant, CS and Apex', 'Ranked grinds', 'Scrim and tournament broadcasts'],
    fonts: 'Russo One, Chakra Petch',
  },
  'japanese-streetwear': {
    intro: 'Poster grids, heavy headlines with Japanese type alongside, and a red hanko stamp. The layouts take their cues from streetwear tees and gig flyers.',
    bestFor: ['Fashion and merch channels', 'Anime and JRPG streams', 'Music streams'],
    fonts: 'Dela Gothic One, Space Mono, Archivo',
  },
  vaporwave: {
    intro: 'Sunset gradients, chrome type, a striped sun and a neon grid floor, with your camera and screenshots in retro desktop windows.',
    bestFor: ['Chill and lo-fi streams', 'Racing and driving games', 'Music creators'],
    fonts: 'Archivo Black, Space Grotesk, Dela Gothic One',
  },
  'clean-professional': {
    intro: 'White cards, navy type and a cobalt accent, with a partner slot on the stream screens and overlay for a sponsor’s logo. The same style is used for a sponsorship deck, a rate card, a media kit and a brand proposal.',
    bestFor: ['Media kits and rate cards', 'Educational streams', 'Creators with sponsors'],
    fonts: 'Inter Tight, Space Grotesk',
  },
  cozy: {
    intro: 'Warm paper colors, rounded type, washi tape and small leaves. The screens use a lamp-lit room and soft sparkles, and the panels have lowercase titles.',
    bestFor: ['Cozy games and farming sims', 'Art and crafting streams', 'Reading and study streams'],
    fonts: 'Fredoka, Nunito',
  },
  'dark-editorial': {
    intro: 'Serif headlines, large numerals and hairlines on black, laid out like a magazine. Thumbnails look like covers and the stream screens like a page spread.',
    bestFor: ['Video essays', 'Story-driven games', 'Podcasts and interviews'],
    fonts: 'Fraunces, DM Serif Display, JetBrains Mono',
  },
};
