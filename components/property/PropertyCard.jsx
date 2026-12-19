import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, BadgeCheck, Heart, MapPin, Maximize2, BedDouble, Bath, Eye, Share2 } from "lucide-react";
import { optimizeImage, PLACEHOLDER_IMAGE } from "@/lib/images";
import { formatLabel } from "@/lib/utils";
import {
  displayPrice,
  formatRate,
  propertyHeadline,
  propertyLocation,
  possessionLabel,
  propertyArea,
  usageLabel,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const photoOf = (p) => p?.photos?.[0]?.url || PLACEHOLDER_IMAGE;

// Demo listings (is_sample) only reach visitors when Settings shows them, and
// then always say so. The public API sends is_sample only when it is true.
export const SAMPLE_LABEL = "Sample listing";
export function SampleBadge({ property, className }) {
  if (property?.is_sample !== true) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold leading-none text-amber-900",
        className,
      )}
    >
      {SAMPLE_LABEL}
    </span>
  );
}

// Separate, never-concatenated pill tags: "For Sale" · "Ready to Move" · "Villa" · "RERA"
// A sample listing's badge comes first so `max` never cuts it.
export function PropertyTags({ property, className, tone = "light", max = 4 }) {
  const tags = [
    property.is_sample === true && { key: "sample", label: SAMPLE_LABEL, sample: true },
    property.usage_type && { key: "usage", label: `For ${usageLabel(property.usage_type)}`, strong: true },
    property.possession_status && { key: "possession", label: possessionLabel(property.possession_status) },
    property.property_type && { key: "type", label: formatLabel(property.property_type) },
    property.rera_number && { key: "rera", label: "RERA", icon: true },
  ]
    .filter(Boolean)
    .slice(0, max);

  return (
    <ul className={cn("flex flex-wrap items-center gap-1.5", className)} aria-label="Property tags">
      {tags.map((t) => (
        <li
          key={t.key}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
            t.sample
              ? "bg-amber-100 text-amber-900"
              : tone === "light"
              ? t.strong
                ? "bg-ink text-white"
                : "bg-mist text-ink"
              : t.strong
                ? "bg-white text-ink"
                : "bg-black/50 text-white ring-1 ring-inset ring-white/20",
          )}
        >
          {t.icon && <BadgeCheck className="h-3 w-3" aria-hidden />}
          {t.label}
        </li>
      ))}
    </ul>
  );
}

function SpecRow({ property, className }) {
  const area = propertyArea(property);
  const items = [
    property.nums_bedrooms > 0 && { icon: BedDouble, label: `${property.nums_bedrooms} Bed` },
    property.nums_bathrooms > 0 && { icon: Bath, label: `${property.nums_bathrooms} Bath` },
    area && { icon: Maximize2, label: area },
  ].filter(Boolean);
  if (!items.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-muted tabular-nums", className)}>
      {items.map(({ icon: Icon, label }) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5" aria-hidden />
          {label}
        </span>
      ))}
    </div>
  );
}

/*
 * Reference "Featured Projects" card: numbered, location pill, arrow chip.
 * Hover (fine pointers): the photo slides down (transform only) to reveal a
 * sand detail panel with price + specs, like the recording at 28s.
 */
