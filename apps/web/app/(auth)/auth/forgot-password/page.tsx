"use client";

import { Button, Card, Field } from "@cinema/ui";
import Link from "next/link";
import type { FormEvent } from "react";
import { useRequestPasswordReset } from "@/hooks/auth";

export default function ForgotPasswordPage() {
  const { requestPasswordReset, isPending, isSuccess, error } =
    useRequestPasswordReset();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    try {
      await requestPasswordReset(email);
    } catch {
      /* The mutation error is shown below. */
    }
  }
  return (
    <main className="auth-layout">
      <Card className="auth-card">
        <span className="eyebrow">Account help</span>
        <h1>Reset your password</h1>
        <p className="muted">
          Enter your email and we’ll send instructions if an account exists.
        </p>
        {error ? (
          <div className="hc-alert hc-alert--error">
            {error instanceof Error
              ? error.message
              : "Unable to request a reset link."}
          </div>
        ) : null}
        {isSuccess ? (
          <div className="hc-alert hc-alert--success">
            If an account uses that email, a reset link will be sent.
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
          <Button type="submit" disabled={isPending}>
            {isPending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
        <div className="auth-links">
          <Link href="/auth/login">Back to sign in</Link>
          <Link href="/">Home</Link>
        </div>
      </Card>
    </main>
  );
}
