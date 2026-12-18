'use client';

import { Button, Card, Field } from '@cinema/ui';
import type { AuthTokens } from '@cinema/shared-types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPending(true);
    const form = new FormData(event.currentTarget);

    try {
      await apiRequest<AuthTokens>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: String(form.get('email') ?? ''),
          password: String(form.get('password') ?? ''),
        }),
      });
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(next?.startsWith('/') && !next.startsWith('//') ? next : '/account');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-layout">
      <Card className="auth-card">
        <span className="eyebrow">Welcome back</span>
        <h1>Sign in</h1>
        <p className="site-nav">Sign in to see your account and tickets.</p>
        {error ? <div className="hc-alert hc-alert--error">{error}</div> : null}
        <form onSubmit={onSubmit}>
          <Field id="email" label="Email address" name="email" type="email" autoComplete="email" required />
          <Field id="password" label="Password" name="password" type="password" autoComplete="current-password" required />
          <Button type="submit" disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        <div className="auth-links">
          <Link href="/auth/register">Create account</Link>
          <Link href="/auth/forgot-password">Forgot password?</Link>
          <Link href="/">Back to site</Link>
        </div>
      </Card>
    </main>
  );
}
