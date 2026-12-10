import type { MetadataRoute } from 'next';

// Makes Split2 installable ("Install app" in Chrome, "Add to Home Screen" on phones).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/app',
    name: 'Split2',
    short_name: 'Split2',
    description: 'Simple shared expense tracking for friends and family',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0a0a0a',
    theme_color: '#0a0a0a',
    categories: ['finance', 'productivity'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
