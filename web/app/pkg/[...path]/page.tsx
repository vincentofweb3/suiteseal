import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/Actions";
import { Badge } from "@/components/Badge";
import { BadgeEmbed } from "@/components/BadgeEmbed";
import { CodeBlock } from "@/components/CodeBlock";
import { Notice } from "@/components/Notice";
import { ScanCard } from "@/components/ScanCard";
import { SealBlock } from "@/components/SealBlock";
import { SearchBox } from "@/components/SearchBox";
import { VerifyInBrowser } from "@/components/VerifyInBrowser";
import { getPackageState, getSource } from "@/lib/chain";
import { config } from "@/lib/config";
import { checkCommand, formatBytes, gnowebLink, isPkgPath, isRealmPath, pathFromSegments, plural, sourceLink, statusOf } from "@/lib/core";
import { getScan, scanEntryOf } from "@/lib/scan";
import { connection } from "next/server";

type Props = { params: Promise<{ path: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pkgPath = pathFromSegments((await params).path);
  if (!isPkgPath(pkgPath)) return { title: "Not a package path" };
  const image = `/og/${pkgPath}`;
  const description = `Seals, confirmations and the latest on-chain test re-run of ${pkgPath} on ${config.network}.`;
  return {
    title: pkgPath,
    description,
    alternates: { canonical: `/pkg/${pkgPath}` },
    openGraph: { title: `${pkgPath} · SuiteSeal`, description, images: [image] },
    twitter: { title: `${pkgPath} · SuiteSeal`, description, images: [image] },
  };
}

export default async function PackagePage({ params }: Props) {
  await connection();
  const pkgPath = pathFromSegments((await params).path);
  if (!isPkgPath(pkgPath)) {
    return (
      <section className="section">
        <SearchBox compact />
        <Notice title="That is not a package path" tone="warn">
          <p>
            Package paths look like <code>gno.land/p/nt/avl/v0</code> or <code>gno.land/r/gnoland/blog</code>.
          </p>
        </Notice>
      </section>
    );
  }

  const [source, state, scan] = await Promise.all([getSource(pkgPath), getPackageState(pkgPath), getScan()]);
  const scanEntry = scanEntryOf(scan, pkgPath);
  const digest = source.ok ? source.data.hash : null;
  const registry = state.ok ? state.data : null;
  const status = statusOf(registry?.status);
  const seals = (registry?.seals ?? []).slice().reverse();
  const canSeal = source.ok && source.data.testFiles > 0 && !seals.some((seal) => !seal.withdrawn && seal.source_hash === digest);
  const kind = isRealmPath(pkgPath) ? "Realm" : "Package";
  const gnoweb = sourceLink(config, pkgPath);
  const registryPage = gnowebLink(config, config.registry, `pkg/${pkgPath}`);

  return (
    <>
      <section className="pkg-hero">
        <SearchBox compact initial={pkgPath} />
      </section>
      <section className="section tight">
        <div className="pkg-head">
          <div>
            <div className="pkg-eyebrow">
              <p className="eyebrow">{kind}</p>
              <Badge tone={status.tone} label={status.label} title={status.blurb} />
              {scanEntry ? <span className="muted small">last scan: {scanEntry.result === "pass" ? `${scanEntry.passed ?? 0} tests passing` : scanEntry.result.replace("_", " ")}</span> : null}
            </div>
            <h1 className="mono pkg-title">{pkgPath}</h1>
            <div className="row gap small">
              {gnoweb ? (
                <a className="link-sm" href={gnoweb} target="_blank" rel="noopener noreferrer">
                  Source on gnoweb ↗
                </a>
              ) : null}
              {registryPage && state.ok ? (
                <a className="link-sm" href={registryPage} target="_blank" rel="noopener noreferrer">
                  Registry page ↗
                </a>
              ) : null}
              <a className="link-sm" href={`/api/pkg/${pkgPath}`}>
                JSON
              </a>
            </div>
          </div>
        </div>

        <div className="grid pkg">
          {source.ok ? (
            <article className="card">
              <div className="card-head">
                <h3>On chain right now</h3>
                <span className="muted small">
                  {plural(source.data.files.length, "file")} · {plural(source.data.testFiles, "test file")} · {formatBytes(source.data.bytes)}
                </span>
              </div>
              <div className="hash-box">
                <span className="hash-label">Source hash of the chain&apos;s copy</span>
                <code className="hash">{source.data.hash}</code>
                <VerifyInBrowser pkgPath={pkgPath} serverHash={source.data.hash} />
              </div>
              {source.data.testFiles === 0 ? <p className="callout callout-warn">This package has no test files on chain, so it cannot be sealed.</p> : null}
              <ul className="files">
                {source.data.files.map((file) => (
                  <li key={file.name}>
                    <span className="mono">{file.name}</span>
                    {file.test ? <span className="tag">test</span> : null}
                    <span className="muted small file-size">{formatBytes(file.bytes)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ) : (
            <Notice title={source.missing ? `Not deployed on ${config.network}` : "Could not download the package"} tone={source.missing ? "warn" : "bad"}>
              <p>{source.missing ? `${pkgPath} does not exist on ${config.network}.` : source.error}</p>
            </Notice>
          )}

          <article className="card">
            <div className="card-head">
              <h3>Registry</h3>
              <span className="muted small">{status.blurb}</span>
            </div>
            {state.ok ? (
              <>
                {registry?.request ? (
                  <p className="callout callout-info">
                    Requested by {plural(registry.request.count, "person", "people")}
                    {registry.request.note ? `: “${registry.request.note}”` : "."}
                  </p>
                ) : null}
                {seals.length ? seals.map((seal) => <SealBlock key={seal.id} seal={seal} digest={digest} />) : <p className="empty">Nobody has sealed this package yet.</p>}
                <div className="row gap actions">
                  {registry?.status !== "confirmed" && source.ok ? <ActionButton label="Request verification" action={{ kind: "request", pkgPath }} /> : null}
                  {canSeal && digest && source.ok ? (
                    <ActionButton
                      variant="seal"
                      label="Seal this source"
                      action={{
                        kind: "seal",
                        pkgPath,
                        digest,
                        fileCount: source.data.files.length,
                        scanTests: scanEntry && scanEntry.result === "pass" && scanEntry.source_hash === digest ? (scanEntry.passed ?? null) : null,
                      }}
                    />
                  ) : null}
                </div>
              </>
            ) : state.missing ? (
              <p className="callout callout-warn">
                The registry realm <code>{config.registry}</code> is not deployed on {config.network} yet, so no seals can be shown.
              </p>
            ) : (
              <p className="callout callout-bad">Could not read the registry: {state.error}</p>
            )}
          </article>
        </div>

        <div className="grid pkg">
          <ScanCard entry={scanEntry} scan={scan} currentHash={digest} />
          <BadgeEmbed pkgPath={pkgPath} />
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <h3>Verify it yourself</h3>
          <p className="muted">
            Hashing needs nothing but a browser. Running the tests needs gno: the checker re-runs them against the chain&apos;s copy and prints a link that fills in your
            seal, confirmation or dispute. <Link href="/developers">More tools →</Link>
          </p>
        </div>
        <CodeBlock title="terminal" code={`git clone ${config.repo} suiteseal && cd suiteseal\n./scripts/install-gno.sh\n${checkCommand(pkgPath)}`} />
      </section>
    </>
  );
}
