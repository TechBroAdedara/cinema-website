"use client";

import { useState } from "react";
import { useAdmin } from "@/components/admin-context";
import {
  AdminState,
  formatDate,
  formatMoney,
  useAdminQuery,
} from "@/components/admin-ui";

interface ReportRow {
  reference: string;
  createdAt: string;
  location: string;
  movie: string;
  screen: string;
  startsAt: string;
  seats: number;
  capacity: number;
  grossMinor: number;
  discountMinor: number;
  netMinor: number;
  currency: string;
  status: string;
}

interface ReportData {
  metrics: {
    bookings: number;
    confirmedBookings: number;
    grossMinor: number;
    discountMinor: number;
    refundMinor: number;
    netMinor: number;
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
  rows: ReportRow[];
}

export default function AdminReportsPage() {
  const { locationId, notify } = useAdmin();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const params = new URLSearchParams();
  if (locationId) params.set("locationId", locationId);
  if (from) params.set("from", new Date(`${from}T00:00:00Z`).toISOString());
  if (to) params.set("to", new Date(`${to}T23:59:59Z`).toISOString());
  const query = params.toString();
  const report = useAdminQuery<ReportData>(
    `/admin/reports${query ? `?${query}` : ""}`,
  );
  const currency = report.data?.metrics.currency ?? "NGN";

  async function exportCsv() {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1"}/admin/reports/export.csv${query ? `?${query}` : ""}`,
        {
          credentials: "include",
        },
      );
      if (!response.ok)
        throw new Error(`Export failed with status ${response.status}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "heritage-report.csv";
      link.click();
      URL.revokeObjectURL(url);
      notify("CSV export downloaded.");
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "CSV export failed.",
        "error",
      );
    }
  }

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <h1>Reports</h1>
        <button
          className="hc-button hc-button--primary"
          type="button"
          onClick={() => void exportCsv()}
        >
          Export CSV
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
      <AdminState
        loading={report.loading}
        error={report.error}
        variant="dashboard"
      >
        {report.data && (
          <>
            <div className="admin-metrics">
              <article className="admin-metric">
                <span>Gross</span>
                <strong>
                  {formatMoney(report.data.metrics.grossMinor, currency)}
                </strong>
              </article>
              <article className="admin-metric">
                <span>Discounts</span>
                <strong>
                  {formatMoney(report.data.metrics.discountMinor, currency)}
                </strong>
              </article>
              <article className="admin-metric">
                <span>Refunds</span>
                <strong>
                  {formatMoney(report.data.metrics.refundMinor, currency)}
                </strong>
              </article>
              <article className="admin-metric">
                <span>Net</span>
                <strong>
                  {formatMoney(report.data.metrics.netMinor, currency)}
                </strong>
              </article>
              <article className="admin-metric">
                <span>Confirmed bookings</span>
                <strong>{report.data.metrics.confirmedBookings}</strong>
              </article>
            </div>
            <div className="account-panel">
              <h2>Location performance</h2>
              <AdminState empty={!report.data.locations.length} loading={false}>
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
                      {report.data.locations.map((row) => (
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
              <h2>Booking and occupancy detail</h2>
              <AdminState empty={!report.data.rows.length} loading={false}>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Reference</th>
                        <th>Created</th>
                        <th>Location</th>
                        <th>Movie</th>
                        <th>Screen</th>
                        <th>Seats / Capacity</th>
                        <th>Gross</th>
                        <th>Discount</th>
                        <th>Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.data.rows.map((row) => (
                        <tr key={row.reference}>
                          <td>{row.reference}</td>
                          <td>{formatDate(row.createdAt)}</td>
                          <td>{row.location}</td>
                          <td>{row.movie}</td>
                          <td>{row.screen}</td>
                          <td>
                            {row.seats} / {row.capacity}
                          </td>
                          <td>{formatMoney(row.grossMinor, row.currency)}</td>
                          <td>
                            {formatMoney(row.discountMinor, row.currency)}
                          </td>
                          <td>{formatMoney(row.netMinor, row.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AdminState>
            </div>
          </>
        )}
      </AdminState>
    </section>
  );
}
