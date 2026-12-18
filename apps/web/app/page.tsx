import Link from 'next/link';

const links = [
  { href: '/movies', label: 'Movies' },
  { href: '/cinemas', label: 'Cinemas' },
  { href: '/offers', label: 'Offers' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
];

export default function HomePage() {
  return (
    <main>
      <header className="hc-container site-header">
        <Link className="site-brand" href="/">
          HERITAGE CINEMA
        </Link>
        <nav className="site-nav" aria-label="Primary">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <section className="hc-container hero">
        <div>
          <span className="hc-status hc-status--neutral">Foundation release</span>
          <h1>Cinema, thoughtfully managed.</h1>
          <p>
            Heritage Cinema is being built as a complete multi-location ticketing and operations platform. Core services,
            database connectivity, authentication, and shared design foundations are in place.
          </p>
        </div>
        <div className="hc-card">
          <h2>Platform foundation</h2>
          <p className="site-nav">
            Location-aware schema · PostgreSQL · Redis · Versioned API · Role-based access · Shared design system
          </p>
          <Link className="hc-button hc-button--primary" href="/auth/login">
            Staff sign in
          </Link>
        </div>
      </section>
    </main>
  );
}
