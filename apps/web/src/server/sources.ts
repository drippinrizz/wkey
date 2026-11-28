import 'server-only';
import { z } from 'zod';
import { ProjectDocument, collectImageSources, resolveArtboard, getArtboard, type Template } from '@wkey/templates';
import { serverEnv } from '@/lib/env';
import { sql, type Sql, type Tx } from './db';
import { hmac, randomToken, safeEqual, sha256 } from './crypto';
import { HttpError, badRequest, notFound } from './http';
import { getBrand } from './brand';
import { getTemplate } from './templates';
import { canUseTemplate } from './entitlements';
import { storage } from './storage';
import { track } from './analytics';
import {
  LiveData,
  LiveDataUpdate,
  SourceConfigEnvelope,
  WidgetConfig,
  WidgetType,
  defaultWidgetConfig,
  type WidgetConfigInput,
} from '@/lib/widgets/schema';
import { WIDGET_SIZES, rotatorItems } from '@/lib/widgets/artboard';
import { applyBrand } from '@/lib/widgets/presets';
import type { OwnerSource, PublicSourcePayload, SourceKind } from '@/lib/widgets/payload';

/**
 * Hosted OBS browser sources (widgets + overlay/screen projects).
 *
 * Security model: the token in /s/<token> is a 144-bit bearer secret. Anyone holding it can render
 * the source, nothing more. Owner operations always go through userId-scoped queries.
 * Tokens can be rotated (old URL dies instantly) and sources disabled.
 */

export const MAX_SOURCES_PER_USER = 50;
export const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
/** signed asset URL lifetime (≥ 2 ETag windows); the hosted page re-polls every ~5 s so URLs refresh long before expiry */
const ASSET_URL_TTL = 30 * 60;
/** ETag window: signed URLs inside one window are interchangeable, so 304s stay valid */
const ETAG_WINDOW_MS = 10 * 60 * 1000;

interface SourceRow {
  id: string;
  user_id: string;
  kind: SourceKind;
  widget_type: string | null;
  name: string;
  project_id: string | null;
  config: unknown;
  token: string;
  enabled: boolean;
  last_seen_at: Date | null;
  created_at: Date;
  updated_at: Date;
  project_name?: string | null;
  template_id?: string | null;
  template_version?: number | null;
}

export function sourceUrl(token: string): string {
  return `${serverEnv().siteUrl}/s/${token}`;
}

function envelope(row: Pick<SourceRow, 'config'>): SourceConfigEnvelope {
  const parsed = SourceConfigEnvelope.safeParse(row.config ?? {});
  if (parsed.success) return parsed.data;
  // tolerate a stale/invalid widget config: keep live data, drop the widget
  const live = LiveData.safeParse((row.config as { live?: unknown } | null)?.live ?? {});
  return { v: 1, live: live.success ? live.data : {} };
}

async function projectSize(templateId: string | null | undefined, version: number | null | undefined, document: unknown) {
  if (!templateId) return null;
  const tpl = await getTemplate(templateId, version ?? undefined).catch(() => null);
  if (!tpl) return null;
  const artboardId = (document as { artboardId?: string } | null)?.artboardId;
  const ab = getArtboard(tpl, artboardId);
  return { width: ab.width, height: ab.height };
}

async function toOwnerSource(row: SourceRow & { document?: unknown }): Promise<OwnerSource> {
  const env = envelope(row);
  const widgetType = WidgetType.safeParse(row.widget_type);
  return {
    id: row.id,
    kind: row.kind,
    widgetType: widgetType.success ? widgetType.data : null,
    name: row.name,
    projectId: row.project_id,
    projectName: row.project_name ?? null,
    config: env.widget ?? null,
    live: env.live,
    token: row.token,
    url: sourceUrl(row.token),
    enabled: row.enabled,
    lastSeenAt: row.last_seen_at ? row.last_seen_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    editedAt: env.editedAt ?? row.created_at.toISOString(),
    size:
      row.kind === 'widget'
        ? env.widget
          ? WIDGET_SIZES[env.widget.type]
          : null
        : await projectSize(row.template_id, row.template_version, row.document),
  };
}

