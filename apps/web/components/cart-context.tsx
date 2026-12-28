"use client";

import Link from "next/link";
import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
  type ReactNode,
} from "react";
import { apiRequest, ApiError } from "@/lib/api";

export interface CartItem {
  itemId: string;
  name: string;
  quantity: number;
  unitAmountMinor: number;
  lineTotalMinor: number;
  available: boolean;
}
export interface CartQuote {
  id: string;
  version: number;
  quoteKey: string;
  booking?: { reference: string; status: string; expiresAt: string } | null;
  expiresAt: string;
  quantity: number;
  promotionCode: string | null;
  currency: string;
  availableTickets: number;
  showtime: {
    id: string; movieTitle: string; movieSlug: string; cinemaName: string;
    locationId: string; screenName: string; startsAt: string; timezone: string;
  };
  items: CartItem[];
  ticketUnitMinor: number;
  ticketSubtotalMinor: number;
  concessionsSubtotalMinor: number;
  subtotalMinor: number;
  discountMinor: number;
  feeMinor: number;
  taxMinor: number;
  totalMinor: number;
  issues: string[];
  canCheckout: boolean;
}
type Credential = { id: string; token?: string };
type CartPatch = {
  quantity?: number;
  items?: { itemId: string; quantity: number }[];
  promotionCode?: string | null;
};
interface CartContextValue {
  cart: CartQuote | null;
  loading: boolean;
  busy: boolean;
  error: string;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  startCart: (showtimeId: string, quantity: number) => Promise<boolean>;
  updateCart: (patch: CartPatch) => Promise<boolean>;
  refreshCart: () => Promise<void>;
  clearCart: () => Promise<void>;
  checkoutCart: (contact: { firstName: string; lastName: string; email: string; phone?: string }) => Promise<string>;
  forgetCart: () => void;
}
const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "heritage-cinema-cart-v1";

