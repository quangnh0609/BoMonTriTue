import type { Metadata, Viewport } from 'next';
import './styles.css';
export const viewport:Viewport={width:'device-width',initialScale:1,minimumScale:1,maximumScale:1,userScalable:false,viewportFit:'cover'};
export const metadata: Metadata = { title: 'Bộ Môn Trí Tuệ', description: 'Quản lý trận đấu và vé' };
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="vi"><head><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"/></head><body>{children}</body></html>;
}