const SELECT_OWNER = (userId: string) => sql`
  select s.*, p.name as project_name, p.template_id, p.template_version, p.document
  from browser_sources s
  left join projects p on p.id = s.project_id
  where s.user_id = ${userId}`;

export async function listSources(userId: string): Promise<OwnerSource[]> {
  const rows = await sql<(SourceRow & { document: unknown })[]>`${SELECT_OWNER(userId)} order by s.created_at desc limit ${MAX_SOURCES_PER_USER}`;
  return Promise.all(rows.map(toOwnerSource));
}

/** Owner-scoped fetch. Someone else's id is indistinguishable from a missing one (404). */
export async function getOwnedSource(userId: string, id: string): Promise<OwnerSource> {
  if (!z.uuid().safeParse(id).success) throw notFound('Source');
  const [row] = await sql<(SourceRow & { document: unknown })[]>`${SELECT_OWNER(userId)} and s.id = ${id}`;
  if (!row) throw notFound('Source');
  return toOwnerSource(row);
}

async function assertUnderLimit(userId: string, tx: Sql | Tx = sql) {
  const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from browser_sources where user_id = ${userId}`;
  if (n >= MAX_SOURCES_PER_USER) {
    throw new HttpError(409, 'limit_reached', `You can have up to ${MAX_SOURCES_PER_USER} browser sources. Delete one you no longer use.`);
  }
}

/* ------------------------------------------------------------------ create */

export const CreateSourceInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('widget'),
    widgetType: WidgetType,
    name: z.string().trim().min(1).max(80).optional(),
    /** partial config is filled with defaults; must match widgetType */
    config: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    kind: z.enum(['overlay', 'screen']),
    projectId: z.uuid(),
    name: z.string().trim().min(1).max(80).optional(),
    widgetType: z.undefined().optional(),
    config: z.unknown().optional(),
  }),
]);
export type CreateSourceInput = z.infer<typeof CreateSourceInput>;

export interface CreatedSource {
  id: string;
  token: string;
  url: string;
  created: boolean;
}

export async function createSource(userId: string, input: CreateSourceInput): Promise<CreatedSource> {
  if (input.kind === 'widget') {
    let config: WidgetConfig;
    if (input.config) {
      if (input.config.type !== undefined && input.config.type !== input.widgetType) throw badRequest('config.type does not match widgetType');
      // partial config: fill from the type's defaults (incl. its default style), then validate
      const base = defaultWidgetConfig(input.widgetType, await brandDefaults(userId, input.widgetType));
      const style = { ...base.style, ...((input.config.style as object | undefined) ?? {}) };
      const parsed = WidgetConfig.safeParse({ ...base, ...input.config, style, type: input.widgetType });
      if (!parsed.success) throw badRequest('Invalid widget config', z.flattenError(parsed.error));
      config = parsed.data;
    } else {
      config = defaultWidgetConfig(input.widgetType, await brandDefaults(userId, input.widgetType));
    }
    const env: SourceConfigEnvelope = { v: 1, widget: config, live: {}, editedAt: new Date().toISOString() };
    const token = randomToken(18);
    const row = await sql.begin(async (tx) => {
      await assertUnderLimit(userId, tx);
      const [r] = await tx<{ id: string }[]>`
        insert into browser_sources (user_id, kind, widget_type, name, config, token)
        values (${userId}, 'widget', ${input.widgetType}, ${input.name ?? defaultName(input.widgetType)}, ${tx.json(env as never)}, ${token})
        returning id`;
      return r;
    });
    await track('widget_created', { widgetType: input.widgetType, kind: 'widget' }, { userId });
    return { id: row.id, token, url: sourceUrl(token), created: true };
  }

  // overlay / screen: one source per project (idempotent)
  const [project] = await sql<{ id: string; name: string; template_id: string }[]>`
    select id, name, template_id from projects where id = ${input.projectId} and user_id = ${userId} and deleted_at is null`;
  if (!project) throw notFound('Project');
  // Going live in OBS is "using" the template: premium designs must be unlocked first (preview stays free in the studio).
  if (!(await canUseTemplate(userId, project.template_id))) {
    throw new HttpError(402, 'payment_required', 'Unlock this template to use it live in OBS. Preview and editing stay free.');
  }

  const result = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${`src:${userId}:${project.id}`}))`;
    const [existing] = await tx<{ id: string; token: string }[]>`
      select id, token from browser_sources where user_id = ${userId} and project_id = ${project.id} order by created_at asc limit 1`;
    if (existing) return { ...existing, created: false };
    await assertUnderLimit(userId, tx);
    const token = randomToken(18);
    const env: SourceConfigEnvelope = { v: 1, live: {}, editedAt: new Date().toISOString() };
    const [r] = await tx<{ id: string }[]>`
      insert into browser_sources (user_id, kind, name, project_id, config, token)
      values (${userId}, ${input.kind}, ${input.name ?? project.name ?? 'Overlay'}, ${project.id}, ${tx.json(env as never)}, ${token})
      returning id`;
    return { id: r.id, token, created: true };
  });
  if (result.created) await track('widget_created', { kind: input.kind }, { userId });
  return { id: result.id, token: result.token, url: sourceUrl(result.token), created: result.created };
}

