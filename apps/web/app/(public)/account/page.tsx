"use client";

import Link from "next/link";
import { useGetCurrentUser, useLogout } from "@/hooks/auth";
import { AccountSkeleton } from "@/components/skeletons";

export default function AccountPage() {
  const { user, isLoading, error } = useGetCurrentUser();
  const { logout, isPending: isSigningOut } = useLogout();
  async function signOut() {
    try {
      await logout();
    } catch {
      /* Keep the current account visible if sign-out fails. */
    }
  }
  return (
    <main className="hc-container page-content">
      <div className="page-intro">
        <span className="eyebrow">Your Heritage account</span>
        <h1>Account &amp; tickets</h1>
      </div>
      {isLoading ? (
        <AccountSkeleton />
      ) : user ? (
        <section className="account-panel">
          <div>
            <h2>Hello, {user.firstName}.</h2>
            <p>{user.email}</p>
          </div>
          <div className="account-panel__actions">
            <Link className="hc-button hc-button--primary" href="/tickets">
              View my tickets
            </Link>
            <Link
              className="hc-button hc-button--secondary"
              href="/auth/forgot-password"
            >
              Change password
            </Link>
            <button
              className="hc-button hc-button--secondary"
              onClick={signOut}
              disabled={isSigningOut}
            >
              {isSigningOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
          <div className="ticket-empty">
            <h3>Your tickets will show here</h3>
            <p>
              Tickets booked with your verified email address are automatically
              linked to this account, including guest bookings made before you
              signed up.
            </p>
            <Link className="text-link" href="/movies">
              Explore movies ↗
            </Link>
          </div>
        </section>
      ) : (
        <section className="account-panel">
          <h2>Sign in to find your tickets.</h2>
          <p>
            {error instanceof Error
              ? error.message
              : "Your bookings and account details are waiting for you."}
          </p>
          <div className="account-panel__actions">
            <Link
              className="hc-button hc-button--primary"
              href="/auth/login?next=%2Faccount"
            >
              Sign in
            </Link>
            <Link
              className="hc-button hc-button--secondary"
              href="/auth/register"
            >
              Create account
            </Link>
          </div>
          <div className="ticket-empty">
            <h3>Booking as a guest?</h3>
            <p>
              Guest bookings can be retrieved using your booking reference and
              verified contact details.
            </p>
            <Link className="text-link" href="/tickets">
              Find a guest booking ↗
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
