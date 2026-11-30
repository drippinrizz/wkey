import shot from './crt-turn.json';

// Each entry holds the glass center, right vector, vertical radius and the byte
// range of its independently decodable WebP. The optics come from the model.
export const views = shot.frames;
export const lastView = views.length - 1;

export async function loadTurn() {
  const response = await fetch('/home/tv/receiver-turn.bin');
  if (!response.ok) throw new Error('Could not load the receiver');
  const film = await response.blob();
  const photos = new Map<number, HTMLImageElement>();
  const pending = new Set<number>(),
    failed = new Set<number>();
  let wanted = 0,
    direction = 1;
  async function decode(i: number) {
    pending.add(i);
    const [, , , , , offset, length] = views[i];
    const url = URL.createObjectURL(film.slice(offset, offset + length, 'image/webp'));
    try {
      const photo = new Image();
      photo.src = url;
      await photo.decode();
      photos.set(i, photo);
      if (photos.size > 6) {
        const farthest = [...photos.keys()]
          .filter((k) => k !== 0 && k !== lastView)
          .sort((a, b) => Math.abs(b - wanted) - Math.abs(a - wanted))[0];
        photos.delete(farthest);
      }
    } catch (error) {
      failed.add(i);
      throw error;
    } finally {
      pending.delete(i);
      URL.revokeObjectURL(url);
    }
  }
  await Promise.all([decode(0), decode(Math.round(lastView / 2)), decode(lastView)]);
  return (position: number) => {
    const index = Math.round(position);
    if (index !== wanted) direction = Math.sign(index - wanted);
    wanted = index;
    for (const i of [index, index + direction]) {
      if (i >= 0 && i <= lastView && pending.size < 2 && !photos.has(i) && !pending.has(i) && !failed.has(i))
        void decode(i).catch(() => {
          /* A neighboring photograph still covers this angle. */
        });
    }
    let nearest = index;
    if (!photos.has(index)) {
      for (const i of photos.keys())
        if (!photos.has(nearest) || Math.abs(i - position) < Math.abs(nearest - position)) nearest = i;
    }
    return { image: photos.get(nearest)!, projection: views[nearest] };
  };
}
