import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useCity } from "@/lib/useCity";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Building2 } from "lucide-react";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import ProjectCard from "@/components/ProjectCard";
import { ProjectGridSkeleton } from "@/components/skeletons/ProjectCardSkeleton";
import { useCountryHref, useCurrentCountry } from "@/lib/useCountryRoute";
import { withCountryPage } from "@/lib/countryPage";

const EASE = [0.22, 1, 0.36, 1];

export default function NewProjects() {
  const { selectedCountry, countryReady } = useSelector((state) => state.property);
  // The city picked in this page's country ("" = All cities).
  const { city: selectedCity } = useCity();
  // The URL's country (/in, /ae). The remembered city is per country, so wait
  // until the store has caught up with it.
  const country = useCurrentCountry();
  const to = useCountryHref();
  const countryInSync = countryReady && selectedCountry === country;
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  // Lets a visitor whose city has no projects look across every city without
  // changing the city they picked in the navbar.
  const [allCities, setAllCities] = useState(false);

  useEffect(() => {
    setAllCities(false);
  }, [selectedCity]);

  const city = allCities ? "" : selectedCity;

  useEffect(() => {
    if (!countryInSync) return;
    const fetchProjects = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ country });
        if (city) params.set("city", city);
        const res = await fetch(`/api/property/projects?${params}`);
        const data = await res.json();
        if (data?.success) {
          setProjects(data.projects || []);
        } else {
          setProjects([]);
        }
      } catch (error) {
        console.error("Failed to load projects", error);
        setProjects([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [city, country, countryInSync]);

  const place = city || "every city";

  return (
    <Layout>
      <SeoHead
        title="New Projects"
        description="New launches and under-construction projects from builders, with prices, possession status and locations."
      />

      <section className="border-b border-line bg-paper">
        <div className="container pb-10 pt-10 sm:pb-14 sm:pt-16">
          <p className="eyebrow">New projects</p>
          <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="max-w-3xl font-display text-[clamp(2.5rem,6vw,4.75rem)] font-light leading-[0.95] tracking-display text-ink"
            >
              Launches and builds in <span className="text-terracotta-600">{place}</span>.
            </motion.h1>
            <div className="flex items-baseline gap-3 lg:text-right">
              <span className="font-display text-6xl font-light leading-none text-ink tabular-nums sm:text-7xl">
                {loading ? "––" : String(projects.length).padStart(2, "0")}
              </span>
              <span className="text-sm text-ink-muted">
                {loading ? "Loading projects" : projects.length === 1 ? "project" : "projects"}
              </span>
            </div>
          </div>
          <p className="mt-6 max-w-xl text-ink-muted">
            Projects listed by their builders, with price, possession status and location. Open one for floor plans,
            amenities and contact details.
          </p>
          {selectedCity && (
            <div className="mt-6 inline-flex rounded-full border border-line bg-white p-1 text-sm">
              {[
                { key: false, label: selectedCity },
                { key: true, label: "All cities" },
              ].map((opt) => (
                <button
                  key={String(opt.key)}
                  type="button"
                  onClick={() => setAllCities(opt.key)}
                  className={`relative rounded-full px-4 py-1.5 font-medium transition-colors ${
                    allCities === opt.key ? "text-white" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {allCities === opt.key && (
                    <motion.span
                      layoutId="projects-scope"
                      className="absolute inset-0 rounded-full bg-ink"
                      transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    />
                  )}
                  <span className="relative">{opt.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="bg-paper py-10 sm:py-14">
        <div className="container">
          {loading ? (
            <ProjectGridSkeleton variant="tile" count={6} />
          ) : projects.length === 0 ? (
            <div className="rounded-panel border border-line bg-white p-8 text-center sm:p-12">
              <Building2 className="mx-auto h-10 w-10 text-ink-muted" aria-hidden />
              <h2 className="mt-4 font-display text-3xl font-light text-ink">No projects in {place} yet.</h2>
              <p className="mx-auto mt-2 max-w-md text-ink-muted">
                New launches are added as builders list them. Meanwhile, browse what is ready now.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                {city && (
                  <button
                    type="button"
                    onClick={() => setAllCities(true)}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white"
                  >
                    Show all cities
                  </button>
                )}
                <Link
                  href={to("/browse")}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-ink px-6 text-sm font-semibold text-ink"
                >
                  Browse properties
                </Link>
              </div>
            </div>
          ) : (
            <motion.div layout className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {projects.map((project, i) => (
                  <motion.div
                    key={project._id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE, delay: Math.min(i, 8) * 0.04 } }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
                  >
                    <ProjectCard project={project} variant="tile" />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </section>

      <section className="bg-paper pb-16 sm:pb-24">
        <div className="container">
          <div className="flex flex-col gap-6 rounded-panel bg-ink p-8 text-white sm:p-12 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">For builders</p>
              <h2 className="mt-3 font-display text-4xl font-light leading-tight tracking-display">
                Launching a project? List it here.
              </h2>
              <p className="mt-3 text-white/70">
                Send us the project details and our team will get in touch.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex h-12 w-fit items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink transition-colors hover:bg-terracotta-50"
            >
              Talk to us
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}

// /in/new-projects, /ae/new-projects: the country comes from the URL (Phase 4c).
export const getServerSideProps = withCountryPage();
