/**
 * WAH | وه — High-Performance Image Caching Service Worker
 * 
 * Strategy: Cache-First for images with a bounded cache to protect device storage.
 */

const IMAGE_CACHE_NAME = 'wah-images-cache-v3';
const MAX_CACHED_IMAGES = 120;

// Critical core assets to pre-cache immediately on service worker installation
const CORE_PRECACHE_IMAGES = [
  '/mascot/logo.png',
  '/mascot/welcoming.png',
  '/mascot/empty-cart.png',
  '/mascot/empty-search.png',
  '/pattern/pat1.svg',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(IMAGE_CACHE_NAME).then((cache) => {
      // Pre-cache core assets gracefully so failure of any single optional file doesn't block installation
      return Promise.allSettled(
        CORE_PRECACHE_IMAGES.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[WAH SW] Precache warning for:', url, err);
          })
        )
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name.startsWith('wah-images-cache-') && name !== IMAGE_CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

function isImageRequest(request) {
  if (request.method !== 'GET') return false;
  if (request.destination === 'image') return true;

  try {
    const url = new URL(request.url);
    const path = url.pathname.toLowerCase();

    // Check extensions
    if (/\.(png|jpg|jpeg|webp|avif|svg|ico|gif)$/i.test(path)) {
      return true;
    }

    // Check local image paths
    if (
      path.startsWith('/mascot/') ||
      path.startsWith('/pattern/') ||
      path.startsWith('/uploads/') ||
      path.startsWith('/_next/image')
    ) {
      return true;
    }

    // Check remote image CDNs (Cloudinary, Unsplash)
    if (url.hostname.includes('res.cloudinary.com')) {
      if (path.includes('/image/upload/') || /\.(png|jpg|jpeg|webp|avif|svg)$/i.test(path)) {
        return true;
      }
    }

    if (url.hostname.includes('images.unsplash.com')) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (!isImageRequest(request)) {
    return;
  }

  event.respondWith(
    caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(request);
      if (cachedResponse) {
        return cachedResponse;
      }

      try {
        const networkResponse = await fetch(request);
        if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
          try {
            await cache.put(request, networkResponse.clone());
            const cachedRequests = await cache.keys();
            const excessCount = cachedRequests.length - MAX_CACHED_IMAGES;
            if (excessCount > 0) {
              await Promise.all(cachedRequests.slice(0, excessCount).map((cachedRequest) => cache.delete(cachedRequest)));
            }
          } catch (cacheError) {
            console.warn('[WAH SW] Could not store image in bounded cache:', cacheError);
          }
        }
        return networkResponse;
      } catch (fetchError) {
        if (request.url.includes('/mascot/')) {
          const fallback = await cache.match('/mascot/logo.png');
          if (fallback) return fallback;
        }
        throw fetchError;
      }
    })
  );
});
