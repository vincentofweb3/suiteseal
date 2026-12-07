"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: Array<{ href: string; label: string; match: (path: string) => boolean }> = [
  { href: "/", label: "Explore", match: (path) => path === "/" || path.startsWith("/pkg/") || path.startsWith("/seal/") },
  { href: "/health", label: "Testnet health", match: (path) => path.startsWith("/health") },
  { href: "/developers", label: "Developers", match: (path) => path.startsWith("/developers") },
];

export function NavLinks({ realm }: { realm: string | null }) {
  const pathname = usePathname() ?? "/";
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map((link) => {
        const active = link.match(pathname);
        return (
          <Link key={link.href} href={link.href} className={active ? "nav-on" : undefined} aria-current={active ? "page" : undefined}>
            {link.label}
          </Link>
        );
      })}
      {realm ? (
        <a href={realm} target="_blank" rel="noopener noreferrer">
          Realm ↗
        </a>
      ) : null}
    </nav>
  );
}