export function FeatureCard({ property, index = 0, className, priority = false }) {
  const n = String(index + 1).padStart(2, "0");
  const href = `/property/${property._id}`;
  const location = property.address?.locality || property.address?.city;
  return (
    <Link
      href={href}
      className={cn(
        "group relative block aspect-[4/5] overflow-hidden rounded-tile bg-sand focus-visible:ring-2 focus-visible:ring-terracotta-600",
        className,
      )}
      aria-label={`${propertyHeadline(property)} in ${propertyLocation(property)}, ${displayPrice(property)}`}
    >
      {/* Revealed panel (sits under the photo) */}
      <div className="absolute inset-x-0 top-0 flex h-[46%] flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-[12px] text-ink-muted">
          <span className="font-display text-base text-ink tabular-nums">{n}</span>
          <span className="font-semibold text-ink tabular-nums">{displayPrice(property)}</span>
        </div>
        <div className="rule my-3 bg-ink/10" />
        {property.builder?.name && (
          <p className="text-[11px] text-ink-muted">
            Developer: <span className="text-ink">{property.builder.name}</span>
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-3">
          <p className="font-display text-xl leading-tight text-ink line-clamp-2">{propertyHeadline(property)}</p>
          <span className="flex shrink-0 flex-col items-center gap-1 rounded-xl bg-white/70 px-2.5 py-2 text-[10px] text-ink-muted">
            <ArrowUpRight className="h-3.5 w-3.5 text-ink" />
            View
          </span>
        </div>
      </div>

      {/* Photo layer */}
      <div className="absolute inset-0 transition-transform duration-500 ease-out will-change-transform [@media(hover:hover)]:group-hover:translate-y-[48%]">
        <div className="relative h-full w-full overflow-hidden rounded-tile">
          <img
            src={optimizeImage(photoOf(property), 720)}
            alt=""
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-black/20" />
          {location && (
            <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full border border-white/50 bg-black/20 px-2.5 py-1 text-[11px] font-medium text-white">
              <MapPin className="h-3 w-3" aria-hidden />
              {location}
            </span>
          )}
          <SampleBadge property={property} className="absolute bottom-4 left-4" />
          <span className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white text-ink transition-transform duration-300 group-hover:rotate-45">
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </span>
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <p className="font-display text-sm tabular-nums text-white/80">{n}</p>
            <p className="mt-1 font-display text-xl font-light leading-snug line-clamp-2">{propertyHeadline(property)}</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{displayPrice(property)}</p>
          </div>
        </div>
      </div>
    </Link>
  );
}

/*
 * Standard listing card for grids (Home "Just listed", Browse grid/list).
 * Fixed aspect ratios → zero layout shift while images load.
 */
export function ListingCard({
  property,
  layout = "grid",
  onQuickView,
  isLiked,
  onLike,
  onShare,
  footer,
  className,
  priority = false,
}) {
  const href = `/property/${property._id}`;
  const isList = layout === "list";
  const photos = property.photos?.length || 0;

  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-tile border border-line bg-white transition-shadow duration-300 hover:shadow-[0_24px_60px_-32px_rgba(22,20,15,0.35)]",
        isList ? "grid grid-cols-1 sm:grid-cols-[minmax(0,300px)_1fr]" : "flex flex-col",
        className,
      )}
    >
      <div className={cn("relative overflow-hidden bg-mist", isList ? "aspect-[4/3] sm:aspect-auto sm:h-full sm:min-h-[220px]" : "aspect-[4/3]")}>
        <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0">
          <img
            src={optimizeImage(photoOf(property), 640)}
            alt=""
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
          />
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/30 to-transparent" />
        <PropertyTags property={property} tone="dark" max={2} className="absolute left-3 top-3" />
        <div className="absolute right-3 top-3 z-10 flex gap-1.5">
          {onShare && (
            <button
              type="button"
              onClick={onShare}
              className="grid h-8 w-8 place-items-center rounded-full bg-white/90 text-ink transition-colors hover:bg-white"
              aria-label="Share on WhatsApp"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          )}
          {onLike && (
            <button
              type="button"
              onClick={onLike}
              className={cn(
                "grid h-8 w-8 place-items-center rounded-full transition-colors",
                isLiked ? "bg-terracotta-600 text-white" : "bg-white/90 text-ink hover:bg-white",
              )}
              aria-label={isLiked ? "Remove from favourites" : "Save to favourites"}
              aria-pressed={!!isLiked}
            >
              <Heart className={cn("h-3.5 w-3.5", isLiked && "fill-current")} />
            </button>
          )}
        </div>
        {photos > 1 && (
          <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white tabular-nums">
            {photos} photos
          </span>
        )}
        {onQuickView && (
          <button
            type="button"
            onClick={onQuickView}
            className="absolute bottom-3 right-3 z-10 inline-flex translate-y-2 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink opacity-0 shadow-sm transition-[opacity,transform] duration-300 focus:translate-y-0 focus:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100"
          >
            <Eye className="h-3.5 w-3.5" />
            Quick view
          </button>
        )}
      </div>

      <div className={cn("flex flex-1 flex-col gap-3 p-4 sm:p-5")}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[19px] font-bold leading-tight tracking-tight text-ink tabular-nums">
              {displayPrice(property)}
            </p>
            {property.price_per_sqft > 0 && (
              <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                {formatRate(property, { unit: "sq.ft" })}
              </p>
            )}
          </div>
          {property.rera_number && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800">
              <BadgeCheck className="h-3 w-3" aria-hidden />
              RERA
            </span>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold text-ink">
            <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
              {propertyHeadline(property)}
            </Link>
          </h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-ink-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {propertyLocation(property)}
          </p>
        </div>

        <SpecRow property={property} className="mt-auto border-t border-line pt-3" />

        {footer && <div className="relative z-10">{footer}</div>}
      </div>
    </article>
  );
}

// Light skeleton matching ListingCard geometry exactly (no CLS on swap).
export function ListingCardSkeleton({ layout = "grid" }) {
  const isList = layout === "list";
  return (
    <div
      className={cn(
        "overflow-hidden rounded-tile border border-line bg-white",
        isList ? "grid grid-cols-1 sm:grid-cols-[minmax(0,300px)_1fr]" : "flex flex-col",
      )}
      aria-hidden
    >
      <div className={cn("animate-pulse bg-mist", isList ? "aspect-[4/3] sm:aspect-auto sm:min-h-[220px]" : "aspect-[4/3]")} />
      <div className="space-y-3 p-4 sm:p-5">
        <div className="h-5 w-28 animate-pulse rounded bg-mist" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-mist" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-mist" />
        <div className="h-px bg-line" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-mist" />
      </div>
    </div>
  );
}

export const cardMotion = {
  layout: true,
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
};

export const MotionDiv = motion.div;
