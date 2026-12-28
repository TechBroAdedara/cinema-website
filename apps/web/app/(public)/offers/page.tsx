import { OfferList } from "@/components/offer-list";

export default function OffersPage() {
  return (
    <main className="hc-container page-content">
      <div className="page-intro">
        <span className="eyebrow">Good things, shared</span>
        <h1>Offers &amp; treats.</h1>
        <p>
          Make your next visit a little more special with current Heritage
          Cinema offers.
        </p>
      </div>
      <OfferList />
    </main>
  );
}
