'use client';

import { Button, Card, Field } from '@cinema/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest } from '@/lib/api';

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setPending(true);
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    try { await apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }); router.push('/auth/login?reset=1'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to reset password.'); }
    finally { setPending(false); }
  }
  return <main className="auth-layout"><Card className="auth-card"><span className="eyebrow">Account help</span><h1>Choose a new password</h1>{error ? <div className="hc-alert hc-alert--error">{error}</div> : null}<form onSubmit={onSubmit}><Field id="password" label="New password" name="password" type="password" autoComplete="new-password" minLength={12} required /><Button type="submit" disabled={pending}>{pending ? 'Updating…' : 'Update password'}</Button></form><div className="auth-links"><Link href="/auth/login">Back to sign in</Link></div></Card></main>;
}
