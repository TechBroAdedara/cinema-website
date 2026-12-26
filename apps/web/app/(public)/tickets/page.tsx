import { Suspense } from 'react';
import { TicketViewer } from '@/components/ticket-viewer';

export default function TicketsPage() {
  return <main className="hc-container page-content"><Suspense fallback={<p>Loading tickets…</p>}><TicketViewer /></Suspense></main>;
}
