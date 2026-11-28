/**
 * Resolution: Template + ProjectDocument + BrandProfile → ResolvedArtboard.
 *
 * Precedence for each field value:
 *   1. project.fields[key]                        (user typed it)
 *   2. optionPresets of a chosen select option    (e.g. screen type "brb" → headline "Be Right Back")
 *   3. brand value (if project.brandSync && field.bind)
 *   4. field.default
 *
 * After resolution every `{ref}` is replaced by a concrete value and every text
 * `{{key}}` is interpolated. The renderer only ever sees concrete values.
 */
import type { Artboard, Field, Layer, Template, Editable } from './schema';
import type { ArtboardEdits, ProjectDocument } from './project';
import { brandValue, type BrandProfile } from './brand';

export type FieldValues = Record<string, unknown>;

export interface ResolvedArtboard {
  templateId: string;
  templateVersion: number;
  artboardId: string;
  width: number;
  height: number;
  transparent: boolean;
  durationMs: number;
  /** concrete Fill (no refs) or undefined */
  background: unknown;
  /** concrete artboard-level edge darkening, or undefined */
  vignette?: unknown;
  /** concrete artboard-level grain overlay, or undefined */
  texture?: unknown;
  /** concrete layers, bottom → top, invisible layers removed */
  layers: Layer[];
  /** effective field values (useful for widgets / UI) */
  values: FieldValues;
}

const ALL_EDITABLE: Editable[] = ['transform', 'content', 'style', 'visibility', 'delete'];

/** Which props each editability grant unlocks for overrides. */
const EDITABLE_PROPS: Record<Editable, string[]> = {
  transform: ['x', 'y', 'width', 'height', 'rotation', 'zoom', 'focusX', 'focusY'],
  content: ['text', 'src', 'config', 'path'],
  style: [
    'fill', 'stroke', 'shadow', 'innerShadow', 'glow', 'bevel', 'texture', 'opacity', 'blend', 'fontFamily', 'fontWeight',
    'fontSize', 'italic', 'lineHeight', 'letterSpacing', 'align', 'verticalAlign', 'transform', 'skewX', 'background',
    'filters', 'mask', 'radius', 'color', 'accent', 'track', 'animation', 'chamfer', 'fit', 'autoFit',
  ],
  visibility: ['visible'],
  delete: [],
};

export function layerEditability(layer: Layer): Editable[] {
  if (layer.locked) return [];
  return layer.editable ?? ALL_EDITABLE;
}

export function canEdit(layer: Layer, what: Editable): boolean {
  return layerEditability(layer).includes(what);
}

export function allowedOverrideProps(layer: Layer): Set<string> {
  const out = new Set<string>();
  for (const e of layerEditability(layer)) for (const p of EDITABLE_PROPS[e]) out.add(p);
  return out;
}

export function getArtboard(template: Template, artboardId?: string): Artboard {
  return template.artboards.find((a) => a.id === artboardId) ?? template.artboards[0];
}

/** Effective field values. */
export function resolveFieldValues(template: Template, project: Pick<ProjectDocument, 'fields' | 'brandSync'> | null, brand: BrandProfile | null): FieldValues {
  const user = project?.fields ?? {};
  const brandSync = project?.brandSync ?? true;
  const values: FieldValues = {};

  // presets from select fields (user value of the select wins, else its default)
  const presets: FieldValues = {};
  for (const field of template.fields) {
    if (field.type !== 'select' || !field.optionPresets) continue;
    const chosen = (user[field.key] ?? field.default) as string | undefined;
    if (chosen && field.optionPresets[chosen]) Object.assign(presets, field.optionPresets[chosen]);
  }

  for (const field of template.fields) {
    values[field.key] = pickValue(field, user, presets, brandSync ? brand : null);
  }
  return values;
}

function isSet(v: unknown) {
  if (v === undefined || v === null) return false;
  if (typeof v === 'string') return v.length > 0 || false;
  return true;
}

function pickValue(field: Field, user: FieldValues, presets: FieldValues, brand: BrandProfile | null): unknown {
  // an explicitly-entered empty string is respected for text (user cleared it)
  if (field.key in user && user[field.key] !== undefined && user[field.key] !== null) {
    if (field.type === 'text' || field.type === 'longtext' || isSet(user[field.key])) return user[field.key];
  }
  if (field.key in presets) return presets[field.key];
  if (brand && field.bind) {
    const b = brandValue(brand, field.bind);
    if (isSet(b)) return b;
  }
  return field.default ?? defaultForType(field);
}

function defaultForType(field: Field): unknown {
  switch (field.type) {
    case 'number':
      return field.min ?? 0;
    case 'toggle':
      return false;
    case 'color':
      return '#FFFFFF';
    case 'list':
      return [];
    default:
      return '';
  }
}

function isRef(v: unknown): v is { ref: string } {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v as object).length === 1 && typeof (v as { ref?: unknown }).ref === 'string';
}

/** Deeply replaces {ref} with values. */
export function deepResolve<T>(input: T, values: FieldValues): T {
  if (isRef(input)) return values[input.ref] as T;
  if (Array.isArray(input)) return input.map((x) => deepResolve(x, values)) as T;
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) out[k] = deepResolve(v, values);
    return out as T;
  }
  return input;
}

export function stringifyValue(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.map(stringifyValue).join('  ·  ');
  if (typeof v === 'object') return '';
  return String(v);
}

