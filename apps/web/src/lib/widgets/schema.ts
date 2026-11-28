/**
 * Widget config schemas (client-safe). One zod schema per widget type, validated on every write
 * (POST/PATCH /api/sources) and re-validated on read so a hosted source never renders garbage.
 */
import { z } from 'zod';
import { FONT_FAMILIES, StyleKey } from '@wkey/templates';
import { isValidTimeZone } from './time';

export const WIDGET_TYPES = ['countdown', 'social-rotator', 'goal-bar', 'event-ticker', 'announcement', 'session-timer', 'clock', 'chat-prompts'] as const;
export const WidgetType = z.enum(WIDGET_TYPES);
export type WidgetType = z.infer<typeof WidgetType>;

export const WIDGET_INFO: Record<WidgetType, { name: string; blurb: string }> = {
  countdown: { name: 'Countdown', blurb: 'Counts down to a date and time, or for a set number of minutes after OBS loads it.' },
  'social-rotator': { name: 'Social rotator', blurb: 'Shows your social handles one at a time, from your brand vault or a list you type.' },
  'goal-bar': { name: 'Goal bar', blurb: 'A progress bar toward a sub, follower or donation target. You update the number from this page.' },
  'event-ticker': { name: 'Event ticker', blurb: 'Scrolls a line of text across the screen, such as your schedule or a shout-out.' },
  announcement: { name: 'Announcement', blurb: 'One line of styled text. It can blink or pulse.' },
  'session-timer': { name: 'Session timer', blurb: 'Counts up from when OBS loads it, or from a start time you set.' },
  clock: { name: 'Clock', blurb: 'The current time in any timezone, in 12-hour or 24-hour format.' },
  'chat-prompts': { name: 'Chat questions', blurb: 'Rotates questions for your chat to answer. AI writes fresh ones on the topic you pick while you are live.' },
};

export const PROMPT_TOPICS = [
  { value: 'icebreakers', label: 'Icebreakers' },
  { value: 'would-you-rather', label: 'Would you rather' },
  { value: 'gaming', label: 'Gaming' },
  { value: 'this-or-that', label: 'This or that' },
  { value: 'hot-takes', label: 'Hot takes' },
  { value: 'custom', label: 'My own topic' },
] as const;
export const PromptTopic = z.enum(['icebreakers', 'would-you-rather', 'gaming', 'this-or-that', 'hot-takes', 'custom']);
export type PromptTopic = z.infer<typeof PromptTopic>;

/** Starter questions shown until (or instead of) AI ones; also the preview content. */
export const PROMPT_FALLBACKS = [
  'What game should I try next?',
  'Best snack while gaming?',
  'What was your first ever game?',
  'Controller or keyboard, and why?',
  'What song is stuck in your head?',
];

