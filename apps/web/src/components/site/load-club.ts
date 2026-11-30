// Progress events come from the actual image transfers. The same decoded blobs
// are used in the room so entering the club never repeats a request.
export function loadClubArt(
  sources: string[],
  onProgress: (percent: number) => void,
) {
  const fractions = sources.map(() => 0);
  const requests: XMLHttpRequest[] = [];
  const urls: string[] = [];
  let disposed = false;
  const report = (index: number, fraction: number) => {
    if (disposed) return;
    fractions[index] = Math.max(fractions[index], fraction);
    onProgress(Math.floor(100 * fractions.reduce((a, b) => a + b, 0) / sources.length));
  };
  const ready = Promise.all(sources.map((src, index) => new Promise<HTMLImageElement>((resolve, reject) => {
    const req = new XMLHttpRequest();
    requests.push(req);
    req.open('GET', src);
    req.responseType = 'blob';
    req.onprogress = e => {
      if (e.lengthComputable && e.total > 0) report(index, .96 * e.loaded / e.total);
    };
    req.onerror = req.onabort = () => reject(new Error('Club artwork unavailable'));
    req.onload = () => {
      if (disposed || req.status < 200 || req.status >= 300) {
        reject(new Error('Club artwork unavailable'));
        return;
      }
      report(index, .96);
      const image = new Image();
      image.src = URL.createObjectURL(req.response);
      urls.push(image.src);
      image.decode().then(() => { report(index, 1); resolve(image); }, reject);
    };
    req.send();
  })));
  return {
    ready,
    dispose() {
      disposed = true;
      requests.forEach(req => req.abort());
      urls.forEach(url => URL.revokeObjectURL(url));
    },
  };
}
