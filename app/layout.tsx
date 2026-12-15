import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";

import { Suspense } from "react";

import { CookieBanner } from "@/components/layout/cookie-banner";
import { NavProgress } from "@/components/motion/nav-progress";
import { BRAND, siteUrl } from "@/lib/brand";

import "./globals.css";

// Self-hosted display serif (no request to Google Fonts).
const fraunces = localFont({
  src: [
    { path: "./fonts/Fraunces-opsz.woff2", style: "normal", weight: "100 900" },
    { path: "./fonts/Fraunces-opsz-italic.woff2", style: "italic", weight: "100 900" },
  ],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${BRAND.name}: exams, colleges and offers for every Class 12 student`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  openGraph: { siteName: BRAND.name, type: "website", locale: "en_IN" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#f7f1e6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${GeistSans.variable} ${GeistMono.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh">
        <Suspense fallback={null}><NavProgress /></Suspense>
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
