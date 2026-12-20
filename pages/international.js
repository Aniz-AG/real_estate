import Link from "next/link";
import { useSelector } from "react-redux";
import { ArrowRight, ArrowUpRight, Building2, Globe2, MapPin } from "lucide-react";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { Reveal } from "@/components/motion/Reveal";
import { ListingCard } from "@/components/property/PropertyCard";
import { optimizeImage } from "@/lib/images";
import { countryContent } from "@/lib/countryContent";
import { countryPlace } from "@/lib/countries";
import { countryPath } from "@/lib/countryRoutes";
import { pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";

// "Explore International": every country the site serves, each with a banner,
// a few facts, its top cities, a handful of listings and its builders. Each
// country's button opens that country's home page.
//
// The links are the country's own URLs (/ae, /ae/browse); opening one saves
// that country as the visitor's pick (_app.js), and they work without
// JavaScript and for crawlers too.
const countryHomeHref = (code) => countryPath(code, "/");
const countryBrowseHref = (code, city) =>
  countryPath(code, city ? `/browse?city=${encodeURIComponent(city)}` : "/browse");

export default function International({ sections }) {
  const { selectedCountry } = useSelector((state) => state.property);

  return (
    <Layout>
      <SeoHead
        title="Explore International"
        description={`Verified property in ${sections.map((s) => countryPlace(s.code)).join(" and ")}: homes, new projects and builders in each country.`}
      />

      {/* Intro */}
      <section className="border-b border-line bg-paper">
        <div className="container pb-10 pt-10 sm:pb-14 sm:pt-16">
          <p className="eyebrow">Explore International</p>
          <h1 className="mt-4 max-w-4xl font-display text-[clamp(2.5rem,6vw,4.75rem)] font-light leading-[0.95] tracking-display text-ink">
            Property across borders, <span className="text-terracotta-600">checked the same way.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-muted">
            Pick a country to see its homes, projects and builders. Prices are shown in each country&apos;s own
            currency.
          </p>

          {/* Jump to a country */}
          <nav aria-label="Countries" className="mt-8 flex flex-wrap gap-3">
            {sections.map((s) => {
              const current = s.code === selectedCountry;
              return (
                <a
                  key={s.code}
                  href={`#${s.code.toLowerCase()}`}
                  className={cn(
                    "inline-flex min-h-[48px] items-center gap-3 rounded-full border px-5 text-sm font-semibold transition-colors",
                    current ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink/40",
                  )}
                >
                  <Globe2 className="h-4 w-4" aria-hidden />
                  {s.short_name}
                  <span className={cn("text-xs font-medium", current ? "text-white/70" : "text-ink-muted")}>
                    {pluralize(s.total, "listing")}
                  </span>
                  {current && <span className="sr-only">(you are browsing this country)</span>}
                </a>
              );
            })}
          </nav>
        </div>
      </section>

      {sections.map((s, index) => (
        <CountrySection key={s.code} section={s} current={s.code === selectedCountry} alt={index % 2 === 1} />
      ))}
    </Layout>
  );
}

function CountrySection({ section: s, current, alt }) {
  const content = countryContent(s);
  // The banner chosen on /admin/countries, else the first listing photo.
  const bannerPhoto = content.banner || s.listings.find((p) => p.photos?.[0]?.url)?.photos[0].url;
  const headingId = `country-${s.code.toLowerCase()}-heading`;

  return (
    <section
      id={s.code.toLowerCase()}
      aria-labelledby={headingId}
      className={cn("scroll-mt-24 py-12 sm:py-20", alt ? "bg-paper" : "bg-white")}
    >
      <div className="container">
        {/* Banner */}
        <Reveal className="relative isolate overflow-hidden rounded-panel bg-ink text-white">
          {bannerPhoto && (
            <img
              src={optimizeImage(bannerPhoto, 1600)}
              alt=""
              loading="lazy"
              className="absolute inset-0 -z-10 h-full w-full object-cover opacity-60"
            />
          )}
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/70 to-ink/20" aria-hidden />
          <div className="flex min-h-[340px] flex-col justify-end gap-6 p-6 sm:min-h-[420px] sm:p-10">
            <div>
              {current && (
                <span className="mb-4 inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                  You&apos;re browsing {s.short_name}
                </span>
              )}
              <h2
                id={headingId}
                className="font-display text-[clamp(2.25rem,5vw,4rem)] font-light leading-[0.95] tracking-display"
              >
                {s.name}
              </h2>
              <p className="mt-3 max-w-xl text-lg text-white/80">{content.tagline}</p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                <div>
                  <dt className="text-white/60">Listings</dt>
                  <dd className="font-display text-2xl tabular-nums">{s.total}</dd>
                </div>
                <div>
                  <dt className="text-white/60">Cities</dt>
                  <dd className="font-display text-2xl tabular-nums">{s.cities.length}</dd>
                </div>
                <div>
                  <dt className="text-white/60">Currency</dt>
                  <dd className="font-display text-2xl">{s.currency?.code}</dd>
                </div>
              </dl>
              <Link
                href={countryHomeHref(s.code)}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink transition-colors hover:bg-terracotta-50 sm:w-auto"
              >
                {content.cta}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </Reveal>

        {/* About the country, and its top cities */}
        <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <Reveal>
            {content.intro && <p className="max-w-2xl text-lg leading-relaxed text-ink">{content.intro}</p>}
            {content.facts.length > 0 && (
              <dl className="mt-6 grid gap-px overflow-hidden rounded-tile border border-line bg-line sm:grid-cols-2">
                {content.facts.map((f) => (
                  <div key={f.label} className="bg-white p-5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{f.label}</dt>
                    <dd className="mt-2 leading-relaxed text-ink">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Reveal>

          {s.cities.length > 0 && (
            <Reveal delay={0.1}>
              <p className="eyebrow">Top cities</p>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {s.cities.map((c) => (
                  <li key={c.city}>
                    <Link
                      href={countryBrowseHref(s.code, c.city)}
                      className="group flex min-h-[52px] items-center justify-between gap-3 py-3 text-ink"
                    >
                      <span className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-terracotta-600" aria-hidden />
                        {c.city}
                      </span>
                      <span className="flex items-center gap-2 text-sm text-ink-muted">
                        {pluralize(c.count, "listing")}
                        <ArrowUpRight
                          className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>

        {/* A few listings */}
        {s.listings.length > 0 && (
          <div className="mt-14">
            <div className="flex items-end justify-between gap-4">
              <h3 className="font-display text-3xl font-light tracking-display text-ink">
                In {countryPlace(s.code)} now
              </h3>
              <Link
                href={countryBrowseHref(s.code)}
                className="hidden items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline sm:inline-flex"
              >
                All {pluralize(s.total, "listing")}
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {s.listings.map((p) => (
                <ListingCard key={p._id} property={p} />
              ))}
            </div>
            <Link
              href={countryBrowseHref(s.code)}
              className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-ink/20 bg-white text-sm font-semibold text-ink sm:hidden"
            >
              All {pluralize(s.total, "listing")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        )}

        {/* Builders */}
        {s.builders.length > 0 && (
          <div className="mt-14">
            <h3 className="font-display text-3xl font-light tracking-display text-ink">
              Builders in {countryPlace(s.code)}
            </h3>
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {s.builders.map((b) => (
                <li key={b._id}>
                  <Link
                    href={`/builders/${b._id}`}
                    className="flex h-full flex-col items-center gap-3 rounded-tile border border-line bg-white p-4 text-center transition-colors hover:border-ink/40"
                  >
                    {b.logo ? (
                      <img
                        src={optimizeImage(b.logo, 240)}
                        alt=""
                        loading="lazy"
                        className="h-12 w-full object-contain"
                      />
                    ) : (
                      <Building2 className="h-12 w-12 text-ink-muted" aria-hidden />
                    )}
                    <span className="line-clamp-2 text-sm font-medium text-ink">{b.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

export async function getServerSideProps() {
  // Server-only module, imported here so it stays out of the browser bundle.
  // The data is cached on the server for a minute (lib/internationalData.js).
  const { getInternationalData } = await import("@/lib/internationalData");
  try {
    return { props: { sections: await getInternationalData() } };
  } catch (error) {
    console.error("International page:", error);
    return { props: { sections: [] } };
  }
}