/** `{{key}}` interpolation. Unknown keys become ''. */
export function interpolate(text: string, values: FieldValues): string {
  return text.replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g, (_, key: string) => stringifyValue(values[key]));
}

function truthy(v: unknown) {
  if (Array.isArray(v)) return v.length > 0;
  return !!v && v !== 'false' && v !== '0';
}

/** Field key referenced by a visibleWhen condition (`key`, `!key`, `key=value`, `key!=value`). */
export function visibleWhenKey(cond: string): string {
  return cond.replace(/^!/, '').split(/!?=/)[0].trim();
}

export function visibleByCondition(cond: string | undefined, values: FieldValues): boolean {
  if (!cond) return true;
  const eq = /^([a-zA-Z][a-zA-Z0-9_]*)\s*(!?=)\s*(.*)$/.exec(cond);
  if (eq) {
    const same = stringifyValue(values[eq[1]]) === eq[3].trim();
    return eq[2] === '=' ? same : !same;
  }
  const neg = cond.startsWith('!');
  const key = neg ? cond.slice(1) : cond;
  const t = truthy(values[key]);
  return neg ? !t : t;
}

/** Apply a project's artboard edits to a list of template layers (pre-resolution). */
export function applyEdits(layers: Layer[], edits: ArtboardEdits | undefined): Layer[] {
  if (!edits) return layers;
  const removed = new Set(edits.removed);
  let out: Layer[] = [];
  for (const layer of layers) {
    if (removed.has(layer.id) && canEdit(layer, 'delete')) continue;
    const ov = edits.overrides[layer.id];
    if (ov) {
      const allowed = allowedOverrideProps(layer);
      const patch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(ov)) if (allowed.has(k)) patch[k] = v;
      out.push({ ...layer, ...patch } as Layer);
    } else out.push(layer);
  }
  for (const added of edits.added) {
    if (!added.id.startsWith('u_')) continue;
    const ov = edits.overrides[added.id];
    out.push((ov ? { ...added, ...ov } : added) as Layer);
  }
  if (edits.order?.length) {
    const rank = new Map(edits.order.map((id, i) => [id, i]));
    const fallback = edits.order.length;
    out = out
      .map((l, i) => ({ l, i }))
      .sort((a, b) => (rank.get(a.l.id) ?? fallback + a.i) - (rank.get(b.l.id) ?? fallback + b.i))
      .map((x) => x.l);
  }
  return out;
}

export interface ResolveOptions {
  /** keep layers whose visible=false / visibleWhen fails (editor needs them in the layer list) */
  keepHidden?: boolean;
  /** override artboard (e.g. render a matching set) */
  artboardId?: string;
  /** extra field values that win over everything (e.g. stream-screen set generation) */
  forceFields?: FieldValues;
}

export function resolveArtboard(
  template: Template,
  project: ProjectDocument | null,
  brand: BrandProfile | null,
  opts: ResolveOptions = {},
): ResolvedArtboard {
  const artboard = getArtboard(template, opts.artboardId ?? project?.artboardId);
  const fieldsInput = { ...(project?.fields ?? {}), ...(opts.forceFields ?? {}) };
  const values = resolveFieldValues(template, { fields: fieldsInput, brandSync: project?.brandSync ?? true }, brand);
  const edited = applyEdits(artboard.layers, project?.artboards?.[artboard.id]);

  const layers: Layer[] = [];
  for (const layer of edited) {
    const visible = layer.visible !== false && visibleByCondition(layer.visibleWhen, values);
    if (!visible && !opts.keepHidden) continue;
    let resolved = deepResolve(layer, values) as Layer;
    if (resolved.type === 'text') {
      resolved = { ...resolved, text: interpolate(resolved.text, values) };
    }
    if (resolved.type === 'image' && typeof resolved.src !== 'string') {
      resolved = { ...resolved, src: stringifyValue(resolved.src) };
    }
    if (resolved.type === 'widget' || resolved.type === 'effect') {
      const cfg = { ...resolved.config };
      for (const [k, v] of Object.entries(cfg)) if (typeof v === 'string') cfg[k] = interpolate(v, values);
      resolved = { ...resolved, config: cfg };
    }
    layers.push(opts.keepHidden && !visible ? ({ ...resolved, visible: false } as Layer) : resolved);
  }

  return {
    templateId: template.id,
    templateVersion: template.version,
    artboardId: artboard.id,
    width: artboard.width,
    height: artboard.height,
    transparent: artboard.transparent,
    durationMs: artboard.durationMs,
    background: artboard.background === undefined ? undefined : deepResolve(artboard.background, values),
    vignette: artboard.vignette === undefined ? undefined : deepResolve(artboard.vignette, values),
    texture: artboard.texture === undefined ? undefined : deepResolve(artboard.texture, values),
    layers,
    values,
  };
}

/** All image sources referenced by a resolved artboard (for preloading). */
export function collectImageSources(artboard: ResolvedArtboard): string[] {
  const out = new Set<string>();
  for (const l of artboard.layers) if (l.type === 'image' && typeof l.src === 'string' && l.src) out.add(l.src);
  return [...out];
}

/** All font families used by a resolved artboard. */
export function collectFonts(artboard: ResolvedArtboard): string[] {
  const out = new Set<string>();
  for (const l of artboard.layers) if ((l.type === 'text' || l.type === 'widget') && typeof l.fontFamily === 'string') out.add(l.fontFamily);
  return [...out];
}
