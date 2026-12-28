import type { ReactNode } from "react";
import { Skeleton } from "@cinema/ui";

function SkeletonRegion({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={className}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

function Lines({
  lines = 3,
  lastWidth = "65%",
}: {
  lines?: number;
  lastWidth?: string;
}) {
  return (
    <div className="hc-skeleton-stack">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          width={index === lines - 1 ? lastWidth : "100%"}
          height={15}
        />
      ))}
    </div>
  );
}

function MovieCardInner() {
  return (
    <article className="movie-card">
      <div className="movie-card__poster">
        <Skeleton className="absolute inset-0" radius={4} />
      </div>
      <div className="movie-card__details">
        <div className="grid flex-1 gap-2">
          <Skeleton height={16} width="80%" />
          <Skeleton height={12} width="45%" />
        </div>
        <Skeleton height={34} width={34} radius={17} />
      </div>
      <div className="mt-2">
        <Skeleton height={12} width="60%" />
      </div>
    </article>
  );
}

function MovieGridInner({
  count,
  home = false,
}: {
  count: number;
  home?: boolean;
}) {
  return (
    <div
      className={
        home
          ? "grid grid-cols-4 max-[760px]:grid-cols-2 max-[480px]:gap-[0.8rem] gap-5"
          : "movie-grid"
      }
    >
      {Array.from({ length: count }, (_, index) => (
        <MovieCardInner key={index} />
      ))}
    </div>
  );
}

export function MovieGridSkeleton({
  count = 8,
  home = false,
}: {
  count?: number;
  home?: boolean;
}) {
  return (
    <SkeletonRegion label="Loading films">
      <MovieGridInner count={count} home={home} />
    </SkeletonRegion>
  );
}

export function MovieCatalogueSkeleton() {
  return (
    <SkeletonRegion label="Loading movies">
      <div className="catalogue-tools">
        <Skeleton
          className="h-11 flex-1"
          style={{ minWidth: 180 }}
          radius={999}
        />
        <Skeleton className="h-11 w-36" radius={999} />
        <Skeleton className="h-11 w-36" radius={999} />
      </div>
      <div className="results-count">
        <Skeleton height={14} width={72} />
      </div>
      <MovieGridInner count={8} />
    </SkeletonRegion>
  );
}

export function HeroBannerSkeleton() {
  return (
    <section
      className="relative isolate flex h-[85vh] min-h-[550px] w-full items-end overflow-hidden bg-neutral-950"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading featured films</span>
      <Skeleton className="absolute inset-0 -z-10" radius={0} />
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/40 to-transparent"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-transparent to-black/10"
        aria-hidden="true"
      />
      <div
        className="mx-auto w-full max-w-[1400px] px-6 pb-24 md:px-16 lg:px-24"
        aria-hidden="true"
      >
        <div className="max-w-2xl">
          <Skeleton className="mb-5" height={16} width={140} />
          <Skeleton
            className="mb-5 h-[52px] w-[85%] md:h-[76px] md:w-[80%]"
            radius={0}
          />
          <div className="hc-skeleton-stack mb-8 max-w-xl">
            <Skeleton height={22} />
            <Skeleton height={22} width="80%" />
          </div>
          <div className="flex items-center gap-4">
            <Skeleton height={44} width={156} radius={6} />
            <Skeleton height={44} width={160} radius={6} />
          </div>
        </div>
        <div className="mt-12 flex items-center gap-2">
          <Skeleton height={4} width={48} radius={999} />
          <Skeleton height={4} width={20} radius={999} />
          <Skeleton height={4} width={20} radius={999} />
        </div>
      </div>
    </section>
  );
}

export function OfferStripSkeleton() {
  return (
    <SkeletonRegion label="Loading offers" className="offer-strip">
      <div className="hc-container offer-strip__inner">
        <div className="hc-skeleton-stack">
          <Skeleton height={11} width={160} />
          <Skeleton height={30} width="75%" />
          <Skeleton height={14} width="60%" />
        </div>
        <Skeleton height={44} width={140} radius={999} />
        <Skeleton className="offer-count" height={34} width={64} />
      </div>
    </SkeletonRegion>
  );
}

