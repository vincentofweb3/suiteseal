import Link from "next/link";
import type { Loaded } from "@/lib/chain";
import { bestSealOf, formatBytes, plural, relativeTime, shortHash, statusOf, type PackageState, type ScanDocument, type ScanEntry } from "@/lib/core";

const TIDY_PATH = 46;

export function pickSpotlight(scan: ScanDocument | null): ScanEntry | null {
  if (!scan) return null;
  const passing = scan.packages.filter((entry) => entry.result === "pass" && (entry.passed ?? 0) >= 8 && (entry.test_files ?? 0) > 0);
  const tidy = passing.filter((entry) => entry.pkg_path.length <= TIDY_PATH);
  const pool = tidy.length ? tidy : passing;
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function SealLine({ entry, state }: { entry: ScanEntry; state: Loaded<PackageState | null> }) {
  const page = `/pkg/${entry.pkg_path}`;
  if (!state.ok) {
    return (
      <li className="spot-step spot-next">
        <span className="spot-icon" aria-hidden="true">
          ○
        </span>
        <div>
          <strong>Seal it on Gno.land</strong>
          <span>{state.missing ? "The registry realm is going live; seals will show here." : "The registry could not be read just now."}</span>
        </div>
      </li>
    );
  }
  const best = bestSealOf(state.data);
  const status = statusOf(state.data?.status);
  if (!best) {
    return (
      <li className="spot-step spot-next">
        <span className="spot-icon" aria-hidden="true">
          ○
        </span>
        <div>
          <strong>Not sealed yet</strong>
          <span>
            <Link href={page}>Be the first verifier →</Link>
          </span>
        </div>
      </li>
    );
  }
  return (
    <li className={`spot-step spot-${status.tone}`}>
      <span className="spot-icon" aria-hidden="true">
        ✓
      </span>
      <div>
        <strong>
          {status.label} on chain as seal #{best.id}
        </strong>
        <span>{plural(best.confirmations.length, "independent confirmation")}</span>
      </div>
    </li>
  );
}

export function Spotlight({ entry, chainId, toolchain, state }: { entry: ScanEntry; chainId: string; toolchain: string; state: Loaded<PackageState | null> }) {
  const page = `/pkg/${entry.pkg_path}`;
  return (
    <article className="spot" aria-label={`Latest scan result for ${entry.pkg_path}`}>
      <div className="spot-head">
        <span className="spot-kicker">
          <span className="live-dot" aria-hidden="true" />
          From the latest scan
        </span>
        <span className="spot-time">{relativeTime(entry.scanned_at)}</span>
      </div>
      <Link className="spot-path" href={page}>
        {entry.pkg_path}
      </Link>
      <ol className="spot-steps">
        <li className="spot-step spot-good">
          <span className="spot-icon" aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>Fetched from {chainId}</strong>
            <span>
              {plural(entry.files ?? 0, "file")} · {plural(entry.test_files ?? 0, "test file")}
              {entry.bytes ? ` · ${formatBytes(entry.bytes)}` : ""}
            </span>
          </div>
        </li>
        <li className="spot-step spot-good">
          <span className="spot-icon" aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>Hashed the chain&apos;s copy</strong>
            <span className="mono" title={entry.source_hash}>
              {entry.source_hash ? shortHash(entry.source_hash) : "–"}
            </span>
          </div>
        </li>
        <li className="spot-step spot-good">
          <span className="spot-icon" aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>{plural(entry.passed ?? 0, "test")} passed</strong>
            <span>
              {toolchain}
              {entry.seconds !== undefined ? ` · ${entry.seconds}s` : ""}
            </span>
          </div>
        </li>
        <SealLine entry={entry} state={state} />
      </ol>
      <div className="spot-foot">
        <span className="badge-preview">
          <img src={`/badge/${entry.pkg_path}?type=scan`} alt="Tests on chain badge" height={20} />
        </span>
        <Link className="link-sm" href={page}>
          Open the package →
        </Link>
      </div>
    </article>
  );
}
