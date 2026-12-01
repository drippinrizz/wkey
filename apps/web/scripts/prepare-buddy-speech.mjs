import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

// The pinned distribution embeds its WASM worker as a base64 string.
// Serve it from our origin and keep the extracted model in worker memory.
// The compressed HTTP asset supplies the cache, including in storage-restricted browsers.
const require = createRequire(import.meta.url);
const bundle = readFileSync(require.resolve('vosk-browser'), 'utf8');
const encoded = /var WorkerFactory = createBase64WorkerFactory\('([a-zA-Z0-9+/=]+)'/.exec(bundle)?.[1];
if (!encoded) throw Error('Unrecognized vosk-browser worker distribution');
const source = Buffer.from(encoded, 'base64').toString('utf8');
const mount = 'this.Vosk.FS.mount(this.Vosk.IDBFS, {}, storagePath);';
if (source.split(mount).length !== 2) throw Error('Unrecognized Vosk model storage setup');
const directory = new URL('../public/buddies/speech/', import.meta.url);
mkdirSync(directory, { recursive: true });
writeFileSync(new URL('vosk-0.0.8-worker.js', directory),
  '/* Vosk Browser 0.0.8, Apache-2.0. WKeyClub uses in-memory model storage. See NOTICE.txt. */\n' +
  source.replace(mount, '/* Keep the default Emscripten memory filesystem. */'));
