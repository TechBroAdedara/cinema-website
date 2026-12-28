import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@cinema/ui/styles.css";
import "../styles/globals.css";
import { LocationProvider } from "@/components/location-context";
import { CartProvider } from "@/components/cart-context";
import { QueryProvider } from "@/providers/query-client-provider";

export const metadata: Metadata = {
  title: {
    default: "Heritage Cinema | Stories worth sharing",
    template: "%s | Heritage Cinema",
  },
  description:
    "Find your next favourite film, explore Heritage Cinema locations, and plan a night out at the movies.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <LocationProvider><CartProvider>{children}</CartProvider></LocationProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
