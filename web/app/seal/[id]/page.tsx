import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/Badge";
import { CodeBlock } from "@/components/CodeBlock";
import { CopyButton } from "@/components/CopyButton";
import { Notice } from "@/components/Notice";
import { SealBlock } from "@/components/SealBlock";
import { SealTimeline } from "@/components/SealTimeline";
import { TimeAgo } from "@/components/TimeAgo";
import { getSeal, getSource } from "@/lib/chain";
import { config } from "@/lib/config";
import { checkCommand, gnowebLink, isoFromUnix, shortHash, statusOf } from "@/lib/core";
import { connection } from "next/server";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Seal #${id}` };
}

export default async function SealPage({ params }: Props) {
  await connection();
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const seal = await getSeal(id);
  if (!seal.ok) {
    return (
      <section className="section">
        <Notice title={seal.missing ? `The registry is not deployed on ${config.network} yet` : "Could not read the registry"} tone={seal.missing ? "warn" : "bad"}>
          <p>{seal.missing ? `SuiteSeal looks for ${config.registry}.` : seal.error}</p>
        </Notice>
      </section>
    );
  }
  if (!seal.data) notFound();
  const data = seal.data;
  const source = await getSource(data.pkg_path);
  const digest = source.ok ? source.data.hash : null;
  const matches = digest ? digest === data.source_hash : null;
  const status = statusOf(data.status);
  const onGnoweb = gnowebLink(config, config.registry, `seal/${id}`);
  const pageUrl = `${config.siteUrl}/seal/${id}`;
  const badgeMarkdown = `[![SuiteSeal](${config.siteUrl}/badge/${data.pkg_path})](${config.siteUrl}/pkg/${data.pkg_path})`;

  return (
    <section className="section">
      <div className="seal-hero">
        <p className="eyebrow">Seal #{id}</p>
        <h1 className="mono pkg-title">
          <Link href={`/pkg/${data.pkg_path}`}>{data.pkg_path}</Link>
        </h1>
        <div className="seal-hero-meta">
          <Badge tone={status.tone} label={status.label} title={status.blurb} />
          {matches === null ? null : <span className={`match-pill ${matches ? "good" : "bad"}`}>{matches ? "✓ matches the chain today" : "✗ the chain's code changed"}</span>}
          <span className="muted small">
            sealed <TimeAgo iso={isoFromUnix(data.time)} /> at block {data.height.toLocaleString("en-US")}
          </span>
          <span className="seal-hero-links">
            {onGnoweb ? (
              <a className="link-sm" href={onGnoweb} target="_blank" rel="noopener noreferrer">
                On gnoweb ↗
              </a>
            ) : null}
            <a className="link-sm" href={`/api/seal/${id}`}>
              JSON
            </a>
            <Link className="link-sm" href={`/pkg/${data.pkg_path}`}>
              Package page →
            </Link>
          </span>
        </div>
      </div>

      <div className="grid seal-layout">
        <div className="stack">
          <article className="card">
            <SealBlock seal={data} digest={digest} />
          </article>
          <article className="card">
            <div className="card-head">
              <h3>History</h3>
              <span className="muted small">read from the realm, oldest first</span>
            </div>
            <SealTimeline seal={data} />
          </article>
        </div>
        <aside className="stack">
          <article className="card">
            <div className="card-head">
              <h3>Confirm it yourself</h3>
            </div>
            <ol className="how-list">
              <li>
                <strong>Re-run the tests from the chain</strong>
                <span className="muted small">The checker downloads the chain&apos;s copy and runs gno test on it.</span>
                <CodeBlock title="terminal" code={checkCommand(data.pkg_path, id)} />
              </li>
              <li>
                <strong>Compare</strong>
                <span className="muted small">
                  You must get the source hash <code>{shortHash(data.source_hash)}</code> and {data.test_count} passing tests. The realm rejects a confirmation that does not
                  match.
                </span>
              </li>
              <li>
                <strong>Sign</strong>
                <span className="muted small">Press Confirm with a wallet, or open the link the checker prints. If your run fails, Dispute it and say why.</span>
              </li>
            </ol>
          </article>
          <article className="card">
            <div className="card-head">
              <h3>Share</h3>
            </div>
            <div className="badge-preview">
              <img src={`/badge/${data.pkg_path}`} alt={`SuiteSeal status of ${data.pkg_path}`} height={20} />
            </div>
            <div className="row gap">
              <CopyButton text={pageUrl} label="Copy link to this seal" />
              <CopyButton text={badgeMarkdown} label="Copy badge markdown" />
            </div>
          </article>
        </aside>
      </div>
    </section>
  );
}
