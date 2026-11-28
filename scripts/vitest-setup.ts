// Tests run against an isolated database (<db>_test) so they never pollute dev data.
// @ts-expect-error - plain JS helper
import { loadEnv } from './env.mjs';
loadEnv();
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || testUrl(process.env.DATABASE_URL);

function testUrl(url: string | undefined) {
  const u = new URL(url || 'postgres://postgres:postgres@localhost:5432/wkeyclub');
  if (!u.pathname.endsWith('_test')) u.pathname = `${u.pathname}_test`;
  return u.toString();
}
