// Mirrors the ArticleCard layout in pages/insights.js.
export default function InsightCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-tile border border-line bg-white" aria-hidden>
      <div className="aspect-[16/10] w-full animate-pulse bg-mist" />
      <div className="space-y-3 p-5 sm:p-6">
        <div className="h-3 w-24 animate-pulse rounded bg-mist" />
        <div className="h-5 w-full animate-pulse rounded bg-mist" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-mist" />
        <div className="h-4 w-full animate-pulse rounded bg-mist" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-mist" />
      </div>
    </div>
  );
}

export function InsightGridSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <InsightCardSkeleton key={i} />
      ))}
    </div>
  );
}
