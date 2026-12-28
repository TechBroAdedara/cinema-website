import Link from "next/link";
import { CheckoutEntry } from "@/components/checkout-entry";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ showtimeId?: string; quantity?: string; promotionCode?: string }>;
}) {
  const { showtimeId, quantity, promotionCode } = await searchParams;
  const requestedQuantity = Number(quantity ?? 1);
  return (
    <main
      className="
				hc-container page-content
			"
    >
      <div
        className="
					page-intro
				"
      >
        <span
          className="
						eyebrow
					"
        >
          Let’s get you there
        </span>
        <h1>Book your visit.</h1>
        <p>Confirm your screening and choose how you’d like to continue.</p>
      </div>
      {showtimeId ? (
        <CheckoutEntry showtimeId={showtimeId} promotionCode={promotionCode?.slice(0, 32)} initialQuantity={
          Number.isInteger(requestedQuantity) && requestedQuantity >= 1 && requestedQuantity <= 10 ? requestedQuantity : 1
        } />
      ) : (
        <div
          className="
						empty-state
					"
        >
          <strong>Choose a movie and session first.</strong>
          <p>Available sessions are shown for the cinema you selected.</p>
          <Link href="/movies">Browse movies</Link>
        </div>
      )}
    </main>
  );
}
