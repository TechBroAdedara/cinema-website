"use client";

import { Button, Card, Field } from "@cinema/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRegister, useRequestEmailVerification } from "@/hooks/auth";

export default function RegisterPage() {
  const router = useRouter();
  const { register, isPending, error } = useRegister();
  const {
    requestVerification,
    isPending: isRequesting,
    error: requestError,
  } = useRequestEmailVerification();
  const [email, setEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [requestMessage, setRequestMessage] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryEmail = params.get("email");
    const queryCode = params.get("code");
    if (queryEmail) setEmail(queryEmail);
    if (queryCode) {
      setVerificationCode(queryCode);
      setRequestMessage(
        "Email verification code loaded. Complete the form to create your account.",
      );
    }
  }, []);

  async function onRequestVerification() {
    setRequestMessage(null);
    setDevCode(null);
    try {
      const result = await requestVerification(email.trim());
      setRequestMessage(result.message);
      if (result.devCode) {
        setDevCode(result.devCode);
        setVerificationCode(result.devCode);
      }
    } catch {
      /* The mutation error is shown below. */
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    try {
      await register({
        email: email.trim(),
        password: String(form.get("password") ?? ""),
        firstName: String(form.get("firstName") ?? ""),
        lastName: String(form.get("lastName") ?? ""),
        verificationCode: verificationCode.trim(),
      });
      router.push("/auth/login?registered=1");
    } catch {
      /* The mutation error is shown below. */
    }
  }

  return (
    <main
      className="
				auth-layout
			"
    >
      <Card
        className="
					auth-card
				"
      >
        <h1>Create account</h1>
        <p
          className="
						site-nav
					"
        >
          Verify your email with a 6-digit code to create an account and
          automatically link tickets bought with that email.
        </p>
        {requestError ? (
          <div
            className="
							hc-alert hc-alert--error
						"
          >
            {requestError instanceof Error
              ? requestError.message
              : "Unable to send verification code"}
          </div>
        ) : null}
        {error ? (
          <div
            className="
							hc-alert hc-alert--error
						"
          >
            {error instanceof Error
              ? error.message
              : "Unable to create account"}
          </div>
        ) : null}
        {requestMessage ? (
          <div
            className="
							hc-alert
						"
          >
            {requestMessage}
          </div>
        ) : null}
        {devCode ? (
          <div
            className="
							hc-alert
						"
          >
            Development verification code: <code>{devCode}</code>
          </div>
        ) : null}
        <div
          className="
						hc-field
					"
        >
          <Button
            type="button"
            onClick={onRequestVerification}
            disabled={isRequesting || !email.trim()}
          >
            {isRequesting ? "Sending verification code." : "Send 6-digit code"}
          </Button>
        </div>
        <form onSubmit={onSubmit}>
          <Field
            id="firstName"
            label="First name"
            name="firstName"
            autoComplete="given-name"
            required
          />
          <Field
            id="lastName"
            label="Last name"
            name="lastName"
            autoComplete="family-name"
            required
          />
          <Field
            id="email"
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setVerificationCode("");
              setDevCode(null);
            }}
            required
          />
          <Field
            id="verificationCode"
            label="6-digit verification code"
            name="verificationCode"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={verificationCode}
            onChange={(event) =>
              setVerificationCode(
                event.target.value.replace(/\D/g, "").slice(0, 6),
              )
            }
            required
          />
          <Field
            id="password"
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
          <Button
            type="submit"
            disabled={isPending || !/^\d{6}$/.test(verificationCode)}
          >
            {isPending ? "Creating account." : "Create account"}
          </Button>
        </form>
        <div
          className="
						auth-links
					"
        >
          <Link href="/auth/login">Sign in</Link>
          <Link href="/">Back to site</Link>
        </div>
      </Card>
    </main>
  );
}
