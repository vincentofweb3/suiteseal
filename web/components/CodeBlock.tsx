import { CopyButton } from "./CopyButton";

export function CodeBlock({ title, code }: { title: string; code: string }) {
  return (
    <div className="card code-card">
      <div className="cli-head">
        <span>{title}</span>
        <CopyButton text={code} />
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
