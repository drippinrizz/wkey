/**
 * Analytics import adapters — the seam for FUTURE authenticated platform imports (Twitch, YouTube…).
 *
 * Today every number in a media kit is entered by the creator (provenance: 'self-reported').
 * No adapter is registered, and none may be added that guesses, scrapes or estimates numbers:
 * an adapter must read the creator's OWN analytics through an OAuth grant they approved, and every
 * imported value carries `provenance: 'platform-verified'` plus the fetch time so the kit can say so.
 *
 * To add one later (e.g. Twitch Helix with `moderator:read:followers` + `channel:read:subscriptions`):
 *   1. implement AnalyticsSource in src/server/media-kits/adapters/<platform>.ts (server-only: tokens never reach the client)
 *   2. register it in ANALYTICS_SOURCES
 *   3. the builder shows "Import from <platform>" for registered sources; imported fields are merged
 *      with mergeImportedStats() and the creator reviews them before saving.
 */
import type { KitPlatform, PlatformStats } from './schema';

export type StatProvenance = 'self-reported' | 'platform-verified';

/** Numbers an adapter may return. Omit anything the platform API does not report directly. */
export interface ImportedPlatformStats {
  platform: KitPlatform;
  handle: string;
  url: string;
  followers?: number;
  avgLiveViewers?: number;
  avgViewsPerVideo?: number;
  engagementRate?: number;
  hoursPerMonth?: number;
  /** ISO timestamp of when the platform returned these values */
  fetchedAt: string;
  provenance: 'platform-verified';
  /** the API window the averages cover, e.g. "last 30 days" */
  window?: string;
}

export interface AnalyticsSource {
  platform: KitPlatform;
  label: string;
  /** OAuth scopes the adapter needs (shown to the creator before connecting) */
  scopes: string[];
  /** whether this user has a valid grant */
  isConnected(userId: string): Promise<boolean>;
  /** fetch the creator's own stats; must throw rather than return estimates */
  fetchStats(userId: string): Promise<ImportedPlatformStats>;
}

/** Intentionally empty until authenticated platform integrations exist. */
export const ANALYTICS_SOURCES: readonly AnalyticsSource[] = [];

export function analyticsSourceFor(platform: KitPlatform): AnalyticsSource | undefined {
  return ANALYTICS_SOURCES.find((s) => s.platform === platform);
}

/** Overlay imported values onto a platform row; fields the platform didn't report are left as the creator entered them. */
export function mergeImportedStats(row: PlatformStats, imported: ImportedPlatformStats): PlatformStats {
  const pick = (v: number | undefined, fallback: number | null) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);
  return {
    ...row,
    handle: imported.handle || row.handle,
    url: imported.url || row.url,
    followers: pick(imported.followers, row.followers),
    avgLiveViewers: pick(imported.avgLiveViewers, row.avgLiveViewers),
    avgViewsPerVideo: pick(imported.avgViewsPerVideo, row.avgViewsPerVideo),
    engagementRate: pick(imported.engagementRate, row.engagementRate),
    hoursPerMonth: pick(imported.hoursPerMonth, row.hoursPerMonth),
    asOf: imported.fetchedAt.slice(0, 10),
  };
}
