import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ConnectButton } from "@/components/ConnectButton";
import { Providers } from "@/components/Providers";
import { config } from "@/lib/config";
import { gnowebLink } from "@/lib/core";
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
    <html lang="en">
      <body>
        <Providers>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <header className="topbar">
            <div className="topbar-inner">
              <Link className="brand" href="/" aria-label="SuiteSeal home">
                <BrandMark />
                <span>SuiteSeal</span>
              </Link>
              <nav className="nav" aria-label="Main">
                <Link href="/">Explore</Link>
                <Link href="/health">Testnet health</Link>
                <Link href="/developers">Developers</Link>
                {realm ? (
                  <a href={realm} target="_blank" rel="noopener noreferrer">
                    Realm ↗
                  </a>
                ) : null}
              </nav>
              <div className="topbar-actions">
                <span className="net-pill" title={`${config.chainId} · ${config.rpc}`}>
                  <span className="dot" />
                  <span>{config.network}</span>
                </span>
                <ConnectButton />
              </div>
            </div>
          </header>
          <main id="main">{children}</main>
          <footer className="footer">
            <div className="footer-inner">
              <span>SuiteSeal is an independent community project and is not run or endorsed by Gno.land.</span>
              <span className="footer-links">
                {realm ? (
                  <a href={realm} target="_blank" rel="noopener noreferrer">
                    Registry realm
                  </a>
                ) : null}
                <a href={config.repo} target="_blank" rel="noopener noreferrer">
                  Source code
                </a>
                <Link href="/developers">API</Link>
                <span className="mono">{config.chainId}</span>
              </span>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
