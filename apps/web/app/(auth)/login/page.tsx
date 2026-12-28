"use client";

import { Button, Card, Field } from "@cinema/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useLogin } from "@/hooks/auth";

export default function LoginPage() {
  const router = useRouter();
  const { login, isPending, error } = useLogin();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    try {
      await login({
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      });
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(
        next?.startsWith("/") && !next.startsWith("//") ? next : "/account",
      );
      router.refresh();
    } catch {
      /* The mutation error is shown below. */
    }
  }

  return (
    <main className="auth-layout">
      <Card className="auth-card">
        <span className="eyebrow">Welcome back</span>
        <h1>Sign in</h1>
        <p className="site-nav">Sign in to see your account and tickets.</p>
        {error ? (
          <div className="hc-alert hc-alert--error">
            {error instanceof Error ? error.message : "Unable to sign in"}
          </div>
        ) : null}
        <form onSubmit={onSubmit}>
          <Field
            id="email"
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <Field
            id="password"
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Button type="submit" disabled={isPending}>
            {isPending ? "Signing in…" : "Sign in"}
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
