import { cn } from "@/lib/utils";

const Bone = ({ className }) => <div className={cn("animate-pulse rounded-md bg-mist", className)} />;

// Mirrors components/ProjectCard.jsx's "tile" and "row" variants.
export default function ProjectCardSkeleton({ variant = "row" }) {
  if (variant === "tile") {
    return (
      <div className="flex h-full flex-col overflow-hidden rounded-tile border border-line bg-white" aria-hidden>
        <Bone className="aspect-[4/3] w-full rounded-none" />
        <div className="space-y-3 p-5">
          <Bone className="h-7 w-2/3" />
          <Bone className="h-4 w-1/2" />
          <div className="flex items-end justify-between border-t border-line pt-4">
            <Bone className="h-6 w-24" />
            <Bone className="h-10 w-32 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid overflow-hidden rounded-tile border border-line bg-white md:grid-cols-[minmax(0,1.1fr)_1fr]" aria-hidden>
      <Bone className="aspect-[16/10] w-full rounded-none md:aspect-auto md:min-h-[260px]" />
      <div className="space-y-3 p-5 sm:p-6">
        <Bone className="h-4 w-28" />
        <Bone className="h-8 w-3/4" />
        <Bone className="h-4 w-1/2" />
        <Bone className="h-4 w-1/3" />
        <div className="flex items-end justify-between border-t border-line pt-4">
          <Bone className="h-6 w-24" />
          <Bone className="h-10 w-32 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function ProjectGridSkeleton({ variant = "row", count = 4 }) {
  return (
    <div className={variant === "tile" ? "grid gap-5 sm:grid-cols-2" : "space-y-4"}>
      {Array.from({ length: count }).map((_, i) => (
        <ProjectCardSkeleton key={i} variant={variant} />
      ))}
    </div>
  );
}
