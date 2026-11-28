/**
 * Export worker — drains `export_jobs` rows left `queued` by POST /api/exports (large renders,
 * or inline renders that timed out). Run with `npm run worker` (long-running) or
 * `npm run worker -- --once` (drain then exit, e.g. from a cron).
 *
 * Uses the same processing code as the API (apps/web/src/server/studio/export-core.ts), which is
 * a plain module: no `server-only`/Next imports. Storage is re-created here with the same key
 * layout and adapters as src/server/storage.ts (local disk in dev, R2 in production).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
// @ts-expect-error - plain JS helper
import { loadEnv } from './env.mjs';
import { claimNextJob, processClaimedJob, requeueStale, resolvePublicDir, type ExportStorage } from '../apps/web/src/server/studio/export-core';

loadEnv();

function makeStorage(): ExportStorage {
  const e = process.env;
  if (e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET) {
    const bucket = e.R2_BUCKET;
    const client = new S3Client({
      region: 'auto',
      endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY },
    });
    return {
      async get(key) {
        try {
          const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
          const bytes = await res.Body?.transformToByteArray();
          return bytes ? Buffer.from(bytes) : null;
        } catch {
          return null;
        }
      },
      async put(key, body, contentType) {
        await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
      },
    };
  }
  if (e.NODE_ENV === 'production' && e.WKEY_ALLOW_DEV_ADAPTERS !== 'true') throw new Error('R2_* must be configured in production');
  const root = path.resolve(process.cwd().endsWith(path.join('apps', 'web')) ? '../..' : '.', '.data/storage');
  const local = (key: string) => {
    const p = path.resolve(root, key);
    if (!p.startsWith(root + path.sep)) throw new Error('invalid storage key');
    return p;
  };
  return {
    async get(key) {
      try {
        return await fs.readFile(local(key));
      } catch {
        return null;
      }
    },
    async put(key, body, contentType) {
      const p = local(key);
      await fs.mkdir(path.dirname(p), { recursive: true });
      await fs.writeFile(p, body);
      await fs.writeFile(`${p}.meta.json`, JSON.stringify({ contentType }));
    },
  };
}

const once = process.argv.includes('--once');
const idleMs = Number(process.env.WORKER_POLL_MS || 2000);
const sql = postgres(process.env.DATABASE_URL!, { max: 2, prepare: false, onnotice: () => {} });
const deps = { sql, storage: makeStorage(), publicDir: resolvePublicDir() };
let stopping = false;
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => (stopping = true));

async function main() {
  console.log(`[worker] started (${once ? 'drain once' : 'polling'}), public dir ${deps.publicDir}`);
  let lastSweep = 0;
  while (!stopping) {
    if (Date.now() - lastSweep > 60_000) {
      const n = await requeueStale(sql);
      if (n) console.log(`[worker] swept ${n} stale running jobs`);
      lastSweep = Date.now();
    }
    const job = await claimNextJob(sql);
    if (!job) {
      if (once) break;
      await new Promise((r) => setTimeout(r, idleMs));
      continue;
    }
    const done = await processClaimedJob(deps, job);
    console.log(`[worker] ${done.id} ${done.status}${done.error ? ` — ${done.error}` : ''}`);
  }
  await sql.end();
  console.log('[worker] stopped');
}

main().catch(async (err) => {
  console.error('[worker] fatal', err);
  await sql.end().catch(() => {});
  process.exit(1);
});
