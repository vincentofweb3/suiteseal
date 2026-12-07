import type { Metadata } from "next";
import { CodeBlock } from "@/components/CodeBlock";
import { config } from "@/lib/config";
import { gnowebLink } from "@/lib/core";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Developers",
  description: "The SuiteSeal JSON API, README badges, the registry realm's functions and the command-line checker.",
};

const endpoints: Array<[string, string]> = [
  ["/api/pkg/<package path>", "The source hash and file list computed from the chain, the registry's seals for the package, and its latest scan result."],
  ["/api/seal/<id>", "One seal with its confirmations and disputes."],
  ["/api/registry", "Registry totals, the latest seals and the top verifiers."],
  ["/api/requests", "Packages waiting for verification, most requested first."],
  ["/api/health", "Summary of the latest testnet scan. Add ?packages=1 for every package, or ?result=fail to filter."],
  ["/badge/<package path>", "SVG badge with the registry status: unsealed, sealed, confirmed or disputed."],
  ["/badge/<package path>?type=scan", "SVG badge with the latest scan result, such as 82 passing."],
];

const realmFunctions: Array<[string, string]> = [
  ["Seal(cur, pkgPath, sourceHash, toolchain, testCount, fileCount, note) int", "Record a green run of the chain's copy. Returns the seal id."],
  ["Confirm(cur, id, sourceHash, toolchain, testCount, note)", "Another address reproduced it. Rejected unless the hash and the count match."],
  ["Dispute(cur, id, reason)", "Another address could not reproduce it."],
  ["Request(cur, pkgPath, note)", "Ask verifiers to check a package. Open until it is confirmed."],
  ["Status(pkgPath) string", "unsealed, sealed, confirmed or disputed."],
  ["IsConfirmed(pkgPath, n) bool", "Undisputed and confirmed by at least n other addresses."],
  ["BestSeal(pkgPath) (SealRecord, bool)", "The seal that decides the package status."],
];

export default async function DevelopersPage() {
  await connection();
  const site = config.siteUrl;
  const example = "gno.land/p/nt/avl/v0";
  const registryPage = gnowebLink(config, config.registry);
  return (
    <>
      <section className="section">
        <div className="section-head">
          <p className="eyebrow">Developers</p>
          <h1>Use SuiteSeal from anywhere</h1>
          <p className="muted">
            Everything on this site comes from the chain or from the published scan. The JSON API, the badges and the realm functions expose the same data. No key and no
            sign-up.
          </p>
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <h2>JSON API</h2>
          <p className="muted">GET requests, CORS open to every origin, cached at the edge for about a minute.</p>
        </div>
        <div className="api-grid api-list">
          {endpoints.map(([path, text]) => (
            <div key={path}>
              <code>{path}</code>
              <span>{text}</span>
            </div>
          ))}
        </div>
        <CodeBlock title="try it" code={`curl -s ${site}/api/pkg/${example} | jq '{hash: .source.hash, status: .registry.state.status, scan: .scan.entry.result}'`} />
      </section>

      <section className="section tight">
        <div className="section-head">
          <h2>README badges</h2>
          <p className="muted">Show the status of your package where people decide whether to import it.</p>
        </div>
        <div className="card">
          <div className="badge-preview">
            <img src={`/badge/${example}`} alt="SuiteSeal status badge" height={20} />
            <img src={`/badge/${example}?type=scan`} alt="Tests on chain badge" height={20} />
          </div>
          <pre className="snippet">
            <code>{`[![SuiteSeal](${site}/badge/${example})](${site}/pkg/${example})\n[![tests on chain](${site}/badge/${example}?type=scan)](${site}/pkg/${example})`}</code>
          </pre>
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <h2>From a realm</h2>
          <p className="muted">
            The registry is an ordinary Gno realm at <code>{config.registry}</code>
            {registryPage ? (
              <>
                {" "}
                (
                <a href={registryPage} target="_blank" rel="noopener noreferrer">
                  open it on gnoweb ↗
                </a>
                )
              </>
            ) : null}
            . Read functions need no transaction.
          </p>
        </div>
        <CodeBlock
          title="your_realm.gno"
          code={[
            `import suiteseal "${config.registry}"`,
            "",
            "func init() {",
            `\tif !suiteseal.IsConfirmed("${example}", 1) {`,
            '\t\tpanic("avl is not independently verified")',
            "\t}",
            "}",
          ].join("\n")}
        />
        <div className="api-grid api-list">
          {realmFunctions.map(([signature, text]) => (
            <div key={signature}>
              <code>{signature}</code>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section tight">
        <div className="section-head">
          <h2>Command line</h2>
          <p className="muted">
            The checker downloads a package from the chain, runs <code>gno test</code> on it and plans the next step: a seal, a confirmation or a dispute. Python standard
            library only.
          </p>
        </div>
        <CodeBlock
          title="terminal"
          code={[
            `git clone ${config.repo} suiteseal && cd suiteseal`,
            "./scripts/install-gno.sh",
            `python3 tool/suiteseal.py check --pkgpath ${example}`,
            `python3 tool/suiteseal.py status --pkgpath ${example} --verify-source`,
            `python3 tool/suiteseal.py digest --pkgpath ${example}`,
            "python3 tool/scan.py run --prefix gno.land/p/nt/ --progress --out scan.json",
          ].join("\n")}
        />
      </section>
    </>
  );
}
