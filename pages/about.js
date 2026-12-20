import React, { useState } from "react";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, ArrowUpRight, Loader2, MapPin, Send, Star, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import axios from "axios";
import toast from "react-hot-toast";
import { OFFICE_DEFAULTS, officeAddress } from "@/lib/siteSettings";
import { cn } from "@/lib/utils";
import { useCountryHref } from "@/lib/useCountryRoute";

const EASE = [0.22, 1, 0.36, 1];

const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.15 },
  transition: { duration: 0.6, ease: EASE },
};

const PRINCIPLES = [
  {
    title: "Our mission",
    body: "To make property buying, selling and renting accessible and transparent for everyone, through technology and attentive service.",
    tone: "bg-sand",
  },
  {
    title: "Our vision",
    body: "To become the most trusted real estate platform, changing how people find and secure the right property.",
    tone: "bg-sky",
  },
  {
    title: "Our values",
    body: "Integrity, transparency and a customer-first approach drive everything we do.",
    tone: "bg-terracotta-600 text-white",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Search",
    body: "Browse homes, plots and commercial space by city, budget, size and possession status, or look through new projects from builders.",
    href: "/browse",
    cta: "Browse properties",
  },
  {
    n: "02",
    title: "Shortlist",
    body: "Save the listings you like, compare prices and convert plot sizes between sq.ft, gaj, bigha and acre.",
    href: "/area-converter",
    cta: "Area converter",
  },
  {
    n: "03",
    title: "Visit",
    body: "Tell our desk what you have shortlisted. We connect you with the owner or builder and arrange the site visit.",
    href: "/contact",
    cta: "Contact the desk",
  },
];

const EMPTY_FORM = {
  name: "",
  email: "",
  role: "",
  location: "",
  rating: 5,
  testimonial: "",
};

function Testimonial({ t }) {
  return (
    <figure className="flex h-full flex-col rounded-tile border border-line bg-white p-6">
      <div className="flex gap-0.5" aria-label={`${t.rating} out of 5`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={cn("h-4 w-4", i < t.rating ? "fill-terracotta-600 text-terracotta-600" : "text-line")}
            aria-hidden
          />
        ))}
      </div>
      <blockquote className="mt-4 flex-1 leading-relaxed text-ink">“{t.testimonial}”</blockquote>
      <figcaption className="mt-6 flex items-center gap-3 border-t border-line pt-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink font-display text-white">
          {t.name?.charAt(0)}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold text-ink">{t.name}</span>
          <span className="flex items-center gap-1 truncate text-sm text-ink-muted">
            {t.role}
            {t.location && (
              <>
                <span aria-hidden>·</span>
                <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                {t.location}
              </>
            )}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