function ShowtimeOptionInner() {
  return (
    <div className="showtime-option">
      <Skeleton height={18} width="50%" />
      <Skeleton height={14} width="75%" />
      <Skeleton height={13} width="65%" />
      <Skeleton className="mt-2" height={40} />
    </div>
  );
}

function ShowtimeGridInner({ count }: { count: number }) {
  return (
    <div className="showtime-grid">
      {Array.from({ length: count }, (_, index) => (
        <ShowtimeOptionInner key={index} />
      ))}
    </div>
  );
}

function DayBarInner() {
  return (
    <div className="showtime-day-bar">
      <Skeleton height={18} width={110} />
      <Skeleton height={12} width={68} />
    </div>
  );
}

export function ShowtimeListSkeleton({
  grouped = false,
  days = 2,
  count = 6,
}: {
  grouped?: boolean;
  days?: number;
  count?: number;
}) {
  return (
    <SkeletonRegion label="Loading showtimes">
      {grouped ? (
        <div className="showtime-day-groups">
          {Array.from({ length: days }, (_, index) => (
            <section key={index} className="showtime-day-group">
              <DayBarInner />
              <ShowtimeGridInner count={count} />
            </section>
          ))}
        </div>
      ) : (
        <ShowtimeGridInner count={count} />
      )}
    </SkeletonRegion>
  );
}

export function MovieDetailSkeleton() {
  return (
    <SkeletonRegion label="Loading movie details">
      <section className="movie-hero">
        <div className="hc-container movie-hero__content">
          <Skeleton height={14} width={90} />
          <div className="mt-10">
            <Skeleton height={12} width={110} />
          </div>
          <div className="mt-5">
            <Skeleton height={58} width="min(480px, 80%)" />
          </div>
          <div className="movie-meta">
            <Skeleton height={24} width={80} radius={999} />
            <Skeleton height={24} width={64} radius={999} />
            <Skeleton height={24} width={100} radius={999} />
          </div>
          <div className="movie-genres">
            <Skeleton height={22} width={90} radius={999} />
            <Skeleton height={22} width={110} radius={999} />
          </div>
        </div>
        <Skeleton
          className="movie-hero__poster"
          style={{ aspectRatio: "2 / 3" }}
          radius={8}
        />
      </section>
      <section className="hc-container movie-detail-layout">
        <div className="movie-story">
          <Skeleton height={12} width={80} />
          <div className="my-4">
            <Skeleton height={32} width={190} />
          </div>
          <Lines lines={5} lastWidth="50%" />
          <div className="mt-6">
            <Lines lines={2} lastWidth="60%" />
          </div>
        </div>
        <div className="screening-panel">
          <Skeleton height={12} width={100} />
          <div className="my-4">
            <Skeleton height={32} width={210} />
          </div>
          <div className="showtime-day-groups">
            <section className="showtime-day-group">
              <DayBarInner />
              <ShowtimeGridInner count={6} />
            </section>
          </div>
        </div>
      </section>
    </SkeletonRegion>
  );
}

function LocationCardInner() {
  return (
    <article className="location-card">
      <Skeleton height={11} width={70} />
      <div className="my-4">
        <Skeleton height={28} width="75%" />
      </div>
      <Lines lines={2} lastWidth="55%" />
      <div className="location-card__actions">
        <Skeleton height={40} width={120} radius={6} />
        <Skeleton height={16} width={90} />
      </div>
    </article>
  );
}

export function LocationGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading locations">
      <div className="location-grid">
        {Array.from({ length: count }, (_, index) => (
          <LocationCardInner key={index} />
        ))}
      </div>
    </SkeletonRegion>
  );
}

export function CinemaDetailSkeleton() {
  return (
    <SkeletonRegion label="Loading cinema details">
      <section className="location-hero">
        <div className="hc-container">
          <Skeleton height={14} width={130} />
          <div className="mt-10">
            <Skeleton height={12} width={120} />
          </div>
          <div className="mt-4">
            <Skeleton height={56} width="min(460px, 85%)" />
          </div>
          <div className="mt-5 max-w-xl">
            <Lines lines={2} lastWidth="70%" />
          </div>
          <div className="location-meta">
            <Skeleton height={16} width={200} />
            <Skeleton height={16} width={120} />
            <Skeleton height={16} width={110} />
          </div>
        </div>
      </section>
      <section className="hc-container section-block">
        <div className="section-heading">
          <Skeleton height={32} width={240} />
          <Skeleton height={14} width={150} />
        </div>
        <div className="mt-6">
          <ShowtimeGridInner count={9} />
        </div>
      </section>
    </SkeletonRegion>
  );
}

