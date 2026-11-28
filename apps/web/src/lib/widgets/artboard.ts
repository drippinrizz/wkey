/**
 * Widget config → synthetic ResolvedArtboard (client-safe).
 *
 * The builder preview, the hosted OBS page (/s/<token>) and server-side tests all call this one
 * function, then hand the result to @wkey/renderer — so what the creator tunes is exactly what OBS shows.
 */
import { Layer, brandValue, type BrandProfile, type ResolvedArtboard } from '@wkey/templates';
import type { LiveData, WidgetConfig, WidgetStyle, WidgetType } from './schema';
import { zonedLocalToUtc } from './time';

/** Recommended OBS Browser Source size per widget type (also the artboard size). */
export const WIDGET_SIZES: Record<WidgetType, { width: number; height: number }> = {
  countdown: { width: 800, height: 280 },
  'social-rotator': { width: 900, height: 140 },
  'goal-bar': { width: 1000, height: 180 },
  'event-ticker': { width: 1920, height: 72 },
  announcement: { width: 1400, height: 180 },
  'session-timer': { width: 640, height: 150 },
  clock: { width: 520, height: 150 },
  'chat-prompts': { width: 1400, height: 180 },
};

export interface WidgetArtboardOptions {
  /** used for social-rotator `source: 'brand'` */
  brand?: BrandProfile | null;
}

const WIDGET_KIND: Record<WidgetType, 'countdown' | 'clock' | 'session-timer' | 'rotator' | 'ticker' | 'goal-bar' | 'label' | 'prompt'> = {
  countdown: 'countdown',
  'social-rotator': 'rotator',
  'goal-bar': 'goal-bar',
  'event-ticker': 'ticker',
  announcement: 'label',
  'session-timer': 'session-timer',
  clock: 'clock',
  'chat-prompts': 'prompt',
};

export const WIDGET_LAYER_ID = 'widget';

/** Items for a social rotator: Brand Vault socials or the custom list. */
export function rotatorItems(cfg: Extract<WidgetConfig, { type: 'social-rotator' }>, brand: BrandProfile | null | undefined): string[] {
  if (cfg.source === 'brand') {
    const list = brandValue(brand ?? null, 'brand.socials.list');
    return Array.isArray(list) ? (list as string[]) : [];
  }
  return cfg.items;
}

function plateLayer(style: WidgetStyle, w: number, h: number) {
  if (style.plate === 'none') return null;
  const radius = Math.round(Math.min(h * 0.18, 24));
  if (style.plate === 'solid') {
    return { id: 'plate', type: 'shape', shape: 'rect', x: 0, y: 0, width: w, height: h, radius, fill: style.plateColor, locked: true };
  }
  // glass: translucent plate + hairline edge (OBS has no backdrop blur; this reads as glass over gameplay)
  const base = style.plateColor.slice(0, 7);
  return {
    id: 'plate',
    type: 'shape',
    shape: 'rect',
    x: 1,
    y: 1,
    width: w - 2,
    height: h - 2,
    radius,
    fill: `${base}B3`,
    stroke: { color: '#FFFFFF2E', width: 1.5, position: 'center' },
    locked: true,
  };
}

function shadowOf(style: WidgetStyle) {
  return style.shadow ? { color: '#000000B3', blur: 14, x: 0, y: 3 } : undefined;
}

/**
 * Build the artboard. Pure + deterministic: time-dependent state (countdown remaining, rotator index…)
 * is computed by the renderer from RenderOptions.now/time/data (see widgetRenderData).
 */
