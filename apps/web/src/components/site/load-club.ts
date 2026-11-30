export type Portrait = HTMLImageElement | HTMLVideoElement;

function still(src: string) {
  const image = new Image();
  image.alt = '';
  image.src = src;
  return image.decode().then(() => image);
}

function film(src: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = video.defaultMuted = video.playsInline = true;
    video.preload = 'auto';
    video.onloadeddata = () => { video.onloadeddata = video.onerror = null; resolve(video); };
    video.onerror = () => { video.onloadeddata = video.onerror = null; reject(new Error('Portrait cannot play')); };
    video.src = src;
    video.load();
  });
}

// Keep each decoded element. The stage adopts it directly on the cut to avoid a
// second transfer, another decoder startup, or a black frame between portraits.
export function loadClubArt(
  sources: string[],
  onProgress: (percent: number) => void,
) {
  const fractions = sources.map(() => 0);
  const requests: XMLHttpRequest[] = [];
  const urls: string[] = [];
  const clips: HTMLVideoElement[] = [];
  let disposed = false;
  const report = (index: number, fraction: number) => {
    if (disposed) return;
    fractions[index] = Math.max(fractions[index], fraction);
    onProgress(Math.floor(100 * fractions.reduce((a, b) => a + b, 0) / sources.length));
  };
  const ready = Promise.all(sources.map((src, index) => new Promise<Portrait>((resolve, reject) => {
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
      const url = URL.createObjectURL(req.response);
      urls.push(url);
      const media = src.endsWith('.mp4') ? film(url).catch(() => still(src.replace(/\.mp4$/, '.webp'))) : still(url);
      media.then(element => {
        if (element instanceof HTMLVideoElement) clips.push(element);
        report(index, 1);
        resolve(element);
      }, reject);
    };
    req.send();
  })));
  return {
    ready,
    dispose() {
      if (disposed) return;
      disposed = true;
      requests.forEach(req => req.abort());
      clips.forEach(video => { video.pause(); video.removeAttribute('src'); video.load(); });
      urls.forEach(url => URL.revokeObjectURL(url));
    },
  };
}
