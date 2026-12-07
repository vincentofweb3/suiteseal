import Link from "next/link";
import { formatTime, statusOf, type Seal } from "@/lib/core";
import { Badge } from "./Badge";

export function SealTable({ seals }: { seals: Seal[] }) {
  if (!seals.length) return <p className="empty">No seals yet. Inspect a package, run the checker and be the first verifier.</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Package</th>
            <th>Status</th>
            <th className="num">Tests</th>
            <th className="num">Confirmations</th>
            <th>Sealed</th>
          </tr>
        </thead>
        <tbody>
          {seals.map((seal) => {
            const status = statusOf(seal.status);
            return (
              <tr key={seal.id}>
                <td>
                  <Link className="mono" href={`/pkg/${seal.pkg_path}`}>
                    {seal.pkg_path}
                  </Link>
                </td>
                <td>
                  <Badge tone={status.tone} label={status.label} title={status.blurb} />
                </td>
                <td className="num">{seal.test_count}</td>
                <td className="num">{seal.confirmations?.length ?? 0}</td>
                <td className="muted">
                  <Link href={`/seal/${seal.id}`}>{formatTime(seal.time)}</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
