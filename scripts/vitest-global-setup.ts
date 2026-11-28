// Creates + migrates the test database once per run.
import { execFileSync } from 'node:child_process';
// @ts-expect-error - plain JS helper
import { loadEnv } from './env.mjs';

export default function setup() {
  loadEnv();
  const u = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/wkeyclub');
  if (!u.pathname.endsWith('_test')) u.pathname = `${u.pathname}_test`;
  const env = { ...process.env, DATABASE_URL: u.toString() };
  execFileSync('node', ['scripts/db-setup.mjs'], { env, stdio: 'ignore' });
  execFileSync('node', ['scripts/db-migrate.mjs'], { env, stdio: 'ignore' });
}
