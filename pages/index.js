import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import axios from "axios";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  Ruler,
} from "lucide-react";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import HeroSearch from "@/components/home/HeroSearch";
import { FeatureCard, ListingCard, ListingCardSkeleton, PropertyTags } from "@/components/property/PropertyCard";
import { Reveal, MaskLines, EASE, VIEWPORT, staggerParent, staggerChild } from "@/components/motion/Reveal";
import { getLatestProperties, getPropertiesByCity } from "@/redux/slices/propertySlice";
import { rememberCity } from "@/lib/cityPreference";
import { CityEmptyState, ExploreOtherCities } from "@/components/property/CityExplore";
import { optimizeImage } from "@/lib/images";
import { displayPrice, pluralize, possessionLabel, propertyHeadline, propertyLocation } from "@/lib/format";
import { fetchSiteSettings as getSiteSettings, OFFICE_DEFAULTS, officeAddress } from "@/lib/siteSettings";
import { cn } from "@/lib/utils";

const HERO_TABS = [
  { key: "buy", label: "Buy" },
  { key: "new-projects", label: "New Projects" },
];

// Matches Tailwind's lg breakpoint; used to switch scroll-driven effects off on touch layouts.
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isDesktop;
}

function SectionHeading({ eyebrow, title, aside, className }) {
  return (
    <div className={cn("flex flex-col gap-6 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-2xl">
        {eyebrow && (
          <Reveal y={12}>
            <p className="eyebrow">{eyebrow}</p>
          </Reveal>
        )}
        <MaskLines
          lines={Array.isArray(title) ? title : [title]}
          className="mt-4 font-display text-[clamp(2rem,4.4vw,3.5rem)] font-light leading-[1] tracking-display text-ink"
        />
      </div>
      {aside && <Reveal delay={0.1}>{aside}</Reveal>}
    </div>
  );
}


export default function Home({ latestProperties = [], initialTopCities = [] }) {
  const dispatch = useDispatch();
  const { properties, cityProperties, cityLoading, selectedCity } = useSelector((state) => state.property);
  const [ssrProperties] = useState(latestProperties);
  const [topCities, setTopCities] = useState(initialTopCities);
  const [builders, setBuilders] = useState([]);
  const [buildersScopedToCity, setBuildersScopedToCity] = useState(false);
  const [showTopCities, setShowTopCities] = useState(true);
  const [office, setOffice] = useState(OFFICE_DEFAULTS);
  const [activeTab, setActiveTab] = useState("buy");

  // Featured Properties from Database
  const [dbFeaturedProperties, setDbFeaturedProperties] = useState([]);
  const [dbTopProjects, setDbTopProjects] = useState([]);
  const [dbPremiumProperties, setDbPremiumProperties] = useState([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [featuredScope, setFeaturedScope] = useState(null); // city name, or null = all cities
  const [cityFetchedFor, setCityFetchedFor] = useState(null);
  const featuredReq = useRef(0);

  useEffect(() => {
    if (!properties?.length && !ssrProperties.length) {
      dispatch(getLatestProperties());
    }
    if (!initialTopCities.length) {
      fetchTopCities();
    }
    fetchSiteSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, properties?.length, initialTopCities.length, ssrProperties.length]);

  // Re-scope listings when the city changes. No city → "All cities".
  useEffect(() => {
    if (selectedCity) {
      dispatch(getPropertiesByCity(selectedCity)).finally(() => setCityFetchedFor(selectedCity));
    }
    fetchFeaturedProperties(selectedCity);
    fetchBuilders(selectedCity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCity, dispatch]);

  const fetchFeaturedProperties = async (city) => {
    const reqId = ++featuredReq.current;
    setFeaturedLoading(true);
    const isEmpty = (d) =>
      !(d?.featuredProperties?.length || d?.topProjects?.length || d?.premiumProperties?.length);
    try {
      let scope = city || null;
      let { data } = await axios.get(
        city ? `/api/property/featured?city=${encodeURIComponent(city)}&limit=10` : `/api/property/featured?limit=10`,
      );
      // Thin city (fewer than 3 featured): keep the city's picks first, then top up
      // from all cities so the section never looks abandoned.
      if (city && (data?.featuredProperties?.length || 0) < 3) {
        const { data: all } = await axios.get(`/api/property/featured?limit=10`);
        const merge = (a = [], b = []) => {
          const ids = new Set(a.map((p) => p._id));
          return [...a, ...b.filter((p) => !ids.has(p._id))];
        };
        scope = isEmpty(data) ? null : `${city} & all cities`;
        data = {
          featuredProperties: merge(data.featuredProperties, all.featuredProperties),
          topProjects: merge(data.topProjects, all.topProjects),
          premiumProperties: merge(data.premiumProperties, all.premiumProperties),
        };
      }
      if (reqId !== featuredReq.current) return; // a newer city request superseded this one
      setDbFeaturedProperties(data.featuredProperties || []);
      setDbTopProjects(data.topProjects || []);
      setDbPremiumProperties(data.premiumProperties || []);
      setFeaturedScope(scope);
    } catch (error) {
      console.error("Failed to fetch featured properties:", error);
    } finally {
      if (reqId === featuredReq.current) setFeaturedLoading(false);
    }
  };

  const fetchTopCities = async () => {
    try {
      const { data } = await axios.get("/api/property/top-cities");
      setTopCities(data.cities);
    } catch (error) {
      console.error("Failed to fetch cities");
    }
  };

  const fetchBuilders = async (city) => {
    try {
      const { data } = await axios.get("/api/builders", { params: city ? { city } : {} });
      if (data.success) {
        setBuilders(data.builders || []);
        setBuildersScopedToCity(Boolean(data.scoped));
      }
    } catch (error) {
      console.error("Failed to fetch builders");
    }
  };

  const fetchSiteSettings = async () => {
    const settings = await getSiteSettings();
    if (!settings) return;
    if (settings.show_top_cities === false) setShowTopCities(false);
    const nonEmpty = Object.fromEntries(Object.entries(settings).filter(([, v]) => v));
    setOffice((prev) => ({ ...prev, ...nonEmpty }));
  };

  // ---- Derived data -------------------------------------------------------
  const allLatest = ssrProperties.length ? ssrProperties : properties || [];
  const cityList = cityProperties || [];
  const cityResolved = selectedCity && cityFetchedFor === selectedCity && !cityLoading;
  const cityLoadingNow = Boolean(selectedCity) && !cityResolved;

  const featuredProperties = dbFeaturedProperties;
  const eliteProjects = useMemo(() => {
    const seen = new Set();
    return [...dbTopProjects, ...dbPremiumProperties].filter((p) => {
      if (!p?._id || seen.has(p._id)) return false;
      seen.add(p._id);
      return true;
    });
  }, [dbTopProjects, dbPremiumProperties]);

  const totalListings = topCities.reduce((sum, c) => sum + (Number(c.count) || 0), 0);
  const heroProperty = allLatest.find((p) => p.photos?.[0]?.url);

  return (
    <Layout>
      <SeoHead description="VSK Estates — browse the latest apartments, villas, and homes across top cities. Find your dream property today." />

      <Hero
        heroProperty={heroProperty}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        selectedCity={selectedCity}
        totalListings={totalListings}
        cityCount={topCities.length}
      />

      {/* Personalised: the visitor's city first, then the rest of the country. */}
      {selectedCity ? (
        <CitySection
          city={selectedCity}
          loading={cityLoadingNow}
          listings={cityList}
          others={allLatest}
          topCities={showTopCities ? topCities : []}
        />
      ) : (
        showTopCities &&
        topCities.length > 0 && (
          <CityIndex
            topCities={topCities}
            totalListings={totalListings}
            selectedCity={selectedCity}
            onPick={(city) => rememberCity(dispatch, city, "manual")}
          />
        )
      )}

      {(featuredLoading || featuredProperties.length > 0) && (
        <section className="py-20 sm:py-28" aria-label="Featured properties">
          <div className="container">
            <SectionHeading
              eyebrow={
                featuredScope
                  ? `Featured in ${featuredScope}`
                  : selectedCity
                    ? "Featured in other cities"
                    : "Featured across all cities"
              }
              title={["Featured", "properties"]}
              aside={
                !featuredLoading && (
                  <div className="flex items-end gap-3 md:text-right">
                    <span className="font-display text-6xl font-light leading-none text-ink tabular-nums sm:text-7xl">
                      {String(featuredProperties.length).padStart(2, "0")}
                    </span>
                    <span className="pb-2 text-sm text-ink-muted">
                      {featuredProperties.length === 1 ? "handpicked listing" : "handpicked listings"}
                    </span>
                  </div>
                )
              }
            />
            {featuredLoading ? (
              <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="aspect-[4/5] animate-pulse rounded-tile bg-mist" />
                ))}
              </div>
            ) : (
              <motion.div
                className={cn(
                  "mt-12 grid gap-5 sm:grid-cols-2",
                  featuredProperties.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
                )}
                variants={staggerParent}
                initial="hidden"
                whileInView="show"
                viewport={VIEWPORT}
              >
                {featuredProperties.slice(0, 8).map((property, idx) => (
                  <motion.div key={property._id} variants={staggerChild}>
                    <FeatureCard property={property} index={idx} />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </div>
        </section>
      )}

      {!selectedCity && (
        <section className="border-t border-line bg-white py-20 sm:py-28" aria-label="Latest listings">
          <div className="container">
            <SectionHeading
              eyebrow="Just listed · all cities"
              title={["New on", "VSK Estates"]}
              aside={
                <Link
                  href="/browse"
                  className="group inline-flex items-center gap-2 rounded-full border border-ink px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
                >
                  Browse all listings
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              }
            />

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {allLatest.slice(0, 8).map((property, idx) => (
                <Reveal key={property._id} delay={(idx % 4) * 0.06}>
                  <ListingCard property={property} />
                </Reveal>
              ))}
            </div>
            {allLatest.length === 0 && (
              <div className="mt-12 rounded-panel border border-dashed border-line p-12 text-center text-ink-muted">
                <Building2 className="mx-auto mb-3 h-8 w-8" />
                No listings to show yet.
              </div>
            )}
          </div>
        </section>
      )}

      {(featuredLoading || eliteProjects.length > 0) && (
        <EliteProjects projects={eliteProjects} loading={featuredLoading} scope={featuredScope} />
      )}

      <WhySection topCities={topCities} />

      {builders.length > 0 && (
        <BuildersMarquee builders={builders} scopedCity={buildersScopedToCity ? selectedCity : null} />
      )}

      <ContactPanel office={office} />
    </Layout>
  );
}

/* ------------------------------------------------------------------------ */
/* Hero                                                                      */
/* ------------------------------------------------------------------------ */

function Hero({ heroProperty, activeTab, setActiveTab, selectedCity, totalListings, cityCount }) {
  const frameRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: frameRef, offset: ["start start", "end start"] });
  // Gentle parallax: the photo drifts slower than the page (transform only).
  const imageY = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);

  return (
    <section className="relative pb-6 pt-8 sm:pt-10" aria-label="Search properties">
      <div className="container">
        <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-end">
          <div>
            <motion.p
              className="eyebrow"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              Residential · Commercial · New launches
            </motion.p>
            <MaskLines
              as="h1"
              onMount
              delay={0.05}
              lines={["Find the address", "that fits your life."]}
              className="mt-5 font-display text-[clamp(2.6rem,6vw,5rem)] font-light leading-[0.95] tracking-display text-ink"
            />
          </div>
          <motion.div
            className="flex flex-col gap-6 lg:items-end lg:pb-2 lg:text-right"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE, delay: 0.25 }}
          >
            <p className="max-w-sm text-[15px] leading-relaxed text-ink-muted">
              Flats, villas, plots and offices from builders and owners — with prices, RERA details and a
              direct line to our desk.
            </p>
            {totalListings > 0 && (
              <dl className="flex gap-8">
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.16em] text-ink-muted">Live listings</dt>
                  <dd className="font-display text-4xl font-light text-ink tabular-nums">{totalListings}</dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.16em] text-ink-muted">Cities</dt>
                  <dd className="font-display text-4xl font-light text-ink tabular-nums">{cityCount}</dd>
                </div>
              </dl>
            )}
          </motion.div>
        </div>

        {/* Framed photo */}
        <motion.div
          ref={frameRef}
          className="relative mt-8 aspect-[4/3] overflow-hidden rounded-panel bg-ink sm:aspect-[16/10] lg:aspect-auto lg:h-[clamp(360px,50vh,560px)]"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
        >
          {heroProperty && (
            <motion.img
              src={optimizeImage(heroProperty.photos[0].url, 1800)}
              alt={`${propertyHeadline(heroProperty)} in ${propertyLocation(heroProperty)}`}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              style={{ y: imageY }}
              className="absolute inset-x-0 -top-[8%] h-[116%] w-full object-cover will-change-transform"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/30" />

          {/* Buy / New Projects pill tabs */}
          <div
            role="tablist"
            aria-label="Search mode"
            className="absolute left-4 top-4 flex rounded-full bg-white/15 p-1 ring-1 ring-inset ring-white/30 sm:left-6 sm:top-6"
          >
            {HERO_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  activeTab === tab.key ? "text-ink" : "text-white hover:text-white/80",
                )}
              >
                {activeTab === tab.key && (
                  <motion.span
                    layoutId="hero-tab"
                    className="absolute inset-0 -z-0 rounded-full bg-white"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
                <span className="relative">{tab.label}</span>
              </button>
            ))}
          </div>

          {heroProperty && (
            <Link
              href={`/property/${heroProperty._id}`}
              className="group absolute bottom-16 left-4 right-4 flex max-w-md items-end justify-between gap-4 rounded-tile bg-white/95 p-4 text-ink sm:bottom-20 sm:left-6 sm:right-auto md:bottom-24"
            >
              <span className="min-w-0">
                <PropertyTags property={heroProperty} max={2} />
                <span className="mt-2 block truncate font-display text-lg font-normal">{propertyHeadline(heroProperty)}</span>
                <span className="block truncate text-[13px] text-ink-muted">
                  {propertyLocation(heroProperty)} · <span className="font-semibold text-ink tabular-nums">{displayPrice(heroProperty)}</span>
                </span>
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform duration-300 group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          )}
        </motion.div>

        {/* Search docks onto the frame's lower edge — outside the clipped frame so dropdowns are never cut off. */}
        <motion.div
          className="relative z-30 mx-auto -mt-10 max-w-5xl px-2 sm:-mt-12 sm:px-6"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE, delay: 0.3 }}
        >
          <HeroSearch activeTab={activeTab} selectedCity={selectedCity} />
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Your city — its listings first, then other cities                         */
/* ------------------------------------------------------------------------ */

