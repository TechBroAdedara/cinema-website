import Link from 'next/link';
export default function TicketsPage() {
  return <main className="hc-container page-content"><div className="page-intro"><span className="eyebrow">Ready when you are</span><h1>Find your tickets.</h1><p>Sign in to your account or retrieve a guest booking with your reference and verified contact details.</p></div><section className="account-panel"><div className="account-panel__actions"><Link className="hc-button hc-button--primary" href="/auth/login?next=%2Ftickets">Sign in</Link><Link className="hc-button hc-button--secondary" href="/auth/register">Create account</Link></div><p className="muted">Guest ticket lookup will be available with booking and ticketing.</p></section></main>;
}
