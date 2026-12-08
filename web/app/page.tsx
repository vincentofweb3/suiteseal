import Link from "next/link";
import { connection } from "next/server";
import { BadgeEmbed } from "@/components/BadgeEmbed";
import { CodeBlock } from "@/components/CodeBlock";
import { HealthBar } from "@/components/HealthBar";
import { Notice } from "@/components/Notice";
import { CountUp } from "@/components/CountUp";
import { SealTable } from "@/components/SealTable";
import { SearchBox } from "@/components/SearchBox";
import { CheckReplay, type ReplayRun } from "@/components/CheckReplay";
import { pickSpotlights, reelItem, registryView } from "@/components/Spotlight";
import { SpotlightReel } from "@/components/SpotlightReel";
import { getPackageState, getRequests, getSummary } from "@/lib/chain";
import { config } from "@/lib/config";
import { plural, relativeTime, shortAddress, type ScanDocument, type ScanEntry } from "@/lib/core";
import { getScan, scanEntryOf } from "@/lib/scan";

const LIST_SIZE = 6;
const REEL_SIZE = 4;
const FALLBACK_EXAMPLE = "gno.land/p/nt/avl/v0";

function Stat({ value, label, caption, decimals = 0, suffix = "" }: { value: number | null; label: string; caption: string; decimals?: number; suffix?: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value === null ? "–" : <CountUp value={value} decimals={decimals} suffix={suffix} />}</span>
      <span className="stat-label">{label}</span>
      <span className="stat-caption">{caption}</span>
    </div>
  );
}

function mostTested(scan: ScanDocument): ScanEntry[] {
  return scan.packages
    .filter((entry) => entry.result === "pass")
    .sort((a, b) => (b.passed ?? 0) - (a.passed ?? 0) || a.pkg_path.localeCompare(b.pkg_path))
    .slice(0, LIST_SIZE);
}

function failingOnChain(scan: ScanDocument): ScanEntry[] {
  return scan.packages
    .filter((entry) => entry.result === "fail")
    .sort((a, b) => (b.failed?.length ?? 0) - (a.failed?.length ?? 0) || a.pkg_path.localeCompare(b.pkg_path))
    .slice(0, LIST_SIZE);
}

function failureMeta(entry: ScanEntry): string {
  const failed = entry.failed ?? [];
  if (!failed.length) return "tests failed";
  return failed.length > 1 ? `${failed[0]} and ${failed.length - 1} more failed` : `${failed[0]} failed`;
}

