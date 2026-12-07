import Link from "next/link";
import { SCAN_RESULTS, percent, type ScanResult, type ScanSummary } from "@/lib/core";

const ORDER: ScanResult[] = ["pass", "fail", "error", "timeout", "no_tests"];

export function HealthBar({ summary, linked = false }: { summary: ScanSummary; linked?: boolean }) {
  const total = summary.total || 1;
  return (
    <div className="health">
      <div className="health-bar" role="img" aria-label={ORDER.map((key) => `${SCAN_RESULTS[key].label} ${summary[key]}`).join(", ")}>
        {ORDER.map((key) =>
          summary[key] ? <span key={key} className={`health-seg seg-${key}`} style={{ width: `${(summary[key] / total) * 100}%` }} /> : null,
        )}
      </div>
      <ul className="health-legend">
        {ORDER.map((key) => {
          const body = (
            <>
              <span className={`legend-dot seg-${key}`} aria-hidden="true" />
              <span className="legend-label">{SCAN_RESULTS[key].label}</span>
              <span className="legend-value">{summary[key].toLocaleString("en-US")}</span>
              <span className="legend-share">{percent(summary[key], summary.total)}</span>
            </>
          );
          return <li key={key}>{linked ? <Link href={`/health?result=${key}`}>{body}</Link> : body}</li>;
        })}
      </ul>
    </div>
  );
}
