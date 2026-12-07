import type { Metadata } from "next";
import { ApiPlayground } from "@/components/ApiPlayground";
import { BadgeBuilder } from "@/components/BadgeBuilder";
import { CodeBlock } from "@/components/CodeBlock";
import { DocsNav } from "@/components/DocsNav";
import { config } from "@/lib/config";
import { gnowebLink, sourceLink } from "@/lib/core";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Developers",
  description: "Try the SuiteSeal JSON API live, build README badges, gate a realm on verified packages and run the checker from the command line.",
};

const SECTIONS: Array<[string, string]> = [
  ["api", "API playground"],
  ["endpoints", "Endpoint reference"],
  ["badges", "Badge builder"],
  ["realm", "From a realm"],
  ["cli", "Command line"],
];

const endpoints: Array<[string, string]> = [
  ["/api/pkg/<package path>", "Source hash and file list computed from the chain, the registry's seals and the latest scan result."],
  ["/api/seal/<id>", "One seal with its confirmations and disputes."],
  ["/api/registry", "Registry totals, the latest seals and the top verifiers."],
  ["/api/requests", "Packages waiting for verification, most requested first."],
  ["/api/health", "Summary of the latest testnet scan; ?packages=1 for every package, ?result=fail to filter."],
  ["/api/status", "Latest block height and time of the network."],
  ["/api/account/<address>", "GNOT balance and transaction count of an address."],
  ["/badge/<package path>", "SVG badge with the registry status."],
  ["/badge/<package path>?type=scan", "SVG badge with the latest scan result, such as 82 passing."],
];

const realmFunctions: Array<[string, "write" | "read", string]> = [
  ["Seal(cur, pkgPath, sourceHash, toolchain, testCount, fileCount, note) int", "write", "Record a green run of the chain's copy. Returns the seal id."],
  ["Confirm(cur, id, sourceHash, toolchain, testCount, note)", "write", "Another address reproduced it. Rejected unless the hash and the count match."],
  ["Dispute(cur, id, reason)", "write", "Another address could not reproduce it."],
  ["Request(cur, pkgPath, note)", "write", "Ask verifiers to check a package. Open until it is confirmed."],
  ["Status(pkgPath) string", "read", "unsealed, sealed, confirmed or disputed."],
  ["IsConfirmed(pkgPath, n) bool", "read", "Undisputed and confirmed by at least n other addresses."],
  ["BestSeal(pkgPath) (SealRecord, bool)", "read", "The seal that decides the package status."],
];

const commands: Array<[string, string]> = [
  ["check", "Download the package from the chain, re-run its tests and plan the next step: a seal, a confirmation or a dispute."],
  ["status", "Show the registry's seals for a package and whether they still match the chain."],
  ["digest", "Print the source hash of the chain's copy, without running anything."],
  ["scan.py run", "Re-test every package under a prefix, the way the daily testnet scan does."],
];

export default async function DevelopersPage() {
  await connection();
  const site = config.siteUrl;
  const example = "gno.land/p/nt/avl/v0";
  const registryPage = gnowebLink(config, config.registry);
  const registrySource = sourceLink(config, config.registry);
  return (
    <>
      <section className="section docs-hero">
        <div className="section-head">
          <p className="eyebrow">Developers</p>
          <h1>Build on verified code</h1>
          <p className="muted">
            Everything on this site comes from the chain or from the published scan, and every piece of it is open: a JSON API with CORS, README badges, read functions any
            realm can import, and a checker you can run yourself. No key, no sign-up.
          </p>
        </div>
        <div className="docs-chips">
          <a className="chip" href="#api">
            Try the API live
          </a>
          <a className="chip" href="#badges">
            Make a badge
          </a>
          <a className="chip" href="#realm">
            Gate a realm
          </a>
          {registrySource ? (
            <a className="chip" href={registrySource} target="_blank" rel="noopener noreferrer">
              Realm source ↗
            </a>
          ) : null}
        </div>
      </section>

      <div className="docs">
        <DocsNav sections={SECTIONS} />
        <div className="docs-body">
          <section className="docs-section" id="api">
            <div className="section-head">
              <h2>API playground</h2>
              <p className="muted">Send a real request to this deployment and read the live answer. GET only, CORS open to every origin, cached at the edge for about a minute.</p>
            </div>
            <ApiPlayground site={site} />
          </section>

          <section className="docs-section" id="endpoints">
            <div className="section-head">
              <h2>Endpoint reference</h2>
            </div>
            <div className="card ref-card">
              <table className="ref-table">
                <tbody>
                  {endpoints.map(([path, text]) => (
                    <tr key={path}>
                      <td>
                        <span className="pg-method">GET</span>
                        <code>{path}</code>
                      </td>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="docs-section" id="badges">
            <div className="section-head">
              <h2>Badge builder</h2>
              <p className="muted">Show a package&apos;s status where people decide whether to import it. Type a path; the preview and the snippet follow.</p>
            </div>
            <BadgeBuilder site={site} initial={example} />
          </section>

          <section className="docs-section" id="realm">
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
                . Read functions cost nothing; write functions are transactions.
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
            <div className="card ref-card">
              <table className="ref-table">
                <tbody>
                  {realmFunctions.map(([signature, kind, text]) => (
                    <tr key={signature}>
                      <td>
                        <span className={`fn-kind fn-${kind}`}>{kind === "write" ? "tx" : "read"}</span>
                        <code>{signature}</code>
                      </td>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="docs-section" id="cli">
            <div className="section-head">
              <h2>Command line</h2>
              <p className="muted">
                The checker downloads a package from the chain, runs <code>gno test</code> on it and prints a link that prefills your seal, confirmation or dispute. Python
                standard library only.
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
            <div className="grid cmd-grid">
              {commands.map(([name, text]) => (
                <div key={name} className="card cmd">
                  <code>{name}</code>
                  <p className="muted small">{text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
