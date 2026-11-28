'use client';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; details?: unknown };

/** Same-origin JSON fetch that normalizes the `{ error: { code, message } }` envelope. */
export async function apiFetch<T>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers: opts.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
    });
    const text = await res.text();
    const json = text ? (JSON.parse(text) as unknown) : {};
    if (!res.ok) {
      const err = (json as { error?: { message?: string; details?: unknown } }).error;
      const message = res.status === 401 ? 'Your session expired — sign in again.' : (err?.message ?? `Request failed (${res.status})`);
      return { ok: false, status: res.status, error: message, details: err?.details };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, status: 0, error: 'Network error — check your connection and try again.' };
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
