'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { AuthenticatedUser } from '@cinema/shared-types';

export default function AccountPage() {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { apiRequest<AuthenticatedUser>('/auth/me').then(setUser).catch((cause) => setError(cause instanceof Error ? cause.message : 'Sign in to view your account.')).finally(() => setLoading(false)); }, []);
  async function signOut() { try { await apiRequest('/auth/logout', { method: 'POST' }); } finally { setUser(null); } }
  return <main className="hc-container page-content"><div className="page-intro"><span className="eyebrow">Your Heritage account</span><h1>Account &amp; tickets</h1></div>
    {loading ? <div className="empty-state">Checking your account…</div> : user ? <section className="account-panel"><div><h2>Hello, {user.firstName}.</h2><p>{user.email}</p></div><div className="account-panel__actions"><Link className="hc-button hc-button--primary" href="/tickets">View my tickets</Link><Link className="hc-button hc-button--secondary" href="/auth/forgot-password">Change password</Link><button className="hc-button hc-button--secondary" onClick={signOut}>Sign out</button></div><div className="ticket-empty"><h3>Your tickets will show here</h3><p>Once you book a screening, your ticket details will be easy to find from this page.</p><Link className="text-link" href="/movies">Explore movies ↗</Link></div></section> : <section className="account-panel"><h2>Sign in to find your tickets.</h2><p>{error || 'Your bookings and account details are waiting for you.'}</p><div className="account-panel__actions"><Link className="hc-button hc-button--primary" href="/auth/login?next=%2Faccount">Sign in</Link><Link className="hc-button hc-button--secondary" href="/auth/register">Create account</Link></div><div className="ticket-empty"><h3>Booking as a guest?</h3><p>Guest bookings can be retrieved using your booking reference and verified contact details.</p><Link className="text-link" href="/tickets">Find a guest booking ↗</Link></div></section>}
  </main>;
}
