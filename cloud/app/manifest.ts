import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bộ Môn Trí Tuệ',
    short_name: 'BMT',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    icons: [
      { src: '/bmt-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/bmt-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
