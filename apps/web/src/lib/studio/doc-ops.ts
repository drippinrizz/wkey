/**
 * Pure ProjectDocument mutation helpers used by the editor. Every edit is written as a delta into
 * the document (`fields`, `artboards[id].overrides/added/removed/order`) — the template is never
 * mutated. Template-layer patches are filtered by the layer's `editable` grants here (UI) and
 * again at resolve time (`applyEdits`), so a crafted document cannot alter locked design layers.
 */
import {
  allowedOverrideProps,
  applyEdits,
  canEdit,
  getArtboard,
  type ArtboardEdits,
  type Editable,
  type Field,
  type Layer,
  type ProjectDocument,
  type Template,
} from '@wkey/templates';

export type LayerPatch = Record<string, unknown>;

export const isUserLayerId = (id: string) => id.startsWith('u_');

export function newLayerId(): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Math.random().toString(36).slice(2, 14);
  return `u_${rnd}`;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function emptyEdits(): ArtboardEdits {
  return { overrides: {}, added: [], removed: [] };
}

/** Clone the document and return it with a mutable edits object for the artboard. */
function withEdits(doc: ProjectDocument, artboardId: string): [ProjectDocument, ArtboardEdits] {
  const next = clone(doc);
  next.artboards ??= {};
  const e = (next.artboards[artboardId] ??= emptyEdits());
  e.overrides ??= {};
  e.added ??= [];
  e.removed ??= [];
  return [next, e];
}

/** Template layers with the project's edits applied (pre-resolution: refs intact), bottom → top. */
export function editedLayers(template: Template, doc: ProjectDocument, artboardId: string): Layer[] {
  const ab = getArtboard(template, artboardId);
  return applyEdits(ab.layers, doc.artboards?.[ab.id]);
}

/** The layer definition without user edits (template layer) or the stored user layer. */
export function baseLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string): Layer | null {
  if (isUserLayerId(layerId)) return doc.artboards?.[artboardId]?.added?.find((l) => l.id === layerId) ?? null;
  return getArtboard(template, artboardId).layers.find((l) => l.id === layerId) ?? null;
}

export function effectiveLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string): Layer | null {
  return editedLayers(template, doc, artboardId).find((l) => l.id === layerId) ?? null;
}

export function layerCan(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, what: Editable): boolean {
  const l = baseLayer(template, doc, artboardId, layerId);
  if (!l) return false;
  if (isUserLayerId(layerId)) return true;
  return canEdit(l, what);
}

/** Which props of a layer the user may change (user layers: everything except id/type). */
export function editableProps(template: Template, doc: ProjectDocument, artboardId: string, layerId: string): Set<string> | 'all' {
  if (isUserLayerId(layerId)) return 'all';
  const l = baseLayer(template, doc, artboardId, layerId);
  return l ? allowedOverrideProps(l) : new Set();
}

/** Write a partial layer patch. Disallowed props on template layers are dropped. Returns the same doc if nothing applies. */
export function patchLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, patch: LayerPatch): ProjectDocument {
  const clean: LayerPatch = {};
  for (const [k, v] of Object.entries(patch)) if (k !== 'id' && k !== 'type' && k !== 'locked' && k !== 'editable') clean[k] = v;
  if (isUserLayerId(layerId)) {
    const [next, e] = withEdits(doc, artboardId);
    const idx = e.added.findIndex((l) => l.id === layerId);
    if (idx < 0) return doc;
    e.added[idx] = { ...e.added[idx], ...clean } as Layer;
    return next;
  }
  const base = baseLayer(template, doc, artboardId, layerId);
  if (!base) return doc;
  const allowed = allowedOverrideProps(base);
  const filtered = Object.entries(clean).filter(([k]) => allowed.has(k));
  if (!filtered.length) return doc;
  const [next, e] = withEdits(doc, artboardId);
  e.overrides[layerId] = { ...(e.overrides[layerId] ?? {}), ...Object.fromEntries(filtered) };
  return next;
}

/** Remove override props (template layers) so the template / field binding applies again. */
export function resetLayerProps(doc: ProjectDocument, artboardId: string, layerId: string, props: string[]): ProjectDocument {
  const ov = doc.artboards?.[artboardId]?.overrides?.[layerId];
  if (!ov || !props.some((p) => p in ov)) return doc;
  const [next, e] = withEdits(doc, artboardId);
  const o = { ...e.overrides[layerId] };
  for (const p of props) delete o[p];
  if (Object.keys(o).length) e.overrides[layerId] = o;
  else delete e.overrides[layerId];
  return next;
}

