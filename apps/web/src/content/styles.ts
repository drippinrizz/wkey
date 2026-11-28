/** Editorial copy for the ten style landing pages (/styles/[style]). Keys match STYLES in @wkey/templates. */
export const STYLE_COPY: Record<string, { intro: string; bestFor: string[]; fonts: string }> = {
  tactical: {
    intro: 'Mil-spec HUD frames, hazard tape and stencil labels. Tactical reads like gear: functional, a little loud, built to survive a 14-hour stream.',
    bestFor: ['Extraction shooters', 'Mil-sim and battle royale', 'Late-night grind streams'],
    fonts: 'Anton, JetBrains Mono, Chakra Petch',
  },
  minimalist: {
    intro: 'One typeface, a lot of air and nothing that fights your gameplay for attention. Minimalist is for streamers whose personality is the content.',
    bestFor: ['Just Chatting', 'Speedruns', 'Creators who rebrand often'],
    fonts: 'Inter Tight, Space Grotesk',
  },
  cyberpunk: {
    intro: 'Neon on wet asphalt, glitch slices and data rain. High-voltage color that still leaves room for the game underneath.',
    bestFor: ['Night-city RPGs', 'Rhythm and music streams', 'Late-night vibes'],
    fonts: 'Orbitron, Russo One, Space Mono',
  },
  'retro-arcade': {
    intro: 'Pixel type, CRT glow and insert-coin energy. Retro Arcade turns any stream into a cabinet without leaning on clip art.',
    bestFor: ['Retro and indie games', 'Fighting game communities', 'Variety streams'],
    fonts: 'Press Start 2P, Bungee, Monoton',
  },
  'competitive-fps': {
    intro: 'Slanted type, kill-feed red and tournament-ready layouts. Designed to read fast — at thumbnail size and at 1080p alike.',
    bestFor: ['Valorant, CS and Apex', 'Ranked grinds', 'Scrim and tournament broadcasts'],
    fonts: 'Anton, Archivo Black, Chakra Petch',
  },
  'japanese-streetwear': {
    intro: 'Bold katakana, drop tags and poster grids. Japanese Streetwear borrows from tees and flyers, not from anime screenshots.',
    bestFor: ['Fashion-forward creators', 'Anime and JRPG streams', 'Merch-led channels'],
    fonts: 'Dela Gothic One, Archivo, Anton',
  },
  vaporwave: {
    intro: 'Sunset gradients, chrome type and an endless grid. Vaporwave is warm nostalgia with a clean modern finish.',
    bestFor: ['Chill and lo-fi streams', 'Racing and driving games', 'Music creators'],
    fonts: 'Monoton, Syne, Space Grotesk',
  },
  'clean-professional': {
    intro: 'Sponsor-safe layouts that read well in a boardroom. Clean Professional is the style for creators who pitch brands as often as they go live.',
    bestFor: ['Media kits and rate cards', 'Educational streams', 'Creators with sponsors'],
    fonts: 'Inter Tight, Space Grotesk, DM Serif Display',
  },
  cozy: {
    intro: 'Warm paper tones, rounded type and soft light. Cozy makes a stream feel like a room people want to hang out in.',
    bestFor: ['Cozy games and farming sims', 'Art and crafting streams', 'Reading and study streams'],
    fonts: 'Fredoka, Nunito, Fraunces',
  },
  'dark-editorial': {
    intro: 'Magazine serif, huge numerals and quiet luxury. Dark Editorial treats every closing card like a cover.',
    bestFor: ['Video essays', 'Story-driven games', 'Premium creator brands'],
    fonts: 'Fraunces, DM Serif Display, JetBrains Mono',
  },
};
