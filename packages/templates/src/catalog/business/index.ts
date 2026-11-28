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
    name: 'Partner · Clean Professional Sponsorship Deck',
    description: 'An eight-slide sponsorship pitch deck that reads well in a boardroom: cover, about, audience, content pillars, past partners, packages, rate card and contact. Your numbers, your partners, your prices.',
    tags: ['twitch sponsorship deck', 'pitch deck', 'sponsorship', 'media kit', 'clean'],
  }),
  deck({
    th: EDITORIAL,
    id: 'deck-editorial-feature',
    name: 'Feature · Dark Editorial Sponsorship Deck',
    description: 'A magazine-style sponsorship deck in black and bone: serif headlines, oversized numerals and hairline tables across eight slides. For creators who want the pitch to feel like a feature story.',
    tags: ['sponsorship deck', 'pitch deck', 'editorial', 'premium'],
  }),
  deck({
    th: MINIMAL,
    id: 'deck-minimal-plain',
    name: 'Plain · Minimalist Sponsorship Deck',
    description: 'Seven slides, one typeface and a lot of air. A sponsorship deck that gets out of the way of your numbers: cover, about, audience, content, partners, packages and contact.',
    tags: ['sponsorship deck', 'minimal', 'pitch deck'],
    slides: ['cover', 'about', 'audience', 'pillars', 'partners', 'packages', 'contact'],
  }),
  deck({
    th: TACTICAL,
    id: 'deck-tactical-brief',
    name: 'Brief · Tactical Sponsorship Deck',
    description: 'A mission-brief sponsorship deck for shooter and milsim channels: stencil headings, bracketed photo frame, HUD grid and hazard tape, across eight slides.',
    tags: ['sponsorship deck', 'tactical', 'fps', 'pitch deck'],
  }),
];

export const documents = [
  rateCard({
    th: CLEAN,
    id: 'ratecard-clean-simple',
    name: 'Simple · Clean Professional Rate Card',
    description: 'A free streamer rate card in two sizes: a 4:5 social card to post or DM, and a US Letter page to attach to emails. Headline numbers, six deliverables with prices and your contact details.',
    tags: ['free rate card', 'streamer sponsorship rate card', 'rate card template', 'free'],
    tier: 'free',
  }),
  rateCard({
    th: EDITORIAL,
    id: 'ratecard-editorial-tariff',
    name: 'Tariff · Dark Editorial Rate Card',
    description: 'A rate card set like a magazine price list: serif masthead, hairline table, black-and-white portrait. Social 4:5 and US Letter sizes.',
    tags: ['rate card', 'sponsorship', 'editorial'],
  }),
  rateCard({
    th: CYBER,
    id: 'ratecard-cyber-neon',
    name: 'Neon · Cyberpunk Rate Card',
    description: 'A neon rate card for sci-fi and late-night channels: glowing header, chamfered price tags and a scanline finish. Social 4:5 and US Letter sizes.',
    tags: ['rate card', 'sponsorship', 'cyberpunk', 'neon'],
  }),
  mediaKitOnePager({
    th: CLEAN,
    id: 'mediakit-clean-onepager',
    name: 'One-Pager · Clean Professional Media Kit',
    description: 'A designed one-page media kit on US Letter: hero portrait, headline numbers, audience bars that fill from your real shares, packages with prices, partner logos and contact strip.',
    tags: ['media kit template', 'streamer media kit', 'one pager', 'pdf'],
  }),
  mediaKitOnePager({
    th: COZY,
    id: 'mediakit-cozy-onepager',
    name: 'Cozy Corner · Cozy Streaming Media Kit',
    description: 'A warm one-page media kit for cozy, art and just-chatting creators: rounded paper cards, leaves and washi tape, with your numbers, audience mix, packages and partners.',
    tags: ['media kit template', 'cozy', 'one pager', 'pdf'],
  }),
  resume({
    th: MINIMAL,
    id: 'resume-minimal-cv',
    name: 'CV · Minimalist Creator Résumé',
    description: 'A one-page creator résumé for agencies, studios and brand teams: profile, experience, skills, tools, channel numbers and contact. One typeface, clear hierarchy.',
    tags: ['creator resume template', 'streamer resume', 'cv', 'minimal'],
  }),
  calendar({
    th: CLEAN,
    id: 'calendar-clean-planner',
    name: 'Planner · Clean Professional Content Calendar',
    description: 'A free content calendar: a 16:9 month planner with movable stream, video, short and sponsor chips, plus a 9:16 weekly schedule story to post every Monday.',
    tags: ['free content calendar template', 'stream schedule', 'content plan', 'free'],
    tier: 'free',
  }),
  calendar({
    th: COZY,
    id: 'calendar-cozy-planner',
    name: 'Cozy Week · Cozy Streaming Content Calendar',
    description: 'A soft paper-toned content calendar with leaves: month planner with color-coded chips and a weekly schedule story for Instagram and TikTok.',
    tags: ['content calendar template', 'stream schedule', 'cozy'],
  }),
  proposal({
    th: CLEAN,
    id: 'proposal-clean-collab',
    name: 'Collab · Clean Professional Brand Proposal',
    description: 'A three-page brand collaboration proposal on US Letter: cover letter, campaign idea with deliverables and timeline, then options, pricing, terms and signature lines.',
    tags: ['sponsorship proposal', 'brand collaboration proposal', 'pdf'],
  }),
  report({
    th: CLEAN,
    id: 'report-clean-recap',
    name: 'Recap · Clean Professional Campaign Report',
    description: 'A four-slide campaign and analytics report for partners: headline numbers, a bar chart that draws from the values you type, highlights and next steps.',
    tags: ['analytics report', 'campaign report', 'sponsorship report'],
  }),
];

export const templates = [...decks, ...documents];