function PackageList({ entries, kind }: { entries: ScanEntry[]; kind: "pass" | "fail" }) {
  if (!entries.length) return <p className="empty">{kind === "pass" ? "No passing package in this scan." : "Nothing fails in this scan."}</p>;
  return (
    <ul className="list scan-list">
      {entries.map((entry) => (
        <li key={entry.pkg_path}>
          <Link className="mono" href={`/pkg/${entry.pkg_path}`}>
            {entry.pkg_path}
          </Link>
          <span className="list-meta">{kind === "pass" ? `${plural(entry.passed ?? 0, "test")} passing · ${entry.seconds ?? "–"}s` : failureMeta(entry)}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function HomePage() {
  await connection();
  const [summary, requests, scan] = await Promise.all([getSummary(), getRequests(), getScan()]);
  const picks = pickSpotlights(scan, REEL_SIZE);
  const replayEntry = scanEntryOf(scan, FALLBACK_EXAMPLE);
  const [pickStates, replayState] = await Promise.all([
    Promise.all(picks.map((entry) => getPackageState(entry.pkg_path))),
    replayEntry ? getPackageState(FALLBACK_EXAMPLE) : Promise.resolve(null),
  ]);
  const reel = picks.map((entry, position) => reelItem(entry, pickStates[position]));
  const spotlight = picks[0] ?? null;
  const replay: ReplayRun | null =
    scan && replayEntry && replayState && replayEntry.result === "pass"
      ? {
          pkgPath: replayEntry.pkg_path,
          chainId: scan.chain_id,
          rpcHost: new URL(config.rpc).host.replace(/:443$/, ""),
          files: replayEntry.files ?? 0,
          testFiles: replayEntry.test_files ?? 0,
          bytes: replayEntry.bytes ?? 0,
          sourceHash: replayEntry.source_hash ?? "",
          toolchain: scan.toolchain,
          passed: replayEntry.passed ?? 0,
          seconds: replayEntry.seconds ?? null,
          registry: registryView(replayState),
        }
      : null;
  const registry = summary.ok ? summary.data : null;
  const openRequests = requests.ok ? requests.data : [];
  const example = spotlight?.pkg_path ?? FALLBACK_EXAMPLE;
  const tested = scan ? scan.summary.pass + scan.summary.fail : 0;
  const gate = [
    `import suiteseal "${config.registry}"`,
    "",
    "func init() {",
    `\tif !suiteseal.IsConfirmed("${FALLBACK_EXAMPLE}", 1) {`,
    '\t\tpanic("avl is not independently verified")',
    "\t}",
    "}",
  ].join("\n");
  const pending = "first scan pending";

  return (
    <>
      <section className="hero hero-split">
        <div className="hero-copy">
          <p className="eyebrow">Verified test seals for Gno.land packages</p>
          <h1>
            Know the code you import <em>actually passes its tests.</em>
          </h1>
          <p className="lede">
            SuiteSeal downloads a deployed package straight from the chain, re-runs its tests against those exact bytes, and records the result on Gno.land, where anyone
            can confirm or dispute it.
          </p>
          <SearchBox />
          <div className="chips" aria-label="Examples">
            <span className="chips-label">Try</span>
            {config.examples.map((path) => (
              <Link key={path} className="chip" href={`/pkg/${path}`}>
                {path.replace(/^gno\.land\//, "")}
              </Link>
            ))}
          </div>
        </div>
        {reel.length && scan ? (
          <SpotlightReel items={reel} chainId={scan.chain_id} toolchain={scan.toolchain} />
        ) : (
          <article className="spot spot-empty">
            <div className="spot-head">
              <span className="spot-kicker">Waiting for the first scan</span>
            </div>
            <p className="muted">Once the scheduled scan publishes its results, a package re-tested from {config.network} appears here, step by step.</p>
          </article>
        )}
      </section>

      <section className="stats" aria-label="Totals">
        <Stat
          value={scan ? scan.summary.total : null}
          label="Packages re-tested"
          caption={scan ? `from ${scan.chain_id}, ${relativeTime(scan.finished_at)}` : pending}
        />
        <Stat
          value={scan ? scan.summary.tests_passed : null}
          label="Tests passing"
          caption={scan ? `in ${plural(scan.summary.pass, "package")}` : pending}
        />
        <Stat
          value={scan && tested ? Math.round((scan.summary.pass / tested) * 1000) / 10 : null}
          decimals={1}
          suffix="%"
          label="Pass rate"
          caption={scan ? `of ${plural(tested, "package")} with tests` : pending}
        />
        <Stat
          value={registry ? registry.seals : null}
          label="Seals on chain"
          caption={registry ? plural(registry.confirmations, "confirmation") : summary.ok || summary.missing ? "registry going live" : "registry unreachable"}
        />
      </section>

      <section className="section" id="health">
        <div className="section-head row-head">
          <div>
            <p className="eyebrow">Testnet health</p>
            <h2>The whole testnet, re-tested every day</h2>
            <p className="muted">
              A scheduled scanner lists every package on {config.network}, downloads it from the chain and runs its tests. Stable results carry over, so each run only
              tests what is new.
            </p>
          </div>
          <Link className="btn btn-ghost" href="/health">
            Every package →
          </Link>
        </div>
        {scan ? (
          <>
            <article className="card">
              <div className="card-head">
                <h3>
                  {plural(scan.summary.total, "package")} on {scan.chain_id}
                </h3>
                <span className="muted small">
                  {scan.toolchain} · finished {relativeTime(scan.finished_at)}
                </span>
              </div>
              <HealthBar summary={scan.summary} linked />
            </article>
            <div className="grid halves">
              <article className="card">
                <div className="card-head">
                  <h3>Most tested</h3>
                  <Link className="link-sm" href="/health?result=pass">
                    All passing →
                  </Link>
                </div>
                <PackageList entries={mostTested(scan)} kind="pass" />
              </article>
              <article className="card">
                <div className="card-head">
                  <h3>Failing on chain</h3>
                  <Link className="link-sm" href="/health?result=fail">
                    All {scan.summary.fail.toLocaleString("en-US")} →
                  </Link>
                </div>
                <PackageList entries={failingOnChain(scan)} kind="fail" />
                <p className="muted small fine">
                  A failure is evidence, not a verdict. It can come from the package, a dependency, a copied package whose tests expect its original path, or the
                  toolchain. Each package page shows the output.
                </p>
              </article>
            </div>
          </>
        ) : (
          <article className="card">
            <p className="empty">
              No scan has been published yet. The scheduled GitHub Action re-runs the tests of every package on {config.network} and publishes them here.
            </p>
          </article>
        )}
      </section>

      <section className="section" id="registry">
        <div className="section-head">
          <p className="eyebrow">The registry</p>
          <h2>Seals anyone can check, on Gno.land</h2>
          <p className="muted">
            A seal records who re-ran a package, with which toolchain, and which source hash passed. It lives in the realm <code>{config.registry}</code>, and every
            other address can confirm or dispute it.
          </p>
        </div>
        {summary.ok ? (
          <div className="grid explore">
            <article className="card">
              <div className="card-head">
                <h3>Recently sealed</h3>
                <span className="muted small">{plural(registry?.packages ?? 0, "package")} sealed</span>
              </div>
              {registry?.latest?.length ? (
                <SealTable seals={registry.latest} />
              ) : (
                <p className="empty">
                  No seals yet. Pick a passing package, re-run it with the checker and <Link href={`/pkg/${example}`}>seal it</Link>.
                </p>
              )}
            </article>
            <div className="stack">
              <article className="card">
                <div className="card-head">
                  <h3>Waiting for verification</h3>
                </div>
                {openRequests.length ? (
                  <ul className="list">
                    {openRequests.slice(0, 8).map((request) => (
                      <li key={request.pkg_path}>
                        <Link className="mono" href={`/pkg/${request.pkg_path}`}>
                          {request.pkg_path}
                        </Link>
                        <span className="list-meta">
                          {plural(request.count, "request")}
                          {request.note ? ` · ${request.note}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty">No open requests. Depend on something nobody has verified? Request it from its package page.</p>
                )}
              </article>
              <article className="card">
                <div className="card-head">
                  <h3>Top verifiers</h3>
                </div>
                {registry?.top_verifiers?.length ? (
                  <ol className="list ranked">
                    {registry.top_verifiers.map((verifier) => (
                      <li key={verifier.address}>
                        <span className="mono" title={verifier.address}>
                          {shortAddress(verifier.address)}
                        </span>
                        <span className="list-meta">
                          {[plural(verifier.seals, "seal"), plural(verifier.confirmations, "confirmation"), plural(verifier.disputes, "dispute")].join(" · ")}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="empty">Nobody yet. Seal or confirm a package to appear here.</p>
                )}
              </article>
            </div>
          </div>
        ) : summary.missing ? (
          <div className="grid thirds">
            <article className="card launch">
              <span className="launch-tag">Going live on {config.network}</span>
              <h3>Seal</h3>
              <p className="muted small">The first verifier records the source hash, the toolchain and the number of tests that passed.</p>
            </article>
            <article className="card launch">
              <span className="launch-tag">Enforced by the realm</span>
              <h3>Confirm</h3>
              <p className="muted small">Another address repeats the run. The realm accepts it only with the same hash and the same test count.</p>
            </article>
            <article className="card launch">
              <span className="launch-tag">Public on chain</span>
              <h3>Dispute</h3>
              <p className="muted small">Anyone who cannot reproduce a seal says so. Disputes that outweigh confirmations mark the package as disputed.</p>
            </article>
          </div>
        ) : (
          <Notice title="Could not reach the chain" tone="bad">
            <p>{summary.error}</p>
          </Notice>
        )}
      </section>

      <section id="how" className="section">
        <div className="section-head">
          <p className="eyebrow">How it works</p>
          <h2>Three steps, no trusted party</h2>
        </div>
        {replay ? (
          <CheckReplay run={replay} />
        ) : (
          <div className="steps">
            <article className="step">
              <span className="step-num">1</span>
              <h3>Fetch from the chain</h3>
              <p>
                Every file of the package is downloaded with <code>vm/qfile</code>: the bytes the VM runs, test files included. Nothing comes from a repository the author
                controls.
              </p>
            </article>
            <article className="step">
              <span className="step-num">2</span>
              <h3>Re-run the tests</h3>
              <p>
                The checker runs <code>gno test</code> on that copy and digests the source into one sha256 <em>source hash</em>. Your browser can recompute the same hash.
              </p>
            </article>
            <article className="step">
              <span className="step-num">3</span>
              <h3>Seal, confirm, dispute</h3>
              <p>The first verifier records a seal. Others repeat the check: a confirmation must carry the same hash and test count, or the realm rejects it.</p>
            </article>
          </div>
        )}
        <CodeBlock
          title="Run a check yourself"
          code={`git clone ${config.repo} && cd suiteseal\n./scripts/install-gno.sh\npython3 tool/suiteseal.py check --pkgpath ${FALLBACK_EXAMPLE}`}
        />
      </section>

      <section id="integrate" className="section">
        <div className="section-head">
          <p className="eyebrow">Integrate</p>
          <h2>Use it where the decision is made</h2>
          <p className="muted">In a realm that imports code, in a README people read before they depend on it, or from any program through the JSON API.</p>
        </div>
        <div className="grid halves">
          <div className="stack">
            <CodeBlock title="Gate a realm · your_realm.gno" code={gate} />
            <CodeBlock title="Query the API" code={`curl -s ${config.siteUrl}/api/pkg/${example}`} />
          </div>
          <BadgeEmbed pkgPath={example} />
        </div>
        <p className="more-link">
          <Link href="/developers">Every endpoint, badge and realm function →</Link>
        </p>
      </section>

      <section className="cta" aria-labelledby="cta-title">
        <div className="cta-copy">
          <h2 id="cta-title">Check a package before you import it.</h2>
          <p>Paste a package path or a gnoweb link. The files come from the chain and the hash is computed on the spot.</p>
        </div>
        <SearchBox compact id="search-cta" />
        <div className="cta-links">
          <Link href="/health">Testnet health</Link>
          <Link href="/developers">Developers</Link>
          <a href={config.repo} target="_blank" rel="noopener noreferrer">
            Source on GitHub ↗
          </a>
        </div>
      </section>
    </>
  );
}
