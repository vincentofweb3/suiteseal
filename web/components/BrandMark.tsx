export function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12.5" />
      <circle className="ring" cx="16" cy="16" r="14.4" />
      <path d="M10.5 16.5l3.6 3.6 7.4-8" />
    </svg>
  );
}
