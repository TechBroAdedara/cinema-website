import type { ReactNode } from 'react';
import Link from 'next/link';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="site-brand" href="/">
          HERITAGE
        </Link>
        <nav aria-label="Administration">
          <Link href="/admin">Overview</Link>
          <Link href="/admin/locations">Locations</Link>
          <Link href="/admin/movies">Movies</Link>
          <Link href="/admin/showtimes">Showtimes</Link>
          <Link href="/admin/bookings">Bookings</Link>
          <Link href="/admin/reports">Reports</Link>
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <span>Heritage Cinema Administration</span>
          <span className="hc-status hc-status--neutral">Foundation</span>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
