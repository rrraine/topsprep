import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TopsPrep Admin',
    short_name: 'TopsPrep Admin',
    description: 'Admin panel for TopsPrep content authoring and student management',
    start_url: '/',
    display: 'standalone',
    background_color: '#F1EFEA',
    theme_color: '#46536A',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
