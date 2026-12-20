import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { withCountryPage } from "@/lib/countryPage";
import { useCountryHref } from "@/lib/useCountryRoute";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import {
  Bed,
  Bath,
  Maximize,
  MapPin,
  Heart,
  Phone,
  Mail,
  Share2,
  Car,
  Zap,
  ShieldCheck,
  FireExtinguisher,
  Recycle,
  Wrench,
  Waves,
  Dumbbell,
  Building2,
  Baby,
  TreePine,
  Flame,
  Droplets,
  CloudRain,
  Radio,
  ShoppingCart,
  Hospital,
  GraduationCap,
  Landmark,
  Eye,
  ArrowUpDown,
  FileText,
  Download,
  ExternalLink,
  BadgeCheck,
  MessageCircle,
  PlayCircle,
  ChevronLeft,
  ChevronRight,
  ArrowRightLeft,
  Ruler,
  Lock,
} from "lucide-react";
import PropertyDetailSkeleton from "@/components/skeletons/PropertyDetailSkeleton";
import { PropertyTags } from "@/components/property/PropertyCard";
import toast from "react-hot-toast";
import { PRICE_UNIT_LABELS } from "@/lib/constants";
import { formatLabel, cn } from "@/lib/utils";
import { optimizeImage, PLACEHOLDER_IMAGE } from "@/lib/images";
import { displayPrice, formatRate, formatSqft, possessionLabel, propertyHeadline } from "@/lib/format";
import { formatNumber } from "@/lib/money";
import { ALL_UNITS, areaDefaults, formatAreaValue } from "@/lib/areaUnits";
import { userExist } from "@/redux/slices/userSlice";
import { EASE, MaskLines, Reveal, VIEWPORT, staggerChild, staggerParent } from "@/components/motion/Reveal";

// The 22 amenity flags on the listing, grouped the way a brochure would.
const AMENITY_GROUPS = [
  {
    key: "lifestyle",
    title: "Lifestyle & leisure",
    items: [
      ["club_house", "Club house", Building2],
      ["swimming_pool", "Swimming pool", Waves],
      ["gymnasium", "Gymnasium", Dumbbell],
      ["park", "Landscaped park", TreePine],
      ["kids_play_area", "Children's play area", Baby],
    ],
  },
  {
    key: "safety",
    title: "Safety & security",
    items: [
      ["security", "24×7 security", ShieldCheck],
      ["cctv", "CCTV surveillance", Eye],
      ["fire_safety", "Fire safety systems", FireExtinguisher],
      ["intercom", "Intercom", Radio],
    ],
  },
  {
    key: "services",
    title: "Building services",
    items: [
      ["lift", "Lift", ArrowUpDown],
      ["power_backup", "Power backup", Zap],
      ["gas_pipeline", "Piped gas", Flame],
      ["reserved_parking", "Reserved parking", Car],
      ["visitor_parking", "Visitor parking", Car],
      ["maintenance_staff", "Maintenance staff", Wrench],
    ],
  },
  {
    key: "water",
    title: "Water & sustainability",
    items: [
      ["water_storage", "Water storage", Droplets],
      ["rain_water_harvesting", "Rainwater harvesting", CloudRain],
      ["sewage_treatment", "Sewage treatment", Recycle],
    ],
  },
  {
    key: "nearby",
    title: "In the neighbourhood",
    wide: true,
    items: [
      ["school", "School", GraduationCap],
      ["hospital", "Hospital", Hospital],
      ["shopping_center", "Shopping centre", ShoppingCart],
      ["atm", "ATM", Landmark],
    ],
  },
];
const hasAnyAmenity = (amenities) =>
  AMENITY_GROUPS.some((g) => g.items.some(([key]) => amenities?.[key]));

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

// Brochure-style section head: roman numeral, a hairline that draws in, then
// the title rising out of a mask.
function SectionTitle({ n, title, kicker }) {
  return (
    <div className="mb-8">
      <div className="flex items-center gap-4">
        <span className="font-display text-[13px] font-medium tracking-[0.24em] text-terracotta-700">{ROMAN[n - 1] || n}</span>
        <motion.span
          aria-hidden
          className="h-px flex-1 origin-left bg-line"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.9, ease: EASE }}
        />
        {kicker && <span className="text-[11px] uppercase tracking-[0.2em] text-ink-muted tabular-nums">{kicker}</span>}
      </div>
      <MaskLines
        lines={[title]}
        className="mt-4 font-display text-[clamp(1.9rem,3vw,2.6rem)] font-light leading-[1.05] tracking-display text-ink"
      />
    </div>
  );
}

