"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isPkgPath, normalizeInput } from "@/lib/core";
import { CopyButton } from "./CopyButton";

type Format = "markdown" | "html" | "url";

const FORMATS: Array<[Format, string]> = [
  ["markdown", "Markdown"],
  ["html", "HTML"],
  ["url", "Image URLs"],
];

function snippet(format: Format, site: string, pkgPath: string): string {
  const page = `${site}/pkg/${pkgPath}`;
  const seal = `${site}/badge/${pkgPath}`;
  const scan = `${seal}?type=scan`;
  if (format === "markdown") return `[![SuiteSeal](${seal})](${page})\n[![tests on chain](${scan})](${page})`;
  if (format === "html") return `<a href="${page}"><img src="${seal}" alt="SuiteSeal status" height="20"></a>\n<a href="${page}"><img src="${scan}" alt="tests on chain" height="20"></a>`;
  return `${seal}\n${scan}`;
}

export function BadgeBuilder({ site, initial }: { site: string; initial: string }) {
  const [input, setInput] = useState(initial);
  const [pkgPath, setPkgPath] = useState(initial);
  const [format, setFormat] = useState<Format>("markdown");
  const normalized = normalizeInput(input);
  const valid = isPkgPath(normalized);

  useEffect(() => {
    if (!valid || normalized === pkgPath) return;
    const timer = setTimeout(() => setPkgPath(normalized), 450);
    return () => clearTimeout(timer);
  }, [normalized, valid, pkgPath]);

  const code = snippet(format, site, pkgPath);

  return (
    <div className="builder card">
      <label className="builder-input">
        <span>Package path</span>
        <input value={input} onChange={(event) => setInput(event.target.value)} spellCheck={false} autoComplete="off" aria-invalid={!valid} />
        <span className={`builder-hint${valid ? "" : " bad"}`}>{valid ? `Badges for ${pkgPath}` : "Not a package path yet, e.g. gno.land/p/nt/avl/v0"}</span>
      </label>
      <div className="builder-previews">
        {(["light", "dark"] as const).map((surface) => (
          <div key={surface} className={`builder-surface surface-${surface}`}>
            <span className="builder-surface-label">{surface === "light" ? "Light README" : "Dark README"}</span>
            <div className="badge-preview">
              <img key={`seal-${pkgPath}`} src={`/badge/${pkgPath}`} alt={`SuiteSeal status of ${pkgPath}`} height={20} />
              <img key={`scan-${pkgPath}`} src={`/badge/${pkgPath}?type=scan`} alt={`Tests on chain of ${pkgPath}`} height={20} />
            </div>
          </div>
        ))}
      </div>
      <div className="builder-out">
        <div className="seg" role="tablist" aria-label="Snippet format">
          {FORMATS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={format === id} className={format === id ? "on" : undefined} onClick={() => setFormat(id)}>
              {label}
            </button>
          ))}
        </div>
        <CopyButton text={code} label={`Copy ${FORMATS.find(([id]) => id === format)?.[1]}`} />
      </div>
      <pre className="snippet">
        <code>{code}</code>
      </pre>
      <p className="muted small">
        The status badge follows the registry: unsealed, sealed, confirmed or disputed. The second follows the latest testnet scan.{" "}
        <Link href={`/pkg/${pkgPath}`}>Open the package page →</Link>
      </p>
    </div>
  );
}
