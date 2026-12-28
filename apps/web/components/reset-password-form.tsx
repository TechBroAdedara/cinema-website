"use client";

import { Button, Card, Field } from "@cinema/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useResetPassword } from "@/hooks/auth";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const { resetPassword, isPending, error } = useResetPassword();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(
      new FormData(event.currentTarget).get("password") ?? "",
    );
    try {
      await resetPassword({ token, password });
      router.push("/auth/login?reset=1");
    } catch {
      /* The mutation error is shown below. */
    }
  }
  return (
    <main className="auth-layout">
      <Card className="auth-card">
        <span className="eyebrow">Account help</span>
        <h1>Choose a new password</h1>
        {error ? (
          <div className="hc-alert hc-alert--error">
            {error instanceof Error
              ? error.message
              : "Unable to reset password."}
          </div>
        ) : null}
        <form onSubmit={onSubmit}>
          <Field
            id="password"
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
          <Button type="submit" disabled={isPending}>
            {isPending ? "Updating…" : "Update password"}
          </Button>
        </form>
        <div className="auth-links">
          <Link href="/auth/login">Back to sign in</Link>
        </div>
      </Card>
    </main>
  );
}
