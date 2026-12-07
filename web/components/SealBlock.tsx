import Link from "next/link";
import { formatTime, shortAddress, shortHash, statusOf, type Seal } from "@/lib/core";
import { ActionButton } from "./Actions";
import { Badge } from "./Badge";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function SealBlock({ seal, digest, showPackage = false }: { seal: Seal; digest: string | null; showPackage?: boolean }) {
  const status = statusOf(seal.status);
  const matches = digest ? seal.source_hash === digest : null;
  const active = !seal.withdrawn;
  return (
    <section className={`seal${active ? "" : " seal-withdrawn"}`}>
      <div className="seal-head">
        <Link className="seal-id" href={`/seal/${seal.id}`}>
          Seal #{seal.id}
        </Link>
        <Badge tone={status.tone} label={status.label} title={status.blurb} />
        {matches === null ? null : (
          <span className={`match ${matches ? "match-good" : "match-bad"}`}>{matches ? "✓ matches the chain" : "✗ does not match the chain"}</span>
        )}
      </div>
      {showPackage ? (
        <p className="seal-pkg">
          <Link className="mono" href={`/pkg/${seal.pkg_path}`}>
            {seal.pkg_path}
          </Link>
        </p>
      ) : null}
      <dl className="facts">
        <Fact label="Tests passed">{seal.test_count}</Fact>
        <Fact label="Files">{seal.file_count}</Fact>
        <Fact label="Toolchain">{seal.toolchain}</Fact>
        <Fact label="Sealed by">
          <span className="mono" title={seal.sealer}>
            {shortAddress(seal.sealer)}
          </span>
        </Fact>
        <Fact label="Block">{seal.height}</Fact>
        <Fact label="Time">{formatTime(seal.time)}</Fact>
      </dl>
      {seal.note ? <p className="seal-note">{seal.note}</p> : null}
      <details className="seal-hash">
        <summary>Source hash {shortHash(seal.source_hash)}</summary>
        <code className="hash">{seal.source_hash}</code>
      </details>
      {seal.confirmations?.length || seal.disputes?.length ? (
        <ul className="votes">
          {(seal.confirmations ?? []).map((vote) => (
            <li key={`c-${vote.voter}`} className="vote-good">
              <span className="mono" title={vote.voter}>
                {shortAddress(vote.voter)}
              </span>
              <span className="muted">
                confirmed with {vote.toolchain} · block {vote.height}
              </span>
              {vote.note ? <span className="vote-note">{vote.note}</span> : null}
            </li>
          ))}
          {(seal.disputes ?? []).map((vote) => (
            <li key={`d-${vote.voter}`} className="vote-warn">
              <span className="mono" title={vote.voter}>
                {shortAddress(vote.voter)}
              </span>
              <span className="muted">disputed · block {vote.height}</span>
              <span className="vote-note">{vote.note}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No confirmations yet. A second verifier makes this seal count.</p>
      )}
      {active ? (
        <div className="row gap actions">
          {matches === false ? null : (
            <ActionButton
              variant="dark"
              label="Confirm"
              action={{ kind: "confirm", pkgPath: seal.pkg_path, sealId: seal.id, sealHash: seal.source_hash, sealTests: seal.test_count, digest }}
            />
          )}
          <ActionButton variant={matches === false ? "dark" : "ghost"} label="Dispute" action={{ kind: "dispute", pkgPath: seal.pkg_path, sealId: seal.id }} />
        </div>
      ) : null}
    </section>
  );
}
