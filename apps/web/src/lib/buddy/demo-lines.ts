import type { BuddyConfig } from './schema';

/** Canned demo lines so the homepage shows the talking, not just the posing. On stream the AI writes these. */
export const DEMO_LINES: Record<BuddyConfig['personality'], Record<string, string>> = {
  hype: { laugh: 'HAHA I SAW THAT TOO', hype: 'LETS GOOOOO', love: 'CHAT. CHAT. They think we’re cute.', sad: 'We go again. WE GO AGAIN.', greeting: 'YOOO welcome in!!', mention: 'WHO SAID MY NAME. I’m so ready.' },
  chill: { laugh: 'okay that was pretty funny', hype: 'yeah that was clean', love: 'aw, we love you too', sad: 'eh, happens. next one’s ours', greeting: 'hey, welcome in. grab a seat', mention: 'sup. you rang?' },
  gremlin: { laugh: 'I laughed first. prove I didn’t', hype: 'acceptable. do it worse next time', love: 'cute?? I’m a MENACE', sad: 'hehe. anyway—', greeting: 'oh no, witnesses', mention: 'you DARE speak my name' },
  wholesome: { laugh: 'hehe you all have the best laughs', hype: 'I’m so proud of this chat', love: 'no YOU’RE adorable', sad: 'hey, it was a brave try', greeting: 'hi!! so glad you’re here', mention: 'yes! hi! I’m listening!' },
  deadpan: { laugh: 'ha.', hype: 'thrilling.', love: 'I suppose you’re tolerable too.', sad: 'shocking outcome. truly.', greeting: 'oh. hello.', mention: 'you have my attention. briefly.' },
};
