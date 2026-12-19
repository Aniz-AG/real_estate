import Link from "next/link";
import { optimizeImage, PLACEHOLDER_IMAGE } from "@/lib/images";
import { ArrowUpRight, Building2, MapPin } from "lucide-react";
import { cn, formatLabel } from "@/lib/utils";
import { displayPrice, possessionLabel, propertyLocation } from "@/lib/format";
import { SampleBadge } from "@/components/property/PropertyCard";

const BuilderMark = ({ logoUrl, name, dark }) => (
  <span
    className={cn(
      "grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-full",
      dark ? "bg-white/20 text-white" : "bg-mist text-ink-muted",
    )}
  >
    {logoUrl ? (
      <img src={optimizeImage(logoUrl, 160)} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover" />
    ) : (
      <Building2 className="h-3.5 w-3.5" aria-hidden />
    )}
  </span>
);

// Builder line; a real link (raised above the card's stretched link) when the
// builder has a storefront.
function BuilderLine({ project, dark = false }) {
  const name = project.builder?.name || project.builder_name;
  if (!name) return null;
  const id = project.builder?._id;
  const inner = (
    <>
      <BuilderMark logoUrl={project.builder?.logo?.url} name={name} dark={dark} />
      <span className={cn("truncate text-[11px] font-semibold uppercase tracking-[0.16em]", dark ? "text-white/80" : "text-ink-muted")}>
        {name}
      </span>
    </>
  );
  return id ? (
    <Link href={`/builders/${id}`} className="relative z-10 flex w-fit max-w-full items-center gap-2 hover:opacity-80">
      {inner}
    </Link>
  ) : (
    <div className="flex max-w-full items-center gap-2">{inner}</div>
  );
}

const typeLabel = (project) =>
  [project.bhk_type, formatLabel(project.property_type)].filter(Boolean).join(" ") || "Project";

const badgeLabel = (project) => (project.is_premium ? "Elite" : project.is_top_project ? "Top project" : "New launch");

function Tags({ project }) {
  const status = possessionLabel(project.possession_status);
  return (
    <ul className="flex flex-wrap items-center gap-1.5" aria-label="Project tags">
      <li className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold leading-none text-ink">{badgeLabel(project)}</li>
      {status && (
        <li className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold leading-none text-white ring-1 ring-inset ring-white/20">
          {status}
        </li>
      )}
    </ul>
  );
}

function MapLink({ href }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="relative z-10 mt-2 inline-block w-fit text-xs font-semibold text-terracotta-700 underline-offset-4 hover:underline"
    >
      View on map
    </a>
  );
}

export default function ProjectCard({ project, variant = "row" }) {
  const image = project.photos?.[0]?.url || PLACEHOLDER_IMAGE;
  const title = project.project_name || project.title || "Project";
  const location = propertyLocation(project) || "Location on request";
  const price = displayPrice(project);
  const href = `/property/${project._id}`;

  const priceBlock = (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-[0.16em] text-ink-muted">Price</p>
      <p className="truncate text-lg font-bold text-ink tabular-nums">{price}</p>
      <SampleBadge property={project} className="mt-1" />
    </div>
  );

  const cta = (
    <span className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors group-hover:bg-terracotta-600">
      View project
      <ArrowUpRight className="h-4 w-4" aria-hidden />
    </span>
  );

  if (variant === "tile") {
    return (
      <article className="group relative flex h-full flex-col overflow-hidden rounded-tile border border-line bg-white transition-colors hover:border-ink/30 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ink">
        <div className="relative aspect-[4/3] overflow-hidden bg-mist">
          <img
            src={optimizeImage(image, 700)}
            loading="lazy"
            decoding="async"
            alt={title}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
          <div className="absolute left-3 top-3">
            <Tags project={project} />
          </div>
          <div className="absolute inset-x-4 bottom-4">
            <BuilderLine project={project} dark />
          </div>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <h3 className="font-display text-2xl font-light leading-tight tracking-display text-ink">
            <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
              {title}
            </Link>
          </h3>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{location}</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">{typeLabel(project)}</p>
          <MapLink href={project.google_maps_link} />
          <div className="h-4 shrink-0" aria-hidden />
          <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
            {priceBlock}
            {cta}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative grid overflow-hidden rounded-tile border border-line bg-white transition-colors hover:border-ink/30 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ink md:grid-cols-[minmax(0,1.1fr)_1fr]">
      <div className="relative aspect-[16/10] overflow-hidden bg-mist md:aspect-auto md:min-h-[260px]">
        <img
          src={optimizeImage(image, 800)}
          loading="lazy"
          decoding="async"
          alt={title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/40 to-transparent" />
        <div className="absolute left-4 top-4">
          <Tags project={project} />
        </div>
      </div>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <BuilderLine project={project} />
          <h3 className="mt-3 font-display text-2xl font-light leading-tight tracking-display text-ink sm:text-[1.75rem]">
            <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
              {title}
            </Link>
          </h3>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{location}</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">{typeLabel(project)}</p>
          <MapLink href={project.google_maps_link} />
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
          {priceBlock}
          {cta}
        </div>
      </div>
    </article>
  );
}
