"use client";

import { useState } from "react";
import { useAdmin } from "@/components/admin-context";
import {
  AdminState,
  formatDate,
  formatMoney,
  useAdminQuery,
} from "@/components/admin-ui";
import { apiRequest } from "@/lib/api";

interface RefundRow {
  id: string;
  reference: string;
  status: string;
  reason: string;
  amountMinor: number;
  currency: string;
  payment: { reference: string; booking: { reference: string } };
}

interface TransactionRow {
  id: string;
  reference: string;
  provider: string;
  status: string;
  amountMinor: number;
  currency: string;
  createdAt: string;
  paidAt: string | null;
  booking: {
    reference: string;
    email: string;
    showtime: { location: { name: string } };
  };
  refunds: {
    id: string;
    reference: string;
    amountMinor: number;
    status: string;
    reason: string;
  }[];
}

export default function AdminTransactionsPage() {
  const { locationId, notify, can } = useAdmin();
  const [busy, setBusy] = useState(false);
  const scope = locationId
    ? `?locationId=${encodeURIComponent(locationId)}`
    : "";
  const transactions = useAdminQuery<{
    items: TransactionRow[];
    meta: { total: number };
  }>(`/admin/transactions${scope}`);
  const refunds = useAdminQuery<RefundRow[]>(
    locationId
      ? `/admin/locations/${encodeURIComponent(locationId)}/refunds`
      : null,
  );

  async function act(id: string, action: "approve" | "reject" | "refresh") {
    if (!locationId) return;
    setBusy(true);
    try {
      const base = `/admin/locations/${encodeURIComponent(locationId)}/refunds/${encodeURIComponent(id)}`;
      await apiRequest(
        `${base}/${action === "refresh" ? "refresh" : "review"}`,
        {
          method: "POST",
          body:
            action === "refresh"
              ? undefined
              : JSON.stringify({ approve: action === "approve" }),
        },
      );
      notify(`Refund ${action} completed.`);
      refunds.reload();
      transactions.reload();
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Refund action failed.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <h1>Transactions and refunds</h1>
        <button
          className="hc-button"
          type="button"
          onClick={() => {
            transactions.reload();
            refunds.reload();
          }}
        >
          Refresh
        </button>
      </div>
      <div className="account-panel">
        <h2>Payments</h2>
        <AdminState
          loading={transactions.loading}
          error={transactions.error}
          empty={!transactions.data?.items.length}
        >
          {transactions.data && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Booking</th>
                    <th>Location</th>
                    <th>Provider</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Refunds</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.data.items.map((p) => (
                    <tr key={p.id}>
                      <td>{p.reference}</td>
                      <td>{p.booking.reference}</td>
                      <td>{p.booking.showtime.location.name}</td>
                      <td>{p.provider}</td>
                      <td>{formatMoney(p.amountMinor, p.currency)}</td>
                      <td>{p.status}</td>
                      <td>{formatDate(p.createdAt)}</td>
                      <td>{p.refunds.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminState>
      </div>
      <div className="account-panel">
        <h2>Refund requests</h2>
        <AdminState
          loading={refunds.loading}
          error={refunds.error}
          empty={!refunds.data?.length}
        >
          {refunds.data && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Booking</th>
                    <th>Reason</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.data.map((r) => (
                    <tr key={r.id}>
                      <td>{r.reference}</td>
                      <td>{r.payment.booking.reference}</td>
                      <td>{r.reason}</td>
                      <td>{formatMoney(r.amountMinor, r.currency)}</td>
                      <td>{r.status}</td>
                      <td>
                        {r.status === "REQUESTED" && can("refunds.create") && (
                          <>
                            <button
                              className="hc-button"
                              type="button"
                              disabled={busy}
                              onClick={() => void act(r.id, "approve")}
                            >
                              Approve
                            </button>{" "}
                            <button
                              className="hc-button"
                              type="button"
                              disabled={busy}
                              onClick={() => void act(r.id, "reject")}
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {r.status === "APPROVED" && can("refunds.create") && (
                          <button
                            className="hc-button"
                            type="button"
                            disabled={busy}
                            onClick={() => void act(r.id, "refresh")}
                          >
                            Refresh status
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminState>
      </div>
    </section>
  );
}
