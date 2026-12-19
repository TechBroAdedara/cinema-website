import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader overlay />
      {children}
      <footer className="site-footer">
        <div className="hc-container footer-inner">
          <span>HERITAGE CINEMA</span>
          <p>Make an evening of it.</p>
          <Link href="/cinemas">Browse Heritage locations</Link>
        </div>
      </footer>
    </>
  );
}

import Link from "next/link";
