import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@cinema/ui/styles.css';
import '../styles/globals.css';
import { apiRequest } from '@/lib/api';
import type { CinemaLocation } from '@/lib/types';
import { LocationProvider } from '@/components/location-context';

export const metadata: Metadata = {
  title: { default: 'Heritage Cinema | Stories worth sharing', template: '%s | Heritage Cinema' },
  description: 'Find your next favourite film, explore Heritage Cinema locations, and plan a night out at the movies.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  let locations: CinemaLocation[] = [];
  try { locations = await apiRequest<CinemaLocation[]>('/public/locations'); } catch { /* API can start after the website in local development. */ }
  return (
    <html lang="en">
      <body><LocationProvider locations={locations}>{children}</LocationProvider></body>
    </html>
  );
}
