import type { ReactNode } from "react";

export function Notice({ title, tone = "info", children }: { title: string; tone?: "info" | "warn" | "bad"; children: ReactNode }) {
  return (
    <div className={`card notice notice-${tone}`}>
      <h3>{title}</h3>
      <div className="notice-body">{children}</div>
    </div>
  );
}
