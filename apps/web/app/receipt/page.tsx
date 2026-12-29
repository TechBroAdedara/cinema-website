import { Suspense } from "react";
import { BookingReceipt } from "@/components/booking-receipt";

export default function ReceiptPage() {
  return <main className="hc-container page-content"><Suspense fallback={<p>Loading receipt…</p>}><BookingReceipt /></Suspense></main>;
}
