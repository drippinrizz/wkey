'use client';
/** Client helper for /api/admin/** calls: JSON in/out, throws AdminApiError with server details. */

export class AdminApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
  /** zod flattenError → { field: [messages] } */
  get fieldErrors(): Record<string, string[]> {
    const d = this.details as { fieldErrors?: Record<string, string[]> } | undefined;
    return d?.fieldErrors ?? {};
  }
  get formErrors(): string[] {
    const d = this.details as { formErrors?: string[] } | undefined;
    return d?.formErrors ?? [];
  }
}

export async function adminFetch<T = unknown>(url: string, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new AdminApiError(res.status, err?.code ?? 'error', err?.message ?? `Request failed (${res.status})`, err?.details);
  }
  return data as T;
}

export function errorText(e: unknown): string {
  if (e instanceof AdminApiError) {
    const fields = Object.entries(e.fieldErrors).map(([k, v]) => `${k}: ${v.join(', ')}`);
    return [e.message, ...e.formErrors, ...fields].join(' — ');
  }
  return e instanceof Error ? e.message : String(e);
}
