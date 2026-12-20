import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { ListingCard, ListingCardSkeleton } from "@/components/property/PropertyCard";
import { EASE, VIEWPORT, staggerChild, staggerParent } from "@/components/motion/Reveal";
import { pluralize } from "@/lib/format";
import { useCountryHref } from "@/lib/useCountryRoute";
import { cn } from "@/lib/utils";

const sameCity = (a, b) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

// "No properties in Jaipur — yet." Shown when the visitor's city has nothing
// listed (or nothing matching their filters), above the other-cities block.
// `stacked` puts the actions under the copy — for narrow columns (browse, beside filters).
export function CityEmptyState({ city, filtered = false, onShowAll, stacked = false, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE }}
      className={cn(
        "relative overflow-hidden rounded-panel border border-line bg-white px-6 py-10 sm:px-10 sm:py-14",
        className,
      )}
    >
      <div className={cn("flex flex-col gap-8", stacked ? "" : "md:flex-row md:items-end md:justify-between")}>
        <div className="max-w-xl">
          <p className="eyebrow">Your city · {city}</p>
          <h2 className="mt-4 font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-light leading-[1.02] tracking-display text-ink">
            {filtered ? (
              <>Nothing in {city} matches these filters.</>
            ) : (
              <>
                No properties in {city} <span className="whitespace-nowrap text-ink-muted">— yet.</span>
              </>
            )}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
            {filtered
              ? `Loosen a filter, or see what matches in other cities below.`
              : `We haven't listed anything in ${city} so far. New listings here will show first when they arrive — meanwhile, here's what's live in other cities.`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          {onShowAll && (
            <button
              type="button"
              onClick={onShowAll}
              className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
            >
              Show all cities
            </button>
          )}
          <Link
            href="/contact"
            className="inline-flex h-11 items-center justify-center rounded-full border border-ink px-6 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
          >
            Ask our desk about {city}
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

// Other cities with live listings (counts from /api/property/top-cities) and a
// handful of listings from them. The visitor's own cities are left out.
export function ExploreOtherCities({
  cities = [],
  excludeCities = [],
  listings = [],
  loading = false,
  onPickCity,
  title = "Explore other cities",
  intro,
  gridClassName = "grid gap-5 sm:grid-cols-2 lg:grid-cols-4",
  limit = 4,
  mobileLimit, // phones (below 640px) show at most this many cards
  renderCard,
  className,
}) {
  const otherCities = cities.filter((c) => c?.city && !excludeCities.some((x) => sameCity(x, c.city)));
  const to = useCountryHref();
  const otherListings = listings
    .filter((p) => !excludeCities.some((x) => sameCity(x, p?.address?.city)))
    .slice(0, limit);

  if (!loading && otherCities.length === 0 && otherListings.length === 0) return null;

  return (
    <div className={className}>
      <div className="flex flex-col gap-4 border-t border-line pt-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <p className="eyebrow">Beyond your city</p>
          <h2 className="mt-3 font-display text-[clamp(1.75rem,3.2vw,2.5rem)] font-light leading-[1.05] tracking-display text-ink">
            {title}
          </h2>
          {intro && <p className="mt-2 text-sm text-ink-muted">{intro}</p>}
        </div>
      </div>

      {otherCities.length > 0 && (
        <motion.ul
          className="mt-6 flex flex-wrap gap-2"
          variants={staggerParent}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
          aria-label="Other cities"
        >
          {otherCities.map((c) => {
            const chip = (
              <>
                <span className="font-medium text-ink">{c.city}</span>
                <span className="text-ink-muted tabular-nums">{pluralize(c.count, "listing")}</span>
                <ArrowRight className="h-3.5 w-3.5 text-ink-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </>
            );
            const chipClass =
              "group inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm transition-colors hover:border-ink";
            return (
              <motion.li key={c.city} variants={staggerChild}>
                {onPickCity ? (
                  <button type="button" onClick={() => onPickCity(c.city)} className={chipClass}>
                    {chip}
                  </button>
                ) : (
                  <Link href={to(`/browse?city=${encodeURIComponent(c.city)}`)} className={chipClass}>
                    {chip}
                  </Link>
                )}
              </motion.li>
            );
          })}
        </motion.ul>
      )}

      {(loading || otherListings.length > 0) && (
        <motion.div
          className={cn("mt-8", gridClassName)}
          variants={staggerParent}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          {loading
            ? Array.from({ length: Math.min(limit, 4) }).map((_, i) => <ListingCardSkeleton key={i} />)
            : otherListings.map((property, i) => (
                <motion.div
                  key={property._id}
                  variants={staggerChild}
                  className={cn(mobileLimit && i >= mobileLimit && "hidden sm:block")}
                >
                  {renderCard ? renderCard(property) : <ListingCard property={property} />}
                </motion.div>
              ))}
        </motion.div>
      )}
    </div>
  );
}
