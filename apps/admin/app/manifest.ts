import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pebble Admin',
    short_name: 'Pebble Admin',
    description: 'Admin panel for Pebble content authoring and student management',
    start_url: '/',
    display: 'standalone',
    background_color: '#F9F9F7',
    theme_color: '#353535',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
