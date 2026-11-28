// Loads .env.local for tests (DATABASE_URL etc.).
// @ts-expect-error - plain JS helper
import { loadEnv } from './env.mjs';
loadEnv();