// /api/property/latest returns at most this many, so a full page means "or more".
const CITY_FETCH_LIMIT = 12;

// City chips link to /browse?city=…, which records the pick as a manual choice.
function CitySection({ city, loading, listings, others, topCities }) {
  const hasListings = listings.length > 0;
  const countLabel =
    listings.length >= CITY_FETCH_LIMIT
      ? `${CITY_FETCH_LIMIT}+ properties`
      : pluralize(listings.length, "property", "properties");

  return (
    <section className="border-y border-line bg-white py-20 sm:py-24" aria-label={`Properties in ${city}`}>
      <div className="container">
        {loading ? (
          <div aria-busy="true">
            <div className="h-3 w-32 animate-pulse rounded-full bg-mist" />
            <div className="mt-5 h-12 w-72 max-w-full animate-pulse rounded-xl bg-mist" />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <ListingCardSkeleton key={i} />
              ))}
            </div>
          </div>
        ) : hasListings ? (
          <>
            <SectionHeading
              eyebrow={`Your city · ${city}`}
              title={["Properties in", city]}
              aside={
                <div className="flex flex-col items-start gap-3 md:items-end">
                  <p className="text-sm text-ink-muted tabular-nums">{countLabel} listed here</p>
                  <Link
                    href={`/browse?city=${encodeURIComponent(city)}`}
                    className="group inline-flex items-center gap-2 rounded-full border border-ink px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
                  >
                    All listings in {city}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              }
            />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {listings.slice(0, 8).map((property, idx) => (
                <Reveal key={property._id} delay={(idx % 4) * 0.06}>
                  <ListingCard property={property} />
                </Reveal>
              ))}
            </div>
          </>
        ) : (
          <CityEmptyState city={city} />
        )}

        {!loading && (
          <ExploreOtherCities
            className="mt-16 sm:mt-20"
            cities={topCities}
            excludeCities={[city]}
            listings={others}
            limit={hasListings ? 4 : 8}
            title={hasListings ? "Explore other cities" : `Live now in other cities`}
            intro={
              hasListings
                ? `When you're ready to look beyond ${city}, these cities have the most on offer.`
                : "Tap a city to browse it, or start with the latest listings below."
            }
          />
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* City index                                                                */
/* ------------------------------------------------------------------------ */

function CityIndex({ topCities, totalListings, selectedCity, onPick }) {
  return (
    <section className="py-16 sm:py-20" aria-labelledby="cities-heading">
      <div className="container">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <p id="cities-heading" className="eyebrow">Where we list</p>
          <p className="text-sm text-ink-muted">Counts are live — tap a city to browse it.</p>
        </div>
        <motion.ul
          className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-3 border-y border-line py-8"
          variants={staggerParent}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          <motion.li variants={staggerChild}>
            <Link
              href="/browse"
              className="group inline-flex items-start font-display text-[clamp(1.9rem,4vw,3.25rem)] font-light leading-none tracking-display text-ink"
            >
              <span className="relative">
                All cities
                <span className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-ink transition-transform duration-500 group-hover:scale-x-100" />
              </span>
              <sup className="ml-1.5 mt-1 font-sans text-xs font-semibold text-terracotta-600 tabular-nums">
                {totalListings}
              </sup>
            </Link>
          </motion.li>
          {topCities.map((city) => (
            <motion.li key={city.city} variants={staggerChild}>
              <Link
                href={`/browse?city=${encodeURIComponent(city.city)}`}
                onClick={() => onPick(city.city)}
                title={`${pluralize(city.count, "Property", "Properties")} in ${city.city}`}
                className={cn(
                  "group inline-flex items-start font-display text-[clamp(1.9rem,4vw,3.25rem)] font-light leading-none tracking-display transition-colors",
                  selectedCity === city.city ? "text-terracotta-700" : "text-ink-muted hover:text-ink",
                )}
              >
                <span className="relative">
                  {city.city}
                  <span className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-current transition-transform duration-500 group-hover:scale-x-100" />
                </span>
                <sup className="ml-1.5 mt-1 font-sans text-xs font-semibold text-terracotta-600 tabular-nums">{city.count}</sup>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
        <div className="mt-4 flex flex-wrap gap-2 text-[13px] text-ink-muted">
          {topCities.map((c) => (
            <span key={c.city} className="rounded-full bg-mist px-3 py-1 tabular-nums">
              {c.city}: {pluralize(c.count, "Property", "Properties")}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Elite projects — dark slide with numbered tab rail                        */
/* ------------------------------------------------------------------------ */

function EliteProjects({ projects, loading, scope }) {
  const [active, setActive] = useState(0);
  const current = projects[Math.min(active, projects.length - 1)];

  useEffect(() => setActive(0), [projects]);

  return (
    <section className="bg-ink py-20 text-white sm:py-28" aria-label="Elite projects">
      <div className="container">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-terracotta-200">
              <span className="h-1.5 w-1.5 rounded-full bg-terracotta-400" />
              {scope ? `Elite projects · ${scope}` : "Elite projects · all cities"}
            </p>
            <MaskLines
              lines={["Signature launches,", "picked by our desk"]}
              className="mt-4 font-display text-[clamp(2rem,4.4vw,3.5rem)] font-light leading-[1] tracking-display"
            />
          </div>
          <p className="max-w-xs text-sm text-white/60 md:text-right">
            Top projects and premium listings flagged by the VSK Estates team.
          </p>
        </div>

        {loading || !current ? (
          <div className="mt-12 aspect-[16/9] animate-pulse rounded-panel bg-white/5" />
        ) : (
          <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="relative overflow-hidden rounded-panel bg-white/5">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current._id}
                  initial={{ opacity: 0, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className="grid md:grid-cols-[1.25fr_1fr]"
                >
                  <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[440px]">
                    <img
                      src={optimizeImage(current.photos?.[0]?.url, 1200)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col gap-6 bg-white p-6 text-ink sm:p-8">
                    <div className="flex items-start justify-between gap-4">
                      <PropertyTags property={current} max={3} />
                      <span className="font-display text-sm text-ink-muted tabular-nums">
                        {String(Math.min(active, projects.length - 1) + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
                      </span>
                    </div>
                    <div>
                      {current.builder?.name && (
                        <p className="text-[11px] uppercase tracking-[0.18em] text-ink-muted">{current.builder.name}</p>
                      )}
                      <h3 className="mt-2 font-display text-3xl font-light leading-tight tracking-tight">
                        {propertyHeadline(current)}
                      </h3>
                      <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
                        <MapPin className="h-4 w-4" />
                        {propertyLocation(current)}
                      </p>
                    </div>
                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-2xl bg-sand p-4">
                        <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Price</dt>
                        <dd className="mt-1 font-semibold tabular-nums">{displayPrice(current)}</dd>
                      </div>
                      <div className="rounded-2xl bg-sky p-4">
                        <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Status</dt>
                        <dd className="mt-1 font-semibold">{possessionLabel(current.possession_status) || "On request"}</dd>
                      </div>
                    </dl>
                    <Link
                      href={`/property/${current._id}`}
                      className="mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
                    >
                      View details
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Tab rail */}
            <ol className="flex gap-2 overflow-x-auto no-scrollbar lg:flex-col lg:overflow-visible" role="tablist" aria-label="Elite projects">
              {projects.map((p, i) => {
                const isActive = i === Math.min(active, projects.length - 1);
                return (
                  <li key={p._id} className="shrink-0 lg:shrink">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActive(i)}
                      className={cn(
                        "relative flex w-64 items-center gap-4 rounded-tile px-4 py-4 text-left transition-colors lg:w-full",
                        isActive ? "text-ink" : "text-white/70 hover:text-white",
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="elite-rail"
                          className="absolute inset-0 rounded-tile bg-white"
                          transition={{ type: "spring", stiffness: 380, damping: 34 }}
                        />
                      )}
                      <span className="relative font-display text-sm tabular-nums">{String(i + 1).padStart(2, "0")}.</span>
                      <span className="relative min-w-0">
                        <span className="block truncate text-sm font-semibold">{propertyHeadline(p)}</span>
                        <span className={cn("block truncate text-xs", isActive ? "text-ink-muted" : "text-white/50")}>
                          {propertyLocation(p)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Why VSK — scroll-driven fanned cards                                     */
/* ------------------------------------------------------------------------ */

const FAN = [
  { rotate: -7, x: "54%", y: 30 },
  { rotate: -2.5, x: "18%", y: 10 },
  { rotate: 2.5, x: "-18%", y: 10 },
  { rotate: 7, x: "-54%", y: 30 },
];

function FanCard({ progress, index, enabled, className, children }) {
  const f = FAN[index];
  // Cards start gathered in the middle, then spread into a row as the section scrolls in.
  const x = useTransform(progress, [0, 1], [f.x, "0%"]);
  const y = useTransform(progress, [0, 1], [f.y, 0]);
  const rotate = useTransform(progress, [0, 1], [f.rotate, f.rotate / 3]);
  return (
    <motion.li style={enabled ? { x, y, rotate } : undefined} className={cn("will-change-transform", className)}>
      {children}
    </motion.li>
  );
}

function WhySection({ topCities }) {
  const ref = useRef(null);
  const isDesktop = useIsDesktop();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const cityNames = topCities.map((c) => c.city);
  const cityLine =
    cityNames.length > 1
      ? `${cityNames.slice(0, -1).join(", ")} and ${cityNames[cityNames.length - 1]}`
      : cityNames[0] || "major Indian cities";

  const cards = [
    {
      tone: "bg-sand text-ink",
      icon: BadgeCheck,
      title: "RERA details, upfront",
      body: "Where a project is registered, its RERA number sits on the listing — no chasing.",
    },
    {
      tone: "bg-sky text-ink",
      icon: MapPin,
      title: cityNames.length ? `${pluralize(cityNames.length, "city", "cities")}, one desk` : "One desk",
      body: `Listings across ${cityLine}, handled from our Jaipur office.`,
    },
    {
      tone: "bg-terracotta-600 text-white",
      icon: Ruler,
      title: "Bigha to sq.ft in a tap",
      body: "Convert Gaj, Bigha, Acre and more before you compare prices.",
      href: "/area-converter",
      cta: "Open converter",
    },
    {
      tone: "bg-ink text-white",
      icon: Newspaper,
      title: "Read the market",
      body: "Guides and notes on buying, pricing and paperwork.",
      href: "/insights",
      cta: "Real estate insights",
    },
  ];

  return (
    <section ref={ref} className="relative overflow-x-clip py-20 sm:py-28" aria-labelledby="why-heading">
      <div className="container">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal y={12}>
            <p className="eyebrow justify-center">Why VSK Estates</p>
          </Reveal>
          <h2 id="why-heading" className="sr-only">Why VSK Estates</h2>
          <MaskLines
            as="p"
            lines={["Property search,", "minus the guesswork."]}
            className="mt-5 font-display text-[clamp(2rem,4.6vw,3.75rem)] font-light leading-[1] tracking-display text-ink"
          />
        </div>

        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card, i) => {
            const Icon = card.icon;
            const inner = (
              <div className={cn("flex aspect-[4/5] flex-col justify-between rounded-tile p-6", card.tone)}>
                <Icon className="h-6 w-6" aria-hidden />
                <div>
                  <p className="font-display text-2xl font-light leading-tight">{card.title}</p>
                  <p className="mt-3 text-sm leading-relaxed opacity-80">{card.body}</p>
                  {card.cta && (
                    <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold">
                      {card.cta}
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </div>
            );
            return (
              <FanCard key={card.title} progress={scrollYProgress} index={i} enabled={isDesktop}>
                {card.href ? (
                  <Link href={card.href} className="block transition-transform duration-300 hover:-translate-y-1">
                    {inner}
                  </Link>
                ) : (
                  inner
                )}
              </FanCard>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Builders marquee (pure CSS transform animation)                           */
/* ------------------------------------------------------------------------ */

function BuildersMarquee({ builders, scopedCity }) {
  // Repeat so one half of the track is always wider than the viewport, then duplicate for the seamless loop.
  const repeat = Math.max(1, Math.ceil(8 / builders.length));
  const half = Array.from({ length: repeat }, () => builders).flat();
  const track = [...half, ...half];

  return (
    <section className="border-y border-line bg-white py-16" aria-labelledby="builders-heading">
      <div className="container flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Developers</p>
          <h2 id="builders-heading" className="mt-3 font-display text-3xl font-light tracking-display text-ink">
            {scopedCity ? `Building in ${scopedCity}` : "Developers we work with"}
          </h2>
        </div>
        <p className="text-sm text-ink-muted">{pluralize(builders.length, "developer")} on VSK Estates</p>
      </div>

      <div className="group relative mt-10 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
        <ul className="flex w-max animate-marquee gap-4 group-hover:[animation-play-state:paused]">
          {track.map((builder, i) => (
            <li key={`${builder._id}-${i}`} aria-hidden={i >= half.length || undefined}>
              <Link
                href={`/builders/${builder._id}`}
                tabIndex={i >= half.length ? -1 : undefined}
                className="flex h-24 w-48 flex-col items-center justify-center gap-2 rounded-tile border border-line bg-paper px-5 transition-colors hover:border-ink/30"
              >
                {builder.logo?.url ? (
                  <img
                    src={optimizeImage(builder.logo.url, 240)}
                    alt={builder.name}
                    loading="lazy"
                    decoding="async"
                    className="max-h-10 max-w-full object-contain mix-blend-multiply"
                  />
                ) : (
                  <Building2 className="h-6 w-6 text-ink-muted" />
                )}
                <span className="max-w-full truncate text-xs font-medium text-ink-muted">{builder.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Contact panel                                                             */
/* ------------------------------------------------------------------------ */

function ContactPanel({ office }) {
  const phone = office.phone;
  const email = office.email;
  return (
    <section className="py-20 sm:py-28" aria-labelledby="contact-heading">
      <div className="container">
        <Reveal className="grid overflow-hidden rounded-panel bg-sand lg:grid-cols-[1.2fr_1fr]">
          <div className="p-8 sm:p-12">
            <p className="eyebrow">Talk to our desk</p>
            <h2 id="contact-heading" className="mt-5 font-display text-[clamp(2rem,4vw,3.25rem)] font-light leading-[1.02] tracking-display text-ink">
              Shortlisted something? We’ll arrange the visit.
            </h2>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
              >
                Send an enquiry
                <ArrowRight className="h-4 w-4" />
              </Link>
              {phone && (
                <a
                  href={`tel:${phone.replace(/\s+/g, "")}`}
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-ink/20 bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-ink"
                >
                  <Phone className="h-4 w-4" />
                  <span className="tabular-nums">{phone}</span>
                </a>
              )}
            </div>
          </div>
          <div className="flex flex-col justify-end gap-5 border-t border-ink/10 p-8 sm:p-12 lg:border-l lg:border-t-0">
            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-600" />
              <address className="not-italic leading-relaxed text-ink">{officeAddress(office)}</address>
            </div>
            {email && (
              <a href={`mailto:${email}`} className="flex items-center gap-3 text-ink hover:text-terracotta-700">
                <Mail className="h-5 w-5 shrink-0 text-terracotta-600" />
                {email}
              </a>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export async function getServerSideProps({ req }) {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || `http://${req.headers.host}`;

  try {
    const [latestRes, topCitiesRes] = await Promise.all([
      fetch(`${baseUrl}/api/property/latest`),
      fetch(`${baseUrl}/api/property/top-cities`),
    ]);

    const latestJson = latestRes.ok ? await latestRes.json() : {};
    const topCitiesJson = topCitiesRes.ok ? await topCitiesRes.json() : {};

    return {
      props: {
        latestProperties: latestJson.properties || [],
        initialTopCities: topCitiesJson.cities || [],
      },
    };
  } catch (error) {
    return {
      props: {
        latestProperties: [],
        initialTopCities: [],
      },
    };
  }
}
