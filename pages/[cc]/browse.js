import { createPortal } from "react-dom";
import { optimizeImage, PLACEHOLDER_IMAGE } from "@/lib/images";
import React, { useEffect, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/router";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import ProjectCard from "@/components/ProjectCard";
import { ProjectGridSkeleton } from "@/components/skeletons/ProjectCardSkeleton";
import { ListingCard, ListingCardSkeleton, PropertyTags } from "@/components/property/PropertyCard";
import { Sheet, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { searchProperties } from "@/redux/slices/propertySlice";
import { DEFAULT_COUNTRY, normalizeCountryCode, resolveCountry } from "@/lib/countries";
import { citiesFor } from "@/lib/countryCities";
import { countryFromSlug, propertyPath } from "@/lib/countryRoutes";
import { useCountryHref } from "@/lib/useCountryRoute";
import { withCountryPage } from "@/lib/countryPage";
import { formatMoney } from "@/lib/money";
import { belongsElsewhere, foreignCityNote } from "@/lib/cityPreference";
import { useCity } from "@/lib/useCity";
import { CityEmptyState, ExploreOtherCities } from "@/components/property/CityExplore";
import Pagination from "@/components/ui/Pagination";
import {
  MapPin,
  Search,
  X,
  ChevronDown,
  Grid3X3,
  List,
  ArrowUpRight,
  Building2,
  Phone,
  Check,
  SlidersHorizontal,
  MessageCircle,
  Copy,
  ArrowDownUp,
  BadgeCheck,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { userExist } from "@/redux/slices/userSlice";
import { formatLabel, cn } from "@/lib/utils";
import {
  displayPrice,
  formatRate,
  possessionLabel,
  propertyArea,
  propertyHeadline,
  propertyLocation,
  usageLabel,
} from "@/lib/format";

// Filter Options Data
const FILTER_OPTIONS = {
  propertyCategories: [
    { label: "Residential", value: "residential" },
    { label: "Commercial", value: "commercial" },
    { label: "Other", value: "other" },
  ],
  propertyTypes: {
    residential: [
      { label: "Flat", value: "flat" },
      { label: "Apartment", value: "apartment" },
      { label: "Multistorey Apartment", value: "multistorey_apartment" },
      { label: "House/Villa", value: "villa" },
      { label: "House", value: "house" },
      { label: "Plot", value: "plot" },
      { label: "Land", value: "land" },
      { label: "Builder Floor", value: "builder_floor" },
      { label: "Penthouse", value: "penthouse" },
      { label: "Studio Apartment", value: "studio_apartment" },
      { label: "Residential House", value: "residential_house" },
    ],
    commercial: [
      { label: "Office Space", value: "office_space" },
      { label: "Shop", value: "shop" },
      { label: "Showroom", value: "showroom" },
      { label: "Commercial Land", value: "commercial_land" },
      { label: "Warehouse", value: "warehouse" },
      { label: "Godown", value: "godown" },
      { label: "Industrial Building", value: "industrial_building" },
      { label: "Industrial Shed", value: "industrial_shed" },
    ],
    other: [
      { label: "Agricultural Land", value: "agricultural_land" },
      { label: "Farm House", value: "farm_house" },
    ],
  },
  bhkOptions: ["1 BHK", "2 BHK", "3 BHK", "4 BHK", "5 BHK", "5+ BHK"],
  budgetOptions: {
    min: [
      { label: "Min", value: "" },
      { label: "₹5 Lac", value: "500000" },
      { label: "₹10 Lac", value: "1000000" },
      { label: "₹20 Lac", value: "2000000" },
      { label: "₹30 Lac", value: "3000000" },
      { label: "₹50 Lac", value: "5000000" },
      { label: "₹1 Cr", value: "10000000" },
      { label: "₹2 Cr", value: "20000000" },
    ],
    max: [
      { label: "Max", value: "" },
      { label: "₹10 Lac", value: "1000000" },
      { label: "₹30 Lac", value: "3000000" },
      { label: "₹50 Lac", value: "5000000" },
      { label: "₹1 Cr", value: "10000000" },
      { label: "₹2 Cr", value: "20000000" },
      { label: "₹5 Cr", value: "50000000" },
    ],
  },
  // India's lists above are the ones browse has always used; another country's
  // come from its budget_steps (see budgetOptionsFor).
  areaOptions: {
    min: [
      { label: "Min", value: "" },
      { label: "500 sqft", value: "500" },
      { label: "1000 sqft", value: "1000" },
      { label: "1500 sqft", value: "1500" },
      { label: "2000 sqft", value: "2000" },
      { label: "3000 sqft", value: "3000" },
    ],
    max: [
      { label: "Max", value: "" },
      { label: "1000 sqft", value: "1000" },
      { label: "2000 sqft", value: "2000" },
      { label: "3000 sqft", value: "3000" },
      { label: "5000 sqft", value: "5000" },
    ],
  },
  possessionStatus: [
    { label: "Ready To Move", value: "ready_to_move" },
    { label: "Under Construction", value: "under_construction" },
  ],
  saleType: [
    { label: "New", value: "new" },
    { label: "Resale", value: "resale" },
  ],
  postedSince: [
    { label: "All", value: "" },
    { label: "Yesterday", value: "1" },
    { label: "Last Week", value: "7" },
    { label: "Last 2 Weeks", value: "14" },
    { label: "Last 3 Weeks", value: "21" },
    { label: "Last Month", value: "30" },
    { label: "Last 2 Months", value: "60" },
    { label: "Last 4 Months", value: "120" },
  ],
  postedBy: [
    { label: "Owners", value: "owner" },
    { label: "Agents", value: "agent" },
    { label: "Builders", value: "builder" },
  ],
  ownership: [
    { label: "Freehold", value: "freehold" },
    { label: "Leasehold", value: "leasehold" },
    { label: "Power Of Attorney", value: "power_of_attorney" },
    { label: "Co-operative Society", value: "cooperative_society" },
  ],
  furnishing: [
    { label: "Furnished", value: "furnished" },
    { label: "Semi-Furnished", value: "semi_furnished" },
    { label: "Unfurnished", value: "unfurnished" },
  ],
  amenities: [
    { label: "Reserved Parking", value: "reserved_parking" },
    { label: "Visitor Parking", value: "visitor_parking" },
    { label: "Lift", value: "lift" },
    { label: "Power Back Up", value: "power_backup" },
    { label: "Piped Gas", value: "gas_pipeline" },
    { label: "Park", value: "park" },
    { label: "Kids Play Area", value: "kids_play_area" },
    { label: "Gymnasium", value: "gymnasium" },
    { label: "Swimming Pool", value: "swimming_pool" },
    { label: "Club House", value: "club_house" },
    { label: "Security", value: "security" },
    { label: "CCTV", value: "cctv" },
    { label: "Fire Safety", value: "fire_safety" },
    { label: "Water Storage", value: "water_storage" },
    { label: "Rain Water Harvesting", value: "rain_water_harvesting" },
    { label: "Sewage Treatment", value: "sewage_treatment" },
    { label: "Intercom", value: "intercom" },
    { label: "Maintenance Staff", value: "maintenance_staff" },
    { label: "Shopping Center", value: "shopping_center" },
    { label: "Hospital Nearby", value: "hospital" },
    { label: "School Nearby", value: "school" },
    { label: "ATM Nearby", value: "atm" },
  ],
  facing: [
    { label: "East", value: "east" },
    { label: "North", value: "north" },
    { label: "North - East", value: "north-east" },
    { label: "North - West", value: "north-west" },
    { label: "South", value: "south" },
    { label: "South - East", value: "south-east" },
    { label: "South - West", value: "south-west" },
    { label: "West", value: "west" },
  ],
  floor: [
    { label: "Basement", value: "basement" },
    { label: "Ground", value: "ground" },
    { label: "1-4", value: "1-4" },
    { label: "5-8", value: "5-8" },
    { label: "9-12", value: "9-12" },
    { label: "13-16", value: "13-16" },
    { label: "16+", value: "16+" },
  ],
  bathrooms: ["1", "2", "3", "4", "5"],
};

const SEARCH_PROPERTY_TYPES = [
  { label: "Flat", value: "flat" },
  { label: "House/Villa", value: "house" },
  { label: "Plot/Land", value: "plot" },
  { label: "Commercial Office Space", value: "office_space" },
  { label: "Shops / Showrooms", value: "shop" },
  { label: "Other Commercial", value: "other_commercial" },
  { label: "Agricultural Land", value: "agricultural_land" },
  { label: "Farm House", value: "farm_house" },
];

const SORT_OPTIONS = [
  { label: "Relevance", value: "relevance" },
  { label: "Price: low to high", value: "price_low" },
  { label: "Price: high to low", value: "price_high" },
  { label: "Most recent", value: "newest" },
  { label: "Rate/sqft: low to high", value: "rate_low" },
  { label: "Rate/sqft: high to low", value: "rate_high" },
];

const USAGE_OPTIONS = [
  { label: "Buy", value: "sale" },
  { label: "Rent", value: "rent" },
  { label: "Lease", value: "lease" },
];

const LAND_PROPERTY_TYPES = new Set(["plot", "land", "commercial_land", "agricultural_land", "farm_house"]);

const BHK_PROPERTY_TYPES = new Set([
  "flat",
  "apartment",
  "multistorey_apartment",
  "builder_floor",
  "penthouse",
  "studio_apartment",
  "residential_house",
  "villa",
  "house",
]);

const AMENITY_LABELS = FILTER_OPTIONS.amenities.reduce((acc, a) => {
  acc[a.value] = a.label;
  return acc;
}, {});

// Renders dropdown/menu content into document.body via a portal, positioned
// from the trigger's actual screen coordinates. Panels nested inside the
// sticky toolbar get painted under later sibling sections regardless of
// z-index, so they live on <body> with their own z-index (the standard fix
// Radix/MUI/Headless UI use for this class of bug).
// Budget choices in the country's own currency, labelled like its prices.
function budgetOptionsFor(country) {
  if (country === DEFAULT_COUNTRY) return FILTER_OPTIONS.budgetOptions;
  const steps = resolveCountry(country).budget_steps;
  const toOptions = (values, emptyLabel) => [
    { label: emptyLabel, value: "" },
    ...values.map((v) => ({ label: formatMoney(v, country), value: String(v) })),
  ];
  return { min: toOptions(steps.min, "Min"), max: toOptions(steps.max, "Max") };
}

function DropdownPortal({ anchorRef, isOpen, align = "left", children }) {
  const [coords, setCoords] = useState(null);

  useEffect(() => {
    if (!isOpen || !anchorRef.current) {
      setCoords(null);
      return;
    }
    const updatePosition = () => {
      if (!anchorRef.current) return;
      const rect = anchorRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + window.scrollY + 8,
        left: align === "right" ? undefined : rect.left + window.scrollX,
        right: align === "right" ? window.innerWidth - rect.right - window.scrollX : undefined,
      });
    };
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen, anchorRef, align]);

  if (!isOpen || !coords || typeof document === "undefined") return null;

  return createPortal(
    <div
      data-dropdown-portal="true"
      style={{ position: "absolute", top: coords.top, left: coords.left, right: coords.right, zIndex: 9990 }}
    >
      {children}
    </div>,
    document.body,
  );
}

const popoverClass =
  "rounded-tile border border-line bg-white p-2 shadow-[0_30px_80px_-30px_rgba(22,20,15,0.4)]";

const popoverMotion = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
};