export function moveLayerBy(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, dx: number, dy: number): ProjectDocument {
  const l = effectiveLayer(template, doc, artboardId, layerId);
  if (!l || !layerCan(template, doc, artboardId, layerId, 'transform')) return doc;
  return patchLayer(template, doc, artboardId, layerId, { x: round(l.x + dx), y: round(l.y + dy) });
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
}

export function setLayerBox(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, box: Partial<Box>): ProjectDocument {
  if (!layerCan(template, doc, artboardId, layerId, 'transform')) return doc;
  const patch: LayerPatch = {};
  for (const [k, v] of Object.entries(box)) if (typeof v === 'number' && Number.isFinite(v)) patch[k] = k === 'width' || k === 'height' ? Math.max(1, round(v)) : round(v);
  if (typeof patch.rotation === 'number') patch.rotation = normalizeAngle(patch.rotation as number);
  return patchLayer(template, doc, artboardId, layerId, patch);
}

export function rotateLayerTo(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, degrees: number): ProjectDocument {
  return setLayerBox(template, doc, artboardId, layerId, { rotation: degrees });
}

export function addLayer(doc: ProjectDocument, artboardId: string, layer: Layer): ProjectDocument {
  if (!isUserLayerId(layer.id)) throw new Error('user layer ids must start with u_');
  const [next, e] = withEdits(doc, artboardId);
  e.added.push(layer);
  if (e.order?.length) e.order.push(layer.id);
  return next;
}

export function canDeleteLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string): boolean {
  return isUserLayerId(layerId) ? !!baseLayer(template, doc, artboardId, layerId) : layerCan(template, doc, artboardId, layerId, 'delete');
}

export function deleteLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string): ProjectDocument {
  if (!canDeleteLayer(template, doc, artboardId, layerId)) return doc;
  const [next, e] = withEdits(doc, artboardId);
  if (isUserLayerId(layerId)) {
    e.added = e.added.filter((l) => l.id !== layerId);
    delete e.overrides[layerId];
  } else if (!e.removed.includes(layerId)) e.removed.push(layerId);
  if (e.order) e.order = e.order.filter((id) => id !== layerId);
  return next;
}

/** Duplicate a user layer (template layers are part of the design and are not duplicated). */
export function duplicateLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, newId = newLayerId()): ProjectDocument {
  if (!isUserLayerId(layerId)) return doc;
  const src = effectiveLayer(template, doc, artboardId, layerId);
  if (!src) return doc;
  const copy = { ...clone(src), id: newId, name: `${src.name ?? 'Layer'} copy`.slice(0, 80), x: src.x + 24, y: src.y + 24 } as Layer;
  const [next, e] = withEdits(doc, artboardId);
  e.added.push(copy);
  const ids = editedLayers(template, doc, artboardId).map((l) => l.id);
  const at = ids.indexOf(layerId);
  ids.splice(at + 1, 0, newId);
  e.order = ids;
  return next;
}

export type ReorderDir = 'up' | 'down' | 'top' | 'bottom';

/** Move a layer in z-order (up = towards the top). Locked layers cannot be moved, but others may pass them. */
export function reorderLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, dir: ReorderDir): ProjectDocument {
  const base = baseLayer(template, doc, artboardId, layerId);
  if (!base || (!isUserLayerId(layerId) && base.locked)) return doc;
  const ids = editedLayers(template, doc, artboardId).map((l) => l.id);
  const i = ids.indexOf(layerId);
  if (i < 0) return doc;
  let j = i;
  if (dir === 'up') j = Math.min(ids.length - 1, i + 1);
  else if (dir === 'down') j = Math.max(0, i - 1);
  else if (dir === 'top') j = ids.length - 1;
  else j = 0;
  if (j === i) return doc;
  ids.splice(i, 1);
  ids.splice(j, 0, layerId);
  const [next, e] = withEdits(doc, artboardId);
  e.order = ids;
  return next;
}

export function setLayerVisible(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, visible: boolean): ProjectDocument {
  if (!layerCan(template, doc, artboardId, layerId, 'visibility')) return doc;
  return patchLayer(template, doc, artboardId, layerId, { visible });
}

