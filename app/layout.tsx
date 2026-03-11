import type { Metadata } from 'next';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Bloomberg Terminal',
  description: 'Bloomberg Terminal Web Clone',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-bb-bg text-bb-white font-mono antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
