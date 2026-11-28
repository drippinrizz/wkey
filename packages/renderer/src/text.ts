import { fontStack, nearestWeight, type TextLayer } from '@wkey/templates';
import type { Ctx2D } from './types';

export interface TextLayout {
  fontSize: number;
  /** a single word had to be split across lines (autoFit avoids this when it can) */
  brokeWord?: boolean;
  lines: string[];
  lineHeightPx: number;
  /** measured width per line (px, includes letter spacing) */
  widths: number[];
  /** total text block height */
  blockHeight: number;
  font: string;
}

export function applyCase(text: string, transform: TextLayer['transform']): string {
  if (transform === 'uppercase') return text.toUpperCase();
  if (transform === 'lowercase') return text.toLowerCase();
  return text;
}

/**
 * Optional per-face family resolver. The Node renderer registers every font file under its own
 * face name because @napi-rs/canvas does not match weight/style within one registered family
 * (it always picks the last file). Browsers leave this unset and match faces via @font-face.
 */
export type FontFaceResolver = (family: string, weight: number, italic: boolean) => { face: string; italic: boolean } | null;
let faceResolver: FontFaceResolver | null = null;
export function setFontFaceResolver(fn: FontFaceResolver | null): void {
  faceResolver = fn;
}

export function cssFont(family: string, weight: number, size: number, italic = false) {
  const w = nearestWeight(family, weight);
  const face = faceResolver?.(family, w, italic);
  // a face without its own italic file is slanted synthetically, like browsers do
  if (face) return `${italic && !face.italic ? 'italic ' : ''}${Math.max(1, size)}px "${face.face}", ${fontStack(family)}`;
  return `${italic ? 'italic ' : ''}${w} ${Math.max(1, size)}px ${fontStack(family)}`;
}

function setSpacing(ctx: Ctx2D, px: number) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}

export function measure(ctx: Ctx2D, text: string, spacingPx: number): number {
  if (!text) return 0;
  const native = 'letterSpacing' in ctx;
  const w = ctx.measureText(text).width;
  // native letterSpacing adds spacing after every glyph, including the last
  if (native) return w - (spacingPx ? spacingPx : 0);
  return w + spacingPx * Math.max(0, [...text].length - 1);
}

/** Greedy word wrap; long words are broken by character. Explicit \n respected. */
function wrap(ctx: Ctx2D, text: string, maxWidth: number, spacingPx: number): { lines: string[]; brokeWord: boolean } {
  const out: string[] = [];
  let brokeWord = false;
  for (const para of text.split('\n')) {
    // CJK has no spaces — allow breaking between any characters
    const tokens = /[　-鿿＀-￯]/.test(para) ? [...para] : para.split(/(\s+)/);
    let line = '';
    for (const tok of tokens) {
      const candidate = line + tok;
      if (measure(ctx, candidate.trimEnd(), spacingPx) <= maxWidth || !line.trim()) {
        if (!line.trim() && measure(ctx, tok, spacingPx) > maxWidth && tok.trim()) {
          // break a single overlong word
          brokeWord = true;
          let chunk = '';
          for (const ch of [...tok]) {
            if (measure(ctx, chunk + ch, spacingPx) > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else chunk += ch;
          }
          line = chunk;
        } else line = candidate;
      } else {
        out.push(line.trimEnd());
        line = tok.trimStart();
      }
    }
    out.push(line.trimEnd());
  }
  return { lines: out, brokeWord };
}

/**
 * Lay out text in the layer box. With autoFit, the font size shrinks (never grows)
 * until the block fits both the box height and maxLines.
 */
export function layoutText(ctx: Ctx2D, layer: TextLayer): TextLayout {
  const family = String(layer.fontFamily);
  const text = applyCase(layer.text ?? '', layer.transform);
  const maxWidth = Math.max(1, layer.width);
  const maxLines = layer.maxLines ?? 50;

  const attempt = (size: number): TextLayout => {
    const font = cssFont(family, layer.fontWeight ?? 400, size, layer.italic);
    ctx.font = font;
    const spacingPx = (layer.letterSpacing ?? 0) * size;
    setSpacing(ctx, spacingPx);
    const { lines, brokeWord } = wrap(ctx, text, maxWidth, spacingPx);
    const lineHeightPx = size * (layer.lineHeight ?? 1.1);
    const widths = lines.map((l) => measure(ctx, l, spacingPx));
    return { fontSize: size, lines, lineHeightPx, widths, blockHeight: lines.length * lineHeightPx, font, brokeWord };
  };

  let best = attempt(layer.fontSize);
  if (layer.autoFit === false) return best;
  const fits = (l: TextLayout) =>
    !l.brokeWord && l.lines.length <= maxLines && l.blockHeight <= layer.height * 1.02 + 1 && Math.max(0, ...l.widths) <= maxWidth + 1;
  if (fits(best)) return best;

  let lo = 4;
  let hi = layer.fontSize;
  for (let i = 0; i < 14 && hi - lo > 0.5; i++) {
    const mid = (lo + hi) / 2;
    const l = attempt(mid);
    if (fits(l)) {
      best = l;
      lo = mid;
    } else hi = mid;
  }
  if (!fits(best)) best = attempt(lo);
  return best;
}