/** #rrggbb or #rrggbbaa (what <input type=color> + an alpha slider produce) */
export const HexColor = z.string().regex(/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Use a hex color like #C6FF3D');

const FontFamily = z.string().refine((f) => (FONT_FAMILIES as string[]).includes(f), 'Pick a font from the list');
const TimeZone = z.string().max(64).refine((tz) => tz === '' || isValidTimeZone(tz), 'Pick a timezone from the list');
const LocalDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Enter a date and time');
const ShortText = (max: number) => z.string().trim().max(max);

export const WidgetStyle = z.object({
  /** last applied STYLES preset (informational; values below are what render) */
  preset: StyleKey.nullable().default(null),
  fontFamily: FontFamily.default('Anton'),
  fontWeight: z.number().int().min(100).max(900).default(700),
  fontSize: z.number().min(12).max(400).default(96),
  textColor: HexColor.default('#F2F2EE'),
  accentColor: HexColor.default('#C6FF3D'),
  trackColor: HexColor.default('#FFFFFF26'),
  plate: z.enum(['none', 'solid', 'glass']).default('none'),
  plateColor: HexColor.default('#0B0B0C'),
  align: z.enum(['left', 'center', 'right']).default('center'),
  uppercase: z.boolean().default(true),
  letterSpacing: z.number().min(-0.1).max(0.5).default(0.02),
  shadow: z.boolean().default(false),
});
export type WidgetStyle = z.infer<typeof WidgetStyle>;

const Items = z.array(ShortText(100).min(1)).max(30);

export const CountdownConfig = z.object({
  type: z.literal('countdown'),
  mode: z.enum(['target', 'duration']).default('duration'),
  /** wall time in `timezone` */
  target: LocalDateTime.or(z.literal('')).default(''),
  timezone: TimeZone.default('UTC'),
  minutes: z.number().int().min(1).max(1440).default(10),
  format: z.enum(['auto', 'mm:ss', 'hh:mm:ss']).default('auto'),
  caption: ShortText(48).default('Starting in'),
  endText: ShortText(48).default('Starting now'),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const RotatorConfig = z.object({
  type: z.literal('social-rotator'),
  /** brand = always show the current Brand Vault socials; custom = the list below */
  source: z.enum(['brand', 'custom']).default('brand'),
  items: Items.default([]),
  intervalSec: z.number().min(2).max(120).default(6),
  transition: z.enum(['fade', 'slide']).default('slide'),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const GoalConfig = z.object({
  type: z.literal('goal-bar'),
  label: ShortText(60).default('Sub goal'),
  target: z.number().int().min(1).max(1_000_000_000).default(100),
  showNumbers: z.boolean().default(true),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const TickerConfig = z.object({
  type: z.literal('event-ticker'),
  items: Items.default([]),
  /** px per second in artboard space */
  speed: z.number().min(10).max(600).default(90),
  separator: ShortText(8).default('/'),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const AnnouncementConfig = z.object({
  type: z.literal('announcement'),
  text: ShortText(140).default('Giveaway at 100 subs'),
  effect: z.enum(['none', 'blink', 'pulse']).default('none'),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const SessionTimerConfig = z.object({
  type: z.literal('session-timer'),
  mode: z.enum(['load', 'fixed']).default('load'),
  startAt: LocalDateTime.or(z.literal('')).default(''),
  timezone: TimeZone.default('UTC'),
  prefix: ShortText(30).default('Live for'),
  format: z.enum(['auto', 'mm:ss', 'hh:mm:ss']).default('hh:mm:ss'),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const ClockConfig = z.object({
  type: z.literal('clock'),
  format: z.enum(['12h', '24h']).default('12h'),
  /** '' = the viewer's (OBS machine's) local time */
  timezone: TimeZone.default(''),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const PromptsConfig = z.object({
  type: z.literal('chat-prompts'),
  topic: PromptTopic.default('icebreakers'),
  /** used when topic = 'custom'; plain words describing what the questions should be about */
  customTopic: ShortText(120).default(''),
  intervalSec: z.number().min(5).max(300).default(25),
  /** shown until AI questions arrive, and whenever AI is unavailable */
  items: Items.default(PROMPT_FALLBACKS),
  style: WidgetStyle.default(WidgetStyle.parse({})),
});

export const WidgetConfig = z.discriminatedUnion('type', [CountdownConfig, RotatorConfig, GoalConfig, TickerConfig, AnnouncementConfig, SessionTimerConfig, ClockConfig, PromptsConfig]);
export type WidgetConfig = z.infer<typeof WidgetConfig>;
export type WidgetConfigInput = z.input<typeof WidgetConfig>;
export type ConfigOf<T extends WidgetType> = Extract<WidgetConfig, { type: T }>;

/** Live data written by the owner (POST /api/s/[token]/data). Manual only — no platform integrations yet. */
export const LiveData = z.object({
  goalCurrent: z.number().min(0).max(1_000_000_000).optional(),
  /** AI chat questions last generated for this source (served to the hosted page as data.promptItems) */
  questions: z.array(z.string().max(120)).max(30).optional(),
  /** when they were generated (ISO); doubles as the in-flight claim so only one request generates */
  questionsAt: z.string().optional(),
  /** topic fingerprint the batch was generated for; a topic change invalidates it */
  questionsKey: z.string().max(64).optional(),
});
export type LiveData = z.infer<typeof LiveData>;

export const LiveDataUpdate = z
  .object({
    goalCurrent: z.number().min(0).max(1_000_000_000).optional(),
    /** atomic +/- for the quick buttons */
    goalIncrement: z.number().int().min(-1_000_000).max(1_000_000).optional(),
  })
  .strict()
  .refine((v) => v.goalCurrent !== undefined || v.goalIncrement !== undefined, 'Nothing to update');

const TYPE_STYLE_DEFAULTS: Record<WidgetType, Partial<WidgetStyle>> = {
  countdown: { fontSize: 150, plate: 'solid' },
  'social-rotator': { fontSize: 64, fontFamily: 'Inter Tight', fontWeight: 800, letterSpacing: 0.01 },
  'goal-bar': { fontSize: 44, fontFamily: 'Inter Tight', fontWeight: 800, plate: 'glass' },
  'event-ticker': { fontSize: 34, fontFamily: 'JetBrains Mono', fontWeight: 700, plate: 'solid', align: 'left', letterSpacing: 0.06 },
  announcement: { fontSize: 88, plate: 'solid' },
  'session-timer': { fontSize: 72, fontFamily: 'JetBrains Mono', fontWeight: 700, plate: 'glass', letterSpacing: 0 },
  clock: { fontSize: 88, fontFamily: 'JetBrains Mono', fontWeight: 700, letterSpacing: 0 },
  'chat-prompts': { fontSize: 54, fontFamily: 'Fredoka', fontWeight: 500, plate: 'solid', uppercase: false, letterSpacing: 0 },
};

/** A fresh, valid config for a type (no fabricated data: numbers start at zero / sensible targets). */
export function defaultWidgetConfig(type: WidgetType, extra: Record<string, unknown> = {}): WidgetConfig {
  const style = WidgetStyle.parse({ ...TYPE_STYLE_DEFAULTS[type], ...((extra.style as object) ?? {}) });
  const base: Record<string, unknown> = { type, ...extra, style };
  if (type === 'event-ticker' && !extra.items) base.items = ['Schedule: Mon / Wed / Fri', 'Follow to get notified', 'Thanks for hanging out'];
  return WidgetConfig.parse(base);
}

export function parseWidgetConfig(input: unknown): WidgetConfig {
  return WidgetConfig.parse(input);
}

/** Stored envelope in browser_sources.config */
export const SourceConfigEnvelope = z.object({
  v: z.literal(1).default(1),
  widget: WidgetConfig.optional(),
  live: LiveData.default({}),
  editedAt: z.string().optional(),
});
export type SourceConfigEnvelope = z.infer<typeof SourceConfigEnvelope>;
