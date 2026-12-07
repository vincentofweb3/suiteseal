import type { Tone } from "@/lib/core";

export function Badge({ tone, label, title }: { tone: Tone; label: string; title?: string }) {
  return (
    <span className={`badge badge-${tone}`} title={title}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
