// Keeps a copy of the app in the browser, so that it opens without internet. The browser runs
// this file beside the page (a "service worker"). The build adds two lines above it:
// COPY, the name of this version's copy, and FILES, the files in it.

/** How long to wait for a slow connection before showing the saved page, in milliseconds. */
const PATIENCE = 4000;

self.addEventListener('install', (event) => {
  // "reload" skips the browser's own cache, which could mix files of two versions.
  const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(COPY).then((copy) => copy.addAll(fresh)));
});

// This runs when no page of the older version is open any more. Other projects can have copies
// at the same address, so only the ones of this app are removed.
self.addEventListener('activate', (event) => {
  const removeOld = async () => {
    const names = await caches.keys();
    const old = names.filter((name) => name.startsWith('wackify-') && name !== COPY);
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  };
  event.waitUntil(removeOld());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(request.mode === 'navigate' ? newestPage(request) : savedFile(request));
});

const saved = async (file) => (await caches.open(COPY)).match(file, { ignoreVary: true });

/** The names of these files change with their content, so a saved one is never outdated. */
const savedFile = async (request) => (await saved(request)) ?? fetch(request);

/** The page itself comes from the internet when possible, so nobody gets stuck in an old version. */
async function newestPage(request) {
  const copy = await saved('./');
  if (!copy) return fetch(request);
  const tooSlow = new Promise((resolve) => setTimeout(resolve, PATIENCE, copy));
  const online = fetch(request).then(
    (response) => (response.status < 500 ? response : copy),
    () => copy,
  );
  return Promise.race([online, tooSlow]);
}
