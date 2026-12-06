'use client';

import React, { useEffect } from 'react';
import { App } from '../src/App';

// Keep only small, shared assets in the browser's idle-time prefetch.
const BACKGROUND_PREFETCH_IMAGES = [
  '/mascot/logo.png',
  '/mascot/welcoming.png',
];

export default function ClientApp({ initialUrl = '/' }: { initialUrl?: string }) {
  useEffect(() => {
    // 1. Register High-Performance Image Caching Service Worker
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            // Keep SW updated silently if a new version is available
            reg.onupdatefound = () => {
              const installingWorker = reg.installing;
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    console.log('[WAH Cache] Images cache updated in background');
                  }
                };
              }
            };
          })
          .catch((err) => {
            console.warn('[WAH Cache] Service worker registration note:', err);
          });
      });
    }

    // 2. Pre-warm browser in-memory image cache for instant display
    const prewarmImages = () => {
      BACKGROUND_PREFETCH_IMAGES.forEach((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    };

    if (typeof window !== 'undefined') {
      if ('requestIdleCallback' in window) {
        (window as any).requestIdleCallback(prewarmImages, { timeout: 2000 });
      } else {
        setTimeout(prewarmImages, 1000);
      }
    }
  }, []);

  return <App initialUrl={initialUrl} />;
}
