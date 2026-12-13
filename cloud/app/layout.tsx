import type { Metadata } from 'next';
import './styles.css';
export const metadata: Metadata = { title: 'Bộ Môn Trí Tuệ', description: 'Quản lý trận đấu và vé' };
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="vi"><body>{children}</body></html>;
}
