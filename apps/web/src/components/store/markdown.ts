/**
 * Tiny, safe "light markdown" parser for product descriptions written by admins:
 * paragraphs, **bold**, and "- " / "* " bullet lists. Output is a data structure rendered
 * as React elements (never as raw HTML), so it cannot inject markup.
 */
export type Inline = { text: string; bold: boolean };
export type Block = { type: 'p'; content: Inline[] } | { type: 'ul'; items: Inline[][] } | { type: 'h'; content: Inline[] };

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out.filter((s) => s.text.length > 0);
}

export function parseLightMarkdown(src: string): Block[] {
  const blocks: Block[] = [];
  const lines = (src ?? '').replace(/\r\n?/g, '\n').split('\n');
  let para: string[] = [];
  let list: string[] | null = null;
  const flushPara = () => {
    if (para.length) blocks.push({ type: 'p', content: parseInline(para.join(' ').trim()) });
    para = [];
  };
  const flushList = () => {
    if (list?.length) blocks.push({ type: 'ul', items: list.map(parseInline) });
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (!line) {
      flushPara();
      flushList();
    } else if (bullet) {
      flushPara();
      (list ??= []).push(bullet[1]);
    } else if (heading) {
      flushPara();
      flushList();
      blocks.push({ type: 'h', content: parseInline(heading[1]) });
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
}
