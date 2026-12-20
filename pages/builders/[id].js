import { useState, useEffect } from "react";
import { optimizeImage } from "@/lib/images";
import { useRouter } from "next/router";
import Link from "next/link";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { useCountryHref } from "@/lib/useCountryRoute";
import { Building2, Globe, Phone, Mail, Crown, Loader2, MapPin } from "lucide-react";
import { ListingCard } from "@/components/property/PropertyCard";
import BuilderStorefrontSkeleton from "@/components/skeletons/BuilderStorefrontSkeleton";

const EASE = [0.22, 1, 0.36, 1];

export default function BuilderStorefront() {
  const to = useCountryHref();
  const router = useRouter();
  const { id } = router.query;
  const [builder, setBuilder] = useState(null);
  const [properties, setProperties] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetchPage(1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchPage = async (pageNumber, replace) => {
    if (pageNumber === 1) setLoading(true);
    else setLoadingMore(true);
    try {
      const { data } = await axios.get(
        `/api/builders/${id}?page=${pageNumber}`,
      );
      if (!data.success) {
        setNotFound(true);
        return;
      }
      setBuilder(data.builder);
      setProperties((prev) =>
        replace ? data.properties : [...prev, ...data.properties],
      );
      setPage(data.page);
      setHasMore(data.hasMore);
      setTotal(data.total);
    } catch (error) {
      setNotFound(true);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <SeoHead
          title="Builder Profile"
          description="Explore projects and listings from this builder."
        />
        <BuilderStorefrontSkeleton />
      </Layout>
    );
  }

  if (notFound || !builder) {
    return (
      <Layout>
        <div className="container py-24 text-center">
          <Building2 className="mx-auto h-10 w-10 text-ink-muted" aria-hidden />
          <h1 className="mt-4 font-display text-4xl font-light text-ink">Builder not found.</h1>
          <p className="mt-2 text-ink-muted">This profile may have been removed.</p>
          <Link
            href={to("/new-projects")}
            className="mt-6 inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-white"
          >
            See new projects
          </Link>
        </div>
      </Layout>
    );
  }

  const contacts = [
    builder.city && { key: "city", Icon: MapPin, label: builder.city },
    builder.website && { key: "web", Icon: Globe, label: "Website", href: builder.website, external: true },
    builder.phone && { key: "phone", Icon: Phone, label: builder.phone, href: `tel:${builder.phone}` },
    builder.email && { key: "email", Icon: Mail, label: builder.email, href: `mailto:${builder.email}` },
  ].filter(Boolean);

  return (
    <Layout>
      <SeoHead
        title={`${builder.name} - Projects & Listings`}
        description={
          builder.description ||
          `Explore all properties and projects by ${builder.name}.`
        }
      />

      {/* Storefront header */}
      <section className="bg-paper">
        <div className="container pt-6 sm:pt-10">
          <div className="rounded-panel bg-ink p-6 text-white sm:p-10">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-tile bg-white sm:h-24 sm:w-24">
                {builder.logo?.url ? (
                  <img
                    src={optimizeImage(builder.logo.url, 300)}
                    decoding="async"
                    alt={builder.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Building2 className="h-10 w-10 text-ink-muted" aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">Builder</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <motion.h1
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE }}
                    className="font-display text-[clamp(2rem,5vw,3.5rem)] font-light leading-none tracking-display"
                  >
                    {builder.name}
                  </motion.h1>
                  {builder.is_premium && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink">
                      <Crown className="h-3.5 w-3.5 text-terracotta-600" aria-hidden /> Premium partner
                    </span>
                  )}
                </div>
                {builder.description && <p className="mt-4 max-w-2xl leading-relaxed text-white/70">{builder.description}</p>}
                {contacts.length > 0 && (
                  <ul className="mt-6 flex flex-wrap gap-2 text-sm">
                    {contacts.map(({ key, Icon, label, href, external }) => {
                      const inner = (
                        <>
                          <Icon className="h-4 w-4 shrink-0 text-terracotta-400" aria-hidden />
                          <span className="truncate">{label}</span>
                        </>
                      );
                      const cls = "inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-white/85";
                      return (
                        <li key={key} className="max-w-full">
                          {href ? (
                            <a
                              href={href}
                              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                              className={`${cls} transition-colors hover:border-white hover:text-white`}
                            >
                              {inner}
                            </a>
                          ) : (
                            <span className={cls}>{inner}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:text-right">
                <span className="font-display text-6xl font-light leading-none tabular-nums">
                  {String(total).padStart(2, "0")}
                </span>
                <span className="text-sm text-white/60">active {total === 1 ? "listing" : "listings"}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Listings */}
      <section className="bg-paper py-10 sm:py-14">
        <div className="container">
          <h2 className="mb-6 font-display text-3xl font-light tracking-display text-ink">
            Projects &amp; listings by {builder.name}
          </h2>
          {properties.length === 0 ? (
            <div className="rounded-panel border border-line bg-white p-10 text-center text-ink-muted">
              No active listings from this builder right now.
            </div>
          ) : (
            <>
              <motion.div layout className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <AnimatePresence mode="popLayout" initial={false}>
                  {properties.map((property, i) => (
                    <motion.div
                      key={property._id}
                      layout
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE, delay: Math.min(i % 12, 8) * 0.03 } }}
                      className="h-full"
                    >
                      <ListingCard property={property} className="h-full" />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
              {hasMore && (
                <div className="mt-10 flex justify-center">
                  <button
                    type="button"
                    onClick={() => fetchPage(page + 1, false)}
                    disabled={loadingMore}
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-ink px-6 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white disabled:opacity-60"
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
                      </>
                    ) : (
                      "Load more"
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </Layout>
  );
}