// Module-scope (stable identity) so chips never remount on parent renders.
function ToggleChip({ label, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
        selected ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink/40",
      )}
    >
      {selected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3 text-ink-muted" />}
      {label}
    </button>
  );
}

function SelectField({ value, onChange, options, label }) {
  return (
    <select
      value={value}
      onChange={onChange}
      aria-label={label}
      className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

const shareOnWhatsApp = (property) => {
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const propertyUrl = `${baseUrl}/property/${property._id}`;
  const title = `${property.bhk_type || ""} ${property.property_type?.replace(/_/g, " ")} for ${usageLabel(property.usage_type)} in ${property.address?.city}`;
  const message = `Check out this property: ${title}\nPrice: ${displayPrice(property)}\nArea: ${property.square_feet || property.covered_area} sqft\n\n${propertyUrl}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
};

const contactFor = (property) => ({
  name: property.contact_person_name || property.uploaded_by?.username || property.builder_name || "Sales Person",
  phone: property.contact_phone || property.uploaded_by?.phone,
  whatsapp: property.contact_whatsapp || property.contact_phone || property.uploaded_by?.phone,
  city: property.uploaded_by?.city,
  propertyTitle: `${property.bhk_type || ""} ${property.property_type?.replace(/_/g, " ")} in ${property.address?.city}`,
  propertyId: property._id,
});

function ContactButton({ property, isAuthenticated, onContactClick, className }) {
  if (isAuthenticated) {
    return (
      <button
        type="button"
        onClick={() => onContactClick(contactFor(property))}
        className={cn(
          "inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink-soft",
          className,
        )}
      >
        <Phone className="h-4 w-4" />
        Contact sales person
      </button>
    );
  }
  return (
    <Link
      href={`/login?redirect=${propertyPath(property)}`}
      className={cn(
        "inline-flex h-10 w-full items-center justify-center rounded-full border border-ink px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-white",
        className,
      )}
    >
      Login to contact
    </Link>
  );
}

/* Quick View: the essentials of a listing without leaving the results. */
function QuickView({ property, onOpenChange, isAuthenticated, onContactClick, isLiked, onLike }) {
  const [photo, setPhoto] = useState(0);
  useEffect(() => setPhoto(0), [property?._id]);
  if (!property) return null;

  const photos = property.photos?.length ? property.photos : [{ url: PLACEHOLDER_IMAGE }];
  const amenities = Object.entries(property.amenities || {})
    .filter(([, v]) => v === true)
    .map(([k]) => AMENITY_LABELS[k] || formatLabel(k))
    .slice(0, 8);
  const facts = [
    ["Area", propertyArea(property)],
    ["Status", possessionLabel(property.possession_status)],
    ["Furnishing", property.furnishing && formatLabel(property.furnishing)],
    ["Facing", property.facing && formatLabel(property.facing.replace(/-/g, " "))],
    ["Floor", property.floor_number],
    ["Bedrooms", property.nums_bedrooms > 0 && property.nums_bedrooms],
    ["Bathrooms", property.nums_bathrooms > 0 && property.nums_bathrooms],
  ].filter(([, v]) => v);

  return (
    <Dialog open={!!property} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-4xl gap-0 overflow-y-auto p-0">
        <div className="grid md:grid-cols-[1.15fr_1fr]">
          <div className="bg-mist p-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-tile bg-mist">
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={photos[photo]?.url}
                  src={optimizeImage(photos[photo]?.url, 1000)}
                  alt={`${propertyHeadline(property)} — photo ${photo + 1}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </AnimatePresence>
              <PropertyTags property={property} tone="dark" max={3} className="absolute left-3 top-3" />
            </div>
            {photos.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
                {photos.map((p, i) => (
                  <button
                    key={`${p.url}-${i}`}
                    type="button"
                    onClick={() => setPhoto(i)}
                    aria-label={`Show photo ${i + 1}`}
                    className={cn(
                      "relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-xl ring-2 transition",
                      i === photo ? "ring-ink" : "ring-transparent opacity-70 hover:opacity-100",
                    )}
                  >
                    <img src={optimizeImage(p.url, 200)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-5 p-6 sm:p-7">
            <div className="pr-10">
              <DialogTitle className="font-display text-2xl font-light leading-tight tracking-tight text-ink">
                {propertyHeadline(property)}
              </DialogTitle>
              <DialogDescription className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-muted">
                <MapPin className="h-4 w-4" />
                {propertyLocation(property)}
              </DialogDescription>
            </div>

            <div className="flex items-end justify-between gap-3 rounded-tile bg-sand p-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Price</p>
                <p className="mt-0.5 text-2xl font-bold tracking-tight text-ink tabular-nums">{displayPrice(property)}</p>
              </div>
              {property.price_per_sqft > 0 && (
                <p className="text-xs text-ink-muted tabular-nums">
                  {formatRate(property)}
                </p>
              )}
            </div>

            {facts.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                {facts.map(([k, v]) => (
                  <div key={k} className="border-b border-line pb-2">
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">{k}</dt>
                    <dd className="mt-0.5 font-medium text-ink tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}

            {amenities.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {amenities.map((a) => (
                  <span key={a} className="rounded-full bg-mist px-2.5 py-1 text-xs text-ink-soft">
                    {a}
                  </span>
                ))}
              </div>
            )}

            {property.rera_number && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-800">
                <BadgeCheck className="h-4 w-4" />
                {/^rera/i.test(property.rera_number) ? property.rera_number : `RERA ${property.rera_number}`}
              </p>
            )}

            <div className="mt-auto grid gap-2 sm:grid-cols-[1fr_auto]">
              <ContactButton property={property} isAuthenticated={isAuthenticated} onContactClick={onContactClick} />
              <button
                type="button"
                onClick={(e) => onLike(e, property._id)}
                className={cn(
                  "inline-flex h-10 items-center justify-center rounded-full border px-4 text-sm font-semibold transition-colors",
                  isLiked ? "border-terracotta-600 bg-terracotta-600 text-white" : "border-line text-ink hover:border-ink",
                )}
              >
                {isLiked ? "Saved" : "Save"}
              </button>
              <Link
                href={propertyPath(property)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-terracotta-700 hover:underline sm:col-span-2"
              >
                View full details
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function BrowseProperty() {
  const router = useRouter();
  const dispatch = useDispatch();
  // The URL's /in or /ae (Phase 4c) scopes the search, budgets and cities.
  // Listings still format in their own country.
  const { properties, loading, hasMore, total, selectedCountry, countryReady } = useSelector(
    (state) => state.property,
  );
  // The city picked in this page's country ("" = All cities).
  const { city: selectedCity, setCity } = useCity();
  const urlCountry = countryFromSlug(router.query.cc) || normalizeCountryCode(router.query.country);
  const to = useCountryHref();
  const country = urlCountry || (countryReady ? selectedCountry : DEFAULT_COUNTRY);
  const countryInfo = resolveCountry(country);
  const budgetOptions = budgetOptionsFor(country);
  const countryCities = citiesFor(country);
  // ?locality= (a UAE community such as Dubai Marina) narrows one city.
  const [locality, setLocality] = useState(null); // { name, city }
  const { isAuthenticated, user } = useSelector((state) => state.user);
  const [likedIds, setLikedIds] = useState(new Set());
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState("grid");
  const [sortBy, setSortBy] = useState("relevance");
  const [activeTab, setActiveTab] = useState("properties");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(12);
  const [mobileFilterMode, setMobileFilterMode] = useState("all");
  const [quickViewProperty, setQuickViewProperty] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Filter states
  const [filters, setFilters] = useState({
    cities: [],
    usageType: "sale",
    propertyCategory: "residential",
    propertyTypes: [],
    bhkTypes: [],
    minPrice: "",
    maxPrice: "",
    minArea: "",
    maxArea: "",
    possessionStatus: [],
    saleType: [],
    postedSince: "",
    postedBy: [],
    ownership: [],
    furnishing: [],
    amenities: [],
    facing: [],
    floor: [],
    bathrooms: [],
    hasPhotos: false,
    hasVideos: false,
    verifiedOnly: false,
  });

  // Dropdown states
  const [openDropdown, setOpenDropdown] = useState(null);
  const [cityInput, setCityInput] = useState("");
  const [citySearch, setCitySearch] = useState("");
  const [budgetTab, setBudgetTab] = useState("min");
  const [expandedFilters, setExpandedFilters] = useState({
    budget: true,
    propertyType: true,
    bhk: true,
    coveredArea: true,
    possessionStatus: true,
    subPropertyType: true,
    saleType: false,
    postedSince: false,
    postedBy: true,
    ownership: false,
    furnishing: false,
    amenities: false,
    photosVideos: false,
    facing: false,
    floor: false,
    bathroom: false,
    sortBy: true,
    locality: true,
  });
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [selectedPropertyContact, setSelectedPropertyContact] = useState(null);
  const [explore, setExplore] = useState({ listings: [], loading: false });
  const [topCities, setTopCities] = useState([]);
  const exploreReq = useRef(0);
  const dropdownRef = useRef(null);
  const cityAnchorRef = useRef(null);
  const propertyTypeAnchorRef = useRef(null);
  const budgetAnchorRef = useRef(null);
  const prevSelectedCityRef = useRef(selectedCity);
  const isInitialMount = useRef(true);
  const prevCitiesRef = useRef([]);
  const shouldSearchOnFilterChange = useRef(false);
  const prevQueryString = useRef("");
  // ?page=N: the page to open on, the page currently shown, and a guard so the
  // cities effect doesn't run a second, page-1 search when the URL sets cities.
  const urlPageRef = useRef(1);
  const pageRef = useRef(1);
  const skipCitiesSearch = useRef(false);
  const pendingUrlFilters = useRef(null);
  const resultsRef = useRef(null);
  const isInitialSortMount = useRef(true);
  const isInitialUsageTypeMount = useRef(true);
  const selectedPropertyTypes = filters.propertyTypes;
  const hasSelectedPropertyTypes = selectedPropertyTypes.length > 0;
  const hasBhkTypes = selectedPropertyTypes.some((type) => BHK_PROPERTY_TYPES.has(type));
  const hasOnlyLandTypes =
    hasSelectedPropertyTypes && selectedPropertyTypes.every((type) => LAND_PROPERTY_TYPES.has(type));
  const hasOnlyBuiltTypes =
    hasSelectedPropertyTypes && selectedPropertyTypes.every((type) => !LAND_PROPERTY_TYPES.has(type));
  const areaLabel = hasOnlyLandTypes ? "Plot area (sqft)" : hasOnlyBuiltTypes ? "Covered area (sqft)" : "Area (sqft)";
  const shouldShowBhkFilters = hasSelectedPropertyTypes && hasBhkTypes;

  // City counts for the "Explore other cities" chips.
  // Of the country being browsed.
  useEffect(() => {
    if (!urlCountry && !countryReady) return;
    let cancelled = false;
    fetch(`/api/property/top-cities?country=${country}`)
      .then((res) => res.json())
      .then((data) => !cancelled && setTopCities(data?.cities || []))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [country, urlCountry, countryReady]);

  useEffect(() => {
    if (user?.likes?.length) {
      setLikedIds(new Set(user.likes.map((id) => id.toString())));
    } else {
      setLikedIds(new Set());
    }
  }, [user?.likes]);

  const handleLikeToggle = (event, propertyId) => {
    event.preventDefault();
    event.stopPropagation();

    if (!isAuthenticated || !user?._id) {
      toast.error("Please login to save properties");
      router.push(`/login?redirect=${to(`/property/${propertyId}`)}`);
      return;
    }

    const wasLiked = likedIds.has(propertyId);
    const nextLikedIds = new Set(likedIds);
    if (wasLiked) {
      nextLikedIds.delete(propertyId);
    } else {
      nextLikedIds.add(propertyId);
    }
    setLikedIds(nextLikedIds);

    const nextLikes = wasLiked
      ? (user.likes || []).filter((id) => id !== propertyId)
      : [...(user.likes || []), propertyId];
    dispatch(userExist({ ...user, likes: nextLikes }));

    fetch(`/api/user/like/${propertyId}/${user._id}`, { method: "POST" })
      .then((res) => res.json())
      .then((data) => {
        if (!data?.success) {
          throw new Error(data?.message || "Failed to toggle like");
        }
      })
      .catch(() => {
        const reverted = new Set(nextLikedIds);
        if (wasLiked) {
          reverted.add(propertyId);
        } else {
          reverted.delete(propertyId);
        }
        setLikedIds(reverted);
        dispatch(userExist({ ...user, likes: user.likes || [] }));
        toast.error("Could not update favorites. Try again.");
      });
  };

  const openMobileFilter = (mode) => {
    if (mode === "projects") {
      setActiveTab("projects");
    }
    setMobileFilterMode(mode);
    setMobileFiltersOpen(true);
  };

  // Initialize filters from URL on first load
  useEffect(() => {
    // Wait for the country too, so the first search is for the right one.
    // The remembered city is per country, so the store must have caught up with the URL.
    if (!router.isReady || !countryReady || selectedCountry !== country) return;
    const { page: pageParam, ...query } = router.query;
    const urlPage = Math.max(1, parseInt(pageParam, 10) || 1);

    // The page number is tracked apart from the filters: when only ?page=
    // changed (Back/Forward, or our own URL update) just load that page.
    const currentQueryString = JSON.stringify(query);
    const queryChanged = currentQueryString !== prevQueryString.current;
    const isFirstLoad = prevQueryString.current === "";
    prevQueryString.current = currentQueryString;
    if (!isFirstLoad && !queryChanged) {
      if (urlPage !== pageRef.current) handleSearch(urlPage);
      return;
    }
    urlPageRef.current = urlPage;

    // ?city= decides; without it, the city picked in this country (kept per
    // country, so never the other's). A city of the other country in a link
    // (/in/browse?city=Dubai) is dropped with a note, so the page shows this
    // country's listings instead of nothing.
    const askedCities =
      typeof query.city === "string"
        ? query.city
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean)
        : [];
    const foreignCities = askedCities.filter((c) => belongsElsewhere(c, country));
    if (foreignCities.length > 0) toast(foreignCityNote(foreignCities[0], country), { id: "foreign-city" });
    const cityListFromQuery = query.city
      ? askedCities.filter((c) => !foreignCities.includes(c))
      : selectedCity
        ? [selectedCity]
        : [];

    const newFilters = {
      cities: cityListFromQuery,
      usageType: query.usageType || "sale",
      propertyCategory: query.category || "residential",
      propertyTypes: query.type ? query.type.split(",") : [],
      bhkTypes: query.bhk ? query.bhk.split(",") : [],
      minPrice: query.minPrice || "",
      maxPrice: query.maxPrice || "",
      minArea: query.minArea || "",
      maxArea: query.maxArea || "",
      possessionStatus: query.possessionStatus ? query.possessionStatus.split(",") : [],
      postedBy: query.postedBy ? query.postedBy.split(",") : [],
      saleType: query.saleType ? query.saleType.split(",") : [],
      furnishing: query.furnishing ? query.furnishing.split(",") : [],
      ownership: query.ownership ? query.ownership.split(",") : [],
      amenities: query.amenities ? query.amenities.split(",") : [],
      facing: query.facing ? query.facing.split(",") : [],
      floor: query.floor ? query.floor.split(",") : [],
      bathrooms: query.bathrooms ? query.bathrooms.split(",") : [],
      postedSince: query.postedSince || "",
      hasPhotos: query.hasPhotos === "true",
      hasVideos: query.hasVideos === "true",
      verifiedOnly: query.verifiedOnly === "true",
    };

    // The search below covers a change of cities too; don't let the cities
    // effect start a second search (which would also drop ?page=).
    if (cityListFromQuery.join(",") !== prevCitiesRef.current.join(",")) skipCitiesSearch.current = true;
    pendingUrlFilters.current = newFilters;
    setFilters((prev) => ({ ...prev, ...newFilters }));
    const localityName = typeof query.locality === "string" ? query.locality.trim() : "";
    setLocality(localityName && cityListFromQuery.length === 1 ? { name: localityName, city: cityListFromQuery[0] } : null);

    // A city in the URL (a search, a city link) becomes the picked city for
    // this country, so the navbar agrees with the results. Noted as already
    // applied, so the effect that follows the picked city doesn't narrow a
    // multi-city search down to that one city.
    if (query.city && cityListFromQuery[0] && cityListFromQuery[0] !== selectedCity) {
      prevSelectedCityRef.current = setCity(cityListFromQuery[0]) ?? selectedCity;
    }

    // Mark that we need to trigger search after state updates
    if (isFirstLoad || queryChanged) {
      shouldSearchOnFilterChange.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [router.isReady, router.query, countryReady, selectedCountry]);

  // Trigger search after filters are applied from URL or when filters change
  useEffect(() => {
    if (shouldSearchOnFilterChange.current) {
      // Filters read from the URL land on the next render; wait for them so the
      // search never runs with the previous (default) filters.
      const pending = pendingUrlFilters.current;
      if (pending && Object.keys(pending).some((k) => JSON.stringify(filters[k]) !== JSON.stringify(pending[k]))) return;
      pendingUrlFilters.current = null;
      shouldSearchOnFilterChange.current = false;
      const startPage = urlPageRef.current;
      urlPageRef.current = 1;
      handleSearch(startPage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [filters]);

  // Follow the picked city when it changes elsewhere (navbar, "Your city",
  // "Show all cities"): that city, or every city of this country.
  useEffect(() => {
    if (selectedCity === prevSelectedCityRef.current) return;
    prevSelectedCityRef.current = selectedCity;
    setFilters((prev) => ({ ...prev, cities: selectedCity ? [selectedCity] : [] }));
    // Keyed on the city only: it is already this page's country's city.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [selectedCity]);

  // Trigger search when cities change (after initial load)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      prevCitiesRef.current = filters.cities;
      return;
    }
    const citiesKey = filters.cities.join(",");
    const prevCitiesKey = prevCitiesRef.current.join(",");
    if (citiesKey !== prevCitiesKey) {
      prevCitiesRef.current = filters.cities;
      if (skipCitiesSearch.current) {
        skipCitiesSearch.current = false; // the URL-driven search already covers it
        return;
      }
      handleSearch(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [filters.cities]);

  // Sort order should apply immediately, like changing the city does
  useEffect(() => {
    if (isInitialSortMount.current) {
      isInitialSortMount.current = false;
      return;
    }
    handleSearch(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [sortBy]);

  // Buy/Rent is a primary top-bar toggle — apply immediately, like city
  useEffect(() => {
    if (isInitialUsageTypeMount.current) {
      isInitialUsageTypeMount.current = false;
      return;
    }
    handleSearch(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [filters.usageType]);

  useEffect(() => {
    if (!shouldShowBhkFilters && filters.bhkTypes.length > 0) {
      setFilters((prev) => ({ ...prev, bhkTypes: [] }));
    }
  }, [shouldShowBhkFilters, filters.bhkTypes.length]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      // Dropdown panels render into a body-level portal, so clicks inside them
      // must not count as outside clicks.
      const insidePortal = event.target.closest?.('[data-dropdown-portal="true"]');
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) && !insidePortal) {
        setOpenDropdown(null);
      }
    };
    const handleKey = (e) => e.key === "Escape" && setOpenDropdown(null);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  // Portalled dropdowns are positioned once per scroll tick; lock page scroll while one is open.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = openDropdown !== null ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [openDropdown]);

  // The filter sheet is mobile-only: close it if the viewport grows to the
  // desktop layout, so its overlay can't linger over the sidebar view.
  useEffect(() => {
    if (!mobileFiltersOpen || typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const close = () => mq.matches && setMobileFiltersOpen(false);
    close();
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, [mobileFiltersOpen]);

  useEffect(() => {
    if (!mobileFiltersOpen || mobileFilterMode === "all") return;
    const t = setTimeout(() => {
      const target = document.getElementById(`mobile-filter-${mobileFilterMode}`);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 250); // after the sheet's slide-in
    return () => clearTimeout(t);
  }, [mobileFiltersOpen, mobileFilterMode]);

  const normalizeCity = (value) => (value || "").toString().trim().toLowerCase();
  const effectiveCities = filters.cities;
  const displayCity = effectiveCities.length > 1 ? "Multiple Cities" : effectiveCities[0] || countryInfo.short_name;
  // The community applies only while its own city is the one selected.
  const activeLocality =
    locality && effectiveCities.length === 1 && normalizeCity(effectiveCities[0]) === normalizeCity(locality.city)
      ? locality.name
      : "";
  const displayPlace = activeLocality ? `${activeLocality}, ${displayCity}` : displayCity;
  const clearLocality = () => {
    const { locality: _drop, page: _page, ...rest } = router.query;
    router.push({ pathname: router.pathname, query: rest });
  };
  const matchesCity = (property) => {
    if (effectiveCities.length === 0) return true;
    const propCity = normalizeCity(property?.address?.city);
    return effectiveCities.some((c) => normalizeCity(c) === propCity);
  };
  const visibleProperties = (effectiveCities.length > 0 ? properties?.filter(matchesCity) : properties) || [];
  const visibleCount = visibleProperties.length;

  // Same filters, every city: feeds "Explore other cities" under the visitor's
  // own city. A read-only search kept out of Redux so it can't replace the
  // main results; the selected cities are filtered out where it's shown.
  const fetchOtherCities = async (searchFilters) => {
    const reqId = ++exploreReq.current;
    if (!searchFilters.city) {
      setExplore({ listings: [], loading: false });
      return;
    }
    setExplore((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch("/api/property/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...searchFilters, city: "", locality: "", page: 1, limit: 24 }),
      });
      const data = await res.json();
      if (reqId !== exploreReq.current) return;
      setExplore({ listings: data?.properties || [], loading: false });
    } catch {
      if (reqId === exploreReq.current) setExplore({ listings: [], loading: false });
    }
  };

  const renderExploreCard = (property) =>
    activeTab === "projects" ? (
      <ProjectCard project={property} variant={viewMode === "grid" ? "tile" : "row"} />
    ) : (
      <ListingCard
        property={property}
        layout={viewMode}
        isLiked={likedIds.has(property._id)}
        onLike={(e) => handleLikeToggle(e, property._id)}
      />
    );

  const pickCity = (city) => {
    const { locality: _drop, page: _page, ...rest } = router.query;
    router.push({ pathname: router.pathname, query: { ...rest, city } });
  };

  // `fromPager`: the visitor picked a page, so add a history entry (Back
  // returns to the previous page) and bring the results into view.
  const handleSearch = async (nextPage = page, { fromPager = false } = {}) => {
    const shouldApplyBhkFilter = shouldShowBhkFilters;
    const searchFilters = {
      city: effectiveCities.join(","),
      usage_type: filters.usageType,
      property_category: filters.propertyCategory,
      property_type: filters.propertyTypes.join(","),
      bhk_type: shouldApplyBhkFilter ? filters.bhkTypes.join(",") : "",
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      minArea: filters.minArea,
      maxArea: filters.maxArea,
      possession_status: filters.possessionStatus.join(","),
      sale_type: filters.saleType.join(","),
      posted_since: filters.postedSince,
      posted_by: filters.postedBy.join(","),
      ownership: filters.ownership.join(","),
      furnishing: filters.furnishing.join(","),
      amenities: filters.amenities.join(","),
      facing: filters.facing.join(","),
      floor: filters.floor.join(","),
      bathrooms: filters.bathrooms.join(","),
      has_photos: filters.hasPhotos,
      has_videos: filters.hasVideos,
      verified_only: filters.verifiedOnly,
      sort_by: sortBy,
      page: nextPage,
      limit: pageSize,
      // Always the country being browsed, so the search never depends on
      // the cookie having been written yet.
      country,
      ...(activeLocality && { locality: activeLocality }),
    };
    dispatch(searchProperties(searchFilters));
    if (nextPage === 1) fetchOtherCities(searchFilters);
    setHasSearched(true);
    setMobileFiltersOpen(false);
    setOpenDropdown(null);
    setPage(nextPage);
    pageRef.current = nextPage;

    // Keep ?page= in the address bar so a refresh or a shared link opens the same page.
    const { page: currentParam, ...rest } = router.query;
    const urlPage = Math.max(1, parseInt(currentParam, 10) || 1);
    if (router.isReady && urlPage !== nextPage) {
      const query = nextPage > 1 ? { ...rest, page: String(nextPage) } : rest;
      router[fromPager ? "push" : "replace"]({ pathname: router.pathname, query }, undefined, {
        shallow: true,
        scroll: false,
      });
    }

    if (fromPager && resultsRef.current && typeof window !== "undefined") {
      // Below the sticky navbar (64px) and filter toolbar (64px).
      const top = resultsRef.current.getBoundingClientRect().top + window.scrollY - 140;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  };
  const goToPage = (p) => handleSearch(p, { fromPager: true });

  const handleClearAll = () => {
    setFilters({
      cities: filters.cities,
      usageType: filters.usageType,
      propertyCategory: filters.propertyCategory,
      propertyTypes: [],
      bhkTypes: [],
      minPrice: "",
      maxPrice: "",
      minArea: "",
      maxArea: "",
      possessionStatus: [],
      saleType: [],
      postedSince: "",
      postedBy: [],
      ownership: [],
      furnishing: [],
      amenities: [],
      facing: [],
      floor: [],
      bathrooms: [],
      hasPhotos: false,
      hasVideos: false,
      verifiedOnly: false,
    });
  };

  // Reset and re-run the search once the cleared filters have committed
  // (the [filters] effect picks this up). A setTimeout here would call the
  // previous render's handleSearch with the old, un-cleared filters.
  const resetAndSearch = () => {
    shouldSearchOnFilterChange.current = true;
    handleClearAll();
  };

  const toggleArrayFilter = (filterName, value) => {
    setFilters((prev) => ({
      ...prev,
      [filterName]: prev[filterName].includes(value)
        ? prev[filterName].filter((v) => v !== value)
        : [...prev[filterName], value],
    }));
  };

  const addCity = (value) => {
    const v = (value || "").trim();
    if (v && !filters.cities.includes(v)) {
      setFilters((prev) => ({ ...prev, cities: [...prev.cities, v] }));
    }
  };

  const getSearchPropertyTypeLabel = () => {
    if (filters.propertyTypes.length === 0) return "Property type";
    const labelMap = [...SEARCH_PROPERTY_TYPES, ...Object.values(FILTER_OPTIONS.propertyTypes).flat()].reduce(
      (acc, option) => {
        acc[option.value] = option.label;
        return acc;
      },
      {},
    );
    const firstLabel = labelMap[filters.propertyTypes[0]] || formatLabel(filters.propertyTypes[0]);
    if (filters.propertyTypes.length === 1) return firstLabel;
    return `${firstLabel} +${filters.propertyTypes.length - 1}`;
  };

  const getBudgetLabel = () => {
    const minL = budgetOptions.min.find((o) => o.value === filters.minPrice)?.label;
    const maxL = budgetOptions.max.find((o) => o.value === filters.maxPrice)?.label;
    if (filters.minPrice && filters.maxPrice) return `${minL} – ${maxL}`;
    if (filters.minPrice) return `${minL}+`;
    if (filters.maxPrice) return `Up to ${maxL}`;
    return "Budget";
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (filters.propertyTypes.length > 0) count++;
    if (filters.bhkTypes.length > 0) count++;
    if (filters.minPrice || filters.maxPrice) count++;
    if (filters.minArea || filters.maxArea) count++;
    if (filters.possessionStatus.length > 0) count++;
    if (filters.saleType.length > 0) count++;
    if (filters.postedSince) count++;
    if (filters.postedBy.length > 0) count++;
    if (filters.ownership.length > 0) count++;
    if (filters.furnishing.length > 0) count++;
    if (filters.amenities.length > 0) count++;
    if (filters.facing.length > 0) count++;
    if (filters.floor.length > 0) count++;
    if (filters.bathrooms.length > 0) count++;
    if (filters.hasPhotos) count++;
    if (filters.hasVideos) count++;
    if (filters.verifiedOnly) count++;
    return count;
  };
  const activeFilters = getActiveFiltersCount();

  const openContact = (contact) => {
    setSelectedPropertyContact(contact);
    setQuickViewProperty(null);
    setContactModalOpen(true);
  };

  // ---- Filter panel (shared by the desktop sidebar and the mobile sheet) ----
  // Rendered via function calls, not <Section/> components, so nothing remounts on re-render.
  const renderSection = ({ title, name, active, id, children }) => (
    <div key={name} id={id} className="scroll-mt-4 border-b border-line py-4 last:border-b-0">
      <button
        type="button"
        onClick={() => setExpandedFilters((prev) => ({ ...prev, [name]: !prev[name] }))}
        className="flex w-full items-center justify-between text-left"
        aria-expanded={!!expandedFilters[name]}
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-ink">
          {title}
          {active && <span className="h-1.5 w-1.5 rounded-full bg-terracotta-600" aria-label="active" />}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 text-ink-muted transition-transform", expandedFilters[name] && "rotate-180")}
        />
      </button>
      {expandedFilters[name] && <div className="pt-3">{children}</div>}
    </div>
  );

  const chips = (options, key) => (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const value = typeof option === "string" ? option : option.value;
        const label = typeof option === "string" ? option : option.label;
        return (
          <ToggleChip
            key={value}
            label={label}
            selected={filters[key].includes(value)}
            onClick={() => toggleArrayFilter(key, value)}
          />
        );
      })}
    </div>
  );

  const renderFilterPanel = ({ mobile = false } = {}) => {
    const pid = (name) => (mobile ? `mobile-filter-${name}` : undefined);
    return (
      <>
        {mobile &&
          renderSection({
            title: "Sort by",
            name: "sortBy",
            id: pid("sort"),
            active: sortBy !== "relevance",
            children: (
              <div className="flex flex-wrap gap-1.5">
                {SORT_OPTIONS.map((o) => (
                  <ToggleChip key={o.value} label={o.label} selected={sortBy === o.value} onClick={() => setSortBy(o.value)} />
                ))}
              </div>
            ),
          })}

        {mobile &&
          renderSection({
            title: "Listing type",
            name: "projects",
            id: pid("projects"),
            active: activeTab === "projects",
            children: (
              <div className="flex flex-wrap gap-1.5">
                <ToggleChip label="All properties" selected={activeTab === "properties"} onClick={() => setActiveTab("properties")} />
                <ToggleChip label="New projects" selected={activeTab === "projects"} onClick={() => setActiveTab("projects")} />
              </div>
            ),
          })}

        {mobile &&
          renderSection({
            title: "Cities & localities",
            name: "locality",
            id: pid("locality"),
            active: filters.cities.length > 0,
            children: (
              <>
                {filters.cities.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {filters.cities.map((city) => (
                      <span key={city} className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-[13px] text-white">
                        {city}
                        <button
                          type="button"
                          onClick={() => setFilters((prev) => ({ ...prev, cities: prev.cities.filter((c) => c !== city) }))}
                          aria-label={`Remove ${city}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add a city"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCity(cityInput);
                        setCityInput("");
                      }
                    }}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-line px-3 text-sm focus:border-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      addCity(cityInput);
                      setCityInput("");
                    }}
                    className="h-10 rounded-xl bg-mist px-4 text-sm font-medium text-ink"
                  >
                    Add
                  </button>
                </div>
              </>
            ),
          })}

        {renderSection({
          title: "Budget",
          name: "budget",
          id: pid("budget"),
          active: !!(filters.minPrice || filters.maxPrice),
          children: (
            <div className="flex items-center gap-2">
              <SelectField
                label="Minimum price"
                value={filters.minPrice}
                onChange={(e) => setFilters((prev) => ({ ...prev, minPrice: e.target.value }))}
                options={budgetOptions.min}
              />
              <span className="text-xs text-ink-muted">to</span>
              <SelectField
                label="Maximum price"
                value={filters.maxPrice}
                onChange={(e) => setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))}
                options={budgetOptions.max}
              />
            </div>
          ),
        })}

        {renderSection({
          title: "Property type",
          name: "subPropertyType",
          active: filters.propertyTypes.length > 0,
          children: (
            <>
              <div className="mb-3 grid grid-cols-3 rounded-full bg-mist p-1">
                {FILTER_OPTIONS.propertyCategories.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, propertyCategory: c.value, propertyTypes: [] }))}
                    className={cn(
                      "rounded-full py-1.5 text-xs font-semibold transition-colors",
                      filters.propertyCategory === c.value ? "bg-white text-ink shadow-sm" : "text-ink-muted",
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {chips(
                FILTER_OPTIONS.propertyTypes[filters.propertyCategory || "residential"] || FILTER_OPTIONS.propertyTypes.residential,
                "propertyTypes",
              )}
            </>
          ),
        })}

        {shouldShowBhkFilters &&
          renderSection({
            title: "BHK",
            name: "bhk",
            id: pid("bhk"),
            active: filters.bhkTypes.length > 0,
            children: chips(FILTER_OPTIONS.bhkOptions, "bhkTypes"),
          })}

        {renderSection({
          title: areaLabel,
          name: "coveredArea",
          active: !!(filters.minArea || filters.maxArea),
          children: (
            <div className="flex items-center gap-2">
              <SelectField
                label="Minimum area"
                value={filters.minArea}
                onChange={(e) => setFilters((prev) => ({ ...prev, minArea: e.target.value }))}
                options={FILTER_OPTIONS.areaOptions.min}
              />
              <span className="text-xs text-ink-muted">to</span>
              <SelectField
                label="Maximum area"
                value={filters.maxArea}
                onChange={(e) => setFilters((prev) => ({ ...prev, maxArea: e.target.value }))}
                options={FILTER_OPTIONS.areaOptions.max}
              />
            </div>
          ),
        })}

        {renderSection({
          title: "Possession status",
          name: "possessionStatus",
          active: filters.possessionStatus.length > 0,
          children: chips(FILTER_OPTIONS.possessionStatus, "possessionStatus"),
        })}

        {renderSection({
          title: "Posted by",
          name: "postedBy",
          active: filters.postedBy.length > 0,
          children: chips(FILTER_OPTIONS.postedBy, "postedBy"),
        })}

        {renderSection({
          title: "Sale type",
          name: "saleType",
          active: filters.saleType.length > 0,
          children: chips(FILTER_OPTIONS.saleType, "saleType"),
        })}

        {renderSection({
          title: "Posted since",
          name: "postedSince",
          active: !!filters.postedSince,
          children: (
            <div className="flex flex-wrap gap-1.5">
              {FILTER_OPTIONS.postedSince.map((option) => (
                <ToggleChip
                  key={option.value || "all"}
                  label={option.label}
                  selected={filters.postedSince === option.value}
                  onClick={() => setFilters((prev) => ({ ...prev, postedSince: option.value }))}
                />
              ))}
            </div>
          ),
        })}

        {renderSection({
          title: "Furnishing",
          name: "furnishing",
          active: filters.furnishing.length > 0,
          children: chips(FILTER_OPTIONS.furnishing, "furnishing"),
        })}

        {renderSection({
          title: "Ownership",
          name: "ownership",
          active: filters.ownership.length > 0,
          children: chips(FILTER_OPTIONS.ownership, "ownership"),
        })}

        {renderSection({
          title: "Amenities",
          name: "amenities",
          active: filters.amenities.length > 0,
          children: (
            <>
              {chips(showAllAmenities ? FILTER_OPTIONS.amenities : FILTER_OPTIONS.amenities.slice(0, 6), "amenities")}
              {FILTER_OPTIONS.amenities.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllAmenities(!showAllAmenities)}
                  className="mt-2 text-sm font-semibold text-terracotta-700"
                >
                  {showAllAmenities ? "Show less" : `+ ${FILTER_OPTIONS.amenities.length - 6} more`}
                </button>
              )}
            </>
          ),
        })}

        {renderSection({
          title: "Photos & videos",
          name: "photosVideos",
          active: filters.hasPhotos || filters.hasVideos,
          children: (
            <div className="flex flex-wrap gap-1.5">
              <ToggleChip
                label="With photos"
                selected={filters.hasPhotos}
                onClick={() => setFilters((prev) => ({ ...prev, hasPhotos: !prev.hasPhotos }))}
              />
              <ToggleChip
                label="With videos"
                selected={filters.hasVideos}
                onClick={() => setFilters((prev) => ({ ...prev, hasVideos: !prev.hasVideos }))}
              />
            </div>
          ),
        })}

        {renderSection({
          title: "Facing",
          name: "facing",
          active: filters.facing.length > 0,
          children: chips(FILTER_OPTIONS.facing, "facing"),
        })}

        {renderSection({
          title: "Floor",
          name: "floor",
          active: filters.floor.length > 0,
          children: chips(FILTER_OPTIONS.floor, "floor"),
        })}

        {renderSection({
          title: "Bathrooms",
          name: "bathroom",
          active: filters.bathrooms.length > 0,
          children: chips(FILTER_OPTIONS.bathrooms, "bathrooms"),
        })}

        <div className="flex items-center justify-between py-4">
          <span className="text-sm font-semibold text-ink">Verified properties only</span>
          <button
            type="button"
            role="switch"
            aria-checked={filters.verifiedOnly}
            onClick={() => setFilters((prev) => ({ ...prev, verifiedOnly: !prev.verifiedOnly }))}
            className={cn(
              "relative h-6 w-11 rounded-full transition-colors",
              filters.verifiedOnly ? "bg-terracotta-600" : "bg-line",
            )}
          >
            <span
              className={cn(
                "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                filters.verifiedOnly && "translate-x-5",
              )}
            />
          </button>
        </div>
      </>
    );
  };

  // Every match across all pages when the API reports it; otherwise this page's count with "+".
  const totalCount = Number.isFinite(total) ? total : null;
  const headlineCount = totalCount ?? visibleCount;
  const countIsOpenEnded = totalCount === null && hasMore;
  const countLabel = `${headlineCount}${countIsOpenEnded ? "+" : ""} ${headlineCount === 1 && !countIsOpenEnded ? "Property" : "Properties"}`;
  const totalPages = totalCount !== null ? Math.max(1, Math.ceil(totalCount / pageSize)) : null;
  const shownFrom = (page - 1) * pageSize + 1;
  const shownTo = shownFrom + visibleCount - 1;
  const usageWord = usageLabel(filters.usageType);
  const contactWaUrl = (c) =>
    `https://wa.me/${(c.whatsapp || c.phone)?.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
      `Hi, I'm interested in your property: ${c.propertyTitle}. Please share more details.`,
    )}`;

  return (
    <Layout>
      <SeoHead
        title={`Properties for ${usageWord} in ${displayPlace}`}
        description={`Find ${headlineCount}${countIsOpenEnded ? "+" : ""} properties for ${usageWord.toLowerCase()} in ${displayPlace}.`}
      />

      {/* Editorial header */}
      <section className="pb-8 pt-8 sm:pt-12">
        <div className="container">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-ink-muted">
            <Link href={to("/")} className="hover:text-ink">
              Home
            </Link>
            <span aria-hidden>/</span>
            <span>Properties</span>
            <span aria-hidden>/</span>
            <span className={activeLocality ? undefined : "text-ink"}>{displayCity}</span>
            {activeLocality && (
              <>
                <span aria-hidden>/</span>
                <span className="text-ink">{activeLocality}</span>
              </>
            )}
          </nav>
          <div className="mt-5 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-[clamp(2.2rem,5.2vw,4.25rem)] font-light leading-[0.98] tracking-display text-ink"
            >
              Properties for {usageWord.toLowerCase()}
              <br />
              <span className="text-ink-muted">in {displayPlace}</span>
            </motion.h1>
            <div className="flex items-end gap-3" aria-live="polite">
              <span className="font-display text-6xl font-light leading-none text-ink tabular-nums sm:text-7xl">
                {loading || !hasSearched ? (
                  <span className="inline-block h-[0.8em] w-[1.4em] animate-pulse rounded-lg bg-mist align-baseline" />
                ) : (
                  String(headlineCount).padStart(2, "0")
                )}
                {!loading && hasSearched && countIsOpenEnded && <span className="text-terracotta-600">+</span>}
              </span>
              <span className="pb-2 text-sm text-ink-muted">{loading || !hasSearched ? "Searching…" : countLabel.replace(/^\S+\s/, "").toLowerCase()}</span>
            </div>
          </div>
          {activeLocality && (
            <button
              type="button"
              onClick={clearLocality}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-white px-4 text-sm text-ink transition-colors hover:border-ink"
            >
              <span className="text-ink-muted">Community:</span>
              <span className="font-semibold">{activeLocality}</span>
              <X className="h-4 w-4 text-ink-muted" aria-hidden />
              <span className="sr-only">— show all of {displayCity}</span>
            </button>
          )}
        </div>
      </section>

      {/* Sticky toolbar */}
      <div className="sticky top-16 z-40 border-y border-line bg-paper/95 supports-[backdrop-filter]:bg-paper/85 supports-[backdrop-filter]:backdrop-blur-md">
        <div className="container">
          <div className="flex h-16 items-center gap-2" ref={dropdownRef}>
            {/* Buy / Rent / Lease segment */}
            <div className="flex shrink-0 rounded-full bg-mist p-1" role="tablist" aria-label="Listing purpose">
              {USAGE_OPTIONS.map((option) => {
                const active = filters.usageType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilters((prev) => ({ ...prev, usageType: option.value }))}
                    className={cn(
                      "relative rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors sm:px-4",
                      active ? "text-white" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="usage-segment"
                        className="absolute inset-0 rounded-full bg-ink"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span className="relative">{option.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Cities */}
            <div className="relative hidden min-w-0 md:block" ref={cityAnchorRef}>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "cities" ? null : "cities")}
                aria-expanded={openDropdown === "cities"}
                className="flex h-10 max-w-[280px] items-center gap-1.5 rounded-full border border-line bg-white pl-3 pr-2.5 text-sm text-ink hover:border-ink/40"
              >
                <MapPin className="h-4 w-4 shrink-0 text-terracotta-600" />
                <span className="truncate">{filters.cities.length ? filters.cities.join(", ") : "All cities"}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
              </button>
              <DropdownPortal anchorRef={cityAnchorRef} isOpen={openDropdown === "cities"}>
                <motion.div {...popoverMotion} className={cn(popoverClass, "w-72")}>
                  {filters.cities.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 p-2">
                      {filters.cities.map((city) => (
                        <span key={city} className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs text-white">
                          {city}
                          <button
                            type="button"
                            onClick={() => setFilters((prev) => ({ ...prev, cities: prev.cities.filter((c) => c !== city) }))}
                            aria-label={`Remove ${city}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="p-2">
                    <input
                      type="text"
                      autoFocus
                      value={citySearch}
                      onChange={(e) => setCitySearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && citySearch.trim()) {
                          addCity(citySearch);
                          setCitySearch("");
                        }
                      }}
                      placeholder="Search or type a city"
                      className="h-10 w-full rounded-full border border-line bg-paper px-4 text-sm focus:border-ink focus:outline-none"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {countryCities.filter((city) => city.name.toLowerCase().includes(citySearch.toLowerCase()))
                      .slice(0, 100)
                      .map((city) => (
                        <button
                          type="button"
                          key={city.name}
                          onClick={() => {
                            addCity(city.name);
                            setCitySearch("");
                            setOpenDropdown(null);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-mist",
                            filters.cities.includes(city.name) ? "font-semibold text-terracotta-700" : "text-ink-soft",
                          )}
                        >
                          {city.name}
                          <span className="text-xs text-ink-muted">{city.state}</span>
                        </button>
                      ))}
                    {countryCities.filter((city) => city.name.toLowerCase().includes(citySearch.toLowerCase())).length === 0 && (
                      <p className="px-3 py-3 text-sm text-ink-muted">No match — press Enter to add “{citySearch}”.</p>
                    )}
                  </div>
                </motion.div>
              </DropdownPortal>
            </div>

            {/* Property type */}
            <div className="relative hidden lg:block" ref={propertyTypeAnchorRef}>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "propertyType" ? null : "propertyType")}
                aria-expanded={openDropdown === "propertyType"}
                className={cn(
                  "flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm",
                  filters.propertyTypes.length ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink/40",
                )}
              >
                {getSearchPropertyTypeLabel()}
                <ChevronDown className="h-4 w-4 opacity-60" />
              </button>
              <DropdownPortal anchorRef={propertyTypeAnchorRef} isOpen={openDropdown === "propertyType"}>
                <motion.div {...popoverMotion} className={cn(popoverClass, "w-64")}>
                  {SEARCH_PROPERTY_TYPES.map((option) => {
                    const on = filters.propertyTypes.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleArrayFilter("propertyTypes", option.value)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-mist",
                          on ? "font-semibold text-ink" : "text-ink-soft",
                        )}
                      >
                        {option.label}
                        {on && <Check className="h-4 w-4 text-terracotta-600" />}
                      </button>
                    );
                  })}
                </motion.div>
              </DropdownPortal>
            </div>

            {/* Budget */}
            <div className="relative hidden lg:block" ref={budgetAnchorRef}>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "budget" ? null : "budget")}
                aria-expanded={openDropdown === "budget"}
                className={cn(
                  "flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm tabular-nums",
                  filters.minPrice || filters.maxPrice ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink/40",
                )}
              >
                {getBudgetLabel()}
                <ChevronDown className="h-4 w-4 opacity-60" />
              </button>
              <DropdownPortal anchorRef={budgetAnchorRef} isOpen={openDropdown === "budget"}>
                <motion.div {...popoverMotion} className={cn(popoverClass, "w-72")}>
                  <div className="grid grid-cols-2 rounded-full bg-mist p-1">
                    {[
                      ["min", "Min price"],
                      ["max", "Max price"],
                    ].map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setBudgetTab(k)}
                        className={cn(
                          "rounded-full py-1.5 text-sm font-semibold transition-colors",
                          budgetTab === k ? "bg-white text-ink shadow-sm" : "text-ink-muted",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-1 max-h-64 overflow-y-auto">
                    {(budgetTab === "min" ? budgetOptions.min : budgetOptions.max).map((option) => {
                      const on = (budgetTab === "min" ? filters.minPrice : filters.maxPrice) === option.value;
                      return (
                        <button
                          key={option.label}
                          type="button"
                          onClick={() =>
                            setFilters((prev) =>
                              budgetTab === "min" ? { ...prev, minPrice: option.value } : { ...prev, maxPrice: option.value },
                            )
                          }
                          className={cn(
                            "w-full rounded-xl px-3 py-2 text-left text-sm tabular-nums hover:bg-mist",
                            on ? "bg-terracotta-50 font-semibold text-terracotta-700" : "text-ink-soft",
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </DropdownPortal>
            </div>

            <button
              type="button"
              onClick={() => handleSearch(1)}
              className="hidden h-10 items-center gap-1.5 rounded-full bg-terracotta-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-terracotta-700 lg:inline-flex"
            >
              <Search className="h-4 w-4" />
              Search
            </button>

            <div className="ml-auto flex items-center gap-2">
              <label className="relative hidden items-center sm:flex">
                <span className="sr-only">Sort by</span>
                <ArrowDownUp className="pointer-events-none absolute left-3 h-4 w-4 text-ink-muted" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-10 appearance-none rounded-full border border-line bg-white pl-9 pr-8 text-sm text-ink focus:border-ink focus:outline-none"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-ink-muted" />
              </label>

              <div className="hidden rounded-full bg-mist p-1 sm:flex" role="tablist" aria-label="Layout">
                {[
                  ["grid", Grid3X3, "Grid view"],
                  ["list", List, "List view"],
                ].map(([mode, Icon, label]) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === mode}
                    aria-label={label}
                    onClick={() => setViewMode(mode)}
                    className={cn("relative grid h-8 w-8 place-items-center rounded-full", viewMode === mode ? "text-white" : "text-ink-muted")}
                  >
                    {viewMode === mode && (
                      <motion.span
                        layoutId="view-segment"
                        className="absolute inset-0 rounded-full bg-ink"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <Icon className="relative h-4 w-4" />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => openMobileFilter("all")}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-ink bg-white px-4 text-sm font-semibold text-ink lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
                {activeFilters > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-terracotta-600 px-1 text-[11px] text-white tabular-nums">
                    {activeFilters}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile quick chips */}
      <div className="border-b border-line lg:hidden">
        <div className="container flex gap-2 overflow-x-auto py-3 no-scrollbar">
          {[
            ["locality", filters.cities.length ? filters.cities.join(", ") : "All cities", true],
            ["budget", getBudgetLabel(), true],
            ["bhk", "BHK", shouldShowBhkFilters],
            ["sort", SORT_OPTIONS.find((o) => o.value === sortBy)?.label || "Sort", true],
            ["projects", "New projects", true],
          ].map(([mode, label, enabled]) => (
            <button
              key={mode}
              type="button"
              disabled={!enabled}
              onClick={() => openMobileFilter(mode)}
              className="shrink-0 whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] text-ink disabled:opacity-40"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="container pb-24 pt-8">
        <div className="grid gap-8 lg:grid-cols-[296px_minmax(0,1fr)]">
          {/* Desktop filter sidebar */}
          <aside className="hidden lg:block" aria-label="Filters">
            <div className="sticky top-[8.5rem] flex max-h-[calc(100dvh-9.5rem)] flex-col rounded-panel border border-line bg-white">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <p className="font-display text-lg text-ink">
                  Filters
                  {activeFilters > 0 && <span className="ml-2 text-sm text-terracotta-600 tabular-nums">({activeFilters})</span>}
                </p>
                {activeFilters > 0 && (
                  <button type="button" onClick={resetAndSearch} className="text-sm font-semibold text-ink-muted hover:text-ink">
                    Reset
                  </button>
                )}
              </div>
              <div className="flex-1 overflow-y-auto px-5">{renderFilterPanel()}</div>
              <div className="border-t border-line p-4">
                <button
                  type="button"
                  onClick={() => handleSearch(1)}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full bg-ink text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
                >
                  Apply filters
                </button>
              </div>
            </div>
          </aside>

          {/* Results */}
          <div className="min-w-0" ref={resultsRef}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-full bg-mist p-1" role="tablist" aria-label="Result type">
                {[
                  ["properties", `All properties`],
                  ["projects", "New projects"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    onClick={() => setActiveTab(key)}
                    className={cn(
                      "relative rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                      activeTab === key ? "text-ink" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {activeTab === key && (
                      <motion.span
                        layoutId="result-tab"
                        className="absolute inset-0 rounded-full bg-white shadow-sm"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>
              {activeFilters > 0 && (
                <button
                  type="button"
                  onClick={resetAndSearch}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] text-ink-soft hover:border-ink"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear {activeFilters} {activeFilters === 1 ? "filter" : "filters"}
                </button>
              )}
            </div>

            {loading || !hasSearched ? (
              activeTab === "projects" ? (
                <ProjectGridSkeleton variant={viewMode === "grid" ? "tile" : "row"} count={4} />
              ) : (
                <div className={viewMode === "grid" ? "grid gap-5 sm:grid-cols-2 xl:grid-cols-3" : "space-y-4"}>
                  {Array.from({ length: 6 }).map((_, i) => (
                    <ListingCardSkeleton key={i} layout={viewMode} />
                  ))}
                </div>
              )
            ) : visibleCount === 0 && effectiveCities.length > 0 ? (
              <div>
                <CityEmptyState
                  city={displayCity === "Multiple Cities" ? effectiveCities.join(", ") : displayCity}
                  filtered={activeFilters > 0}
                  stacked
                  onShowAll={() => setFilters((prev) => ({ ...prev, cities: [] }))}
                />
                {activeFilters > 0 && (
                  <button
                    type="button"
                    onClick={resetAndSearch}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset filters in {displayCity}
                  </button>
                )}
                <ExploreOtherCities
                  className="mt-12"
                  cities={topCities}
                  excludeCities={effectiveCities}
                  listings={explore.listings}
                  loading={explore.loading}
                  onPickCity={pickCity}
                  limit={6}
                  gridClassName={viewMode === "grid" ? "grid gap-5 sm:grid-cols-2 xl:grid-cols-3" : "space-y-4"}
                  title={activeFilters > 0 ? "Matches in other cities" : "Live now in other cities"}
                  renderCard={renderExploreCard}
                />
              </div>
            ) : visibleCount === 0 ? (
              <div className="rounded-panel border border-line bg-white p-8 text-center sm:p-12">
                <Building2 className="mx-auto h-10 w-10 text-ink-muted" />
                <h2 className="mt-4 font-display text-3xl font-light text-ink">Nothing matches — yet.</h2>
                <p className="mx-auto mt-2 max-w-md text-ink-muted">
                  No properties match your filters in {displayCity}. Loosen a filter or look across every city.
                </p>
                <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={resetAndSearch}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white"
                  >
                    Reset filters
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, cities: [] }))}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-ink px-6 text-sm font-semibold text-ink"
                  >
                    Browse all cities
                  </button>
                </div>

                {properties && properties.length > 0 && (
                  <div className="mt-10 border-t border-line pt-8 text-left">
                    <p className="eyebrow">You might like</p>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {properties.slice(0, 4).map((property) => (
                        <Link
                          key={property._id}
                          href={propertyPath(property)}
                          className="flex gap-3 rounded-tile bg-paper p-3 transition-colors hover:bg-mist"
                        >
                          <img
                            src={optimizeImage(property.photos?.[0]?.url || PLACEHOLDER_IMAGE, 200)}
                            loading="lazy"
                            decoding="async"
                            alt=""
                            className="aspect-square w-20 shrink-0 rounded-xl object-cover"
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink">{propertyHeadline(property)}</span>
                            <span className="block truncate text-sm text-ink-muted">{propertyLocation(property)}</span>
                            <span className="block font-semibold text-ink tabular-nums">{displayPrice(property)}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <motion.div
                  layout
                  className={
                    activeTab === "projects"
                      ? viewMode === "grid"
                        ? "grid gap-5 sm:grid-cols-2"
                        : "space-y-4"
                      : viewMode === "grid"
                        ? "grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
                        : "space-y-4"
                  }
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    {visibleProperties.map((property, i) =>
                      activeTab === "projects" ? (
                        <motion.div
                          key={`p-${property._id}`}
                          layout
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0, transition: { duration: 0.35, delay: Math.min(i, 8) * 0.03 } }}
                          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
                        >
                          <ProjectCard project={property} variant={viewMode === "grid" ? "tile" : "row"} />
                        </motion.div>
                      ) : (
                        <motion.div
                          key={property._id}
                          layout
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 8) * 0.03 } }}
                          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
                        >
                          <ListingCard
                            property={property}
                            layout={viewMode}
                            priority={i < 3}
                            isLiked={likedIds.has(property._id)}
                            onLike={(e) => handleLikeToggle(e, property._id)}
                            onShare={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              shareOnWhatsApp(property);
                            }}
                            onQuickView={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setQuickViewProperty(property);
                            }}
                            footer={
                              <ContactButton
                                property={property}
                                isAuthenticated={isAuthenticated}
                                onContactClick={openContact}
                              />
                            }
                          />
                        </motion.div>
                      ),
                    )}
                  </AnimatePresence>
                </motion.div>

                <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-ink-muted tabular-nums" aria-live="polite">
                    {totalCount !== null ? (
                      <>
                        Showing <span className="font-semibold text-ink">{shownFrom}–{shownTo}</span> of{" "}
                        <span className="font-semibold text-ink">{totalCount}</span>{" "}
                        {totalCount === 1 ? "property" : "properties"}
                      </>
                    ) : (
                      `Page ${page}`
                    )}
                  </p>
                  {totalPages !== null ? (
                    <Pagination page={page} totalPages={totalPages} onChange={goToPage} disabled={loading} />
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => goToPage(page - 1)}
                        disabled={page === 1}
                        className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-ink disabled:pointer-events-none disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => goToPage(page + 1)}
                        disabled={!hasMore}
                        className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-ink-soft disabled:pointer-events-none disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>

                {effectiveCities.length > 0 && (
                  <ExploreOtherCities
                    className="mt-16"
                    cities={topCities}
                    excludeCities={effectiveCities}
                    listings={explore.listings}
                    loading={explore.loading}
                    onPickCity={pickCity}
                    limit={viewMode === "grid" ? 3 : 4}
                    gridClassName={viewMode === "grid" ? "grid gap-5 sm:grid-cols-2 xl:grid-cols-3" : "space-y-4"}
                    title="Explore other cities"
                    intro={`More that fits your filters, outside ${displayCity}.`}
                    renderCard={renderExploreCard}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile filters sheet */}
      <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent side="bottom" className="lg:hidden">
          <SheetHeader>
            <SheetTitle>
              Filters
              {activeFilters > 0 && <span className="ml-2 text-base text-terracotta-600 tabular-nums">({activeFilters})</span>}
            </SheetTitle>
            <SheetDescription>
              {displayCity} · for {usageWord.toLowerCase()}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-5">{renderFilterPanel({ mobile: true })}</div>
          <SheetFooter>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-ink text-sm font-semibold text-ink"
            >
              Reset all
            </button>
            <button
              type="button"
              onClick={() => handleSearch(1)}
              className="inline-flex h-12 flex-[1.4] items-center justify-center rounded-full bg-ink text-sm font-semibold text-white"
            >
              Show results
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Quick view */}
      <QuickView
        property={quickViewProperty}
        onOpenChange={(open) => !open && setQuickViewProperty(null)}
        isAuthenticated={isAuthenticated}
        onContactClick={openContact}
        isLiked={quickViewProperty ? likedIds.has(quickViewProperty._id) : false}
        onLike={handleLikeToggle}
      />

      {/* Contact sales person */}
      <Dialog open={contactModalOpen && !!selectedPropertyContact} onOpenChange={setContactModalOpen}>
        <DialogContent className="max-w-md gap-0 p-0">
          {selectedPropertyContact && (
            <>
              <div className="rounded-t-panel bg-ink p-6 pr-14 text-white">
                <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">Regarding</p>
                <DialogTitle className="mt-1 font-display text-xl font-light capitalize text-white">
                  {selectedPropertyContact.propertyTitle}
                </DialogTitle>
              </div>
              <div className="space-y-5 p-6">
                <div className="flex items-center gap-4">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-sand text-terracotta-700">
                    <Building2 className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{selectedPropertyContact.name}</p>
                    <DialogDescription className="flex items-center gap-1 text-sm text-ink-muted">
                      {selectedPropertyContact.city ? (
                        <>
                          <MapPin className="h-3.5 w-3.5" />
                          {selectedPropertyContact.city}
                        </>
                      ) : (
                        "Sales contact"
                      )}
                    </DialogDescription>
                  </div>
                </div>

                {selectedPropertyContact.phone ? (
                  <>
                    <div className="flex items-center justify-between rounded-tile bg-paper p-4">
                      <span className="flex items-center gap-3 font-semibold text-ink tabular-nums">
                        <Phone className="h-4 w-4 text-terracotta-600" />
                        {selectedPropertyContact.phone}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(selectedPropertyContact.phone);
                          toast.success("Phone number copied");
                        }}
                        className="grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-mist hover:text-ink"
                        aria-label="Copy phone number"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <a
                        href={`tel:${selectedPropertyContact.phone}`}
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white md:hidden"
                      >
                        <Phone className="h-4 w-4" />
                        Call now
                      </a>
                      <a
                        href={contactWaUrl(selectedPropertyContact)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#1F7A4D] text-sm font-semibold text-white transition-colors hover:bg-[#186440] md:col-span-2"
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp
                      </a>
                    </div>
                  </>
                ) : (
                  <div className="rounded-tile bg-paper p-5 text-center">
                    <p className="text-ink-muted">Contact information not available.</p>
                    <Link
                      href={to(`/property/${selectedPropertyContact.propertyId}`)}
                      className="mt-3 inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white"
                    >
                      View property details
                    </Link>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

// /in/browse, /ae/browse: the country comes from the URL (Phase 4c).
export const getServerSideProps = withCountryPage();
