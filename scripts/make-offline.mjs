/**
 * Makes the exported web app work offline (NFR-02): writes a service worker that stores every file
 * of the app on the first visit. `npm run build:web` runs it after the export.
 */

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const folder = process.argv[2] ?? 'dist';
const PREFIX = 'cash-vs-installments-';

const files = readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
  // The files in "(tabs)" and "+not-found.html" repeat pages that have their own address.
  .filter((file) => !/^(sw\.js|metadata\.json|\(.*|\+.*|.*\.map)$/.test(file))
  .sort();

// Any change in the app changes the name of the cache, which makes browsers update it.
const hash = createHash('sha256');
for (const file of files) hash.update(file).update(readFileSync(join(folder, file)));
const cache = PREFIX + hash.digest('hex').slice(0, 16);

const addresses = files.map((file) => `/${file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`);

writeFileSync(
  join(folder, 'sw.js'),
  `const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(addresses, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  const isOld = (name) => name.startsWith(${JSON.stringify(PREFIX)}) && name !== CACHE;
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter(isOld).map((name) => caches.delete(name)))),
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(event.request, { ignoreSearch: true }))
      .then((stored) => stored ?? fetch(event.request)),
  );
});
`,
);
console.log(`Offline: ${files.length} files in ${join(folder, 'sw.js')}`);
