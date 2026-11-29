/** Opening of a hinged paper jaw as the typewriter reveals the line. */
export function typedJawOpening(text: string, shown: number): number {
  if (shown <= 0 || shown >= text.length) return 0;
  const letter = text[shown - 1].toLowerCase();
  if (/[mpb\s.,!?;:]/u.test(letter)) return 0;
  if (/[aåáàäæoöóò]/u.test(letter)) return 1;
  if (/[eéiíy]/u.test(letter)) return .64;
  if (/[uúüw]/u.test(letter)) return .46;
  if (/[fvsz]/u.test(letter)) return .13;
  return .29;
}
