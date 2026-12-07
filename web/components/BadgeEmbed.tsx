import { config } from "@/lib/config";
import { CopyButton } from "./CopyButton";

export function BadgeEmbed({ pkgPath }: { pkgPath: string }) {
  const page = `${config.siteUrl}/pkg/${pkgPath}`;
  const seal = `${config.siteUrl}/badge/${pkgPath}`;
  const scan = `${config.siteUrl}/badge/${pkgPath}?type=scan`;
  const markdown = `[![SuiteSeal](${seal})](${page}) [![tests on chain](${scan})](${page})`;
  return (
    <article className="card">
      <div className="card-head">
        <h3>Badges</h3>
        <CopyButton text={markdown} label="Copy markdown" />
      </div>
      <p className="muted small">Put the live status in a README. The badges follow the registry and the latest scan.</p>
      <div className="badge-preview">
        <img src={`/badge/${pkgPath}`} alt="SuiteSeal status badge" height={20} />
        <img src={`/badge/${pkgPath}?type=scan`} alt="Tests on chain badge" height={20} />
      </div>
      <pre className="snippet">
        <code>{markdown}</code>
      </pre>
    </article>
  );
}
