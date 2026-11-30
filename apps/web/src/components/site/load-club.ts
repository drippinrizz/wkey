export type Portrait = { still: HTMLImageElement; animation?: Blob };

// The same SVG runs behind both versions of the cast. Preload just the stills
// for reduced motion, and keep each animated cutout compressed until its cue.
export function loadClubArt(ids: string[], animate: boolean, onProgress: (percent: number) => void) {
  const count = ids.length * (animate ? 2 : 1);
  const fractions = Array<number>(count).fill(0);
  const requests: XMLHttpRequest[] = [];
  const urls: string[] = [];
  let disposed = false;
  function report(index: number, value: number) {
    fractions[index] = Math.max(fractions[index], value);
    if (!disposed) onProgress(Math.floor(fractions.reduce((sum, f) => sum + f, 0) * 100 / count));
  }
  function load(src: string, index: number) {
    return new Promise<Blob>((resolve, reject) => {
      const req = new XMLHttpRequest();
      requests.push(req);
      req.open('GET', src);
      req.responseType = 'blob';
      req.onprogress = e => { if (e.lengthComputable && e.total > 0) report(index, .95 * e.loaded / e.total); };
      req.onabort = req.onerror = () => reject(new Error('Club artwork unavailable'));
      req.onload = () => {
        if (disposed || req.status < 200 || req.status >= 300) return reject(new Error('Club artwork unavailable'));
        report(index, 1);
        resolve(req.response);
      };
      req.send();
    });
  }
  const ready = Promise.all(ids.map(async (id, index): Promise<Portrait> => {
    const base = '/home/club/' + id + '-intro';
    const [poster, animation] = await Promise.all([
      load(base + '.webp', index),
      animate ? load(base + '-motion.webp', ids.length + index).catch(() => undefined) : undefined,
    ]);
    if (disposed) throw new Error('Club artwork disposed');
    const url = URL.createObjectURL(poster);
    urls.push(url);
    const still = new Image();
    still.alt = '';
    still.src = url;
    await still.decode();
    return { still, animation };
  }));
  return { ready, dispose() {
    disposed = true;
    requests.forEach(req => req.abort());
    urls.forEach(url => URL.revokeObjectURL(url));
  } };
}
