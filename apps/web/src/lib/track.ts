'use client';
/** Fire-and-forget client analytics → /api/events (first-party only). */
export function track(name: 'page_view' | 'view_product' | 'add_to_cart' | 'open_tool' | 'paywall_shown', props: Record<string, unknown> = {}) {
  try {
    let anon = localStorage.getItem('wk_anon');
    if (!anon) {
      anon = crypto.randomUUID();
      localStorage.setItem('wk_anon', anon);
    }
    const body = JSON.stringify({ name, props, anonId: anon, path: location.pathname });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }));
    else void fetch('/api/events', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true });
  } catch {}
}