export function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(amount / 100);
}
function headers(credential: Credential) {
  return credential.token ? { "X-Guest-Token": credential.token } : undefined;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const credential = useRef<Credential | null>(null);
  const current = useRef<CartQuote | null>(null);
  const inFlight = useRef(false);

  const apply = useCallback((value: CartQuote | null) => {
    if (value && current.current?.id === value.id && current.current.version > value.version) return;
    current.current = value;
    if (value?.booking && credential.current?.token) {
      sessionStorage.setItem(`booking:${value.booking.reference}`, credential.current.token);
      sessionStorage.setItem(`cart-booking:${value.id}`, value.booking.reference);
    }
    setCart(value);
  }, []);
  const forgetCart = useCallback(() => {
    credential.current = null;
    localStorage.removeItem(STORAGE_KEY);
    apply(null);
    setError("");
  }, [apply]);

  const refreshCart = useCallback(async () => {
    const saved = credential.current;
    if (!saved) return;
    try {
      const result = await apiRequest<CartQuote>(`/public/carts/${saved.id}`, { headers: headers(saved) });
      if (credential.current === saved) apply(result);
    } catch (cause) {
      if (cause instanceof ApiError && [403, 404, 410].includes(cause.status)) {
        if (credential.current === saved) {
          forgetCart();
          setError(cause.status === 410 ? "Your cart expired. Choose a screening again." : "This cart is no longer available.");
        }
      } else {
        setError(cause instanceof Error ? cause.message : "Could not refresh your cart.");
      }
    }
  }, [apply, forgetCart]);

  useEffect(() => {
    async function restore() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const saved = raw ? JSON.parse(raw) as Credential : null;
        if (saved && typeof saved.id === "string") {
          credential.current = saved;
          await refreshCart();
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      } finally {
        setLoading(false);
      }
    }
    void restore();
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      credential.current = null;
      apply(null);
      void restore();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [apply, refreshCart]);

  async function startCart(showtimeId: string, quantity: number) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      if (current.current?.showtime.id === showtimeId && credential.current) {
        const result = await apiRequest<CartQuote>(`/public/carts/${credential.current.id}`, {
          method: "PATCH", headers: headers(credential.current),
          body: JSON.stringify({ version: current.current.version, quantity }),
        });
        apply(result);
      } else {
        const previous = credential.current;
        const result = await apiRequest<{ cart: CartQuote; guestToken?: string }>("/public/carts", {
          method: "POST", body: JSON.stringify({ showtimeId, quantity }),
        });
        const saved = { id: result.cart.id, token: result.guestToken };
        credential.current = saved;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        apply(result.cart);
        if (previous) {
          await apiRequest(`/public/carts/${previous.id}`, {
            method: "DELETE", headers: headers(previous),
          }).catch(() => undefined);
        }
      }
      return true;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) await refreshCart();
      setError(cause instanceof Error ? cause.message : "Could not start your cart.");
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function updateCart(patch: CartPatch) {
    const saved = credential.current;
    const value = current.current;
    if (!saved || !value || inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<CartQuote>(`/public/carts/${saved.id}`, {
        method: "PATCH", headers: headers(saved), body: JSON.stringify({ version: value.version, ...patch }),
      });
      apply(result);
      return true;
    } catch (cause) {
      if (cause instanceof ApiError && [409, 410].includes(cause.status)) await refreshCart();
      setError(cause instanceof Error ? cause.message : "Could not update your cart.");
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function clearCart() {
    const saved = credential.current;
    if (!saved || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await apiRequest(`/public/carts/${saved.id}`, { method: "DELETE", headers: headers(saved) });
      forgetCart();
      setDrawerOpen(false);
    } catch (cause) {
      if (cause instanceof ApiError && [404, 410].includes(cause.status)) {
        forgetCart();
        setDrawerOpen(false);
      } else setError(cause instanceof Error ? cause.message : "Could not clear your cart.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function checkoutCart(contact: { firstName: string; lastName: string; email: string; phone?: string }) {
    const saved = credential.current;
    const quote = current.current;
    if (!saved || !quote || !quote.canCheckout || inFlight.current) throw new Error("Review your cart before continuing.");
    inFlight.current = true;
    setBusy(true);
    const attemptKey = `cart-attempt:${saved.id}:${quote.version}`;
    let key = sessionStorage.getItem(attemptKey);
    if (!key) {
      key = crypto.randomUUID();
      sessionStorage.setItem(attemptKey, key);
    }
    try {
      const booking = await apiRequest<{ reference: string }>(`/public/carts/${saved.id}/checkout`, {
        method: "POST", headers: { ...headers(saved), "Idempotency-Key": key },
        body: JSON.stringify({ version: quote.version, quoteKey: quote.quoteKey, ...contact }),
      });
      if (saved.token) sessionStorage.setItem(`booking:${booking.reference}`, saved.token);
      sessionStorage.setItem(`cart-booking:${saved.id}`, booking.reference);
      return booking.reference;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) await refreshCart();
      throw cause;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <CartContext.Provider value={{ cart, loading, busy, error, drawerOpen, setDrawerOpen,
      startCart, updateCart, refreshCart, clearCart, checkoutCart, forgetCart }}>
      {children}
      <CartDrawer />
    </CartContext.Provider>
  );
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("CartProvider is required");
  return value;
}

export function CartSummary() {
  const { cart, busy, error, updateCart, clearCart, setDrawerOpen } = useCart();
  if (!cart) return <p>Your cart is empty. <Link className="text-link" href="/movies" onClick={() => setDrawerOpen(false)}>Browse movies</Link></p>;
  return (
    <div className="cart-summary">
      <div>
        <span className="eyebrow">Tickets</span>
        <strong>{cart.showtime.movieTitle}</strong>
        <p>{cart.showtime.cinemaName} · {cart.showtime.screenName}</p>
        <p>{new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: cart.showtime.timezone }).format(new Date(cart.showtime.startsAt))}</p>
        <div className="cart-quantity">
          <button disabled={busy || cart.quantity <= 1} aria-label="Remove one ticket" onClick={() => void updateCart({ quantity: cart.quantity - 1 })}>−</button>
          <span>{cart.quantity} ticket(s)</span>
          <button disabled={busy || cart.quantity >= Math.min(10, cart.availableTickets)} aria-label="Add one ticket" onClick={() => void updateCart({ quantity: cart.quantity + 1 })}>+</button>
        </div>
        <p>{money(cart.ticketSubtotalMinor, cart.currency)}</p>
      </div>
      <div>
        <span className="eyebrow">Food &amp; drinks</span>
        {!cart.items.length && <p>No concessions added.</p>}
        {cart.items.map((item) => (
          <div className="cart-line" key={item.itemId}>
            <span>{item.name} {item.available ? "" : "(unavailable)"}</span>
            <div className="cart-quantity">
              <button disabled={busy} aria-label={`Remove one ${item.name}`} onClick={() => void updateCart({
                items: cart.items.flatMap((line) => line.itemId !== item.itemId ? [{ itemId: line.itemId, quantity: line.quantity }] :
                  line.quantity > 1 ? [{ itemId: line.itemId, quantity: line.quantity - 1 }] : []),
              })}>−</button>
              <span>{item.quantity}</span>
              <button disabled={busy || !item.available || item.quantity >= 20} aria-label={`Add one ${item.name}`} onClick={() => void updateCart({
                items: cart.items.map((line) => ({ itemId: line.itemId, quantity: line.quantity + (line.itemId === item.itemId ? 1 : 0) })),
              })}>+</button>
            </div>
            <strong>{money(item.lineTotalMinor, cart.currency)}</strong>
          </div>
        ))}
      </div>
      <dl className="cart-totals">
        <div><dt>Subtotal</dt><dd>{money(cart.subtotalMinor, cart.currency)}</dd></div>
        <div><dt>Discount</dt><dd>−{money(cart.discountMinor, cart.currency)}</dd></div>
        <div><dt>Booking fee</dt><dd>{money(cart.feeMinor, cart.currency)}</dd></div>
        <div><dt>Tax</dt><dd>{money(cart.taxMinor, cart.currency)}</dd></div>
        <div><dt>Estimated total</dt><dd><strong>{money(cart.totalMinor, cart.currency)}</strong></dd></div>
      </dl>
      {cart.issues.length > 0 && <ul role="alert">{cart.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
      {error && <p role="alert" className="inline-error">{error}</p>}
      <button className="text-link" disabled={busy} onClick={() => {
        if (window.confirm("Remove this saved cart?")) void clearCart();
      }}>Clear cart</button>
    </div>
  );
}

export function CartTrigger() {
  const { cart, setDrawerOpen } = useCart();
  const count = (cart?.quantity ?? 0) + (cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0);
  return (
    <button type="button" className="cart-trigger" onClick={() => setDrawerOpen(true)} aria-label={`Open cart, ${count} items`}>
      Cart <span>{count}</span>
    </button>
  );
}

function CartDrawer() {
  const { drawerOpen, setDrawerOpen, cart } = useCart();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (drawerOpen && !element.open) element.showModal();
    if (!drawerOpen && element.open) element.close();
  }, [drawerOpen]);
  return (
    <dialog ref={dialog} className="cart-drawer" onClose={() => setDrawerOpen(false)} aria-label="Your cart">
      <div className="cart-drawer__heading">
        <h2>Your cart</h2>
        <button className="hc-button" onClick={() => setDrawerOpen(false)} aria-label="Close cart">×</button>
      </div>
      <CartSummary />
      {cart && <>
        <Link className="hc-button" href="/cart" onClick={() => setDrawerOpen(false)}>Edit concessions</Link>
        <Link className="hc-button hc-button--primary" href="/cart?step=review" onClick={() => setDrawerOpen(false)}>Review cart</Link>
      </>}
    </dialog>
  );
}
