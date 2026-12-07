function Line({ width, height = 14 }: { width: string; height?: number }) {
  return <span className="skeleton" style={{ display: "block", width, height }} />;
}

function CardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card sk-card">
      <Line width="40%" height={18} />
      {Array.from({ length: rows }, (_, index) => (
        <Line key={index} width={`${92 - ((index * 13) % 30)}%`} />
      ))}
    </div>
  );
}

export function PageSkeleton({ variant }: { variant: "home" | "pkg" | "seal" | "health" | "docs" }) {
  return (
    <section className="section sk-page" aria-busy="true" aria-label="Loading">
      <div className="sk-head">
        <Line width="120px" height={12} />
        <Line width={variant === "pkg" || variant === "seal" ? "70%" : "55%"} height={variant === "home" ? 52 : 34} />
        <Line width="45%" />
      </div>
      {variant === "home" || variant === "health" ? (
        <div className="sk-stats">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="card sk-card">
              <Line width="60%" height={26} />
              <Line width="80%" />
            </div>
          ))}
        </div>
      ) : null}
      <div className={variant === "health" || variant === "docs" ? "sk-single" : "sk-grid"}>
        <CardSkeleton rows={variant === "health" ? 9 : 5} />
        {variant === "health" || variant === "docs" ? null : <CardSkeleton rows={4} />}
      </div>
      <p className="sk-note muted small">
        <span className="spinner" aria-hidden="true" />
        {variant === "pkg" ? "Downloading the package from the chain and hashing it…" : variant === "seal" ? "Reading the seal from the registry realm…" : "Reading live data from the chain…"}
      </p>
    </section>
  );
}
