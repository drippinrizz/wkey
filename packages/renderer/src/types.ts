/* Minimal structural types so the renderer works with DOM canvas and @napi-rs/canvas alike. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Ctx2D = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ImageLike = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CanvasLike = any;

export interface RenderOptions {
  /** output pixel multiplier; the ctx must already be sized width*scale × height*scale */
  scale?: number;
  /**
   * Animation time in ms since the start of the timeline.
   * undefined → static "settled" frame (entrance animations complete, loops at rest).
   */
  time?: number;
  /** wall clock epoch ms for countdown / clock widgets (default Date.now()) */
  now?: number;
  /** preloaded images keyed by src (see loadImages) */
  images?: Map<string, ImageLike>;
  /** live data for widgets, e.g. { goalCurrent: 42, sessionStart: 1700000000000 } */
  data?: Record<string, unknown>;
  /** draw the "PREVIEW" watermark (premium templates without entitlement) */
  watermark?: boolean;
  /** editor mode: draw placeholders for empty image layers */
  showPlaceholders?: boolean;
  /** skip the artboard background even if the template has one */
  transparentBackground?: boolean;
  /** offscreen canvas factory (needed for noise patterns); browser default uses document/OffscreenCanvas */
  createCanvas?: (w: number, h: number) => CanvasLike;
  /** layer ids to skip (editor uses this while inline-editing text) */
  hideLayerIds?: Set<string>;
  /**
   * Live frames for effect layers, keyed by layer id: a canvas the browser effect runtime
   * (WebGL/three.js) has already rendered this frame. Layers without an entry draw their
   * static 2D fallback — the server and non-WebGL browsers simply never set this.
   */
  effectFrames?: Map<string, ImageLike>;
}

export interface Point {
  x: number;
  y: number;
}