function defaultName(type: WidgetType): string {
  const names: Record<WidgetType, string> = {
    countdown: 'Starting soon countdown',
    'social-rotator': 'Social rotator',
    'goal-bar': 'Sub goal',
    'event-ticker': 'Event ticker',
    announcement: 'Announcement',
    'session-timer': 'Session timer',
    clock: 'Clock',
    'chat-prompts': 'Chat questions',
  };
  return names[type];
}

/** New widgets start in the creator's brand colors when they have a Brand Vault. */
async function brandDefaults(userId: string, type: WidgetType): Promise<Partial<WidgetConfigInput>> {
  const [row] = await sql`select 1 from brand_profiles where user_id = ${userId} and is_default`;
  if (!row) return {};
  const brand = await getBrand(userId);
  const base = defaultWidgetConfig(type);
  return { style: applyBrand(base.style, brand) } as Partial<WidgetConfigInput>;
}

/* ------------------------------------------------------------------ update / delete / rotate */

export const UpdateSourceInput = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    enabled: z.boolean().optional(),
    config: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export async function updateSource(userId: string, id: string, input: z.infer<typeof UpdateSourceInput>): Promise<OwnerSource> {
  const current = await getOwnedSource(userId, id);
  let nextConfig: SourceConfigEnvelope | null = null;
  if (input.config) {
    if (current.kind !== 'widget' || !current.widgetType) throw badRequest('Only widget sources have a config');
    const parsed = WidgetConfig.safeParse({ ...input.config, type: current.widgetType });
    if (!parsed.success) throw badRequest('Invalid widget config', z.flattenError(parsed.error));
    nextConfig = { v: 1, widget: parsed.data, live: current.live, editedAt: new Date().toISOString() };
  }
  const touched = input.name !== undefined || input.enabled !== undefined;
  await sql`
    update browser_sources set
      name = coalesce(${input.name ?? null}, name),
      enabled = coalesce(${input.enabled ?? null}, enabled),
      config = ${
        nextConfig
          ? sql.json(nextConfig as never)
          : touched
            ? sql`jsonb_set(config, '{editedAt}', to_jsonb(${new Date().toISOString()}::text))`
            : sql`config`
      }
    where id = ${id} and user_id = ${userId}`;
  return getOwnedSource(userId, id);
}

export async function deleteSource(userId: string, id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) throw notFound('Source');
  const rows = await sql`delete from browser_sources where id = ${id} and user_id = ${userId} returning id`;
  if (!rows.length) throw notFound('Source');
}

