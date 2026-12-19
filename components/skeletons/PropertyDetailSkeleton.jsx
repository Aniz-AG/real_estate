import { cn } from "@/lib/utils";

const Bone = ({ className }) => <div className={cn("animate-pulse rounded-md bg-mist", className)} />;

// Mirrors the pages/property/[id].js layout (title row, framed gallery,
// section rail, content with a sticky contact card) so nothing jumps when
// the data lands.
export default function PropertyDetailSkeleton() {
  return (
    <div className="container pb-28 pt-6 sm:pt-10 lg:pb-20" aria-busy="true" aria-label="Loading property">
      <Bone className="h-3 w-56" />

      <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <Bone className="h-10 w-72 max-w-full sm:h-12 sm:w-[28rem]" />
          <Bone className="h-4 w-64 max-w-full" />
        </div>
        <div className="space-y-2 sm:text-right">
          <Bone className="h-3 w-12 sm:ml-auto" />
          <Bone className="h-9 w-36 sm:ml-auto" />
        </div>
      </div>

      <div className="mt-8 rounded-panel bg-ink p-2 sm:p-3">
        <div className="aspect-[4/3] animate-pulse rounded-[1.35rem] bg-ink-soft sm:aspect-[16/9] lg:aspect-auto lg:h-[clamp(420px,60vh,600px)]" />
        <div className="mt-2 flex gap-2 sm:mt-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] w-24 shrink-0 animate-pulse rounded-xl bg-ink-soft sm:w-28" />
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-8">
          <div className="flex gap-2 border-b border-line py-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Bone key={i} className="h-9 w-24 shrink-0 rounded-full" />
            ))}
          </div>
          <Bone className="h-8 w-40" />
          {/* Mirrors the hairline fact strip: label over a large numeral. */}
          <div className="grid grid-cols-2 border-y border-line sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-5 py-6 pr-4 sm:px-6 sm:first:pl-0">
                <Bone className="h-3 w-20" />
                <Bone className="h-10 w-16" />
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-2/3" />
          </div>
        </div>

        <div className="hidden lg:block">
          <div className="overflow-hidden rounded-panel border border-line bg-white">
            <div className="space-y-3 bg-ink p-6">
              <div className="h-3 w-16 animate-pulse rounded bg-ink-soft" />
              <div className="h-7 w-32 animate-pulse rounded bg-ink-soft" />
            </div>
            <div className="space-y-4 p-6">
              <Bone className="h-4 w-full" />
              <Bone className="h-11 w-full rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
