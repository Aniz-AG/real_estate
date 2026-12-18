import { ListingCardSkeleton } from "@/components/property/PropertyCard";

// Mirrors pages/builders/[id].js: dark header panel + listing card grid.
export default function BuilderStorefrontSkeleton() {
  return (
    <div className="bg-paper" aria-busy="true" aria-label="Loading builder">
      <div className="container pt-6 sm:pt-10">
        <div className="flex flex-col gap-6 rounded-panel bg-ink p-6 sm:flex-row sm:p-10">
          <div className="h-20 w-20 shrink-0 animate-pulse rounded-tile bg-ink-soft sm:h-24 sm:w-24" />
          <div className="w-full max-w-md space-y-3">
            <div className="h-3 w-16 animate-pulse rounded bg-ink-soft" />
            <div className="h-10 w-2/3 animate-pulse rounded bg-ink-soft" />
            <div className="h-4 w-full animate-pulse rounded bg-ink-soft" />
          </div>
        </div>
      </div>
      <div className="container py-10 sm:py-14">
        <div className="mb-6 h-8 w-72 max-w-full animate-pulse rounded bg-mist" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
