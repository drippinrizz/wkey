/**
 * Map a JSON path (e.g. "artboards[0].layers[3].fontFamily") to a 1-based line in the source text,
 * so validation issues can jump the editor to the offending line. Tolerant: returns the deepest
 * existing ancestor's line, or null when the text is not valid JSON.
 */
type Seg = string | number;

export function parsePath(path: string): Seg[] {
  if (!path || path === '(root)') return [];
  const out: Seg[] = [];
  for (const m of path.matchAll(/([^.[\]]+)|\[(\d+)\]/g)) out.push(m[2] !== undefined ? Number(m[2]) : m[1]);
  return out;
}

export function locateJsonPath(text: string, path: string): number | null {
  const want = parsePath(path);
  const positions = new Map<string, number>();
  let i = 0;
  const ws = () => {
    while (i < text.length && /\s/.test(text[i])) i++;
  };
  const str = () => {
    i++; // opening quote
    let s = '';
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') {
        s += text[i + 1];
        i += 2;
      } else s += text[i++];
    }
    i++;
    return s;
  };
  const key = (p: Seg[]) => p.map(String).join('\u0000');
  const value = (p: Seg[]): void => {
    ws();
    positions.set(key(p), i);
    const c = text[i];
    if (c === '{') {
      i++;
      ws();
      if (text[i] === '}') {
        i++;
        return;
      }
      for (;;) {
        ws();
        const k = str();
        ws();
        i++; // :
        value([...p, k]);
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        i++; // }
        return;
      }
    }
    if (c === '[') {
      i++;
      ws();
      if (text[i] === ']') {
        i++;
        return;
      }
      for (let n = 0; ; n++) {
        value([...p, n]);
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        i++; // ]
        return;
      }
    }
    if (c === '"') {
      str();
      return;
    }
    while (i < text.length && !/[,\]}\s]/.test(text[i])) i++;
  };
  try {
    JSON.parse(text);
    value([]);
  } catch {
    return null;
  }
  for (let n = want.length; n >= 0; n--) {
    const pos = positions.get(key(want.slice(0, n)));
    if (pos !== undefined) return text.slice(0, pos).split('\n').length;
  }
  return null;
}
