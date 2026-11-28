// Tiny .env loader for scripts (Next.js loads env files itself).
import fs from 'node:fs';
import path from 'node:path';
export function loadEnv() {
  for (const file of ['.env.local', '.env', 'apps/web/.env.local', 'apps/web/.env']) {
    const p = path.resolve(process.cwd(), file);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]] !== undefined) continue;
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}
