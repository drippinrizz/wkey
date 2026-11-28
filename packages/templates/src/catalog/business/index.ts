/**
 * Business & Sponsorships catalog: pitch decks, rate cards, media kit one-pagers, résumés,
 * content calendars, collaboration proposals and analytics reports.
 */
import { deck } from './deck';
import { calendar } from './calendar';
import { mediaKitOnePager, proposal, rateCard, resume } from './pages';
import { report } from './report';
import { CLEAN, COZY, CYBER, EDITORIAL, MINIMAL, TACTICAL } from './themes';

export const decks = [
  deck({
    th: CLEAN,
    id: 'deck-clean-partner',
    name: 'Partner',
    description: 'Eight slides: cover, about, audience, content, past partners, packages, rate card and contact. White space, rounded cards and a cobalt accent.',
    tags: ['twitch sponsorship deck', 'pitch deck', 'sponsorship', 'media kit', 'clean'],
  }),
  deck({
    th: EDITORIAL,
    id: 'deck-editorial-feature',
    name: 'Feature',
    description: 'Eight slides in black and off-white with serif headlines, large numerals and hairline tables, laid out like a magazine feature.',
    tags: ['sponsorship deck', 'pitch deck', 'editorial'],
  }),
  deck({
    th: MINIMAL,
    id: 'deck-minimal-plain',
    name: 'Plain',
    description: 'Seven slides in one typeface: cover, about, audience, content, partners, packages and contact.',
    tags: ['sponsorship deck', 'minimal', 'pitch deck'],
    slides: ['cover', 'about', 'audience', 'pillars', 'partners', 'packages', 'contact'],
  }),
  deck({
    th: TACTICAL,
    id: 'deck-tactical-brief',
    name: 'Brief',
    description: 'Eight slides styled as a mission brief for shooter and milsim channels, with stencil headings, a bracketed photo frame, a HUD grid and hazard tape.',
    tags: ['sponsorship deck', 'tactical', 'fps', 'pitch deck'],
  }),
];

export const documents = [
  rateCard({
    th: CLEAN,
    id: 'ratecard-clean-simple',
    name: 'Simple',
    description: 'Rate card in two sizes: a 4:5 card to post or send in DMs, and a US Letter page to attach to emails. Three headline numbers, six deliverables with prices and your contact details.',
    tags: ['free rate card', 'streamer sponsorship rate card', 'rate card template', 'free'],
    tier: 'free',
  }),
  rateCard({
    th: EDITORIAL,
    id: 'ratecard-editorial-tariff',
    name: 'Tariff',
    description: 'Rate card laid out like a magazine price list, with a serif masthead, a hairline table and a black-and-white portrait. 4:5 social and US Letter sizes.',
    tags: ['rate card', 'sponsorship', 'editorial'],
  }),
  rateCard({
    th: CYBER,
    id: 'ratecard-cyber-neon',
    name: 'Neon',
    description: 'Rate card for sci-fi and late-night channels with a glowing header, cut-corner price tags and scanlines. 4:5 social and US Letter sizes.',
    tags: ['rate card', 'sponsorship', 'cyberpunk', 'neon'],
  }),
  mediaKitOnePager({
    th: CLEAN,
    id: 'mediakit-clean-onepager',
    name: 'One-Pager',
    description: 'One US Letter page: a portrait, four headline numbers, audience bars that fill from the shares you enter, three packages with prices, partner logos and a contact strip.',
    tags: ['media kit template', 'streamer media kit', 'one pager', 'pdf'],
  }),
  mediaKitOnePager({
    th: COZY,
    id: 'mediakit-cozy-onepager',
    name: 'Cozy Corner',
    description: 'One US Letter page for cozy, art and just-chatting creators, with rounded paper cards, leaves and washi tape around your numbers, audience mix, packages and partners.',
    tags: ['media kit template', 'cozy', 'one pager', 'pdf'],
  }),
  resume({
    th: MINIMAL,
    id: 'resume-minimal-cv',
    name: 'CV',
    description: 'One page for agencies, studios and brand teams: profile, experience, skills, tools, channel numbers and contact, in one typeface.',
    tags: ['creator resume template', 'streamer resume', 'cv', 'minimal'],
  }),
  calendar({
    th: CLEAN,
    id: 'calendar-clean-planner',
    name: 'Planner',
    description: 'A 16:9 month planner with movable chips for streams, videos, shorts and sponsor slots, plus a 9:16 weekly schedule to post as a story.',
    tags: ['free content calendar template', 'stream schedule', 'content plan', 'free'],
    tier: 'free',
  }),
  calendar({
    th: COZY,
    id: 'calendar-cozy-planner',
    name: 'Cozy Week',
    description: 'Month planner and weekly schedule story in paper tones, with leaves and color-coded chips.',
    tags: ['content calendar template', 'stream schedule', 'cozy'],
  }),
  proposal({
    th: CLEAN,
    id: 'proposal-clean-collab',
    name: 'Collab',
    description: 'Three US Letter pages: a cover letter, the campaign idea with deliverables and a timeline, then three priced options, terms and signature lines.',
    tags: ['sponsorship proposal', 'brand collaboration proposal', 'pdf'],
  }),
  report({
    th: CLEAN,
    id: 'report-clean-recap',
    name: 'Recap',
    description: 'Four slides for the end of a campaign: headline numbers, a bar chart drawn from the values you enter, highlights and next steps.',
    tags: ['analytics report', 'campaign report', 'sponsorship report'],
  }),
];

export const templates = [...decks, ...documents];