/** New token; the old URL stops working immediately. */
export async function rotateSourceToken(userId: string, id: string): Promise<{ token: string; url: string }> {
  if (!z.uuid().safeParse(id).success) throw notFound('Source');
  const token = randomToken(18);
  const rows = await sql`
    update browser_sources set token = ${token}, config = jsonb_set(config, '{editedAt}', to_jsonb(${new Date().toISOString()}::text))
    where id = ${id} and user_id = ${userId} returning id`;
  if (!rows.length) throw notFound('Source');
  return { token, url: sourceUrl(token) };
}

/* ------------------------------------------------------------------ live data */

export async function updateLiveData(userId: string, token: string, update: z.infer<typeof LiveDataUpdate>): Promise<LiveData> {
  if (!TOKEN_RE.test(token)) throw notFound('Source');
  const [row] = await sql<{ id: string; kind: string; widget_type: string | null; config: unknown }[]>`
    select id, kind, widget_type, config from browser_sources where token = ${token} and user_id = ${userId}`;
  if (!row) throw notFound('Source');
  if (update.goalCurrent !== undefined || update.goalIncrement !== undefined) {
    if (row.widget_type !== 'goal-bar') throw badRequest('This source has no goal');
  }
  const base = update.goalCurrent !== undefined ? sql`${update.goalCurrent}::numeric` : sql`coalesce((config->'live'->>'goalCurrent')::numeric, 0)`;
  const [updated] = await sql<{ live: unknown }[]>`
    update browser_sources set config = jsonb_set(config, '{live}',
      coalesce(config->'live', '{}'::jsonb) || jsonb_build_object('goalCurrent',
        least(1000000000, greatest(0, ${base} + ${update.goalIncrement ?? 0}::numeric))))
    where id = ${row.id} and user_id = ${userId}
    returning config->'live' as live`;
  return LiveData.parse(updated.live ?? {});
}

/* ------------------------------------------------------------------ public payload */

const ASSET_REF = /^asset:\/\/([0-9a-f-]{36})$/i;

/** Expiry aligned to ETag windows so URLs stay byte-identical (cacheable, 304-friendly) within a window. */
function assetExpiry(now = Date.now()): number {
  return Math.floor((Math.floor(now / ETAG_WINDOW_MS) * ETAG_WINDOW_MS + ASSET_URL_TTL * 1000) / 1000);
}

function assetSignature(token: string, assetId: string, exp: number): string {
  return hmac(`${token}:${assetId.toLowerCase()}:${exp}`, 'source-asset');
}

/**
 * Short-lived signed URLs for exactly the `asset://` images the document renders — only the owner's own
 * assets. URLs point at /api/s/<token>/asset/<id> (which streams the bytes) rather than the bucket, so
 * storage keys (which contain the owner's user id) never reach the public page.
 */
async function signedAssetMap(ownerId: string, token: string, template: Template, document: ProjectDocument, brand: Awaited<ReturnType<typeof getBrand>>): Promise<Record<string, string>> {
  const resolved = resolveArtboard(template, document, brand);
  const ids = collectImageSources(resolved)
    .map((src) => ASSET_REF.exec(src)?.[1]?.toLowerCase())
    .filter((x): x is string => !!x);
  if (!ids.length) return {};
  const rows = await sql<{ id: string }[]>`
    select id from user_assets where user_id = ${ownerId} and status = 'ready' and id = any(${ids}::uuid[])`;
  const exp = assetExpiry();
  const out: Record<string, string> = {};
  for (const r of rows) out[`asset://${r.id}`] = `/api/s/${token}/asset/${r.id}?e=${exp}&s=${assetSignature(token, r.id, exp)}`;
  return out;
}

