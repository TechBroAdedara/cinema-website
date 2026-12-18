import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@cinema/ui/styles.css';
import '../styles/globals.css';

export const metadata: Metadata = {
  title: 'Heritage Cinema',
  description: 'Cinema management and online ticketing platform',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
