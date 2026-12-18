'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCinemaLocation } from './location-context';

const links = [
  { href: '/', label: 'Home' },
  { href: '/movies', label: 'Movies' },
  { href: '/now-showing', label: 'Now Showing' },
  { href: '/coming-soon', label: 'Coming Soon' },
  { href: '/cinemas', label: 'Locations' },
  { href: '/offers', label: 'Offers' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { locations, selectedLocation, setSelectedLocationId } = useCinemaLocation();
  function chooseLocation(id: string) {
    setSelectedLocationId(id);
    if (pathname.startsWith('/cinemas/')) {
      const location = locations.find((item) => item.id === id);
      if (location) router.push(`/cinemas/${location.branchCode}`);
    }
  }
  return (
    <header className="site-header hc-container">
      <Link className="site-brand" href="/" aria-label="Heritage Cinema home">HERITAGE<span> CINEMA</span></Link>
      <nav className="site-nav" aria-label="Primary navigation">
        {links.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
      </nav>
      <div className="site-actions">
        <label className="location-control">
          <span>Heritage location</span>
          <select aria-label="Select Heritage Cinema location" value={selectedLocation?.id ?? ''} onChange={(event) => chooseLocation(event.target.value)}>
            {!locations.length ? <option value="">Locations unavailable</option> : null}
            {locations.map((location) => <option key={location.id} value={location.id}>{location.city} · {location.branchCode}</option>)}
          </select>
        </label>
        <Link className="account-link" href="/account">Account</Link>
        <Link className="hc-button hc-button--primary header-book" href="/movies">Book tickets</Link>
      </div>
      <details className="mobile-menu">
        <summary aria-label="Open navigation">Menu</summary>
        <nav aria-label="Mobile navigation">
          {links.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
          <Link href="/account">Account / tickets</Link>
          <Link href="/movies">Book tickets</Link>
        </nav>
      </details>
    </header>
  );
}