const SPEC_COLS = { 1: "sm:grid-cols-1", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" };

// Units most buyers in India ask about, shown as instant conversions.

/* ------------------------------------------------------------------------ */
/* Gallery — dark slide with crossfade, arrows, counter and thumbnail rail  */
/* ------------------------------------------------------------------------ */

function Gallery({ photos, title, tags }) {
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const go = useCallback((dir) => setIndex((i) => (i + dir + count) % count), [count]);

  useEffect(() => {
    const onKey = (e) => {
      if (count < 2) return;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, count]);

  return (
    <div className="rounded-panel bg-ink p-2 sm:p-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[1.35rem] bg-ink-soft sm:aspect-[16/9] lg:aspect-auto lg:h-[clamp(420px,60vh,600px)]">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.img
            key={photos[index]?.url || index}
            src={optimizeImage(photos[index]?.url || PLACEHOLDER_IMAGE, 1600)}
            alt={`${title} — photo ${index + 1} of ${count}`}
            fetchPriority={index === 0 ? "high" : "auto"}
            loading={index === 0 ? "eager" : "lazy"}
            decoding="async"
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 to-transparent" />
        <div className={cn("absolute left-4 top-4", count > 1 ? "right-24" : "right-4")}>{tags}</div>
        {count > 1 && (
          <>
            <span className="absolute right-4 top-4 rounded-full bg-black/55 px-3 py-1 font-display text-sm text-white tabular-nums">
              {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
            </span>
            <div className="absolute bottom-4 right-4 flex gap-2">
              <button
                type="button"
                onClick={() => go(-1)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink transition-transform active:scale-95"
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink transition-transform active:scale-95"
                aria-label="Next photo"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar sm:mt-3">
          {photos.map((p, i) => (
            <button
              key={`${p.url}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl transition-opacity sm:w-28",
                i === index ? "opacity-100 ring-2 ring-white" : "opacity-50 hover:opacity-90",
              )}
            >
              <img src={optimizeImage(p.url, 240)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Embedded area converter                                                   */
/* ------------------------------------------------------------------------ */

// Units and number grouping follow the listing's own country.
function AreaConverterPanel({ defaultSqft, country }) {
  const units = areaDefaults(country);
  const [value, setValue] = useState(defaultSqft ? String(defaultSqft) : "1000");
  const [fromUnit, setFromUnit] = useState("sqft");
  const [toUnit, setToUnit] = useState(units.to);

  const sqft = useMemo(() => {
    const n = parseFloat(value);
    const from = ALL_UNITS.find((u) => u.value === fromUnit);
    return from && Number.isFinite(n) ? n * from.sqft : null;
  }, [value, fromUnit]);
  const convert = (unit) => {
    const to = ALL_UNITS.find((u) => u.value === unit);
    return sqft == null || !to ? null : sqft / to.sqft;
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="min-w-0 rounded-tile bg-white p-4 sm:p-5">
        <label className="text-[11px] uppercase tracking-[0.14em] text-ink-muted" htmlFor="area-input">
          Area
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="area-input"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-12 min-w-0 flex-1 rounded-xl border border-line px-4 text-lg font-semibold text-ink tabular-nums focus:border-ink focus:outline-none"
          />
          <select
            value={fromUnit}
            onChange={(e) => setFromUnit(e.target.value)}
            aria-label="Convert from unit"
            className="h-12 w-28 shrink-0 rounded-xl border border-line bg-white px-2 text-sm focus:border-ink focus:outline-none sm:w-36 sm:px-3"
          >
            {ALL_UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFromUnit(toUnit);
              setToUnit(fromUnit);
            }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-ink hover:border-ink"
            aria-label="Swap units"
          >
            <ArrowRightLeft className="h-4 w-4" />
          </button>
          <select
            value={toUnit}
            onChange={(e) => setToUnit(e.target.value)}
            aria-label="Convert to unit"
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm focus:border-ink focus:outline-none"
          >
            {ALL_UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-4 rounded-xl bg-terracotta-600 p-4 text-white">
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/70">Result</p>
          <p className="mt-1 font-display text-2xl font-light tabular-nums [overflow-wrap:anywhere] sm:text-3xl">
            {formatAreaValue(convert(toUnit), 4, units.locale)}{" "}
            <span className="text-base">{ALL_UNITS.find((u) => u.value === toUnit)?.label}</span>
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {units.quick.map((unit) => (
          <div key={unit} className="min-w-0 rounded-tile bg-white p-3 sm:p-4">
            <dt className="text-[11px] uppercase tracking-[0.1em] text-ink-muted sm:tracking-[0.14em]">
              {ALL_UNITS.find((u) => u.value === unit)?.label}
            </dt>
            <dd className="mt-1 text-base font-semibold text-ink tabular-nums [overflow-wrap:anywhere] sm:text-lg">{formatAreaValue(convert(unit), 4, units.locale)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Page                                                                      */
/* ------------------------------------------------------------------------ */

export default function PropertyDetails() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = router.query;
  // Links stay in this listing's country (the URL's).
  const to = useCountryHref();
  const { user, isAuthenticated } = useSelector((state) => state.user);
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLiked, setIsLiked] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const railRef = useRef(null);
  const [showConverter, setShowConverter] = useState(false);
  const contactRef = useRef(null);
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  useEffect(() => {
    if (id) {
      fetchProperty();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [id]);

  const fetchProperty = async () => {
    try {
      setLoading(true);
      const { data } = await axios.get(`/api/property/${id}`);
      setProperty(data.property);
      if (user && user.likes) {
        setIsLiked(user.likes.includes(id));
      }
    } catch (error) {
      toast.error("Failed to load property");
      router.push(to("/browse"));
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async () => {
    if (!isAuthenticated) {
      toast.error("Please login to save properties");
      router.push("/login");
      return;
    }

    const nextLiked = !isLiked;
    setIsLiked(nextLiked);
    toast.success(nextLiked ? "Added to favorites" : "Removed from favorites");

    if (user) {
      const nextLikes = nextLiked ? [...(user.likes || []), id] : (user.likes || []).filter((likeId) => likeId !== id);
      dispatch(userExist({ ...user, likes: nextLikes }));
    }

    try {
      await axios.post(`/api/user/like/${id}/${user._id}`);
    } catch (error) {
      setIsLiked(!nextLiked);
      if (user) {
        dispatch(userExist({ ...user }));
      }
      toast.error("Could not update favorites. Try again.");
    }
  };

  const handleShare = () => {
    const propertyUrl = `${baseUrl}/property/${id}`;
    const usageLabel = property.usage_type === "rent" ? "Rent" : property.usage_type === "lease" ? "Lease" : "Sale";
    const title = `${property.bhk_type || ""} ${property.property_type?.replace(/_/g, " ")} for ${usageLabel} in ${property.address?.city}`;
    const message = `Check out this property: ${title}\nPrice: ${displayPrice(property)}\nArea: ${property.square_feet || property.covered_area} sqft\nLocation: ${property.address?.property_address}\n\n${propertyUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
  };

  const getEmbedVideoUrl = (url) => {
    if (!url) return null;
    const youtubeMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (youtubeMatch) return `https://www.youtube.com/embed/${youtubeMatch[1]}`;
    const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
    if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    return null;
  };

  // Sections present for this listing, in page order.
  const sections = useMemo(() => {
    if (!property) return [];
    const hasProject =
      property.builder ||
      property.project_size ||
      property.total_units ||
      property.launch_date ||
      property.rera_number ||
      property.google_maps_link ||
      property.brochure?.url;
    return [
      { id: "overview", label: "Overview" },
      { id: "details", label: "Details" },
      hasProject && { id: "project", label: "Project" },
      hasAnyAmenity(property.amenities) && { id: "amenities", label: "Amenities" },
      property.video_url && { id: "video", label: "Video" },
      { id: "area", label: "Area" },
    ].filter(Boolean);
  }, [property]);

  // Highlight the rail item for the section currently in view.
  useEffect(() => {
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    // The last section is short and can never reach the trigger line, so
    // claim it once the page is scrolled to the very bottom.
    const last = sections[sections.length - 1].id;
    const onScroll = () => {
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) setActiveSection(last);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [sections]);

  // On narrow screens the rail scrolls sideways: keep the active item visible
  // (horizontal scroll of the rail only, never the page).
  useEffect(() => {
    const rail = railRef.current;
    const item = rail?.querySelector(`[data-section="${activeSection}"]`);
    if (!rail || !item || rail.scrollWidth <= rail.clientWidth) return;
    const target = item.offsetLeft - (rail.clientWidth - item.offsetWidth) / 2;
    rail.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [activeSection]);

  if (loading) {
    return (
      <Layout>
        <SeoHead title="Property Details" description="View property details, photos, pricing, and contact information." />
        <PropertyDetailSkeleton />
      </Layout>
    );
  }

  if (!property) {
    return (
      <Layout>
        <div className="container py-24 text-center">
          <h1 className="font-display text-4xl font-light text-ink">Property not found</h1>
          <Link href={to("/browse")} className="mt-6 inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-white">
            Browse properties
          </Link>
        </div>
      </Layout>
    );
  }

  const canonical = `${baseUrl}/property/${id}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.address?.property_address,
    description: property.description,
    url: canonical,
    image: property.photos?.map((photo) => photo.url).filter(Boolean),
    numberOfRooms: property.nums_bedrooms,
    numberOfBathroomsTotal: property.nums_bathrooms,
    floorSize: {
      "@type": "QuantitativeValue",
      value: property.square_feet,
      unitText: "SQFT",
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: property.address?.property_address,
      addressLocality: property.address?.city,
      addressRegion: property.address?.state,
      postalCode: property.address?.pincode,
      addressCountry: "IN",
    },
    offers: {
      "@type": "Offer",
      price: property.price,
      priceCurrency: "INR",
      availability: property.status === "available" ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
    },
    seller: property.uploaded_by && {
      "@type": "RealEstateAgent",
      name: property.uploaded_by.username,
      telephone: property.uploaded_by.phone,
      email: property.uploaded_by.email,
      address: property.uploaded_by.city,
    },
  };

  const photos = property.photos?.length ? property.photos : [{ url: PLACEHOLDER_IMAGE }];
  const headline = propertyHeadline(property);
  const areaSqft = Number(property.covered_area) || Number(property.square_feet) || 0;
  // The listing's own country decides its area units, whatever the visitor browses.
  const areaUnits = areaDefaults(property.country);
  const compareUnit = ALL_UNITS.find((u) => u.value === areaUnits.compare.unit);
  const addressLine = [property.address?.property_address, property.address?.locality, property.address?.city, property.address?.state]
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .join(", ");

  const contactName = property.contact_person_name || property.uploaded_by?.username;
  const contactPhone = property.contact_phone || property.uploaded_by?.phone;
  const contactEmail = property.contact_email || property.uploaded_by?.email;
  const contactWhatsapp = property.contact_whatsapp || contactPhone;

  const details = [
    ["Property type", property.property_type && formatLabel(property.property_type)],
    ["Configuration", property.bhk_type],
    ["Balconies", property.nums_balconies > 0 && property.nums_balconies],
    ["Furnishing", property.furnishing && formatLabel(property.furnishing)],
    [
      "Floor",
      property.floor_number &&
        (property.total_floors ? `${property.floor_number} of ${property.total_floors}` : String(property.floor_number)),
    ],
    ["Facing", property.facing && formatLabel(property.facing.replace(/-/g, " "))],
    ["Possession", possessionLabel(property.possession_status)],
    ["Property age", property.property_age && formatLabel(property.property_age)],
    ["Ownership", property.ownership && formatLabel(property.ownership)],
    ["Super built-up area", formatSqft(property.covered_area, property.country)],
    ["Carpet area", formatSqft(property.carpet_area, property.country)],
    [`Price per ${PRICE_UNIT_LABELS[property.price_unit] || "sq.ft"}`, formatRate(property, { unit: null })],
    ["Listing status", property.status && formatLabel(property.status)],
  ].filter(([, v]) => v);

  const projectFacts = [
    ["Builder", property.builder?.name],
    ["Project size", property.project_size],
    ["Total units", property.total_units],
    ["Launch date", property.launch_date],
    ["RERA number", property.rera_number],
  ].filter(([, v]) => v);

  // Only what the listing actually has: absent amenities are never mentioned.
  const amenityGroups = AMENITY_GROUPS.map((g) => ({
    ...g,
    have: g.items.filter(([key]) => property.amenities?.[key]),
  })).filter((g) => g.have.length > 0);
  const amenityCount = amenityGroups.reduce((sum, g) => sum + g.have.length, 0);

  const specTiles = [
    property.nums_bedrooms > 0 && { label: "Bedrooms", value: property.nums_bedrooms, icon: Bed },
    property.nums_bathrooms > 0 && { label: "Bathrooms", value: property.nums_bathrooms, icon: Bath },
    areaSqft > 0 && { label: "Sq.ft", value: formatNumber(areaSqft, property.country), icon: Maximize },
    property.possession_status && {
      label: "Possession",
      value: possessionLabel(property.possession_status),
      icon: BadgeCheck,
      small: true,
    },
  ].filter(Boolean);
  const usageWord = property.usage_type === "rent" ? "Rent" : property.usage_type === "lease" ? "Lease" : "Sale";
  const refNo = String(property._id || id || "").slice(-6).toUpperCase();

  const scrollToSection = (sid) => {
    const el = document.getElementById(sid);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 136;
    window.scrollTo({ top, behavior: "smooth" });
  };

  const sectionNo = (sid) => sections.findIndex((s) => s.id === sid) + 1;

  return (
    <Layout>
      <SeoHead
        title={property.address?.property_address}
        description={property.description?.slice(0, 150)}
        image={property.photos?.[0]?.url}
        type="article"
        canonical={canonical}
        jsonLd={jsonLd}
      />

      <div className="container pb-28 pt-6 sm:pt-10 lg:pb-20">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
          <Link href={to("/")} className="hover:text-ink">
            Home
          </Link>
          <span aria-hidden>/</span>
          <Link href={to("/browse")} className="hover:text-ink">
            Properties
          </Link>
          {property.address?.city && (
            <>
              <span aria-hidden>/</span>
              <Link href={to(`/browse?city=${encodeURIComponent(property.address.city)}`)} className="hover:text-ink">
                {property.address.city}
              </Link>
            </>
          )}
          <span aria-hidden>/</span>
          <span className="truncate text-ink">{headline}</span>
        </nav>

        {/* Title row */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE }}
          className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              <span>For {usageWord.toLowerCase()}</span>
              {property.project_name && property.project_name !== headline && (
                <>
                  <span aria-hidden className="h-3 w-px bg-line" />
                  <span className="text-terracotta-700">{property.project_name}</span>
                </>
              )}
              {refNo && (
                <>
                  <span aria-hidden className="h-3 w-px bg-line" />
                  <span className="tabular-nums">Ref. {refNo}</span>
                </>
              )}
            </p>
            <MaskLines
              as="h1"
              onMount
              delay={0.05}
              lines={[headline]}
              className="mt-4 font-display text-[clamp(2.1rem,4.8vw,4rem)] font-light leading-[1] tracking-display text-ink"
            />
            <p className="mt-3 flex items-start gap-1.5 text-[15px] text-ink-muted">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {addressLine}
                {property.address?.pincode ? ` – ${property.address.pincode}` : ""}
              </span>
            </p>
          </div>
          <div className="flex items-end gap-4 lg:flex-col lg:items-end">
            <div className="lg:text-right">
              <p className="text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                {property.usage_type === "rent" ? "Rent" : property.usage_type === "lease" ? "Lease" : "Price"}
              </p>
              <p className="text-[clamp(1.9rem,3.4vw,2.75rem)] font-bold leading-none tracking-tight text-ink tabular-nums">
                {displayPrice(property)}
              </p>
              {property.price_per_sqft > 0 && (
                <p className="mt-1 text-sm text-ink-muted tabular-nums">{formatRate(property)}</p>
              )}
            </div>
            <div className="ml-auto flex gap-2 lg:ml-0">
              <button
                type="button"
                onClick={handleShare}
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-ink"
                title="Share on WhatsApp"
                aria-label="Share on WhatsApp"
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleLike}
                aria-pressed={isLiked}
                aria-label={isLiked ? "Remove from favourites" : "Save to favourites"}
                className={cn(
                  "grid h-11 w-11 place-items-center rounded-full border transition-colors",
                  isLiked ? "border-terracotta-600 bg-terracotta-600 text-white" : "border-line bg-white text-ink hover:border-ink",
                )}
              >
                <Heart className={cn("h-4 w-4", isLiked && "fill-current")} />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Gallery */}
        <motion.div
          className="mt-8"
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: EASE, delay: 0.08 }}
        >
          <Gallery photos={photos} title={headline} tags={<PropertyTags property={property} tone="dark" />} />
        </motion.div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            {/* Section rail */}
            <div className="sticky top-16 z-30 -mx-4 border-b border-line bg-paper/95 px-4 supports-[backdrop-filter]:bg-paper/85 supports-[backdrop-filter]:backdrop-blur-md sm:mx-0 sm:px-0">
              <nav ref={railRef} className="relative flex gap-1 overflow-x-auto py-3 no-scrollbar" aria-label="Sections">
                {sections.map((s, i) => (
                  <button
                    key={s.id}
                    data-section={s.id}
                    type="button"
                    onClick={() => scrollToSection(s.id)}
                    aria-current={activeSection === s.id ? "true" : undefined}
                    className={cn(
                      "relative shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors",
                      activeSection === s.id ? "text-white" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {activeSection === s.id && (
                      <motion.span
                        layoutId="detail-rail"
                        className="absolute inset-0 rounded-full bg-ink"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span className="relative">
                      <span className={cn("mr-1.5 font-display text-[11px] tracking-[0.18em]", activeSection === s.id ? "text-white/60" : "text-terracotta-700")}>
                        {ROMAN[i] || i + 1}
                      </span>
                      {s.label}
                    </span>
                  </button>
                ))}
              </nav>
            </div>

            {/* 01 Overview */}
            <section id="overview" className="scroll-mt-36 pt-10">
              <SectionTitle n={sectionNo("overview")} title="Overview" />
              {specTiles.length > 0 && (
                <motion.dl
                  className={cn("grid grid-cols-2 border-y border-ink", SPEC_COLS[specTiles.length])}
                  variants={staggerParent}
                  initial="hidden"
                  whileInView="show"
                  viewport={VIEWPORT}
                >
                  {specTiles.map(({ label, value, icon: Icon, small }, i) => (
                    <motion.div
                      key={label}
                      variants={staggerChild}
                      className={cn(
                        "flex flex-col justify-between gap-5 py-6 pr-4 sm:px-6",
                        i % 2 === 1 && "border-l border-line pl-4",
                        i % 2 === 0 && i > 0 && "sm:border-l sm:border-line",
                        i >= 2 && "border-t border-line sm:border-t-0",
                        i === 0 && "sm:pl-0",
                      )}
                    >
                      <dt className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-ink-muted">
                        <Icon className="h-3.5 w-3.5" aria-hidden />
                        {label}
                      </dt>
                      <dd className={cn("font-display font-light leading-none text-ink tabular-nums", small ? "text-2xl" : "text-5xl")}>
                        {value}
                      </dd>
                    </motion.div>
                  ))}
                </motion.dl>
              )}
              {property.description && (
                <Reveal className="mt-10 max-w-[66ch]">
                  <p className="eyebrow">About this property</p>
                  <p className="mt-4 whitespace-pre-line text-[17px] leading-[1.75] text-ink-soft first-letter:float-left first-letter:mr-3 first-letter:mt-1.5 first-letter:font-display first-letter:text-[4.1rem] first-letter:font-light first-letter:leading-[0.78] first-letter:text-terracotta-700">
                    {property.description.trim()}
                  </p>
                </Reveal>
              )}
            </section>

            {/* 02 Details */}
            <section id="details" className="scroll-mt-36 pt-16">
              <SectionTitle n={sectionNo("details")} title="The fact sheet" kicker="Property details" />
              <motion.dl
                className="grid gap-x-12 sm:grid-cols-2"
                variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
                initial="hidden"
                whileInView="show"
                viewport={VIEWPORT}
              >
                {details.map(([k, v]) => (
                  <motion.div
                    key={k}
                    variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } }}
                    className="flex items-baseline gap-3 py-3"
                  >
                    <dt className="shrink-0 text-sm text-ink-muted">{k}</dt>
                    <span aria-hidden className="min-w-6 flex-1 border-b border-dotted border-ink/25" />
                    <dd className="text-right text-[15px] font-medium text-ink tabular-nums">{v}</dd>
                  </motion.div>
                ))}
              </motion.dl>
            </section>

            {/* 03 Project */}
            {sections.some((s) => s.id === "project") && (
              <section id="project" className="scroll-mt-36 pt-16">
                <SectionTitle n={sectionNo("project")} title="Project & builder" />
                <Reveal className="rounded-panel bg-white p-6 sm:p-8">
                  {property.builder && (
                    <Link href={`/builders/${property.builder._id}`} className="group mb-6 flex w-fit items-center gap-4">
                      <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-paper">
                        {property.builder.logo?.url ? (
                          <img
                            src={optimizeImage(property.builder.logo.url, 200)}
                            loading="lazy"
                            decoding="async"
                            alt={property.builder.name}
                            className="h-full w-full object-contain mix-blend-multiply"
                          />
                        ) : (
                          <Building2 className="h-6 w-6 text-ink-muted" />
                        )}
                      </span>
                      <span>
                        <span className="block text-xs text-ink-muted">By</span>
                        <span className="block text-lg font-semibold text-ink group-hover:text-terracotta-700">{property.builder.name}</span>
                        <span className="block text-xs font-medium text-terracotta-700 group-hover:underline">
                          See all projects by this builder
                        </span>
                      </span>
                    </Link>
                  )}
                  {projectFacts.length > 0 && (
                    <dl className="grid gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-3">
                      {projectFacts.map(([k, v]) => (
                        <div key={k} className="border-l border-terracotta-200 pl-4">
                          <dt className="text-[11px] uppercase tracking-[0.18em] text-ink-muted">{k}</dt>
                          <dd className="mt-1.5 break-words font-display text-lg font-light text-ink tabular-nums">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {(property.google_maps_link || property.brochure?.url) && (
                    <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-6">
                      {property.google_maps_link && (
                        <a
                          href={property.google_maps_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-11 items-center gap-2 rounded-full border border-ink px-5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
                        >
                          <MapPin className="h-4 w-4" />
                          View on Google Maps
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {property.brochure?.url && (
                        <a
                          href={property.brochure.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-11 items-center gap-2 rounded-full border border-ink px-5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
                        >
                          <FileText className="h-4 w-4" />
                          Download brochure
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  )}
                </Reveal>
              </section>
            )}

            {/* Amenities */}
            {amenityCount > 0 && (
              <section id="amenities" className="scroll-mt-36 pt-16">
                <SectionTitle
                  n={sectionNo("amenities")}
                  title="Amenities & features"
                  kicker={`${amenityCount} ${amenityCount === 1 ? "amenity" : "amenities"}`}
                />
                <motion.div
                  className="grid gap-4 md:grid-cols-2 md:items-start"
                  variants={staggerParent}
                  initial="hidden"
                  whileInView="show"
                  viewport={VIEWPORT}
                >
                  {amenityGroups.map((g) => {
                    // A lone group takes the full width instead of leaving an empty half.
                    const full = g.wide || amenityGroups.length === 1;
                    return (
                      <motion.article
                        key={g.key}
                        variants={staggerChild}
                        className={cn("rounded-panel border border-line bg-white p-6 sm:p-7", full && "md:col-span-2")}
                      >
                        <h3 className="border-b border-line pb-4 font-display text-xl font-light tracking-display text-ink">
                          {g.title}
                        </h3>
                        <ul
                          className={cn(
                            "mt-5 grid gap-3.5",
                            full ? "grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-1",
                          )}
                        >
                          {g.have.map(([key, label, Icon]) => (
                            <li key={key} className="group flex items-center gap-3">
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-terracotta-100 bg-terracotta-50 text-terracotta-700 transition-colors duration-300 group-hover:border-terracotta-600 group-hover:bg-terracotta-600 group-hover:text-white">
                                <Icon className="h-4 w-4" aria-hidden />
                              </span>
                              <span className="text-[15px] text-ink">
                                {label}
                                {g.key === "nearby" && <span className="text-ink-muted"> nearby</span>}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </motion.article>
                    );
                  })}
                </motion.div>
              </section>
            )}

            {/* 05 Video */}
            {property.video_url && (
              <section id="video" className="scroll-mt-36 pt-16">
                <SectionTitle n={sectionNo("video")} title="Property video" />
                {getEmbedVideoUrl(property.video_url) ? (
                  <div className="relative aspect-video overflow-hidden rounded-panel bg-ink">
                    {videoPlaying ? (
                      <iframe
                        src={`${getEmbedVideoUrl(property.video_url)}?autoplay=1`}
                        title="Property Video"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="absolute inset-0 h-full w-full"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setVideoPlaying(true)}
                        className="group absolute inset-0 grid place-items-center"
                        aria-label="Play property video"
                      >
                        <img
                          src={optimizeImage(photos[0]?.url, 1200)}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover opacity-50"
                        />
                        <span className="relative inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-ink transition-transform group-hover:scale-105">
                          <PlayCircle className="h-5 w-5" />
                          Watch video
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  <a
                    href={property.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-ink px-5 text-sm font-semibold text-ink"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Watch video
                  </a>
                )}
              </section>
            )}

            {/* 06 Area converter */}
            <section id="area" className="scroll-mt-36 pt-16">
              <SectionTitle n={sectionNo("area")} title="Area in your units" />
              <Reveal className="rounded-panel bg-sand p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-center gap-3 text-ink">
                    <Ruler className="h-5 w-5 shrink-0 text-terracotta-700" />
                    {areaSqft > 0 ? (
                      <span>
                        This property is <strong className="tabular-nums">{formatSqft(areaSqft, property.country)}</strong>
                        {" "}— that’s{" "}
                        <strong className="tabular-nums">
                          {formatAreaValue(areaSqft / compareUnit.sqft, 2, areaUnits.locale)} {areaUnits.compare.label}
                        </strong>
                        .
                      </span>
                    ) : (
                      <span>{areaUnits.blurb}</span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowConverter((v) => !v)}
                    aria-expanded={showConverter}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white"
                  >
                    <ArrowRightLeft className="h-4 w-4" />
                    {showConverter ? "Hide converter" : "Open converter"}
                  </button>
                </div>
                <AnimatePresence initial={false}>
                  {showConverter && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className="mt-5"
                    >
                      <AreaConverterPanel defaultSqft={areaSqft || null} country={property.country} />
                      <Link href={to("/area-converter")} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-terracotta-700 hover:underline">
                        Full area converter
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Reveal>
            </section>
          </div>

          {/* Contact card */}
          <aside ref={contactRef} id="contact" className="scroll-mt-24">
            <div className="lg:sticky lg:top-24">
              <motion.div
                className="overflow-hidden rounded-panel border border-line bg-white"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.2 }}
              >
                <div className="bg-ink p-6 text-white">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">Contact</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{displayPrice(property)}</p>
                  <p className="mt-1 truncate text-sm text-white/70">{headline}</p>
                </div>
                <div className="space-y-5 p-6">
                  {isAuthenticated ? (
                    <>
                      <div className="flex items-center gap-4">
                        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-sand text-lg font-semibold text-terracotta-700">
                          {property.uploaded_by?.photo?.url ? (
                            <img src={property.uploaded_by.photo.url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            contactName?.charAt(0).toUpperCase()
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-lg font-semibold text-ink">{contactName}</p>
                          <p className="text-sm text-ink-muted">{property.builder?.name || "Property Agent"}</p>
                        </div>
                      </div>
                      <ul className="space-y-2.5 text-sm text-ink-soft">
                        {contactPhone && (
                          <li className="flex items-center gap-3">
                            <Phone className="h-4 w-4 text-terracotta-600" />
                            <span className="tabular-nums">{contactPhone}</span>
                          </li>
                        )}
                        {contactEmail && (
                          <li className="flex items-center gap-3">
                            <Mail className="h-4 w-4 text-terracotta-600" />
                            <span className="truncate">{contactEmail}</span>
                          </li>
                        )}
                        {property.uploaded_by?.city && (
                          <li className="flex items-center gap-3">
                            <MapPin className="h-4 w-4 text-terracotta-600" />
                            {property.uploaded_by?.city}, {property.uploaded_by?.state}
                          </li>
                        )}
                      </ul>
                      <div className="grid gap-2">
                        <a
                          href={contactPhone ? `tel:${contactPhone}` : undefined}
                          aria-disabled={!contactPhone}
                          className={cn(
                            "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white transition-colors hover:bg-ink-soft",
                            !contactPhone && "pointer-events-none opacity-40",
                          )}
                        >
                          <Phone className="h-4 w-4" />
                          Call agent
                        </a>
                        <a
                          href={
                            contactWhatsapp
                              ? `https://wa.me/91${contactWhatsapp.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(`Hi, I'm interested in ${property.address?.property_address}`)}`
                              : undefined
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-disabled={!contactWhatsapp}
                          className={cn(
                            "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#1F7A4D] text-sm font-semibold text-white transition-colors hover:bg-[#186440]",
                            !contactWhatsapp && "pointer-events-none opacity-40",
                          )}
                        >
                          <MessageCircle className="h-4 w-4" />
                          Chat on WhatsApp
                        </a>
                        <a
                          href={contactEmail ? `mailto:${contactEmail}` : undefined}
                          aria-disabled={!contactEmail}
                          className={cn(
                            "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line text-sm font-semibold text-ink transition-colors hover:border-ink",
                            !contactEmail && "pointer-events-none opacity-40",
                          )}
                        >
                          <Mail className="h-4 w-4" />
                          Email agent
                        </a>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="flex items-start gap-3 text-sm leading-relaxed text-ink-muted">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                        Login to view agent details and contact options.
                      </p>
                      <button
                        type="button"
                        onClick={() => router.push(`/login?redirect=${to(`/property/${id}`)}`)}
                        className="inline-flex h-12 w-full items-center justify-center rounded-full bg-terracotta-600 text-sm font-semibold text-white transition-colors hover:bg-terracotta-700"
                      >
                        Login to contact
                      </button>
                    </>
                  )}
                </div>
              </motion.div>
              {property.rera_number && (
                <p className="mt-4 flex items-center gap-2 px-2 text-xs text-ink-muted">
                  <BadgeCheck className="h-4 w-4 text-emerald-700" />
                  RERA: {property.rera_number}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-3 supports-[backdrop-filter]:backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-bold leading-tight text-ink tabular-nums">{displayPrice(property)}</p>
            <p className="truncate text-xs text-ink-muted">{headline}</p>
          </div>
          {isAuthenticated ? (
            <a
              href={contactPhone ? `tel:${contactPhone}` : "#contact"}
              onClick={(e) => {
                if (!contactPhone) {
                  e.preventDefault();
                  contactRef.current?.scrollIntoView({ behavior: "smooth" });
                }
              }}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white"
            >
              <Phone className="h-4 w-4" />
              Call
            </a>
          ) : (
            <button
              type="button"
              onClick={() => router.push(`/login?redirect=${to(`/property/${id}`)}`)}
              className="inline-flex h-11 shrink-0 items-center rounded-full bg-terracotta-600 px-5 text-sm font-semibold text-white"
            >
              Login to contact
            </button>
          )}
        </div>
      </div>
    </Layout>
  );
}

// /<cc>/property/<id>. A listing belongs to one country: under the other
// country's prefix it redirects permanently to its own (Phase 4c). A missing
// listing renders, and the page shows its own "not found" handling.
async function listingCountryProps({ params, resolvedUrl, country }) {
  const { connectDB } = await import("@/lib/db");
  const { Property } = await import("@/models/propertyModel");
  const { countryPath } = await import("@/lib/countryRoutes");
  const id = String(params.id);
  try {
    if (/^[a-f0-9]{24}$/i.test(id)) {
      await connectDB();
      const doc = await Property.findById(id).select("country").lean();
      const own = doc ? doc.country || "IN" : null;
      if (own && own !== country) {
        const qs = resolvedUrl.includes("?") ? resolvedUrl.slice(resolvedUrl.indexOf("?")) : "";
        return { redirect: { destination: countryPath(own, `/property/${id}`) + qs, permanent: true } };
      }
    }
  } catch (error) {
    console.error("Listing country check:", error.message);
  }
  return { props: {} };
}

export const getServerSideProps = withCountryPage(listingCountryProps);
