import { Suspense } from "react";
import { TicketsPageSkeleton } from "@/components/skeletons";
import { TicketViewer } from "@/components/ticket-viewer";

export default function TicketsPage() {
  return (
    <main
      className="
  		hc-container page-content
  	"
    >
      <Suspense fallback={<TicketsPageSkeleton />}>
        <TicketViewer />
      </Suspense>
    </main>
  );
}
