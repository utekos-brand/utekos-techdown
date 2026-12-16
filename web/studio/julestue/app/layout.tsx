import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Julestuen · Utekos TechDown',
  robots: { index: false, follow: false },
  icons: { icon: 'data:,' },
};
export const viewport: Viewport = { themeColor: '#081a12', viewportFit: 'cover' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="nb"><body style={{ margin: 0, background: '#081a12' }}>{children}</body></html>;
}
