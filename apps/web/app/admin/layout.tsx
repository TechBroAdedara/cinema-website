"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Skeleton } from "@cinema/ui";
import { AdminProvider, useAdmin } from "@/components/admin-context";
import { AdminPageSkeleton } from "@/components/skeletons";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/bookings", label: "Bookings" },
  { href: "/admin/transactions", label: "Transactions & Refunds" },
  { href: "/admin/staff", label: "Staff & Roles" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/audit", label: "Audit Log" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/locations", label: "Locations" },
  { href: "/admin/screens", label: "Rooms" },
  { href: "/admin/movies", label: "Movies" },
  { href: "/admin/genres", label: "Genres" },
  { href: "/admin/showtimes", label: "Showtimes" },
  { href: "/admin/banners", label: "Banners" },
  { href: "/admin/cms", label: "Content pages" },
  { href: "/admin/promotions", label: "Promotions" },
  { href: "/admin/concessions", label: "Concessions" },
];

function AdminShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { principal, locations, locationId, loading, setLocationId } =
    useAdmin();
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="site-brand" href="/">
          HERITAGE
        </Link>
        <nav aria-label="Administration">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={
                pathname === item.href ? "admin-nav-link--active" : undefined
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <span>Heritage Cinema Administration</span>
          <div className="admin-topbar__controls">
            {loading ? (
              <>
                <Skeleton height={42} width={180} radius={6} />
                <Skeleton height={28} width={96} radius={999} />
              </>
            ) : (
              <>
                <label className="admin-location-picker">
                  <span>Scope</span>
                  <select
                    value={locationId}
                    onChange={(e) => setLocationId(e.target.value)}
                    aria-label="Location scope"
                  >
                    {principal?.isSuperAdmin && (
                      <option value="">All locations</option>
                    )}
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.branchCode})
                      </option>
                    ))}
                  </select>
                </label>
                {principal && (
                  <span className="hc-status hc-status--neutral">
                    {principal.isSuperAdmin
                      ? "Super Admin"
                      : principal.roles.join(", ")}
                  </span>
                )}
              </>
            )}
          </div>
        </header>
        <main className="admin-content" aria-busy={loading}>
          {loading ? <AdminPageSkeleton /> : children}
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      <AdminShellContent>{children}</AdminShellContent>
    </AdminProvider>
  );
}
