import Link from "next/link";
import { SearchBox } from "@/components/SearchBox";

export default function NotFound() {
  return (
    <section className="section">
      <div className="section-head">
        <p className="eyebrow">404</p>
        <h1>Nothing here</h1>
        <p className="muted">
          That page does not exist. Look up a package instead, or go back to <Link href="/">the registry</Link>.
        </p>
      </div>
      <SearchBox compact />
    </section>
  );
}
