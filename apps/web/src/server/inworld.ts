import 'server-only';
import { CHARACTER_VOICES } from '@/lib/buddy/voices';
import type { BuddyConfig } from '@/lib/buddy/schema';
import { HttpError } from './http';

const directions = {
  hype: 'excited, like a friend cheering',
  chill: 'relaxed and unhurried',
  gremlin: 'mischievous, with a grin',
  wholesome: 'warm and encouraging',
  deadpan: 'dry, understated comic timing',
};

const sergeantDirections = {
  hype: 'Rally the squad in clipped bursts. Grin on the last word.',
  chill: 'Keep the squad steady. Speak low and easy.',
  gremlin: 'Sound amused by the trouble. Let the last word rasp.',
  wholesome: 'Give the rookie a quiet, proud word of encouragement.',
  deadpan: 'Stay matter-of-fact. Leave a beat for the punchline.',
};

/** The HTTP streaming API emits newline-delimited JSON. Network chunks can split a message. */
export async function* inworldAudio(words: string, buddy: BuddyConfig, signal: AbortSignal) {
  const key = process.env.INWORLD_API_KEY?.trim();
  if (!key) throw new HttpError(503, 'voice_unavailable', 'Voice is unavailable.');
  const text = words.replace(/[\[\]]/g, '').slice(0, 240);
  const delivery = buddy.look.body === 'toast'
    ? 'Gravelly veteran sergeant. ' + sergeantDirections[buddy.personality]
    : directions[buddy.personality];
  const response = await fetch('https://api.inworld.ai/tts/v1/voice:stream', {
    method: 'POST', cache: 'no-store', redirect: 'error', signal,
    headers: { Authorization: 'Basic ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: '[' + delivery + '] ' + text,
      voiceId: CHARACTER_VOICES[buddy.look.body] ?? 'Dennis',
      modelId: 'inworld-tts-2', deliveryMode: 'BALANCED', audioConfig: { audioEncoding: 'MP3' },
    }),
  });
  if (!response.ok || !response.body) throw new HttpError(503, 'voice_unavailable', 'Voice is unavailable.');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      pending += value ?? '';
      const lines = pending.split('\n');
      pending = done ? '' : lines.pop()!;
      if (pending.length > 2_000_000) throw new Error('Oversized speech frame');
      for (const line of lines) {
        if (!line.trim()) continue;
        const frame = JSON.parse(line);
        if (frame.error) throw new Error('Voice stream failed');
        if (!frame.result?.audioContent) continue;
        const bytes = Buffer.from(frame.result.audioContent, 'base64');
        size += bytes.length;
        if (size > 1_000_000) throw new Error('Oversized speech clip');
        if (bytes.length) yield bytes;
      }
      if (done) break;
    }
    if (!size) throw new Error('Empty voice stream');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
