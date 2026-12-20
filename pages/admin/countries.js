// Admin: the countries the site serves. Switch a country on or off, set the
// order and names, and write its section on the Explore International page
// (text, facts and banner photo).
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useSelector } from "react-redux";
import Link from "next/link";
import axios from "axios";
import toast from "react-hot-toast";
import { ArrowLeft, ExternalLink, Film, Globe2, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { optimizeImage } from "@/lib/images";
import { countryPath } from "@/lib/countryRoutes";
import HeroEditor from "@/components/admin/HeroEditor";

// Same limits as models/countryModel.js (CONTENT_LIMITS); the API checks too.
const LIMITS = { tagline: 160, intro: 600, cta: 40, facts: 6, fact_label: 40, fact_value: 240 };
const MAX_BANNER_MB = 5;

function Counter({ value, max }) {
  const over = value.length > max;
  return (
    <span className={`text-xs tabular-nums ${over ? "text-red-600 font-semibold" : "text-muted-foreground"}`}>
      {value.length}/{max}
    </span>
  );
}

function FieldLabel({ htmlFor, children, value, max }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <Label htmlFor={htmlFor}>{children}</Label>
      {max ? <Counter value={value} max={max} /> : null}
    </div>
  );
}

// The form's starting values: what is saved, else the draft text.
function initialForm(c) {
  const saved = c.content || {};
  const pick = (key) => (saved[key] && saved[key].trim() ? saved[key] : c.draft[key] || "");
  return {
    is_active: c.is_active,
    sort_order: String(c.sort_order ?? 0),
    name: c.name,
    short_name: c.short_name,
    tagline: pick("tagline"),
    intro: pick("intro"),
    cta: pick("cta"),
    facts: (saved.facts?.length ? saved.facts : c.draft.facts || []).map((f) => ({ ...f })),
  };
}

