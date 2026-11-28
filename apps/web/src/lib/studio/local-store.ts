'use client';
/**
 * Anonymous drafts: the document lives in localStorage, images the visitor adds live in
 * IndexedDB as `local://<id>`. After sign-in, `migrateLocalImages` uploads them and rewrites
 * the document to `asset://` refs before the draft becomes a cloud project.
 */
import type { ProjectDocument } from '@wkey/templates';

const DRAFT_PREFIX = 'wk_studio_draft_v1:';
const DB = 'wk-studio';
const STORE = 'images';

export interface LocalDraft {
  name: string;
  document: ProjectDocument;
  updatedAt: number;
}

export function readDraft(templateId: string): LocalDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + templateId);
    if (!raw) return null;
    const d = JSON.parse(raw) as LocalDraft;
    return d && d.document?.templateId === templateId ? d : null;
  } catch {
    return null;
  }
}

export function writeDraft(templateId: string, draft: LocalDraft): boolean {
  try {
    localStorage.setItem(DRAFT_PREFIX + templateId, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(templateId: string) {
  try {
    localStorage.removeItem(DRAFT_PREFIX + templateId);
  } catch {}
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putLocalImage(blob: Blob): Promise<string> {
  const id = crypto.randomUUID();
  await tx('readwrite', (s) => s.put(blob, id));
  return `local://${id}`;
}

export async function getLocalImage(id: string): Promise<Blob | null> {
  try {
    return ((await tx('readonly', (s) => s.get(id))) as Blob | undefined) ?? null;
  } catch {
    return null;
  }
}

/** Every `local://` ref in a document (field values and user image layers). */
export function localRefs(doc: ProjectDocument): string[] {
  const out = new Set<string>();
  const visit = (v: unknown) => {
    if (typeof v === 'string' && v.startsWith('local://')) out.add(v);
    else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === 'object') Object.values(v).forEach(visit);
  };
  visit(doc.fields);
  visit(doc.artboards);
  return [...out];
}

/** Upload local images and rewrite refs. Unuploadable refs are cleared rather than kept. */
export async function migrateLocalImages(doc: ProjectDocument, upload: (blob: Blob) => Promise<string>): Promise<ProjectDocument> {
  const refs = localRefs(doc);
  if (!refs.length) return doc;
  const map = new Map<string, string>();
  for (const ref of refs) {
    const blob = await getLocalImage(ref.slice('local://'.length));
    try {
      map.set(ref, blob ? await upload(blob) : '');
    } catch {
      map.set(ref, '');
    }
  }
  const json = JSON.stringify(doc).replace(/local:\/\/[0-9a-f-]{36}/g, (m) => map.get(m) ?? '');
  return JSON.parse(json) as ProjectDocument;
}
