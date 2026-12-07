"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="section">
      <div className="card notice notice-bad">
        <h3>Something went wrong</h3>
        <div className="notice-body">
          <p>{error.message || "The page could not be rendered."}</p>
          <button type="button" className="btn btn-dark" onClick={() => reset()}>
            Try again
          </button>
        </div>
      </div>
    </section>
  );
}
