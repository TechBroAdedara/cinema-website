"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@cinema/ui";
import { useGetCurrentUser } from "@/hooks/auth";
import { useGetCmsPages } from "@/hooks/cms";
import { useCinemaLocation } from "./location-context";

const staticLinks = [
  { href: "/", label: "Home" },
  { href: "/movies", label: "Movies" },
  { href: "/now-showing", label: "Now Showing" },
  { href: "/coming-soon", label: "Coming Soon" },
  { href: "/cinemas", label: "Cinemas" },
  { href: "/offers", label: "Offers" },
];

const reservedSlugs = new Set([
  "movies",
  "now-showing",
  "coming-soon",
  "cinemas",
  "offers",
  "account",
  "tickets",
  "checkout",
  "login",
  "register",
  "auth",
  "admin",
  "staff",
  "payment",
]);

function navLabel(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const overlayOnHome = overlay && pathname === "/";
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const { locations, selectedLocation, setSelectedLocationId } =
    useCinemaLocation();
  const { user, isLoading: userLoading } = useGetCurrentUser();
  const { pages: cmsPages } = useGetCmsPages();
  const links = [
    ...staticLinks,
    ...cmsPages
      .filter((page) => !reservedSlugs.has(page.slug))
      .map((page) => ({ href: `/${page.slug}`, label: navLabel(page.slug) })),
  ];
  const accountName = user
    ? `${user.firstName} ${user.lastName}`.trim() || user.email
    : "Account";
  function chooseLocation(id: string) {
    setSelectedLocationId(id);
    if (pathname.startsWith("/cinemas/")) {
      const location = locations.find((item) => item.id === id);
      if (location) router.push(`/cinemas/${location.branchCode}`);
    }
  }
  useEffect(() => {
    if (!overlayOnHome) {
      setScrolled(false);
      return;
    }
    const updateScrollState = () => setScrolled(window.scrollY > 24);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, [overlayOnHome]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <header
      className={`
				site-header hc-container
				${overlayOnHome ? ` site-header--overlay${scrolled ? " is-scrolled" : ""}` : ""}
			`}
    >
      <Link
        href="/"
        aria-label="Heritage Cinema home"
        className="
					site-brand
				"
      >
        HERITAGE<span> CINEMA</span>
      </Link>
      <nav
        aria-label="Primary navigation"
        className="
					site-nav
				"
      >
        {links.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
      <div
        className="
					site-actions
				"
      >
        <label
          className="
						location-control
					"
        >
          <span>Heritage location</span>
          <select
            aria-label="Select Heritage Cinema location"
            value={selectedLocation?.id ?? ""}
            onChange={(event) => chooseLocation(event.target.value)}
          >
            {!locations.length ? (
              <option value="">Locations unavailable</option>
            ) : null}
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.city} · {location.branchCode}
              </option>
            ))}
          </select>
        </label>
        <Link
          href="/account"
          className="
						account-link
					"
        >
          {userLoading && !user ? (
            <Skeleton
              height={14}
              width={72}
              radius={999}
              className="inline-block align-middle"
            />
          ) : (
            accountName
          )}
        </Link>
        <Link
          href="/movies"
          className="
						hc-button hc-button--primary header-book
					"
        >
          Book tickets
        </Link>
      </div>
      <div
        ref={menuRef}
        className="
					mobile-menu
				"
      >
        <button
          type="button"
          aria-label="Open navigation"
          aria-controls="mobile-navigation"
          aria-expanded={menuOpen}
          className="mobile-menu__trigger"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span
            aria-hidden="true"
            className="
							mobile-menu__icon
						"
          >
            <i />
            <i />
            <i />
          </span>
          <span
            className="
							sr-only
						"
          >
            Menu
          </span>
        </button>
        {menuOpen ? (
          <nav id="mobile-navigation" aria-label="Mobile navigation">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <Link href="/account" onClick={() => setMenuOpen(false)}>
              {user ? accountName : "Account / tickets"}
            </Link>
            <Link href="/movies" onClick={() => setMenuOpen(false)}>
              Book tickets
            </Link>
          </nav>
        ) : null}
      </div>
    </header>
  );
}
