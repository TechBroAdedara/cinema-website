"use client";

import { useState } from "react";
import { useAdmin } from "@/components/admin-context";
import {
  AdminDialog,
  AdminPagination,
  AdminState,
  formatDate,
  formatMoney,
  type PageMeta,
  useAdminQuery,
} from "@/components/admin-ui";

interface AdminBooking {
  id: string;
  reference: string;
  status: string;
  email: string;
  firstName: string;
  lastName: string;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  currency: string;
  createdAt: string;
  quantity: number;
  showtime: {
    startsAt: string;
    movie: { title: string };
    location: { id: string; name: string };
    screen: { name: string };
  };
  payments: {
    id: string;
    status: string;
    reference: string;
    amountMinor: number;
    currency: string;
  }[];
  _count: { seats: number; tickets: number };
}

interface BookingList {
  items: AdminBooking[];
  meta: PageMeta;
}

export default function AdminBookingsPage() {
  const { locationId } = useAdmin();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (locationId) params.set("locationId", locationId);
  if (search) params.set("q", search);
  if (status) params.set("status", status);
  const list = useAdminQuery<BookingList>(
    `/admin/bookings?${params.toString()}`,
  );
  const detail = useAdminQuery<AdminBooking>(
    selectedId ? `/admin/bookings/${selectedId}` : null,
  );

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <h1>Booking administration</h1>
        <button className="hc-button" type="button" onClick={list.reload}>
          Refresh
        </button>
      </div>
      <form
        className="admin-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          list.reload();
        }}
      >
        <label className="hc-field">
          <span>Search reference or customer</span>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="hc-field">
          <span>Status</span>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            {[
              "PENDING_PAYMENT",
              "CONFIRMED",
              "CANCELLED",
              "EXPIRED",
              "FAILED",
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button className="hc-button hc-button--primary" type="submit">
          Search
        </button>
      </form>
      <AdminState
        loading={list.loading}
        error={list.error}
        empty={!list.data?.items.length}
      >
        {list.data && (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Customer</th>
                    <th>Movie</th>
                    <th>Location</th>
                    <th>Status</th>
                    <th>Tickets</th>
                    <th>Total</th>
                    <th>Created</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.reference}</td>
                      <td>
                        {row.firstName} {row.lastName}
                        <br />
                        <small>{row.email}</small>
                      </td>
                      <td>{row.showtime.movie.title}</td>
                      <td>{row.showtime.location.name}</td>
                      <td>{row.status}</td>
                      <td>{row.quantity}</td>
                      <td>{formatMoney(row.totalMinor, row.currency)}</td>
                      <td>{formatDate(row.createdAt)}</td>
                      <td>
                        <button
                          className="hc-button"
                          type="button"
                          onClick={() => setSelectedId(row.id)}
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <AdminPagination meta={list.data.meta} onChange={setPage} />
          </>
        )}
      </AdminState>
      <AdminDialog
        title="Booking details"
        open={Boolean(selectedId)}
        onClose={() => setSelectedId("")}
      >
        <AdminState
          loading={detail.loading}
          error={detail.error}
          variant="detail"
        >
          {detail.data && (
            <div className="admin-detail">
              <p>
                <strong>Reference:</strong> {detail.data.reference} (
                {detail.data.status})
              </p>
              <p>
                <strong>Customer:</strong> {detail.data.firstName}{" "}
                {detail.data.lastName} — {detail.data.email}
              </p>
              <p>
                <strong>Movie:</strong> {detail.data.showtime.movie.title} at{" "}
                {formatDate(detail.data.showtime.startsAt)}
              </p>
              <p>
                <strong>Location / Screen:</strong>{" "}
                {detail.data.showtime.location.name} /{" "}
                {detail.data.showtime.screen.name}
              </p>
              <p>
                <strong>Amounts:</strong> Subtotal{" "}
                {formatMoney(detail.data.subtotalMinor, detail.data.currency)},
                discount{" "}
                {formatMoney(detail.data.discountMinor, detail.data.currency)},
                total{" "}
                {formatMoney(detail.data.totalMinor, detail.data.currency)}
              </p>
              <h3>Payments</h3>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Status</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.data.payments.map((p) => (
                      <tr key={p.id}>
                        <td>{p.reference}</td>
                        <td>{p.status}</td>
                        <td>{formatMoney(p.amountMinor, p.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </AdminState>
      </AdminDialog>
    </section>
  );
}