/** Resolve a signed hosted-source asset URL to its bytes (null = invalid, expired, revoked or not the owner's). */
export async function getSourceAsset(token: string, assetId: string, exp: string | null, sig: string | null): Promise<{ bytes: Buffer; mime: string } | null> {
  if (!TOKEN_RE.test(token) || !z.uuid().safeParse(assetId).success || !exp || !sig) return null;
  const e = parseInt(exp, 10);
  if (!Number.isFinite(e) || e * 1000 < Date.now()) return null;
  if (!safeEqual(sig, assetSignature(token, assetId, e))) return null;
  const [row] = await sql<{ storage_key: string; mime: string }[]>`
    select a.storage_key, a.mime from browser_sources s
    join user_assets a on a.user_id = s.user_id and a.id = ${assetId} and a.status = 'ready'
    where s.token = ${token} and s.enabled`;
  if (!row || !/^image\/(png|jpeg|webp|gif|avif)$/.test(row.mime)) return null;
  const bytes = await storage().get(row.storage_key);
  return bytes ? { bytes, mime: row.mime } : null;
}

export interface PublicSourceResult {
  payload: PublicSourcePayload;
  etag: string;
  sourceId: string;
  lastSeenAt: Date | null;
}

/** null = unknown token, disabled source, or unrenderable project (the page renders nothing). */
export async function getPublicSource(token: string): Promise<PublicSourceResult | null> {
  if (!TOKEN_RE.test(token)) return null;
  const [row] = await sql<SourceRow[]>`select * from browser_sources where token = ${token}`;
  if (!row || !row.enabled) return null;
  const env = envelope(row);
  const updatedAt = env.editedAt ?? row.created_at.toISOString();
  let payload: PublicSourcePayload;
  let assetKeys: string[] = [];

  if (row.kind === 'widget') {
    if (!env.widget) return null;
    let config = env.widget;
    if (config.type === 'social-rotator' && config.source === 'brand') {
      // expand server-side so the page never needs the Brand Vault
      config = { ...config, source: 'custom', items: rotatorItems(config, await getBrand(row.user_id)) };
    }
    payload = { kind: 'widget', widgetType: config.type, config, data: env.live, brand: null, watermark: false, updatedAt };
  } else {
    if (!row.project_id) return null;
    const [project] = await sql<{ template_id: string; template_version: number; document: unknown; updated_at: Date }[]>`
      select template_id, template_version, document, updated_at from projects where id = ${row.project_id} and user_id = ${row.user_id} and deleted_at is null`;
    if (!project) return null;
    const doc = ProjectDocument.safeParse(project.document);
    if (!doc.success) return null;
    const template = await getTemplate(project.template_id, doc.data.templateVersion || project.template_version).catch(() => null);
    if (!template) return null;
    const brand = await getBrand(row.user_id);
    const [assets, entitled] = await Promise.all([signedAssetMap(row.user_id, row.token, template, doc.data, brand), canUseTemplate(row.user_id, template.id)]);
    // access lost (e.g. refunded) → the source goes blank rather than serving the premium design
    if (!entitled) return null;
    assetKeys = Object.values(assets).sort();
    const projectUpdated = project.updated_at.toISOString();
    payload = {
      kind: row.kind,
      config: {},
      template,
      document: doc.data,
      brand,
      assets,
      watermark: !entitled,
      data: env.live,
      updatedAt: projectUpdated > updatedAt ? projectUpdated : updatedAt,
    };
  }

  const { assets: _a, ...stable } = payload as PublicSourcePayload & { assets?: unknown };
  void _a;
  const etag = `W/"${sha256(JSON.stringify(stable) + '|' + assetKeys.join(',') + '|' + Math.floor(Date.now() / ETAG_WINDOW_MS)).slice(0, 32)}"`;
  return { payload, etag, sourceId: row.id, lastSeenAt: row.last_seen_at };
}

/** Throttled (≤ once a minute) "OBS is using this" heartbeat. */
export async function touchLastSeen(sourceId: string, lastSeenAt: Date | null): Promise<void> {
  if (lastSeenAt && Date.now() - lastSeenAt.getTime() < 60_000) return;
  await sql`update browser_sources set last_seen_at = now()
    where id = ${sourceId} and (last_seen_at is null or last_seen_at < now() - interval '1 minute')`.catch(() => {});
}
