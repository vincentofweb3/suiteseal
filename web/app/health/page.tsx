import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { HealthBar } from "@/components/HealthBar";
import { Notice } from "@/components/Notice";
import { config } from "@/lib/config";
import { formatIso, percent, plural, SCAN_RESULTS, scanResultOf } from "@/lib/core";
import { countByKind, filterScan, getHistory, getScan, parseScanQuery, RESULT_ORDER, type ScanQuery } from "@/lib/scan";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Testnet health",
  description: "The tests of every package deployed on the Gno.land testnet, re-run from the chain.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function href(query: ScanQuery, change: Partial<ScanQuery>): string {
  const next = { ...query, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.result !== "all") params.set("result", next.result);
  if (next.kind !== "all") params.set("kind", next.kind);
  if (next.q) params.set("q", next.q);
  if (next.page > 1) params.set("page", String(next.page));
  const text = params.toString();
  return text ? `/health?${text}` : "/health";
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
        <div className="filters">
          <div className="chips" aria-label="Filter by result">
            <Link className={`chip${query.result === "all" ? " chip-on" : ""}`} href={href(query, { result: "all" })}>
              All {scan.summary.total.toLocaleString("en-US")}
            </Link>
            {RESULT_ORDER.map((result) => (
              <Link key={result} className={`chip${query.result === result ? " chip-on" : ""}`} href={href(query, { result })}>
                {SCAN_RESULTS[result].label} {scan.summary[result].toLocaleString("en-US")}
              </Link>
            ))}
          </div>
          <div className="chips" aria-label="Filter by kind">
            <Link className={`chip${query.kind === "all" ? " chip-on" : ""}`} href={href(query, { kind: "all" })}>
              Everything
            </Link>
            <Link className={`chip${query.kind === "p" ? " chip-on" : ""}`} href={href(query, { kind: "p" })}>
              Packages
            </Link>
            <Link className={`chip${query.kind === "r" ? " chip-on" : ""}`} href={href(query, { kind: "r" })}>
              Realms
            </Link>
          </div>
          <form className="search search-compact" action="/health" role="search">
            {query.result !== "all" ? <input type="hidden" name="result" value={query.result} /> : null}
            {query.kind !== "all" ? <input type="hidden" name="kind" value={query.kind} /> : null}
            <label className="sr-only" htmlFor="health-q">
              Filter by path
            </label>
            <input id="health-q" name="q" type="search" defaultValue={query.q} placeholder="Filter by path, e.g. avl" autoComplete="off" spellCheck={false} />
            <button className="btn btn-dark" type="submit">
              Filter
            </button>
          </form>
        </div>

        <article className="card">
          <div className="card-head">
            <h3>{plural(view.total, "result")}</h3>
            <span className="muted small">
              page {view.page} of {view.pages}
            </span>
          </div>
          {view.entries.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Package</th>
                    <th>Result</th>
                    <th className="num">Passed</th>
                    <th className="num col-wide">Time</th>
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
              {view.page > 1 ? <Link href={href(query, { page: view.page - 1 })}>← Previous</Link> : <span />}
              {view.page < view.pages ? <Link href={href(query, { page: view.page + 1 })}>Next →</Link> : <span />}
            </nav>
          ) : null}
        </article>
        <p className="muted small">
          Raw data: <a href="/api/health?packages=1">/api/health?packages=1</a>
        </p>
      </section>
    </>
  );
}
