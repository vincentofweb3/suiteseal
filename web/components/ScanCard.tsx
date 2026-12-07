import Link from "next/link";
import { formatIso, scanResultOf, type ScanDocument, type ScanEntry } from "@/lib/core";
import { Badge } from "./Badge";

export function ScanCard({ entry, scan, currentHash }: { entry: ScanEntry | null; scan: ScanDocument | null; currentHash: string | null }) {
  if (!scan) {
    return (
      <article className="card">
        <div className="card-head">
          <h3>Automated re-run</h3>
        </div>
        <p className="empty">No scan has been published yet.</p>
      </article>
    );
  }
  if (!entry) {
    return (
      <article className="card">
        <div className="card-head">
          <h3>Automated re-run</h3>
        </div>
        <p className="empty">The latest scan of {scan.chain_id} did not include this package. New packages are picked up by the next scheduled run.</p>
      </article>
    );
  }
  const meta = scanResultOf(entry.result);
  const sameSource = entry.source_hash && currentHash ? entry.source_hash === currentHash : null;
  return (
    <article className="card">
      <div className="card-head">
        <h3>Automated re-run</h3>
        <Badge tone={meta.tone} label={meta.label} title={meta.blurb} />
      </div>
      <p className="muted small">
        {meta.blurb}. Re-run with {scan.toolchain} on {formatIso(entry.scanned_at)} by the SuiteSeal scanner. This is evidence, not a seal: anyone can reproduce it with
        the checker.
      </p>
      <dl className="facts">
        <div>
          <dt>Tests passed</dt>
          <dd>{entry.passed ?? 0}</dd>
        </div>
        <div>
          <dt>Test files</dt>
          <dd>{entry.test_files ?? "–"}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{entry.seconds !== undefined ? `${entry.seconds}s` : "–"}</dd>
        </div>
      </dl>
      {entry.failed?.length ? (
        <p className="callout callout-bad">
          Failing: <span className="mono">{entry.failed.join(", ")}</span>
        </p>
      ) : null}
      {entry.detail ? (
        <details className="scan-detail" open={entry.result === "fail"}>
          <summary>Last lines of the test output</summary>
          <pre>
            <code>{entry.detail}</code>
          </pre>
        </details>
      ) : null}
      {sameSource === false ? <p className="callout callout-warn">The source on chain changed since this run.</p> : null}
      <p className="small">
        <Link href={`/health?q=${encodeURIComponent(entry.pkg_path)}`}>See it in the testnet health report →</Link>
      </p>
    </article>
  );
}
