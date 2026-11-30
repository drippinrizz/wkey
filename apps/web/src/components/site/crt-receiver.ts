import projection from './crt-projection.json';
import { drawProgram, signalHeight, signalWidth } from './crt-programs';

function surface(width: number, height: number, read = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: read });
  if (!context) throw new Error('Canvas unavailable');
  return context;
}
async function picture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// The orthographic projection of the physical model is affine in x, y and depth.
// Invert the convex face once. Playback then only looks up a texel and phosphor gain.
function tubeMap() {
  const { center, right, down, bulge, exponent } = projection;
  const left = Math.floor(center[0] - right[0] - Math.abs(bulge[0]) - 2);
  const top = Math.floor(center[1] - right[1] - down[1] - 2);
  const spanX = Math.ceil(center[0] + right[0] + 2 - left);
  const spanY = Math.ceil(center[1] + right[1] + down[1] + Math.abs(bulge[1]) + 2 - top);
  const width = Math.min(572, spanX),
    scale = width / spanX,
    height = Math.ceil(spanY * scale);
  const context = surface(width, height),
    frame = context.createImageData(width, height);
  const sample = new Uint16Array(width * height),
    gain = new Uint8Array(sample.length),
    shine = new Uint8Array(sample.length);
  sample.fill(65535);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const px = left + (x + 0.5) / scale - center[0],
        py = top + (y + 0.5) / scale - center[1];
      let u = 0,
        v = 0,
        d = 0;
      for (let iter = 0; iter < 3; iter++) {
        u = (px - bulge[0] * d) / right[0];
        v = (py - bulge[1] * d - right[1] * u) / down[1];
        d = Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v);
      }
      const edge = Math.abs(u) ** exponent + Math.abs(v) ** exponent;
      if (edge >= 1) continue;
      const i = y * width + x;
      const sx = ((1 + u * (0.969 + 0.031 * v * v)) * signalWidth) / 2;
      const sy = ((1 + v * (0.969 + 0.031 * u * u)) * signalHeight) / 2;
      sample[i] = Math.floor(sy) * signalWidth + Math.floor(sx);
      const raster = 0.89 + 0.11 * Math.cos((sy - 0.5) * Math.PI * 2);
      gain[i] = Math.round(255 * raster * (1 - (0.2 * (u * u + v * v)) / 2));
      const reflection = 4 + 11 * Math.max(0, 1 - ((u + 0.42) ** 2 * 1.8 + (v + 0.86) ** 2 * 3.5));
      shine[i] = Math.round(reflection);
      frame.data[i * 4 + 3] = Math.min(255, (1 - edge) * 7600);
    }
  return { left, top, spanX, spanY, context, frame, sample, gain, shine };
}
export async function openReceiver(canvas: HTMLCanvasElement) {
  const [shell, cast] = await Promise.all([picture('/home/tv/receiver.webp'), picture('/home/tv/cast.png')]);
  const output = canvas.getContext('2d', { alpha: false });
  if (!output) throw new Error('Canvas unavailable');
  const tube = tubeMap(),
    signal = surface(signalWidth, signalHeight, true);
  output.drawImage(shell, 0, 0, canvas.width, canvas.height);
  return function paint(channel: number, seconds: number) {
    drawProgram(signal, cast, channel, seconds);
    const src = signal.getImageData(0, 0, signalWidth, signalHeight).data;
    const { frame, gain, shine, sample } = tube,
      dst = frame.data;
    for (let i = 0; i < sample.length; i++) {
      if (sample[i] === 65535) continue;
      const offset = i * 4,
        texel = sample[i] * 4,
        m = gain[i] / 255,
        h = shine[i];
      dst[offset] = src[texel] * m + h * 0.79;
      dst[offset + 1] = src[texel + 1] * m + h;
      dst[offset + 2] = src[texel + 2] * m + h;
    }
    tube.context.putImageData(frame, 0, 0);
    // Restore the backing behind translucent glass-edge pixels before compositing.
    output.drawImage(
      shell,
      tube.left,
      tube.top,
      tube.spanX,
      tube.spanY,
      tube.left,
      tube.top,
      tube.spanX,
      tube.spanY,
    );
    output.drawImage(tube.context.canvas, tube.left, tube.top, tube.spanX, tube.spanY);
  };
}
