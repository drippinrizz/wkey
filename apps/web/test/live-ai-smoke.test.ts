/** Throwaway live check (not committed): real Anthropic call through thumbnailFill, applied + rendered. */
import { describe, it, expect, afterAll } from 'vitest';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { parseTemplate, newProjectDocument, resolveArtboard } from '@wkey/templates';
import { registerNodeFonts, renderToBuffer } from '@wkey/renderer/node';
import { sql } from '@/server/db';
import { thumbnailFill, clearConceptCache } from '@/server/studio/ai';
import { grantCredits } from '@/server/credits';
import { aiFillFields, applyFillVariant } from '@/lib/studio/doc-ops';
import { makeUser } from './studio-helpers';

const KEY = process.env.ANTHROPIC_API_KEY;
const OUT = path.resolve(__dirname, '../../../live-ai-out');

afterAll(async () => {
  await sql.end();
});

describe.skipIf(!KEY)('LIVE AI thumbnail fill', () => {
  it('generates, applies and renders real designs', async () => {
    clearConceptCache();
    registerNodeFonts(path.resolve(__dirname, '../public/fonts'));
    const tpl = parseTemplate(JSON.parse(readFileSync(path.resolve(__dirname, '../../../packages/templates/catalog-json/thumb-tactical-breach.json'), 'utf8')));
    const fields = aiFillFields(tpl);
    const user = await makeUser('live-ai');
    await grantCredits(user.id, 100, `live-smoke-${user.id}`);
    const client = new Anthropic({ apiKey: KEY, maxRetries: 1, timeout: 60_000 });
    const t0 = Date.now();
    const { variants } = await thumbnailFill(user.id, { topic: 'I tried to win a ranked match using only a pistol after two years off', tone: 'hype', fields }, { client });
    const ms = Date.now() - t0;
    const [usage] = await sql<{ model: string; input_tokens: number; output_tokens: number; cost_micros: string }[]>`select model, input_tokens, output_tokens, cost_micros from ai_usage where user_id = ${user.id}`;
    mkdirSync(OUT, { recursive: true });
    writeFileSync(path.join(OUT, 'variants.json'), JSON.stringify({ ms, usage, fields: fields.map((f) => f.key), variants }, null, 2));
    expect(variants.length).toBeGreaterThan(0);
    for (const [i, v] of variants.entries()) {
      const doc = applyFillVariant(tpl, newProjectDocument(tpl.id, tpl.version, tpl.artboards[0].id), v.values);
      const ab = resolveArtboard(tpl, doc, null);
      const { buffer } = await renderToBuffer(ab, { format: 'png' });
      writeFileSync(path.join(OUT, `variant-${i + 1}.png`), buffer);
    }
  }, 120_000);
});
