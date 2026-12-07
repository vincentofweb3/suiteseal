import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/Notice";
import { SealBlock } from "@/components/SealBlock";
import { getSeal, getSource } from "@/lib/chain";
import { config } from "@/lib/config";
import { gnowebLink } from "@/lib/core";

export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Seal #${id}` };
}

export default async function SealPage({ params }: Props) {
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
  const source = await getSource(seal.data.pkg_path);
  const onGnoweb = gnowebLink(config, config.registry, `seal/${id}`);
  return (
    <section className="section">
      <div className="pkg-head">
        <div>
          <p className="eyebrow">Seal #{id}</p>
          <h1 className="mono pkg-title">
            <Link href={`/pkg/${seal.data.pkg_path}`}>{seal.data.pkg_path}</Link>
          </h1>
          {onGnoweb ? (
            <a className="link-sm" href={onGnoweb} target="_blank" rel="noopener noreferrer">
              This seal on gnoweb ↗
            </a>
          ) : null}
        </div>
      </div>
      <article className="card">
        <SealBlock seal={seal.data} digest={source.ok ? source.data.hash : null} />
      </article>
    </section>
  );
}
