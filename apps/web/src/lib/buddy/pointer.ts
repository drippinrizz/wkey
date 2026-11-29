export interface SourcePointer {
  u: number;
  v: number;
}

export function parseSourcePointer(detail: unknown): SourcePointer | undefined {
  if (!detail || typeof detail !== 'object' || ('active' in detail && detail.active === false)) return;
  if (!('u' in detail && 'v' in detail)) return;
  const { u, v } = detail;
  if (typeof u === 'number' && Number.isFinite(u) && typeof v === 'number' && Number.isFinite(v)) {
    return { u, v };
  }
}

/** Coordinates stay in the overlay. The OBS script also sends points outside this viewport. */
export function listenForPointer(signal: AbortSignal) {
  let point: SourcePointer | undefined, expires = 0;
  window.addEventListener('wkeyclub:pointer', event => {
    point = parseSourcePointer((event as CustomEvent<unknown>).detail);
    expires = performance.now()+1500;
  }, { signal });
  window.addEventListener('pointermove', event => {
    point = { u:event.clientX/Math.max(1,window.innerWidth), v:event.clientY/Math.max(1,window.innerHeight) };
    expires = performance.now()+1500;
  }, { signal, passive:true });
  return () => performance.now()<expires ? point : undefined;
}
