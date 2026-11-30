// Run with Playwright Chromium available (or set CHROME_PATH). Only used to make art.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'),
  sharp = require('sharp');
const root = path.resolve(import.meta.dirname, '..'),
  web = path.join(root, 'apps/web');
const target = path.join(web, 'public/home/tv');
await mkdir(target, { recursive: true });
const sources = {
  '/three.js': 'node_modules/three/build/three.module.js',
  '/room.js': 'node_modules/three/examples/jsm/environments/RoomEnvironment.js',
  '/round.js': 'node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js',
  '/receiver.js': 'art/home/crt-receiver.mjs',
};
const imports = {
  three: '/three.js',
  'three/examples/jsm/environments/RoomEnvironment.js': '/room.js',
  'three/examples/jsm/geometries/RoundedBoxGeometry.js': '/round.js',
};
const server = createServer(async (req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html');
    res.end('<script type="importmap">' + JSON.stringify({ imports }) + '</script>');
    return;
  }
  if (!sources[req.url]) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'text/javascript');
  res.end(await readFile(path.join(root, sources[req.url])));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port);
  if (process.argv.includes('--turn')) {
    // Store independently decodable photographs in one fetch. Only the few poses
    // nearest the playhead need to occupy decoded image memory on the visitor's device.
    await page.evaluate(async () => {
      window.shot = (await import('/receiver.js')).createReceiver(true);
    });
    const photos = [],
      frames = [];
    let bytes = 0,
      width,
      height;
    for (let i = 0; i < 45; i++) {
      const { image, tube } = await page.evaluate((t) => window.shot(t), i / 44);
      const photo = await sharp(Buffer.from(image.split(',')[1], 'base64'))
        .webp({ quality: 87 })
        .toBuffer();
      width = tube.width;
      height = tube.height;
      frames.push([...tube.center, ...tube.right, tube.down[1], bytes, photo.length]);
      bytes += photo.length;
      photos.push(photo);
    }
    await writeFile(path.join(target, 'receiver-turn.bin'), Buffer.concat(photos));
    await writeFile(
      path.join(web, 'src/components/site/crt-turn.json'),
      JSON.stringify({ width, height, frames }) + '\n',
    );
  } else {
    const { image, tube } = await page.evaluate(async () => (await import('/receiver.js')).renderReceiver());
    await writeFile(path.join(target, 'receiver.webp'), Buffer.from(image.split(',')[1], 'base64'));
    await writeFile(
      path.join(web, 'src/components/site/crt-projection.json'),
      JSON.stringify(tube, null, 2) + '\n',
    );
  }
} finally {
  await browser?.close();
  server.close();
}

if (process.argv.includes('--turn')) process.exit(0);

// Turn the actual buddy renders into limited-ramp broadcast sprites. Ordered dithering
// keeps the slime's highlights and the folded kraft paper at cartridge resolution.
const palettes = [
  ['182b20', '2e492a', '496c2c', '67902d', '8db438', 'b5d948', 'cfe972', 'f2ffb3'],
  ['182b37', '293f55', '3c586e', '58788e', '7e9caa', 'a8c7cb', 'cbe4df', 'edfbea'],
  ['3e2526', '684136', '895842', 'ac7752', 'c49565', 'dcb27d', 'f3d39e', 'ffe6c4'],
];
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const sprites = [];
for (const [i, name] of ['gelatinous-slime', 'wireclip', 'paperbag'].entries()) {
  const bitmap = await sharp(path.join(web, 'public/buddies', name + '.webp'))
    .trim({ threshold: 5 })
    .resize(86, 88, {
      fit: 'contain',
      background: '#00000000',
      kernel: 'lanczos3',
    })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const colors = palettes[i].map((h) => [0, 2, 4].map((n) => parseInt(h.slice(n, n + 2), 16)));
  for (let p = 0; p < bitmap.length; p += 4) {
    const x = (p / 4) % 86,
      y = Math.floor(p / 4 / 86);
    const luminance = 0.299 * bitmap[p] + 0.587 * bitmap[p + 1] + 0.114 * bitmap[p + 2];
    const level = Math.min(
      7,
      Math.max(
        0,
        Math.floor(
          (luminance / (i === 0 ? 169 : 222)) * 7 + (bayer[(x % 4) + (y % 4) * 4] / 16 - 0.5) * 0.57,
        ),
      ),
    );
    bitmap.set(colors[level], p);
    bitmap[p + 3] = bitmap[p + 3] > 100 ? 255 : 0;
  }
  sprites.push({
    input: await sharp(bitmap, { raw: { width: 86, height: 88, channels: 4 } })
      .png()
      .toBuffer(),
    left: 86 * i,
    top: 0,
  });
}
await sharp({ create: { width: 258, height: 88, channels: 4, background: '#00000000' } })
  .composite(sprites)
  .png()
  .toFile(path.join(target, 'cast.png'));
