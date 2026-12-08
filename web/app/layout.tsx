import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ConnectButton } from "@/components/ConnectButton";
import { Footer } from "@/components/Footer";
import { LivePill } from "@/components/LivePill";
import { NavLinks } from "@/components/NavLinks";
import { Providers } from "@/components/Providers";
import { RegistryWatcher } from "@/components/RegistryWatcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { config } from "@/lib/config";
import { gnowebLink } from "@/lib/core";
import { THEME_BOOT } from "@/lib/theme";
import "./globals.css";

const description =
  "Re-run the tests of any package deployed on Gno.land against the exact code on chain, and seal the result where anyone can confirm or dispute it.";

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: { default: "SuiteSeal · Verified test seals for Gno.land packages", template: "%s · SuiteSeal" },
  description,
  applicationName: "SuiteSeal",
  openGraph: { type: "website", siteName: "SuiteSeal", title: "SuiteSeal", description },
  twitter: { card: "summary_large_image", title: "SuiteSeal", description },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f5f1" },
    { media: "(prefers-color-scheme: dark)", color: "#121214" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const realm = gnowebLink(config, config.registry);
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <Providers>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <header className="topbar" id="top">
            <div className="topbar-inner">
              <Link className="brand" href="/" aria-label="SuiteSeal home">
                <BrandMark />
                <span>SuiteSeal</span>
              </Link>
              <NavLinks realm={realm} />
              <div className="topbar-actions">
                <LivePill network={config.network} chainId={config.chainId} rpc={config.rpc} />
                <ThemeToggle />
                <ConnectButton />
              </div>
            </div>
          </header>
          <main id="main">{children}</main>
          <Footer />
          <RegistryWatcher />
        </Providers>
      </body>
    </html>
  );
}