function OfferCardInner() {
  return (
    <article className="offer-card">
      <Skeleton height={12} width={90} />
      <div className="my-4">
        <Skeleton height={28} width="65%" />
      </div>
      <Lines lines={2} lastWidth="70%" />
      <div className="mt-5">
        <Skeleton height={12} width="50%" />
      </div>
    </article>
  );
}

export function OfferGridSkeleton({ count = 2 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading offers">
      <div className="offer-grid">
        {Array.from({ length: count }, (_, index) => (
          <OfferCardInner key={index} />
        ))}
      </div>
    </SkeletonRegion>
  );
}

export function CmsPageSkeleton() {
  return (
    <SkeletonRegion
      label="Loading page"
      className="hc-container page-content cms-page"
    >
      <div className="page-intro">
        <Skeleton height={12} width={110} />
        <div className="mt-4">
          <Skeleton height={54} width="min(420px, 85%)" />
        </div>
      </div>
      <div className="cms-copy hc-skeleton-stack mt-8">
        <Skeleton height={18} />
        <Skeleton height={18} />
        <Skeleton height={18} width="92%" />
        <Skeleton height={18} width="98%" />
        <Skeleton height={18} width="88%" />
        <Skeleton height={18} width="60%" />
      </div>
    </SkeletonRegion>
  );
}

export function CheckoutSkeleton() {
  return (
    <SkeletonRegion label="Loading screening">
      <div className="checkout-layout checkout-layout--booking">
        <section className="checkout-summary">
          <Skeleton height={11} width={110} />
          <div className="my-4">
            <Skeleton height={26} width="80%" />
          </div>
          <div className="hc-skeleton-stack mt-3">
            <Skeleton height={14} width="70%" />
            <Skeleton height={14} width="55%" />
            <Skeleton height={14} width="85%" />
          </div>
        </section>
        <section className="checkout-choice booking-details">
          <Skeleton height={11} width={120} />
          <div className="my-4">
            <Skeleton height={28} width={230} />
          </div>
          <div className="guest-form grid gap-4">
            <div className="hc-skeleton-stack">
              <Skeleton height={12} width={110} />
              <Skeleton height={44} />
            </div>
            <Skeleton height={14} width={180} />
            <div className="booking-name-fields grid gap-4 sm:grid-cols-2">
              <Skeleton height={68} />
              <Skeleton height={68} />
            </div>
            <div className="hc-skeleton-stack">
              <Skeleton height={12} width={100} />
              <Skeleton height={44} />
            </div>
            <Skeleton className="mt-2" height={44} width={180} />
          </div>
        </section>
      </div>
    </SkeletonRegion>
  );
}

export function AccountSkeleton() {
  return (
    <SkeletonRegion label="Checking your account">
      <section className="account-panel">
        <Skeleton height={30} width={220} />
        <div className="mt-3">
          <Skeleton height={14} width={200} />
        </div>
        <div className="account-panel__actions">
          <Skeleton height={42} width={150} radius={6} />
          <Skeleton height={42} width={150} radius={6} />
          <Skeleton height={42} width={110} radius={6} />
        </div>
        <div className="ticket-empty">
          <Skeleton height={18} width={190} />
          <div className="mt-3 max-w-xl">
            <Lines lines={2} lastWidth="70%" />
          </div>
        </div>
      </section>
    </SkeletonRegion>
  );
}

function TicketCardInner() {
  return (
    <article className="account-panel ticket-card">
      <div className="ticket-card__details">
        <Skeleton height={12} width={160} />
        <Skeleton height={36} width="65%" />
        <div className="hc-skeleton-stack">
          <Skeleton height={14} width="55%" />
          <Skeleton height={14} width="75%" />
          <Skeleton height={14} width="70%" />
        </div>
        <div className="ticket-card__actions">
          <Skeleton height={42} width={180} radius={6} />
        </div>
      </div>
      <div className="ticket-card__stub">
        <Skeleton height={150} width={150} radius={8} />
        <Skeleton height={12} width={110} />
      </div>
    </article>
  );
}

