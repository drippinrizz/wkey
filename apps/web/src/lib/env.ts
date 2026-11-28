/**
 * Central runtime configuration. Server-only values are read lazily via serverEnv()
 * so they are never bundled into client code. Every external integration has a
 * dev fallback adapter, and every fallback is refused in production.
 */
import 'server-only';

export interface ServerEnv {
  isProd: boolean;
  siteUrl: string;
  databaseUrl: string;
  appSecret: string;
  authMode: 'supabase' | 'dev';
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  adminEmails: string[];
  paymentsMode: 'stripe' | 'dev';
  stripeSecretKey?: string;
  stripeWebhookSecret?: string;
  storageMode: 'r2' | 'local';
  r2?: { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string };
  anthropicApiKey?: string;
  aiDailyLimit: number;
  /** platform-wide AI spend ceiling per rolling day, in micro-dollars */
  aiGlobalDailyBudgetMicros: number;
  removeBgApiKey?: string;
  chatClipThat?: { apiBase: string; sharedSecret: string };
}

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const e = process.env;
  const siteUrl = (e.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  // The override exists only to run a production *build* locally (QA). It is ignored for any public URL.
  const localSite = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(siteUrl);
  if (e.NODE_ENV === 'production' && e.WKEY_ALLOW_DEV_ADAPTERS === 'true' && !localSite) {
    console.error('[env] WKEY_ALLOW_DEV_ADAPTERS is ignored: NEXT_PUBLIC_SITE_URL is not localhost');
  }
  const isProd = e.NODE_ENV === 'production' && !(e.WKEY_ALLOW_DEV_ADAPTERS === 'true' && localSite);
  const appSecret = e.APP_SECRET || '';
  if (appSecret.length < 32 && e.NODE_ENV === 'production') {
    // never fall back to a well-known secret in any production build (session cookies / signed URLs)
    throw new Error('APP_SECRET must be at least 32 characters');
  }
  const authMode = e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'supabase' : 'dev';
  const paymentsMode = e.STRIPE_SECRET_KEY ? 'stripe' : 'dev';
  const storageMode = e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET ? 'r2' : 'local';

  if (isProd) {
    const missing: string[] = [];
    if (authMode === 'dev') missing.push('NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY');
    if (paymentsMode === 'dev') missing.push('STRIPE_SECRET_KEY');
    if (storageMode === 'local') missing.push('R2_*');
    if (missing.length) console.error(`[env] production is missing: ${missing.join(', ')} — related features are disabled`);
  }

  if (e.STRIPE_SECRET_KEY?.startsWith('sk_live_') && e.STRIPE_ALLOW_LIVE !== 'true') {
    throw new Error('Refusing to start with a live Stripe key: set STRIPE_ALLOW_LIVE=true once launch is authorized');
  }

  cached = {
    isProd,
    siteUrl,
    databaseUrl: e.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/wkeyclub',
    appSecret: appSecret || 'dev-insecure-secret-do-not-use-in-production-xx',
    authMode,
    supabaseUrl: e.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: e.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    adminEmails: (e.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    paymentsMode,
    stripeSecretKey: e.STRIPE_SECRET_KEY,
    stripeWebhookSecret: e.STRIPE_WEBHOOK_SECRET,
    storageMode,
    r2: storageMode === 'r2' ? { accountId: e.R2_ACCOUNT_ID!, accessKeyId: e.R2_ACCESS_KEY_ID!, secretAccessKey: e.R2_SECRET_ACCESS_KEY!, bucket: e.R2_BUCKET! } : undefined,
    anthropicApiKey: e.ANTHROPIC_API_KEY || undefined,
    aiDailyLimit: parseInt(e.AI_DAILY_LIMIT_PER_USER || '20', 10),
    aiGlobalDailyBudgetMicros: Math.round(parseFloat(e.AI_GLOBAL_DAILY_BUDGET_USD || '10') * 1_000_000),
    removeBgApiKey: e.REMOVE_BG_API_KEY || undefined,
    chatClipThat: e.CHATCLIPTHAT_API_BASE && e.CHATCLIPTHAT_SHARED_SECRET ? { apiBase: e.CHATCLIPTHAT_API_BASE, sharedSecret: e.CHATCLIPTHAT_SHARED_SECRET } : undefined,
  };
  return cached;
}

/** Dev adapters (dev auth, dev checkout, local storage) are only allowed outside production. */
export function devAdaptersAllowed(): boolean {
  return !serverEnv().isProd;
}