export function widgetArtboard(cfg: WidgetConfig, opts: WidgetArtboardOptions = {}): ResolvedArtboard {
  const { width: W, height: H } = WIDGET_SIZES[cfg.type];
  const s = cfg.style;
  const hasPlate = s.plate !== 'none';
  const padX = hasPlate ? Math.round(Math.min(H * 0.35, 48)) : 0;
  const padY = hasPlate ? Math.round(H * 0.14) : Math.round(H * 0.04);
  const layers: unknown[] = [];
  const plate = plateLayer(s, W, H);
  if (plate) layers.push(plate);

  let box = { x: padX, y: padY, width: W - padX * 2, height: H - padY * 2 };
  const config: Record<string, unknown> = {};
  let animation: Record<string, unknown> | undefined;
  let fontSize = s.fontSize;

  switch (cfg.type) {
    case 'countdown': {
      if (cfg.mode === 'target' && cfg.target) {
        const utc = zonedLocalToUtc(cfg.target, cfg.timezone || 'UTC');
        if (utc !== null) config.target = new Date(utc).toISOString();
      }
      if (!config.target) config.minutes = cfg.minutes;
      config.format = cfg.format;
      config.endText = cfg.endText || 'Live';
      if (cfg.caption) {
        const capH = Math.round(box.height * 0.24);
        layers.push({
          id: 'caption',
          type: 'text',
          text: cfg.caption,
          fontFamily: 'JetBrains Mono',
          fontWeight: 700,
          fontSize: Math.max(12, Math.round(capH * 0.72)),
          letterSpacing: 0.18,
          transform: 'uppercase',
          fill: s.accentColor,
          align: s.align,
          verticalAlign: 'middle',
          x: box.x,
          y: box.y,
          width: box.width,
          height: capH,
          locked: true,
          shadow: shadowOf(s),
        });
        box = { ...box, y: box.y + capH, height: box.height - capH };
      }
      fontSize = Math.min(fontSize, box.height * 0.92);
      break;
    }
    case 'social-rotator':
      config.items = rotatorItems(cfg, opts.brand);
      config.intervalMs = Math.round(cfg.intervalSec * 1000);
      config.transition = cfg.transition;
      fontSize = Math.min(fontSize, box.height * 0.8);
      break;
    case 'goal-bar':
      config.label = cfg.label;
      config.current = 0;
      config.target = cfg.target;
      config.showNumbers = cfg.showNumbers;
      fontSize = Math.min(fontSize, box.height * 0.6);
      break;
    case 'event-ticker':
      config.items = cfg.items;
      config.speed = cfg.speed;
      config.separator = `   ${cfg.separator}   `;
      fontSize = Math.min(fontSize, box.height * 0.9);
      break;
    case 'announcement':
      config.text = cfg.text;
      if (cfg.effect === 'blink') animation = { preset: 'blink', duration: 1200, loop: true, easing: 'linear' };
      if (cfg.effect === 'pulse') animation = { preset: 'pulse', duration: 1600, loop: true, easing: 'ease-in-out', intensity: 0.7 };
      fontSize = Math.min(fontSize, box.height * 0.85);
      break;
    case 'session-timer':
      if (cfg.mode === 'fixed' && cfg.startAt) {
        const utc = zonedLocalToUtc(cfg.startAt, cfg.timezone || 'UTC');
        if (utc !== null) config.startedAt = new Date(utc).toISOString();
      }
      config.prefix = cfg.prefix;
      config.format = cfg.format;
      fontSize = Math.min(fontSize, box.height * 0.85);
      break;
    case 'clock':
      config.format = cfg.format;
      if (cfg.timezone) config.timezone = cfg.timezone;
      fontSize = Math.min(fontSize, box.height * 0.85);
      break;
    case 'chat-prompts':
      config.items = cfg.items;
      config.intervalMs = Math.round(cfg.intervalSec * 1000);
      config.transition = 'fade';
      fontSize = Math.min(fontSize, box.height * 0.6);
      break;
  }

  layers.push({
    id: WIDGET_LAYER_ID,
    type: 'widget',
    widget: WIDGET_KIND[cfg.type],
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    fontFamily: s.fontFamily,
    fontWeight: s.fontWeight,
    fontSize: Math.max(8, Math.round(fontSize)),
    fill: s.textColor,
    accent: s.accentColor,
    track: s.trackColor,
    align: s.align,
    transform: s.uppercase ? 'uppercase' : 'none',
    letterSpacing: s.letterSpacing,
    shadow: shadowOf(s),
    animation,
    locked: true,
    config,
  });

  return {
    templateId: `widget-${cfg.type}`,
    templateVersion: 1,
    artboardId: 'widget',
    width: W,
    height: H,
    transparent: true,
    durationMs: 0,
    background: undefined,
    layers: layers.map((l) => Layer.parse(l)),
    values: {},
  };
}

/**
 * RenderOptions.data for a widget: live values written by the owner + the page-load time
 * (duration countdowns and "since load" session timers count from it).
 */
export function widgetRenderData(live: LiveData | undefined, loadedAt: number): Record<string, unknown> {
  const data: Record<string, unknown> = { loadedAt, sessionStart: loadedAt };
  if (typeof live?.goalCurrent === 'number') data.goalCurrent = live.goalCurrent;
  if (live?.questions?.length) data.promptItems = live.questions;
  return data;
}
