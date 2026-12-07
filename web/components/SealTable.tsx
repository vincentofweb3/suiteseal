import Link from "next/link";
import { isoFromUnix, plural, statusOf, type Seal } from "@/lib/core";
import { Badge } from "./Badge";
import { TimeAgo } from "./TimeAgo";

export function SealTable({ seals }: { seals: Seal[] }) {
  if (!seals.length) return <p className="empty">No seals yet. Inspect a package, run the checker and be the first verifier.</p>;
  return (
    <div className="table-wrap">
      <table className="table seal-table">
        <thead>
          <tr>
            <th>Package</th>
            <th>Status</th>
            <th className="num">Confirmed</th>
          </tr>
        </thead>
        <tbody>
          {seals.map((seal) => {
            const status = statusOf(seal.status);
            return (
              <tr key={seal.id}>
                <td className="pkg-cell">
                  <Link className="mono" href={`/pkg/${seal.pkg_path}`}>
                    {seal.pkg_path}
                  </Link>
                  <span className="row-meta">
                    <Link href={`/seal/${seal.id}`}>Seal #{seal.id}</Link> · {plural(seal.test_count, "test")} · <TimeAgo iso={isoFromUnix(seal.time)} />
                  </span>
                </td>
                <td>
                  <Badge tone={status.tone} label={status.label} title={status.blurb} />
                </td>
                <td className="num">{seal.confirmations?.length ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
