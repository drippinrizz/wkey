import { NextResponse, type NextRequest } from 'next/server';
import { HttpError } from '@/server/http';
import { handleStripeEvent, verifyStripeEvent } from '@/server/commerce/webhook';
import { readTextCapped } from '@/server/body';

/** Stripe events are a few KB; anything far larger is not from Stripe. */
const MAX_WEBHOOK_BYTES = 1024 * 1024;

/**
 * Stripe webhook — cross-origin by nature, authenticated by signature (not Origin), so it is a plain
 * handler rather than withApi(). Reads the RAW body: verification fails on re-serialized JSON.
 */
export async function POST(req: NextRequest) {
  const raw = await readTextCapped(req, MAX_WEBHOOK_BYTES);
  if (raw === null) return NextResponse.json({ error: { code: 'too_large', message: 'Payload too large' } }, { status: 413 });
  let event;
  try {
    event = verifyStripeEvent(raw, req.headers.get('stripe-signature'));
  } catch (err) {
    const e = err instanceof HttpError ? err : new HttpError(400, 'bad_signature', 'Invalid webhook');
    return NextResponse.json({ error: { code: e.code, message: e.message } }, { status: e.status });
  }
  try {
    const outcome = await handleStripeEvent(event);
    return NextResponse.json({ received: true, ...outcome });
  } catch (err) {
    console.error('[stripe webhook] processing failed', event.id, event.type, err);
    // 5xx → Stripe retries with backoff; the event row keeps the error and is reprocessed on retry
    return NextResponse.json({ error: { code: 'internal', message: 'Processing failed' } }, { status: 500 });
  }
}
