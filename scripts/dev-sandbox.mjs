// Local sandbox: the full app with every dev adapter on, isolated from production data.
//   * database: <DATABASE_URL db>_test (same scratch DB the vitest suite creates/migrates)
//   * auth: dev email sign-in (no Supabase, no emails) — ADMIN_EMAILS gets a dev admin
//   * payments: dev checkout simulator ·  storage: local disk (.data/storage)
// Usage: node scripts/dev-sandbox.mjs   → http://localhost:3001 (sign in as dev-admin@wkeyclub.local for admin)
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';
import { loadEnv } from './env.mjs';

const root = path.resolve(import.meta.dirname, '..');
process.chdir(root);
loadEnv();
const u = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/wkeyclub');
if (!u.pathname.endsWith('_test')) u.pathname = `${u.pathname}_test`;

const env = {
  ...process.env,
  DATABASE_URL: u.toString(),
  NEXT_PUBLIC_SUPABASE_URL: '',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
  STRIPE_SECRET_KEY: '',
  STRIPE_WEBHOOK_SECRET: '',
  R2_ACCOUNT_ID: '',
  ADMIN_EMAILS: process.env.SANDBOX_ADMIN_EMAILS || 'dev-admin@wkeyclub.local',
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3001',
  NODE_ENV: 'development',
};

execFileSync('node', ['scripts/db-setup.mjs'], { env, stdio: 'inherit', cwd: root });
execFileSync('node', ['scripts/db-migrate.mjs'], { env, stdio: 'inherit', cwd: root });

const child = spawn('npm', ['run', 'dev', '-w', '@wkey/web', '--', '-p', '3001'], {
  env,
  stdio: 'inherit',
  cwd: root,
  shell: process.platform === 'win32',
});
child.on('exit', (code) => process.exit(code ?? 0));
