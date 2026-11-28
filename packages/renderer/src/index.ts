/**
 * @wkey/renderer — environment-agnostic Canvas2D renderer for WKeyClub templates.
 *
 * Draws a ResolvedArtboard (see @wkey/templates resolve.ts) onto any Canvas 2D context:
 * the browser <canvas>, OffscreenCanvas, or @napi-rs/canvas on the server (./node.ts).
 * The editor preview, hosted OBS browser sources and final exports all use this
 * exact code path, so what creators see is what they download.
 */
export * from './types';
export { renderArtboard } from './render';
export { hitTest, layerCorners, layerAabb, toLocalPoint } from './geometry';
export { layoutText } from './text';
export { formatDuration, widgetText } from './widgets';
export { animationState } from './animation';
export { drawEffectFallback } from './effect-layers';
export { loadImages } from './images';
