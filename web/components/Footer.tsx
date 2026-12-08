import Link from "next/link";
import { Suspense } from "react";
import { getSummary } from "@/lib/chain";
import { config } from "@/lib/config";
import { gnowebLink, plural, sourceLink } from "@/lib/core";
import { getScan } from "@/lib/scan";
import { BrandMark } from "./BrandMark";
import { ThemeSwitch } from "./ThemeToggle";
import { TimeAgo } from "./TimeAgo";

type FooterLink = { label: string; href: string | null; external?: boolean };

function columns(): Array<{ title: string; links: FooterLink[] }> {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  return [
    {
      title: "Explore",
      links: [
        { label: "Inspect a package", href: "/#top" },
        { label: "Testnet health", href: "/health" },
        { label: "Failing on chain", href: "/health?result=fail" },
        { label: "Recent seals", href: "/#registry" },
      ],
    },
    {
      title: "Build",
      links: [
        { label: "API playground", href: "/developers#api" },
        { label: "Badge builder", href: "/developers#badges" },
        { label: "Gate a realm", href: "/developers#realm" },
        { label: "Command line", href: "/developers#cli" },
      ],
    },
    {
      title: "On chain",
      links: [
        { label: "Registry realm", href: gnowebLink(config, config.registry), external: true },
        { label: "Realm source", href: sourceLink(config, config.registry), external: true },
        { label: "Verifier leaderboard", href: gnowebLink(config, config.registry, "verifiers"), external: true },
        { label: "Open requests", href: gnowebLink(config, config.registry, "requests"), external: true },
      ],
    },
    {
      title: "Project",
      links: [
        { label: "Source code", href: config.repo, external: true },
        { label: "Tester guide", href: `${config.repo}/blob/main/docs/TESTER-GUIDE.md`, external: true },
        { label: "Report an issue", href: `${config.repo}/issues`, external: true },
        { label: "Deployment record", href: `${config.repo}/blob/${commit || "main"}/attestations/deployment.json`, external: true },
        { label: "Raw scan data", href: `${config.repo}/releases/tag/scan-latest`, external: true },
      ],
    },
  ];
}

async function FooterLive() {
  const [summary, scan] = await Promise.all([getSummary(), getScan()]);
  return (
    <ul className="footer-live">
      <li className={summary.ok ? "live-on" : "live-off"}>
        <span className="dot" aria-hidden="true" />
        {summary.ok ? (
          <span>
            Registry live · {plural(summary.data.seals, "seal")} · {plural(summary.data.confirmations, "confirmation")}
          </span>
        ) : (
          <span>{summary.missing ? "Registry not deployed on this network" : "Registry not reachable right now"}</span>
        )}
      </li>
      <li className={scan ? "live-on" : "live-off"}>
        <span className="dot" aria-hidden="true" />
        {scan ? (
          <span>
            {plural(scan.summary.total, "package")} re-tested · scan <TimeAgo iso={scan.finished_at} />
          </span>
        ) : (
          <span>No testnet scan published yet</span>
        )}
      </li>
    </ul>
  );
}

function FooterLiveFallback() {
  return (
    <ul className="footer-live" aria-hidden="true">
      <li className="skeleton-line" />
      <li className="skeleton-line" />
    </ul>
  );
}

export function Footer() {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-top">
          <div className="footer-brand">
            <Link className="brand" href="/" aria-label="SuiteSeal home">
              <BrandMark />
              <span>SuiteSeal</span>
            </Link>
            <p>Know the code you import actually passes its tests. Re-run any package from the chain, seal the result, and let anyone confirm it.</p>
            <Suspense fallback={<FooterLiveFallback />}>
              <FooterLive />
            </Suspense>
          </div>
          <nav className="footer-cols" aria-label="Footer">
            {columns().map((column) => (
              <div key={column.title}>
                <h4>{column.title}</h4>
                <ul>
                  {column.links.map((link) =>
                    link.href ? (
                      <li key={link.label}>
                        {link.external ? (
                          <a href={link.href} target="_blank" rel="noopener noreferrer">
                            {link.label}&nbsp;<span aria-hidden="true">↗</span>
                          </a>
                        ) : (
                          <Link href={link.href}>{link.label}</Link>
                        )}
                      </li>
                    ) : null,
                  )}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="footer-bottom">
          <span>© 2026 SuiteSeal · An independent community project, not run or endorsed by Gno.land.</span>
          <span className="footer-meta">
            <ThemeSwitch />
            <span className="mono">{config.chainId}</span>
            {commit ? (
              <a className="mono" href={`${config.repo}/commit/${commit}`} target="_blank" rel="noopener noreferrer" title="The commit this site was built from">
                build {commit.slice(0, 7)}
              </a>
            ) : null}
            <a href="#top">Back to top ↑</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
