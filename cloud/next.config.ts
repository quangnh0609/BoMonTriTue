import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ['pg'],
  async rewrites(){return ['default','login','home','matches','champions','esports','tickets','copybetting','magic','teams','seasons','notes','settings'].map(page=>({source:`/${page}.aspx`,destination:'/'}));},
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'same-origin' },
    ] }];
  },
};
export default config;
