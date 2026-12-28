"use client";

import { useState } from "react";
import Link from "next/link";
import { useAdmin } from "@/components/admin-context";
import {
  AdminState,
  formatDate,
  formatMoney,
  useAdminQuery,
} from "@/components/admin-ui";

interface DashboardData {
  scope: { isSuperAdmin: boolean; locationId: string | null };
  metrics: {
    bookings: number;
    confirmedBookings: number;
    grossMinor: number;
    discountMinor: number;
    refundMinor: number;
    netMinor: number;
    successfulPayments: number;
    activeHolds: number;
    ticketsUsed: number;
    currency: string;
  };
  locations: {
    locationId: string;
    name: string;
    bookings: number;
    grossMinor: number;
    discountMinor: number;
    refundMinor: number;
    netMinor: number;
  }[];
  recentBookings: {
    id: string;
    status: string;
    totalMinor: number;
    currency: string;
    createdAt: string;
    location: string;
  }[];
}

export default function AdminHomePage() {
  const { locationId, principal } = useAdmin();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const params = new URLSearchParams();
  if (locationId) params.set("locationId", locationId);
  if (from) params.set("from", new Date(`${from}T00:00:00Z`).toISOString());
  if (to) params.set("to", new Date(`${to}T23:59:59Z`).toISOString());
  const query = params.toString();
  const { data, error, loading, reload } = useAdminQuery<DashboardData>(
    `/admin/dashboard${query ? `?${query}` : ""}`,
  );
  const currency = data?.metrics.currency ?? "NGN";

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <div>
          <p className="eyebrow">
            {principal?.isSuperAdmin
              ? "Super Admin"
              : "Location Administration"}
          </p>
          <h1>Dashboard</h1>
        </div>
        <button className="hc-button" type="button" onClick={reload}>
          Refresh
        </button>
      </div>
      <form className="admin-filters" onSubmit={(e) => e.preventDefault()}>
        <label className="hc-field">
          <span>From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="hc-field">
          <span>To</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button
          className="hc-button"
          type="button"
          onClick={() => {
            setFrom("");
            setTo("");
          }}
        >
          Clear dates
        </button>
      </form>
      <AdminState loading={loading} error={error} variant="dashboard">
        {data && (
          <>
            <div className="admin-metrics">
              <article className="admin-metric">
                <span>Bookings</span>
                <strong>{data.metrics.bookings}</strong>
              </article>
              <article className="admin-metric">
                <span>Confirmed</span>
                <strong>{data.metrics.confirmedBookings}</strong>
              </article>
              <article className="admin-metric">
                <span>Gross</span>
                <strong>
                  {formatMoney(data.metrics.grossMinor, currency)}
                </strong>
              </article>
              <article className="admin-metric">
                <span>Discounts</span>
                <strong>
                  {formatMoney(data.metrics.discountMinor, currency)}
                </strong>
              </article>
              <article className="admin-metric">
                <span>Refunds</span>
                <strong>
                  {formatMoney(data.metrics.refundMinor, currency)}
                </strong>
              </article>
              <article className="admin-metric">
                <span>Net revenue</span>
                <strong>{formatMoney(data.metrics.netMinor, currency)}</strong>
              </article>
              <article className="admin-metric">
                <span>Successful payments</span>
                <strong>{data.metrics.successfulPayments}</strong>
              </article>
              <article className="admin-metric">
                <span>Pending bookings</span>
                <strong>{data.metrics.activeHolds}</strong>
              </article>
              <article className="admin-metric">
                <span>Tickets used</span>
                <strong>{data.metrics.ticketsUsed}</strong>
              </article>
            </div>
            <div className="admin-grid">
              <div className="account-panel">
                <h2>Location performance</h2>
                <AdminState empty={!data.locations.length} loading={false}>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Location</th>
                          <th>Bookings</th>
                          <th>Gross</th>
                          <th>Discount</th>
                          <th>Refunds</th>
                          <th>Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.locations.map((row) => (
                          <tr key={row.locationId}>
                            <td>{row.name}</td>
                            <td>{row.bookings}</td>
                            <td>{formatMoney(row.grossMinor, currency)}</td>
                            <td>{formatMoney(row.discountMinor, currency)}</td>
                            <td>{formatMoney(row.refundMinor, currency)}</td>
                            <td>{formatMoney(row.netMinor, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </AdminState>
              </div>
              <div className="account-panel">
                <h2>Recent bookings</h2>
                <AdminState empty={!data.recentBookings.length} loading={false}>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Created</th>
                          <th>Location</th>
                          <th>Status</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentBookings.map((row) => (
                          <tr key={row.id}>
                            <td>{formatDate(row.createdAt)}</td>
                            <td>{row.location}</td>
                            <td>{row.status}</td>
                            <td>{formatMoney(row.totalMinor, row.currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p>
                    <Link href="/admin/bookings">View all bookings</Link>
                  </p>
                </AdminState>
              </div>
            </div>
          </>
        )}
      </AdminState>
    </section>
  );
}