export function renameLayer(template: Template, doc: ProjectDocument, artboardId: string, layerId: string, name: string): ProjectDocument {
  if (!isUserLayerId(layerId)) return doc;
  return patchLayer(template, doc, artboardId, layerId, { name: name.slice(0, 80) });
}

/* ------------------------------------------------------------------ fields */

/**
 * Set a field value. Choosing a select option that carries `optionPresets` clears user values for
 * every field the previous and the new option's presets control, so e.g. switching the stream
 * screen to "BRB" applies its headline and a BRB headline never sticks on "Starting Soon".
 */
export function setFieldValue(template: Template, doc: ProjectDocument, key: string, value: unknown): ProjectDocument {
  const field = template.fields.find((f) => f.key === key);
  if (!field) return doc;
  const next = clone(doc);
  const previous = doc.fields?.[key] ?? field.default;
  next.fields = { ...(next.fields ?? {}), [key]: value };
  if (field.type === 'select' && field.optionPresets && previous !== value) {
    const controlled = new Set([...Object.keys(field.optionPresets[String(previous)] ?? {}), ...Object.keys(field.optionPresets[String(value)] ?? {})]);
    controlled.delete(key);
    for (const k of controlled) delete next.fields[k];
  }
  return next;
}

/**
 * The template fields AI generation may fill: text, select and (when `colors`) color fields.
 * Identity fields bound to the brand (handle, socials, fonts…) always stay the user's; brand color
 * bindings are design choices, so they are included only when the user lets the AI pick colors.
 */
export function aiFillFields(template: Template, { colors = true }: { colors?: boolean } = {}) {
  return template.fields
    .filter((f) => (f.type === 'color' ? colors && (!f.bind || f.bind.startsWith('brand.colors.')) : !f.bind && f.group !== 'brand'))
    .filter((f) => f.type === 'text' || f.type === 'longtext' || f.type === 'color' || (f.type === 'select' && (f.options?.length ?? 0) > 0))
    .slice(0, 24)
    .map((f) => ({
      key: f.key,
      label: f.label,
      type: f.type as 'text' | 'longtext' | 'color' | 'select',
      maxLength: f.maxLength,
      help: f.help,
      options: f.type === 'select' ? f.options?.slice(0, 20) : undefined,
    }));
}

/** Write a generated design into the document. Selects go first so an option's presets never wipe texts the design also sets. */
export function applyFillVariant(template: Template, doc: ProjectDocument, values: Record<string, string>): ProjectDocument {
  const isSelect = (k: string) => template.fields.find((f) => f.key === k)?.type === 'select';
  const entries = Object.entries(values).sort(([a], [b]) => Number(isSelect(b)) - Number(isSelect(a)));
  let d = doc;
  for (const [k, val] of entries) d = setFieldValue(template, d, k, val);
  return d;
}

/** Remove the user's value so the brand value (if brand sync) or the default applies. */
export function resetField(doc: ProjectDocument, key: string): ProjectDocument {
  if (!doc.fields || !(key in doc.fields)) return doc;
  const next = clone(doc);
  delete next.fields[key];
  return next;
}

export function setBrandSync(doc: ProjectDocument, on: boolean): ProjectDocument {
  return doc.brandSync === on ? doc : { ...clone(doc), brandSync: on };
}

export function setArtboard(doc: ProjectDocument, artboardId: string): ProjectDocument {
  return doc.artboardId === artboardId ? doc : { ...clone(doc), artboardId };
}

/** The select field that drives a stream-screen "matching set" (prefers key `screen`). */
export function screenField(template: Template): Field | undefined {
  const selects = template.fields.filter((f) => f.type === 'select' && f.options?.length);
  return selects.find((f) => f.key === 'screen') ?? selects.find((f) => f.optionPresets);
}

/** forceFields for rendering one screen of a matching set: the option + its presets win over user values. */
export function screenForceFields(field: Field, value: string): Record<string, unknown> {
  return { ...(field.optionPresets?.[value] ?? {}), [field.key]: value };
}

/** When a text layer's raw text is exactly `{{key}}`, inline editing writes the field instead of the layer. */
export function boundTextField(layer: Layer): string | null {
  if (layer.type !== 'text') return null;
  const m = layer.text.match(/^\s*\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}\s*$/);
  return m ? m[1] : null;
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}

function normalizeAngle(a: number) {
  let r = a % 360;
  if (r > 180) r -= 360;
  if (r <= -180) r += 360;
  return Math.round(r * 10) / 10;
}
