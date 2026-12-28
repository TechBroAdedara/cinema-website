"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { TicketQr } from "./ticket-qr";
import { TicketCardsSkeleton } from "./skeletons";
import { useGetCurrentUser } from "@/hooks/auth";

interface Ticket {
  id: string;
  reference: string;
  qrToken: string | null;
  status: string;
  booking: {
    reference: string;
    showtime: {
      startsAt: string;
      movie: { title: string };
      location: { name: string; timezone: string };
      screen: { name: string };
    };
  };
}

export function TicketViewer() {
  const params = useSearchParams();
  const [reference, setReference] = useState(params.get("booking") ?? "");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(() => Boolean(params.get("booking")));
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundBooking, setRefundBooking] = useState("");
  const [reason, setReason] = useState("");
  const { user, isLoading: userLoading } = useGetCurrentUser();
  const booking = params.get("booking");

  async function load(booking?: string) {
    setLoading(true);
    setMessage("");
    try {
      const token = booking
        ? sessionStorage.getItem(`booking:${booking}`)
        : null;
      const result = await apiRequest<Ticket[]>(
        booking
          ? `/public/bookings/${encodeURIComponent(booking)}/tickets`
          : "/public/me/tickets",
        {
          headers: token ? { "X-Guest-Token": token } : {},
        },
      );
      setTickets(result);
      if (!result.length) setMessage("No tickets found.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Tickets could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function requestRefund() {
    setRefundBusy(true);
    try {
      const token = sessionStorage.getItem(`booking:${refundBooking}`);
      await apiRequest(
        `/public/bookings/${encodeURIComponent(refundBooking)}/refund`,
        {
          method: "POST",
          headers: token ? { "X-Guest-Token": token } : {},
          body: JSON.stringify({ reason }),
        },
      );
      setMessage("Refund requested for review.");
      setRefundBooking("");
      setReason("");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Refund request failed.",
      );
    } finally {
      setRefundBusy(false);
    }
  }

  useEffect(() => {
    if (booking) void load(booking);
    // Load the booking supplied in the payment return URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, booking]);

  useEffect(() => {
    if (user && !booking) void load();
    // Load the user's tickets if logged in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, booking]);

  return (
    <>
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
          Your cinema visits
        </span>
        <h1>Your tickets.</h1>
      </div>
      <section
        className="
					account-panel
				"
      >
        <div
          className="
						account-panel__actions
					"
        >
          <button
            onClick={() => void load()}
            disabled={loading}
            className="
							hc-button hc-button--primary
						"
          >
            Load account tickets
          </button>
          {!user ||
            (userLoading && (
              <Link
                href="/auth/login?next=%2Ftickets"
                className="
									text-link
								"
              >
                Sign in
              </Link>
            ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void load(reference.trim());
          }}
          className="
						guest-form
					"
        >
          <label
            className="
							hc-field
						"
          >
            <span>Booking reference</span>
            <input
              required
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <button
            disabled={loading}
            className="
							hc-button hc-button--secondary
						"
          >
            Find booking
          </button>
        </form>
        {message && <p role="status">{message}</p>}
      </section>
      {loading && <TicketCardsSkeleton />}
      {!loading &&
        tickets.map((ticket) => {
          const show = ticket.booking.showtime;
          return (
            <article
              key={ticket.id}
              className="
								account-panel ticket-card
							"
            >
              <div
                className="
									ticket-card__details
								"
              >
                <span
                  className="
										ticket-card__eyebrow
									"
                >
                  Admission ticket · {ticket.status}
                </span>
                <h2>{show.movie.title}</h2>
                <p>
                  {show.location.name} · {show.screen.name}
                </p>
                <p>
                  {new Intl.DateTimeFormat("en-NG", {
                    dateStyle: "full",
                    timeStyle: "short",
                    timeZone: show.location.timezone,
                  }).format(new Date(show.startsAt))}
                </p>
                <p>General admission · {ticket.reference}</p>
                {ticket.status === "VALID" && (
                  <div
                    className="
											ticket-card__actions
										"
                  >
                    <button
                      onClick={() => setRefundBooking(ticket.booking.reference)}
                      className="
												hc-button hc-button--secondary
											"
                    >
                      Request booking refund
                    </button>
                  </div>
                )}
              </div>
              <div
                className="
									ticket-card__stub
								"
              >
                {ticket.status === "VALID" ? (
                  <TicketQr reference={ticket.qrToken ?? ticket.reference} />
                ) : null}
                <span
                  className="
										ticket-card__reference
									"
                >
                  {ticket.reference}
                </span>
              </div>
            </article>
          );
        })}
      {refundBooking && (
        <section
          className="
						account-panel
					"
        >
          <h2>Request refund</h2>
          <p>Booking {refundBooking}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void requestRefund();
            }}
            className="
							guest-form
						"
          >
            <label
              className="
								hc-field
							"
            >
              <span>Reason</span>
              <textarea
                required
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <button
              disabled={refundBusy}
              className="
								hc-button hc-button--primary
							"
            >
              Submit request
            </button>
            <button
              type="button"
              disabled={refundBusy}
              onClick={() => setRefundBooking("")}
            >
              Cancel
            </button>
          </form>
        </section>
      )}
    </>
  );
}
