import Link from "next/link";
import { CodeBlock } from "@/components/CodeBlock";
import { HealthBar } from "@/components/HealthBar";
import { Notice } from "@/components/Notice";
import { SealTable } from "@/components/SealTable";
import { SearchBox } from "@/components/SearchBox";
import { getRequests, getSummary } from "@/lib/chain";
import { config } from "@/lib/config";
import { formatIso, plural, shortAddress } from "@/lib/core";
import { getScan } from "@/lib/scan";

export const revalidate = 60;

function Stat({ value, label, hint }: { value: number | null | undefined; label: string; hint?: string }) {
  return (
    <div className="stat" title={hint}>
      <span className="stat-value">{value === null || value === undefined ? "–" : value.toLocaleString("en-US")}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

export default async function HomePage() {
  const [summary, requests, scan] = await Promise.all([getSummary(), getRequests(), getScan()]);
  const registry = summary.ok ? summary.data : null;
  const openRequests = requests.ok ? requests.data : [];
  const gate = [
    `import suiteseal "${config.registry}"`,
    "",
    "func init() {",
    '\tif !suiteseal.IsConfirmed("gno.land/p/nt/avl/v0", 1) {',
    '\t\tpanic("avl is not independently verified")',
    "\t}",
    "}",
  ].join("\n");

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Verified test seals for Gno.land packages</p>
        <h1>
          Know the code you import <em>actually passes its tests.</em>
        </h1>
        <p className="lede">
          SuiteSeal downloads a deployed package straight from the chain, re-runs its tests against those exact bytes, and records the result on Gno.land. Anyone can
          confirm it. Anyone can dispute it.
        </p>
        <SearchBox />
        <div className="chips" aria-label="Examples">
          <span className="chips-label">Try</span>
          {config.examples.map((example) => (
            <Link key={example} className="chip" href={`/pkg/${example}`}>
              {example.replace(/^gno\.land\//, "")}
            </Link>
          ))}
        </div>
      </section>

      <section className="stats" aria-label="Totals">
        <Stat value={scan?.summary.total} label="Packages re-tested" hint="Packages whose tests the scanner re-ran from the chain" />
        <Stat value={scan?.summary.tests_passed} label="Tests passing" hint="Passing tests across every scanned package" />
        <Stat value={registry?.seals} label="Seals on chain" hint="Seals recorded in the registry realm" />
        <Stat value={registry?.confirmations} label="Confirmations" hint="Independent reproductions recorded on chain" />
      </section>

      <section className="section tight">
        <article className="card">
          <div className="card-head">
            <h3>Testnet health</h3>
            <Link className="link-sm" href="/health">
              Every package →
            </Link>
          </div>
          {scan ? (
            <>
              <p className="muted small">
                The scanner re-ran the tests of {plural(scan.summary.total, "package")} on {scan.chain_id} with {scan.toolchain}. Last run finished {formatIso(scan.finished_at)}.
              </p>
              <HealthBar summary={scan.summary} linked />
            </>
          ) : (
            <p className="empty">
              No scan has been published yet. The scheduled GitHub Action re-runs the tests of every package on {config.network} and publishes the results here.
            </p>
          )}
        </article>
      </section>

      <section className="section tight" id="registry">
        {summary.ok ? (
          <div className="grid explore">
            <article className="card">
              <div className="card-head">
                <h3>Recently sealed</h3>
                <span className="muted small">{plural(registry?.packages ?? 0, "package")} sealed</span>
              </div>
              <SealTable seals={registry?.latest ?? []} />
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
          <Notice title={`The registry is not deployed on ${config.network} yet`} tone="warn">
            <p>
              SuiteSeal looks for <code>{config.registry}</code>. You can still inspect any deployed package: its files are fetched from the chain and its source hash is
              computed on this page.
            </p>
          </Notice>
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
        <CodeBlock
          title="Run a check"
          code={`git clone ${config.repo} && cd suiteseal\n./scripts/install-gno.sh\npython3 tool/suiteseal.py check --pkgpath gno.land/p/nt/avl/v0`}
        />
      </section>

      <section id="integrate" className="section">
        <div className="section-head">
          <p className="eyebrow">Integrate</p>
          <h2>Gate your realm on verified code</h2>
          <p className="muted">The read functions are plain Gno calls. Any realm can import the registry and check a dependency without a transaction.</p>
        </div>
        <CodeBlock title="your_realm.gno" code={gate} />
        <div className="api-grid">
          <div>
            <code>IsConfirmed(pkgPath, n) bool</code>
            <span>undisputed and confirmed by at least n others</span>
          </div>
          <div>
            <code>/badge/&lt;package&gt;</code>
            <span>a status badge for any README</span>
          </div>
          <div>
            <code>/api/pkg/&lt;package&gt;</code>
            <span>source hash, seals and the latest scan as JSON</span>
          </div>
          <div>
            <Link href="/developers">Everything for developers →</Link>
            <span>API, badges, realm functions and the CLI</span>
          </div>
        </div>
      </section>
    </>
  );
}