function CountryCard({ country: c, onSaved }) {
  const [form, setForm] = useState(() => initialForm(c));
  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState("");
  const [removeBanner, setRemoveBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const id = (field) => `${c.code}-${field}`;
  const savedBanner = c.content?.banner?.url || "";
  const usingDraft = !c.content;

  useEffect(() => {
    if (!bannerFile) return undefined;
    const url = URL.createObjectURL(bannerFile);
    setBannerPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [bannerFile]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setFact = (i, key) => (e) =>
    setForm((f) => ({ ...f, facts: f.facts.map((fact, j) => (j === i ? { ...fact, [key]: e.target.value } : fact)) }));
  const addFact = () => setForm((f) => ({ ...f, facts: [...f.facts, { label: "", value: "" }] }));
  const removeFact = (i) => setForm((f) => ({ ...f, facts: f.facts.filter((_, j) => j !== i) }));

  const pickBanner = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose an image file.");
    if (file.size > MAX_BANNER_MB * 1024 * 1024) return toast.error(`The photo must be ${MAX_BANNER_MB} MB or smaller.`);
    setBannerFile(file);
    setRemoveBanner(false);
  };

  const shownBanner = bannerFile ? bannerPreview : removeBanner ? "" : savedBanner;

  const save = async (e) => {
    e.preventDefault();
    const body = new FormData();
    body.append("code", c.code);
    if (!c.is_default) body.append("is_active", String(form.is_active));
    body.append("sort_order", form.sort_order);
    body.append("name", form.name);
    body.append("short_name", form.short_name);
    body.append(
      "content",
      JSON.stringify({ tagline: form.tagline, intro: form.intro, cta: form.cta, facts: form.facts }),
    );
    if (bannerFile) body.append("banner", bannerFile);
    if (removeBanner) body.append("remove_banner", "true");
    setSaving(true);
    try {
      const { data } = await axios.put("/api/admin/countries", body);
      toast.success(data.message || "Saved.");
      setBannerFile(null);
      setRemoveBanner(false);
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the country.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="shadow-lg">
      <form onSubmit={save}>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">
          <div className="min-w-0">
            <CardTitle className="flex flex-wrap items-center gap-2">
              {c.name}
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{c.code}</span>
              {c.is_default && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Default</span>
              )}
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {c.listings} available {c.listings === 1 ? "listing" : "listings"} ·{" "}
              <Link href={countryPath(c.code, "/")} className="underline underline-offset-2" target="_blank">
                {countryPath(c.code, "/")}
              </Link>
            </p>
          </div>
          <label
            className={`flex items-center gap-3 rounded-full border px-4 py-2 text-sm font-semibold ${
              c.is_default ? "cursor-not-allowed opacity-70" : "cursor-pointer"
            }`}
          >
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={form.is_active}
              disabled={c.is_default}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            {form.is_active ? "Live on the site" : "Switched off"}
          </label>
        </CardHeader>

        <CardContent className="space-y-6">
          {c.is_default ? (
            <p className="text-sm text-muted-foreground">The default country is always on: first-time visitors start here.</p>
          ) : (
            !form.is_active && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Switched off: its pages ({countryPath(c.code, "/")}…) send visitors to India, and it leaves the International
                page, the sitemap and the country banner. Its listings stay in the database.
              </p>
            )
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_7rem]">
            <div>
              <FieldLabel htmlFor={id("name")}>Name</FieldLabel>
              <Input id={id("name")} value={form.name} onChange={set("name")} maxLength={60} required />
            </div>
            <div>
              <FieldLabel htmlFor={id("short_name")}>Short name</FieldLabel>
              <Input id={id("short_name")} value={form.short_name} onChange={set("short_name")} maxLength={60} required />
            </div>
            <div>
              <FieldLabel htmlFor={id("order")}>Order</FieldLabel>
              <Input id={id("order")} type="number" min={0} max={99} step={1} value={form.sort_order} onChange={set("sort_order")} />
            </div>
          </div>

          <div className="border-t pt-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">On the Explore International page</h3>
              {usingDraft && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  Draft text: check it, then save
                </span>
              )}
            </div>

            <div className="space-y-4">
              <div>
                <FieldLabel htmlFor={id("banner")}>Banner photo</FieldLabel>
                <div className="relative aspect-[16/6] overflow-hidden rounded-xl border bg-muted">
                  {shownBanner ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a local preview or a Cloudinary URL
                    <img
                      src={bannerFile ? shownBanner : optimizeImage(shownBanner, 1200)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
                      No banner: the page uses a photo from one of the country&apos;s listings.
                    </div>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
                    <ImagePlus className="h-4 w-4" />
                    {shownBanner ? "Replace photo" : "Upload photo"}
                    <input id={id("banner")} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={pickBanner} />
                  </label>
                  {bannerFile && (
                    <Button type="button" variant="outline" size="sm" className="h-auto py-2" onClick={() => setBannerFile(null)}>
                      <X className="mr-1 h-4 w-4" /> Keep the current one
                    </Button>
                  )}
                  {!bannerFile && savedBanner && !removeBanner && (
                    <Button type="button" variant="outline" size="sm" className="h-auto py-2" onClick={() => setRemoveBanner(true)}>
                      <Trash2 className="mr-1 h-4 w-4" /> Remove
                    </Button>
                  )}
                  {removeBanner && (
                    <Button type="button" variant="outline" size="sm" className="h-auto py-2" onClick={() => setRemoveBanner(false)}>
                      Undo remove
                    </Button>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Wide landscape photo, JPEG/PNG/WebP, up to {MAX_BANNER_MB} MB.</p>
              </div>

              <div>
                <FieldLabel htmlFor={id("tagline")} value={form.tagline} max={LIMITS.tagline}>
                  Tagline
                </FieldLabel>
                <Input id={id("tagline")} value={form.tagline} onChange={set("tagline")} />
              </div>
              <div>
                <FieldLabel htmlFor={id("intro")} value={form.intro} max={LIMITS.intro}>
                  Introduction
                </FieldLabel>
                <textarea
                  id={id("intro")}
                  rows={3}
                  value={form.intro}
                  onChange={set("intro")}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div className="sm:max-w-xs">
                <FieldLabel htmlFor={id("cta")} value={form.cta} max={LIMITS.cta}>
                  Button text
                </FieldLabel>
                <Input id={id("cta")} value={form.cta} onChange={set("cta")} />
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">
                  Facts <span className="font-normal text-muted-foreground">(up to {LIMITS.facts})</span>
                </legend>
                <div className="space-y-3">
                  {form.facts.map((fact, i) => (
                    <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-[12rem_1fr_auto]">
                      <div>
                        <Label htmlFor={id(`fact-${i}-label`)} className="sr-only">
                          Fact {i + 1} label
                        </Label>
                        <Input
                          id={id(`fact-${i}-label`)}
                          placeholder="Label, e.g. Currency"
                          value={fact.label}
                          onChange={setFact(i, "label")}
                        />
                        <div className="mt-1 text-right">
                          <Counter value={fact.label} max={LIMITS.fact_label} />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor={id(`fact-${i}-value`)} className="sr-only">
                          Fact {i + 1} text
                        </Label>
                        <textarea
                          id={id(`fact-${i}-value`)}
                          rows={2}
                          placeholder="What visitors should know"
                          value={fact.value}
                          onChange={setFact(i, "value")}
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        <div className="text-right">
                          <Counter value={fact.value} max={LIMITS.fact_value} />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeFact(i)}
                        aria-label={`Remove fact ${i + 1}`}
                        className="justify-self-end"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                {form.facts.length < LIMITS.facts && (
                  <Button type="button" variant="outline" size="sm" className="mt-3" onClick={addFact}>
                    <Plus className="mr-1 h-4 w-4" /> Add a fact
                  </Button>
                )}
                {form.facts.length === 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">No facts saved: the page shows the draft facts.</p>
                )}
              </fieldset>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            <Link
              href="/international"
              target="_blank"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-2 hover:underline"
            >
              View the International page <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save {form.short_name || c.code}
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}

// The home page hero: one site-wide, and optionally one per country.
function HeroSection() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("global");

  const load = useCallback(async () => {
    try {
      const { data: d } = await axios.get("/api/admin/hero");
      setData(d);
    } catch {
      toast.error("Could not load the hero settings.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const tabs = data ? [{ code: "global", label: "All countries" }, ...data.countries.map((c) => ({ code: c.code, label: c.short_name }))] : [];
  const country = data?.countries.find((c) => c.code === tab);
  const value = tab === "global" ? data?.global : country?.hero;

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Film className="h-5 w-5 text-primary" /> Homepage hero
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          The picture behind the home page search. A country&apos;s own hero wins; otherwise the one for all countries;
          otherwise the newest listing&apos;s photo.
        </p>
      </CardHeader>
      <CardContent>
        {!data ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div role="tablist" aria-label="Which hero" className="mb-5 flex flex-wrap gap-1 rounded-full bg-muted p-1 w-fit">
              {tabs.map((t) => (
                <button
                  key={t.code}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.code}
                  onClick={() => setTab(t.code)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                    tab === t.code ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <HeroEditor
              key={tab}
              target={tab}
              value={value}
              fallbackNote={
                tab === "global"
                  ? "Every country without its own hero shows its newest listing's photo."
                  : `${country?.short_name} uses the hero for all countries if one is set, else its newest listing's photo.`
              }
              onSaved={load}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminCountries() {
  const router = useRouter();
  const { isAuthenticated, user } = useSelector((state) => state.user);
  const [mounted, setMounted] = useState(false);
  const [countries, setCountries] = useState(null);
  const [version, setVersion] = useState(0);
  const isAdmin = isAuthenticated && user?.role === "admin";

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    if (!isAuthenticated) router.replace("/login");
    else if (user?.role !== "admin") router.replace("/");
  }, [mounted, isAuthenticated, user, router]);

  // Loads the list; new card keys then reset each form to what was saved.
  const load = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/admin/countries");
      setCountries(data.countries || []);
      setVersion((v) => v + 1);
    } catch {
      toast.error("Could not load the countries.");
    }
  }, []);

  useEffect(() => {
    if (mounted && isAdmin) load();
  }, [mounted, isAdmin, load]);

  return (
    <Layout>
      <SeoHead title="Countries" description="Countries the site serves" noIndex />
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <Link href="/admin" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </Link>
        <div className="mb-8 flex items-center gap-3">
          <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/50 p-3 text-white shadow-lg">
            <Globe2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Countries</h1>
            <p className="text-sm text-muted-foreground">
              Which countries are live, their home page hero, and what the Explore International page says about each.
            </p>
          </div>
        </div>

        {!isAdmin || countries === null ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-6">
            <HeroSection />
            {countries.map((c) => (
              <CountryCard key={`${c.code}-${version}`} country={c} onSaved={load} />
            ))}
            <p className="text-xs text-muted-foreground">
              Currency, budgets, cities and area units are set in code (lib/countries.js); ask the developer to change them.
              Changes show on the site straight away.
            </p>
          </div>
        )}
      </div>
    </Layout>
  );
}
