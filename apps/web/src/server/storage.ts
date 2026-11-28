import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { serverEnv } from '@/lib/env';
import { signToken, verifyToken } from './crypto';

/**
 * Object storage. Production: Cloudflare R2 (S3 API) with short-lived signed URLs.
 * Development: local filesystem under <repo>/.data/storage, served by /api/storage/* with HMAC-signed URLs.
 *
 * Key layout (never derived from user-provided filenames):
 *   users/<userId>/uploads/<assetId>.<ext>
 *   users/<userId>/exports/<jobId>.<ext>
 *   products/<productId>/<fileId>/<safe-filename>
 */
export interface StorageAdapter {
  put(key: string, body: Buffer | Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  head(key: string): Promise<{ bytes: number; contentType?: string } | null>;
  delete(key: string): Promise<void>;
  /** time-limited download URL; `filename` sets Content-Disposition */
  downloadUrl(key: string, opts?: { ttlSeconds?: number; filename?: string; inline?: boolean }): Promise<string>;
  /** time-limited direct-upload URL (PUT). `contentLength` (when given) is signed: the upload must be exactly that size. */
  uploadUrl(key: string, contentType: string, ttlSeconds?: number, opts?: { contentLength?: number }): Promise<string>;
}

const DEFAULT_TTL = 60 * 10;

function contentDisposition(filename: string | undefined, inline = false) {
  if (!filename) return undefined;
  const safe = filename.replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  return `${inline ? 'inline' : 'attachment'}; filename="${safe}"`;
}

class R2Storage implements StorageAdapter {
  private client: S3Client;
  private bucket: string;
  constructor(cfg: NonNullable<ReturnType<typeof serverEnv>['r2']>) {
    this.bucket = cfg.bucket;
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
  }
  async put(key: string, body: Buffer | Uint8Array, contentType: string) {
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }
  async get(key: string) {
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      const bytes = await res.Body?.transformToByteArray();
      return bytes ? Buffer.from(bytes) : null;
    } catch {
      return null;
    }
  }
  async head(key: string) {
    try {
      const res = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { bytes: Number(res.ContentLength ?? 0), contentType: res.ContentType };
    } catch {
      return null;
    }
  }
  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
  async downloadUrl(key: string, opts: { ttlSeconds?: number; filename?: string; inline?: boolean } = {}) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key, ResponseContentDisposition: contentDisposition(opts.filename, opts.inline) }),
      { expiresIn: opts.ttlSeconds ?? DEFAULT_TTL },
    );
  }
  async uploadUrl(key: string, contentType: string, ttlSeconds = DEFAULT_TTL, opts: { contentLength?: number } = {}) {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType, ContentLength: opts.contentLength }),
      { expiresIn: ttlSeconds, signableHeaders: opts.contentLength ? new Set(['content-length', 'content-type']) : undefined },
    );
  }
}

export const LOCAL_STORAGE_ROOT = path.resolve(process.cwd().endsWith(path.join('apps', 'web')) ? '../..' : '.', '.data/storage');

function localPath(key: string) {
  const p = path.resolve(LOCAL_STORAGE_ROOT, key);
  if (!p.startsWith(LOCAL_STORAGE_ROOT + path.sep)) throw new Error('invalid storage key');
  return p;
}

class LocalStorage implements StorageAdapter {
  async put(key: string, body: Buffer | Uint8Array, contentType: string) {
    const p = localPath(key);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, body);
    await fs.writeFile(`${p}.meta.json`, JSON.stringify({ contentType }));
  }
  async get(key: string) {
    try {
      return await fs.readFile(localPath(key));
    } catch {
      return null;
    }
  }
  async head(key: string) {
    try {
      const st = await fs.stat(localPath(key));
      let contentType: string | undefined;
      try {
        contentType = JSON.parse(await fs.readFile(`${localPath(key)}.meta.json`, 'utf8')).contentType;
      } catch {}
      return { bytes: st.size, contentType };
    } catch {
      return null;
    }
  }
  async delete(key: string) {
    await fs.rm(localPath(key), { force: true });
    await fs.rm(`${localPath(key)}.meta.json`, { force: true });
  }
  async downloadUrl(key: string, opts: { ttlSeconds?: number; filename?: string; inline?: boolean } = {}) {
    const t = signToken({ k: key, op: 'get', f: opts.filename, i: opts.inline ? 1 : 0 }, 'storage', opts.ttlSeconds ?? DEFAULT_TTL);
    return `${serverEnv().siteUrl}/api/storage/${key}?t=${encodeURIComponent(t)}`;
  }
  async uploadUrl(key: string, contentType: string, ttlSeconds = DEFAULT_TTL, opts: { contentLength?: number } = {}) {
    const t = signToken({ k: key, op: 'put', ct: contentType, len: opts.contentLength }, 'storage', ttlSeconds);
    return `${serverEnv().siteUrl}/api/storage/${key}?t=${encodeURIComponent(t)}`;
  }
}

let instance: StorageAdapter | null = null;
export function storage(): StorageAdapter {
  if (instance) return instance;
  const env = serverEnv();
  if (env.storageMode === 'local' && env.isProd) {
    // local disk is a development stand-in; on serverless hosts it is ephemeral and unsafe
    throw new Error('Object storage is not configured: set R2_* environment variables');
  }
  instance = env.storageMode === 'r2' ? new R2Storage(env.r2!) : new LocalStorage();
  return instance;
}

/** Verify a local signed URL token (used by /api/storage/*). */
export function verifyLocalStorageToken(token: string | null, key: string, op: 'get' | 'put') {
  const data = verifyToken<{ k: string; op: string; f?: string; i?: number; ct?: string; len?: number }>(token, 'storage');
  if (!data || data.k !== key || data.op !== op) return null;
  return data;
}
