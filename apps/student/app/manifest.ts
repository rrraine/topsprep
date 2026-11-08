import type { MetadataRoute } from 'next';

// TODO(design): icon-192.png / icon-512.png are still the old TopsPrep mark raster exports —
// regenerate them from app/icon.svg (the Pebble mark) once an image tool is available in this
// environment. See docs/UI Design Standards.md §2.2 for the --pb-surface / --pb-ink values below.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pebble',
    short_name: 'Pebble',
    description: 'Your TOPCIT study companion',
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
