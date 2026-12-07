import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { HealthBar } from "@/components/HealthBar";
import { Notice } from "@/components/Notice";
import { config } from "@/lib/config";
import { formatIso, percent, plural, SCAN_RESULTS, scanResultOf } from "@/lib/core";
import { HealthExplorer, type ExplorerChip } from "@/components/HealthExplorer";
import { TimeAgo } from "@/components/TimeAgo";
import { pageWindow, type ScanSort } from "@/lib/core";
import { countByKind, filterScan, getHistory, getScan, healthHref, parseScanQuery, RESULT_ORDER, type ScanQuery } from "@/lib/scan";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Testnet health",
  description: "The tests of every package deployed on the Gno.land testnet, re-run from the chain.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function SortHeader({ query, sort, label, className }: { query: ScanQuery; sort: ScanSort; label: string; className?: string }) {
  const on = query.sort === sort;
  return (
    <th className={className} aria-sort={on ? (sort === "path" ? "ascending" : "descending") : undefined}>
      <Link className={`sort${on ? " sort-on" : ""}`} href={healthHref(query, { sort: on ? "result" : sort })} scroll={false}>
        {label}
        <span aria-hidden="true">{on ? (sort === "path" ? " ↑" : " ↓") : " ↕"}</span>
      </Link>
    </th>
  );
}

export default async function HealthPage({ searchParams }: Props) {
  await connection();
  const [scan, history] = await Promise.all([getScan(), getHistory()]);
  const query = parseScanQuery(await searchParams);

  if (!scan) {
    return (
      <section className="section">
        <div className="section-head">
          <p className="eyebrow">Testnet health</p>
          <h1>Every package, re-tested from the chain</h1>
        </div>
        <Notice title="No scan has been published yet" tone="warn">
          <p>
            The <code>scan</code> GitHub Action lists every package on {config.network}, re-runs its tests from the chain&apos;s copy and publishes the results here. Until its
            first run finishes there is nothing to show.
          </p>
        </Notice>
      </section>
    );
  }

  const view = filterScan(scan, query);
  const kinds = countByKind(scan);
  const tested = scan.summary.pass + scan.summary.fail;
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const chips: ExplorerChip[] = [
    { value: "all", label: "All", count: scan.summary.total },
    ...RESULT_ORDER.map((result) => ({ value: result, label: SCAN_RESULTS[result].label, count: scan.summary[result] })),
  ];

  return (
    <>
      <section className="section">
        <div className="section-head">
          <p className="eyebrow">Testnet health</p>
          <h1>Every package, re-tested from the chain</h1>
          <p className="muted">
            The scanner downloaded {plural(scan.summary.total, "package")} from {scan.chain_id} ({kinds.p.toLocaleString("en-US")} packages and{" "}
            {kinds.r.toLocaleString("en-US")} realms) and re-ran their tests with {scan.toolchain}. Of those with tests, {percent(scan.summary.pass, tested)} pass. Finished{" "}
            {formatIso(scan.finished_at)}
            {scan.summary.pending ? `; ${plural(scan.summary.pending, "package")} still queued for the next run` : ""}.
          </p>
        </div>
        <article className="card">
          <HealthBar summary={scan.summary} linked />
          {previous ? (
            <p className="muted small">
              Previous run ({formatIso(previous.finished_at)}): {plural(previous.summary.pass, "passing package")}, {plural(previous.summary.fail, "failing package")}.
            </p>
          ) : null}
        </article>
        <p className="muted small">
          A failure means <code>gno test</code> failed on the chain&apos;s copy with {scan.toolchain}. It can come from the package, from a dependency, from a copy of a package
          whose tests expect its original path, or from a toolchain difference with the chain. The detail shows the last lines of the output so anyone can check. Results are evidence for verifiers, not seals.
        </p>
      </section>

      <section className="section tight">
        <HealthExplorer query={query} chips={chips} kindCounts={{ all: scan.summary.total, p: kinds.p, r: kinds.r }}>
        <article className="card">
          <div className="card-head">
            <h3>{plural(view.total, "result")}</h3>
            <span className="muted small">
              page {view.page} of {view.pages} · scanned <TimeAgo iso={scan.finished_at} />
            </span>
          </div>
          {view.entries.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <SortHeader query={query} sort="path" label="Package" />
                    <SortHeader query={query} sort="result" label="Result" />
                    <SortHeader query={query} sort="passed" label="Passed" className="num" />
                    <SortHeader query={query} sort="time" label="Time" className="num col-wide" />
                    <th className="col-wide">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {view.entries.map((entry) => {
                    const meta = scanResultOf(entry.result);
                    return (
                      <tr key={entry.pkg_path}>
                        <td className="pkg-cell">
                          <Link className="mono" href={`/pkg/${entry.pkg_path}`}>
                            {entry.pkg_path}
                          </Link>
                        </td>
                        <td>
                          <Badge tone={meta.tone} label={meta.label} title={meta.blurb} />
                        </td>
                        <td className="num">{entry.passed ?? 0}</td>
                        <td className="num muted col-wide">{entry.seconds !== undefined ? `${entry.seconds}s` : "–"}</td>
                        <td className="detail-cell col-wide">
                          {entry.failed?.length ? <span className="mono small">{entry.failed.slice(0, 3).join(", ")}</span> : null}
                          {!entry.failed?.length && entry.detail ? <span className="muted small">{entry.detail.split("\n").pop()}</span> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">Nothing matches this filter.</p>
          )}
          {view.pages > 1 ? (
            <nav className="pager" aria-label="Pages">
              {view.page > 1 ? <Link href={healthHref(query, { page: view.page - 1 })}>← Previous</Link> : <span className="pager-off">← Previous</span>}
              <span className="pager-pages">
                {pageWindow(view.page, view.pages).map((number, index) =>
                  number === null ? (
                    <span key={`gap-${index}`} className="pager-gap">
                      …
                    </span>
                  ) : (
                    <Link key={number} href={healthHref(query, { page: number })} className={number === view.page ? "pager-on" : undefined} aria-current={number === view.page ? "page" : undefined}>
                      {number}
                    </Link>
                  ),
                )}
              </span>
              {view.page < view.pages ? <Link href={healthHref(query, { page: view.page + 1 })}>Next →</Link> : <span className="pager-off">Next →</span>}
            </nav>
          ) : null}
        </article>
        </HealthExplorer>
        <p className="muted small">
          Raw data: <a href="/api/health?packages=1">/api/health?packages=1</a>
        </p>
      </section>
    </>
  );
}
