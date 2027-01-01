import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bộ Môn Trí Tuệ',
    short_name: 'BMT',
    start_url: '/',
    scope: '/',
    display: 'standalone',
  };
}
