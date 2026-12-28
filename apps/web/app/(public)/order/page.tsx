import Link from "next/link";
import { OrderStart } from "@/components/order-start";

export default async function OrderPage({ searchParams }: {
  searchParams: Promise<{ showtimeId?: string }>;
}) {
  const { showtimeId } = await searchParams;
  return (
    <main className="hc-container page-content">
      <div className="page-intro">
        <span className="eyebrow">Step 1 of 3</span>
        <h1>Choose your tickets</h1>
      </div>
      {showtimeId ? <OrderStart showtimeId={showtimeId} /> : (
        <p>Choose a screening first. <Link className="text-link" href="/movies">Browse movies</Link></p>
      )}
    </main>
  );
}
