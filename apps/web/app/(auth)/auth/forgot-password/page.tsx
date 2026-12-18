'use client';

import { Button, Card, Field } from '@cinema/ui';
import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setPending(true);
    const email = String(new FormData(event.currentTarget).get('email') ?? '');
    try { await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }); setMessage('If an account uses that email, a reset link will be sent.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to request a reset link.'); }
    finally { setPending(false); }
  }
  return <main className="auth-layout"><Card className="auth-card"><span className="eyebrow">Account help</span><h1>Reset your password</h1><p className="muted">Enter your email and we’ll send instructions if an account exists.</p>{error ? <div className="hc-alert hc-alert--error">{error}</div> : null}{message ? <div className="hc-alert hc-alert--success">{message}</div> : null}<form onSubmit={onSubmit}><Field id="email" label="Email address" name="email" type="email" autoComplete="email" required /><Button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</Button></form><div className="auth-links"><Link href="/auth/login">Back to sign in</Link><Link href="/">Home</Link></div></Card></main>;
}
