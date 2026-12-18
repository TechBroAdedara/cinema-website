'use client';

import { Button, Card, Field } from '@cinema/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest } from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPending(true);
    const form = new FormData(event.currentTarget);

    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: String(form.get('email') ?? ''),
          password: String(form.get('password') ?? ''),
          firstName: String(form.get('firstName') ?? ''),
          lastName: String(form.get('lastName') ?? ''),
        }),
      });
      router.push('/auth/login?registered=1');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create account');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-layout">
      <Card className="auth-card">
        <h1>Create account</h1>
        <p className="site-nav">Register to manage your bookings and tickets.</p>
        {error ? <div className="hc-alert hc-alert--error">{error}</div> : null}
        <form onSubmit={onSubmit}>
          <Field id="firstName" label="First name" name="firstName" autoComplete="given-name" required />
          <Field id="lastName" label="Last name" name="lastName" autoComplete="family-name" required />
          <Field id="email" label="Email address" name="email" type="email" autoComplete="email" required />
          <Field id="password" label="Password" name="password" type="password" autoComplete="new-password" minLength={12} required />
          <Button type="submit" disabled={pending}>
            {pending ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
        <div className="auth-links">
          <Link href="/auth/login">Sign in</Link>
          <Link href="/">Back to site</Link>
        </div>
      </Card>
    </main>
  );
}
