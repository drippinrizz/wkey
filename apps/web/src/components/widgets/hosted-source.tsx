'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { collectImageSources, resolveArtboard, type ResolvedArtboard } from '@wkey/templates';
import { loadImages, type ImageLike } from '@wkey/renderer';
import { WidgetConfig } from '@/lib/widgets/schema';
import { widgetArtboard, widgetRenderData } from '@/lib/widgets/artboard';
import type { PublicSourcePayload } from '@/lib/widgets/payload';
import { LiveCanvas } from './live-canvas';

const POLL_MS = 5000;
const MAX_BACKOFF_MS = 60000;

function loadHtmlImage(url: string): Promise<ImageLike | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Only same-origin static paths or the signed URLs the API handed us — never arbitrary URLs from a document. */
function imageUrlFor(src: string, assets: Record<string, string>): string | null {
  if (src.startsWith('asset://')) return assets[src] ?? null;
  if (src.startsWith('/template-assets/') || src.startsWith('/previews/') || src.startsWith('/fonts/')) return src;
  return null;
}

/**
 * The hosted OBS browser source. Polls GET /api/s/<token> (ETag) every ~5 s, renders with the shared
 * renderer at ~30 fps on a transparent canvas, and renders nothing (fully transparent) when the token is
 * unknown or the source is disabled — backing off so a dead URL in OBS costs almost nothing.
 */
export function HostedSource({ token, className = 'fixed inset-0', fps = 30 }: { token: string; className?: string; fps?: number }) {
  const [payload, setPayload] = useState<PublicSourcePayload | null>(null);
  const [images, setImages] = useState<Map<string, ImageLike>>(() => new Map());
  const loadedAt = useRef(Date.now());
  const etag = useRef<string | null>(null);
  const imageCache = useRef(new Map<string, ImageLike>());

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let backoff = POLL_MS;

    const poll = async () => {
      let next = POLL_MS;
      try {
        const res = await fetch(`/api/s/${encodeURIComponent(token)}`, {
          cache: 'no-store',
          headers: etag.current ? { 'If-None-Match': etag.current } : {},
        });
        if (res.status === 200) {
          etag.current = res.headers.get('ETag');
          const body = (await res.json()) as PublicSourcePayload;
          if (!cancelled) setPayload(body);
          backoff = POLL_MS;
        } else if (res.status === 304) {
          backoff = POLL_MS;
        } else if (res.status === 404) {
          // unknown, rotated or disabled → render nothing, back off
          etag.current = null;
          if (!cancelled) setPayload(null);
          backoff = Math.min(MAX_BACKOFF_MS, backoff * 2);
          next = backoff;
        } else {
          // 429 / 5xx: keep showing the last good frame, retry later
          const retry = parseInt(res.headers.get('Retry-After') ?? '', 10);
          backoff = Math.min(MAX_BACKOFF_MS, Math.max(backoff * 2, Number.isFinite(retry) ? retry * 1000 : 0));
          next = backoff;
        }
      } catch {
        backoff = Math.min(MAX_BACKOFF_MS, backoff * 2);
        next = backoff;
      }
      if (!cancelled) timer = setTimeout(poll, document.hidden ? Math.max(next, 15000) : next);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [token]);

  const artboard: ResolvedArtboard | null = useMemo(() => {
    if (!payload) return null;
    try {
      if (payload.kind === 'widget') {
        const cfg = WidgetConfig.safeParse(payload.config);
        return cfg.success ? widgetArtboard(cfg.data) : null;
      }
      return resolveArtboard(payload.template, payload.document, payload.brand);
    } catch (err) {
      console.warn('[wkey] could not build source', err);
      return null;
    }
  }, [payload]);

  // preload images (asset:// via signed URLs); keep already-decoded images across polls
  useEffect(() => {
    if (!artboard || !payload || payload.kind === 'widget') return;
    const assets = payload.assets;
    const srcs = collectImageSources(artboard).filter((s) => !imageCache.current.has(s));
    if (!srcs.length) return;
    let cancelled = false;
    void loadImages(
      srcs,
      async (src) => {
        const url = imageUrlFor(src, assets);
        return url ? loadHtmlImage(url) : null;
      },
      imageCache.current,
    ).then((map) => {
      if (!cancelled) setImages(new Map(map));
    });
    return () => {
      cancelled = true;
    };
  }, [artboard, payload]);

  // AI chat questions: when the design has a prompt consumer, ask the server for a batch while live.
  // The endpoint generates server-side when stale and returns the current batch (or [] = use fallbacks).
  const hasPrompt = useMemo(() => {
    if (!payload) return false;
    if (payload.kind === 'widget') return payload.widgetType === 'chat-prompts';
    return artboard?.layers.some((l) => l.type === 'widget' && l.widget === 'prompt') ?? false;
  }, [payload, artboard]);
  const [questions, setQuestions] = useState<string[]>([]);

  useEffect(() => {
    if (!hasPrompt) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      let next = 60_000;
      try {
        const res = await fetch(`/api/s/${encodeURIComponent(token)}/questions`, { cache: 'no-store' });
        if (res.status === 200) {
          const body = (await res.json()) as { items?: string[]; refreshInSeconds?: number };
          if (!cancelled && Array.isArray(body.items)) setQuestions(body.items.filter((q) => typeof q === 'string'));
          next = Math.max(30, body.refreshInSeconds ?? 60) * 1000;
        } else if (res.status === 404) {
          return; // no prompt consumer / disabled: stop asking
        } else {
          next = 120_000;
        }
      } catch {
        next = 120_000;
      }
      if (!cancelled) timer = setTimeout(poll, next);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [hasPrompt, token]);

  const data = useMemo(() => {
    const d = widgetRenderData(payload?.data, loadedAt.current);
    if (questions.length) d.promptItems = questions;
    return d;
  }, [payload, questions]);

  return (
    <LiveCanvas
      artboard={artboard}
      data={data}
      images={images}
      watermark={payload?.watermark ?? false}
      fps={fps}
      label="Stream browser source"
      className={className}
    />
  );
}