export function TicketCardsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading tickets" className="hc-skeleton-stack mt-4">
      {Array.from({ length: count }, (_, index) => (
        <TicketCardInner key={index} />
      ))}
    </SkeletonRegion>
  );
}

export function TicketsPageSkeleton() {
  return (
    <SkeletonRegion label="Loading tickets">
      <div className="page-intro">
        <Skeleton height={12} width={130} />
        <div className="mt-4">
          <Skeleton height={54} width={260} />
        </div>
      </div>
      <section className="account-panel">
        <div className="flex flex-wrap gap-3">
          <Skeleton height={44} width={200} radius={6} />
          <Skeleton height={44} width={80} radius={6} />
        </div>
        <div className="guest-form flex flex-wrap items-end gap-3">
          <Skeleton className="flex-1" style={{ minWidth: 200 }} height={68} />
          <Skeleton height={44} width={140} radius={6} />
        </div>
      </section>
      <div className="mt-4 hc-skeleton-stack">
        <TicketCardInner />
        <TicketCardInner />
      </div>
    </SkeletonRegion>
  );
}

function TableInner({ rows, columns }: { rows: number; columns: number }) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            {Array.from({ length: columns }, (_, index) => (
              <th key={index}>
                <Skeleton height={12} width="70%" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, rowIndex) => (
            <tr key={rowIndex}>
              {Array.from({ length: columns }, (_, colIndex) => (
                <td key={colIndex}>
                  <Skeleton
                    height={14}
                    width={colIndex === 0 ? "85%" : "60%"}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MetricsInner({ count = 6 }: { count?: number }) {
  return (
    <div className="admin-metrics">
      {Array.from({ length: count }, (_, index) => (
        <article key={index} className="admin-metric">
          <Skeleton height={12} width="65%" />
          <Skeleton className="mt-2" height={26} width="50%" />
        </article>
      ))}
    </div>
  );
}

export function AdminTableSkeleton({
  rows = 8,
  columns = 5,
  label = "Loading records",
}: {
  rows?: number;
  columns?: number;
  label?: string;
}) {
  return (
    <SkeletonRegion label={label}>
      <TableInner rows={rows} columns={columns} />
    </SkeletonRegion>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <SkeletonRegion label="Loading dashboard data">
      <div className="admin-page">
        <MetricsInner count={6} />
        <div className="admin-grid">
          <div className="account-panel">
            <Skeleton className="mb-4" height={24} width={180} />
            <TableInner rows={5} columns={4} />
          </div>
          <div className="account-panel">
            <Skeleton className="mb-4" height={24} width={180} />
            <TableInner rows={5} columns={4} />
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}

export function AdminCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading settings">
      <div className="admin-settings">
        {Array.from({ length: count }, (_, index) => (
          <article key={index} className="account-panel">
            <Skeleton height={24} width="70%" />
            <div className="my-3">
              <Skeleton height={22} width={90} radius={999} />
            </div>
            <Skeleton className="mb-4" height={13} width="55%" />
            <Skeleton className="mb-4" height={44} />
            <Skeleton height={42} width={130} radius={6} />
          </article>
        ))}
      </div>
    </SkeletonRegion>
  );
}

export function AdminDetailSkeleton() {
  return (
    <SkeletonRegion label="Loading details">
      <div className="hc-skeleton-stack">
        <Skeleton height={15} width="90%" />
        <Skeleton height={15} width="80%" />
        <Skeleton height={15} width="85%" />
        <Skeleton height={15} width="70%" />
        <Skeleton className="mt-4" height={20} width={120} />
        <TableInner rows={3} columns={3} />
      </div>
    </SkeletonRegion>
  );
}

export function AdminPageSkeleton() {
  return (
    <SkeletonRegion label="Loading administration">
      <div className="admin-page">
        <div className="flex items-center justify-between gap-4">
          <Skeleton height={34} width={260} />
          <Skeleton height={42} width={110} radius={6} />
        </div>
        <div className="admin-filters">
          <Skeleton height={66} width={220} />
          <Skeleton height={66} width={180} />
          <Skeleton height={44} width={110} radius={6} />
        </div>
        <TableInner rows={8} columns={6} />
      </div>
    </SkeletonRegion>
  );
}
