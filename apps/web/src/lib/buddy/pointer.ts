export interface SourcePointer {
  u: number;
  v: number;
}

export function parseSourcePointer(detail: unknown): SourcePointer | undefined {
  // obs-browser's javascript_event hands some OBS versions the payload as a raw JSON string
  if (typeof detail === 'string') {
    try {
      detail = JSON.parse(detail);
    } catch {
      return;
    }
  }
  if (!detail || typeof detail !== 'object' || ('active' in detail && detail.active === false)) return;
  if (!('u' in detail && 'v' in detail)) return;
  const { u, v } = detail;
  if (typeof u === 'number' && Number.isFinite(u) && typeof v === 'number' && Number.isFinite(v)) {
    return { u, v };
  }
}

export function pointerInCanvas(point: SourcePointer | undefined,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, viewportWidth: number, viewportHeight: number) {
  if (!point || rect.width <= 0 || rect.height <= 0) return;
  return {
    u: (point.u * viewportWidth - rect.left) / rect.width,
    v: (point.v * viewportHeight - rect.top) / rect.height,
  };
}

/** Desktop samples expire if OBS stops sending. A local cursor can hold still over a puddle. */
export function listenForPointer(signal: AbortSignal) {
  let desktop: SourcePointer | undefined, desktopExpires = 0;
  let local: SourcePointer | undefined;
  window.addEventListener('wkeyclub:pointer', event => {
    desktop = parseSourcePointer((event as CustomEvent<unknown>).detail);
    desktopExpires = performance.now() + 1500;
    local = undefined;
  }, { signal });
  window.addEventListener('pointermove', event => {
    local = { u: event.clientX / Math.max(1, window.innerWidth), v: event.clientY / Math.max(1, window.innerHeight) };
  }, { signal, passive: true });
  const forgetLocal = () => { local = undefined; };
  window.addEventListener('pointerout', event => { if (!event.relatedTarget) forgetLocal(); }, { signal });
  window.addEventListener('pointercancel', forgetLocal, { signal });
  window.addEventListener('blur', forgetLocal, { signal });
  return () => desktop && performance.now() < desktopExpires ? desktop : local;
}
