import type { ImageLike } from './types';

/**
 * Preload a set of image sources with a platform-specific loader.
 * Failures are swallowed (layer renders as empty) so one broken asset never breaks an export.
 */
export async function loadImages(
  srcs: string[],
  loader: (src: string) => Promise<ImageLike | null>,
  cache?: Map<string, ImageLike>,
): Promise<Map<string, ImageLike>> {
  const out = cache ?? new Map<string, ImageLike>();
  await Promise.all(
    srcs
      .filter((s) => s && !out.has(s))
      .map(async (src) => {
        try {
          const img = await loader(src);
          if (img) out.set(src, img);
        } catch {
          /* ignore */
        }
      }),
  );
  return out;
}