export default function About({ initialTestimonials = [] }) {
  const to = useCountryHref();
  const [testimonials] = useState(initialTestimonials);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const { data } = await axios.post("/api/testimonials", formData);
      if (data.success) {
        toast.success(data.message);
        setShowForm(false);
        setFormData(EMPTY_FORM);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to submit testimonial");
    } finally {
      setSubmitting(false);
    }
  };

  const set = (key) => (e) => setFormData((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <Layout>
      <SeoHead
        title="About Us"
        description="VSK Estates is a real estate hub based in Jaipur, listing homes, plots, commercial space and new projects, with a desk that arranges site visits."
      />

      {/* Header */}
      <section className="border-b border-line bg-paper">
        <div className="container pb-12 pt-10 sm:pb-16 sm:pt-16">
          <p className="eyebrow">About VSK Estates</p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mt-4 max-w-5xl font-display text-[clamp(2.5rem,6.5vw,5.25rem)] font-light leading-[0.95] tracking-display text-ink"
          >
            Building dreams, <span className="text-terracotta-600">one home at a time.</span>
          </motion.h1>
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <p className="max-w-2xl text-lg leading-relaxed text-ink-muted">
              VSK Estates is a real estate hub run from Jaipur. We list homes, plots, commercial space and new
              projects, and our desk helps you go from a shortlist to a site visit.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={to("/browse")}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
              >
                Browse properties
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-12 items-center rounded-full border border-ink/20 bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-ink"
              >
                Get in touch
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Principles */}
      <section className="bg-paper py-16 sm:py-24">
        <div className="container">
          <div className="grid gap-4 md:grid-cols-3">
            {PRINCIPLES.map((p, i) => (
              <motion.div
                key={p.title}
                {...reveal}
                transition={{ ...reveal.transition, delay: i * 0.08 }}
                className={cn("flex min-h-[260px] flex-col justify-between rounded-panel p-8", p.tone)}
              >
                <span className="font-display text-sm tabular-nums opacity-70">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h2 className="font-display text-3xl font-light tracking-display">{p.title}</h2>
                  <p className="mt-3 leading-relaxed opacity-80">{p.body}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-white py-16 sm:py-24">
        <div className="container">
          <motion.div {...reveal} className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3.25rem)] font-light leading-[1.02] tracking-display text-ink">
              From a search to a site visit, in three steps.
            </h2>
          </motion.div>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-panel border border-line bg-line md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="flex flex-col bg-white p-8">
                <span className="font-display text-6xl font-light leading-none text-terracotta-600 tabular-nums">{s.n}</span>
                <h3 className="mt-8 font-display text-2xl font-light text-ink">{s.title}</h3>
                <p className="mt-2 flex-1 leading-relaxed text-ink-muted">{s.body}</p>
                <Link
                  href={to(s.href)}
                  className="mt-6 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline"
                >
                  {s.cta}
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-paper py-16 sm:py-24" aria-labelledby="stories-heading">
        <div className="container">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">In their words</p>
              <h2
                id="stories-heading"
                className="mt-4 font-display text-[clamp(2rem,4vw,3.25rem)] font-light leading-[1.02] tracking-display text-ink"
              >
                {testimonials.length > 0 ? "What buyers tell us." : "Bought or sold with us?"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              aria-expanded={showForm}
              className="inline-flex h-12 w-fit items-center gap-2 rounded-full border border-ink px-6 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
            >
              {showForm ? <X className="h-4 w-4" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
              {showForm ? "Close" : "Share your experience"}
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showForm && (
              <motion.form
                key="testimonial-form"
                onSubmit={handleSubmit}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="mt-8 grid gap-5 rounded-panel border border-line bg-white p-6 sm:grid-cols-2 sm:p-10"
              >
                <div className="space-y-2">
                  <Label htmlFor="t-name">Name</Label>
                  <Input id="t-name" autoComplete="name" value={formData.name} onChange={set("name")} required className="h-12 rounded-xl border-line" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="t-email">Email</Label>
                  <Input id="t-email" type="email" autoComplete="email" value={formData.email} onChange={set("email")} required className="h-12 rounded-xl border-line" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="t-role">You are a</Label>
                  <Input id="t-role" placeholder="Homeowner, investor, tenant…" value={formData.role} onChange={set("role")} className="h-12 rounded-xl border-line" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="t-location">City</Label>
                  <Input id="t-location" value={formData.location} onChange={set("location")} className="h-12 rounded-xl border-line" />
                </div>
                <fieldset className="space-y-2 sm:col-span-2">
                  <legend className="text-sm font-medium leading-none">Rating</legend>
                  <div className="flex gap-1 pt-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, rating: n }))}
                        aria-label={`${n} star${n > 1 ? "s" : ""}`}
                        aria-pressed={formData.rating === n}
                        className="rounded-md p-1 transition-transform active:scale-90"
                      >
                        <Star
                          className={cn(
                            "h-6 w-6",
                            n <= formData.rating ? "fill-terracotta-600 text-terracotta-600" : "text-line",
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="t-text">Your experience</Label>
                  <textarea
                    id="t-text"
                    rows={4}
                    value={formData.testimonial}
                    onChange={set("testimonial")}
                    required
                    className="w-full rounded-xl border border-line bg-white px-3 py-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                  />
                </div>
                <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-ink-muted">Reviews are published after our team checks them.</p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-terracotta-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-terracotta-700 disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
                    {submitting ? "Submitting…" : "Submit review"}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {testimonials.length > 0 && (
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((t, i) => (
                <motion.div key={t._id || i} {...reveal} transition={{ ...reveal.transition, delay: Math.min(i, 5) * 0.06 }}>
                  <Testimonial t={t} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Office */}
      <section className="bg-paper pb-16 sm:pb-24">
        <div className="container">
          <motion.div
            {...reveal}
            className="grid gap-8 rounded-panel bg-ink p-8 text-white sm:p-12 lg:grid-cols-[1.3fr_1fr] lg:items-end"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">Visit the office</p>
              <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3.25rem)] font-light leading-[1.02] tracking-display">
                Ready to find your property?
              </h2>
              <address className="mt-5 flex gap-3 not-italic leading-relaxed text-white/75">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-terracotta-400" aria-hidden />
                {officeAddress(OFFICE_DEFAULTS)}
              </address>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link
                href={to("/browse")}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink transition-colors hover:bg-terracotta-50"
              >
                Browse properties
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-12 items-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition-colors hover:border-white"
              >
                Contact us
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </Layout>
  );
}

export async function getServerSideProps({ req }) {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || `http://${req.headers.host}`;

  try {
    const res = await fetch(`${baseUrl}/api/testimonials`);
    const data = res.ok ? await res.json() : {};

    return {
      props: {
        initialTestimonials: data.testimonials || [],
      },
    };
  } catch (error) {
    return {
      props: {
        initialTestimonials: [],
      },
    };
  }
}
