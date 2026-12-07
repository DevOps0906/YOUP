import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: 'YOUP 기관 콘솔' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" data-theme="console">
      <body>{children}</body>
    </html>
  );
}
