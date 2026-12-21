import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, ChevronDown, Home as HomeIcon, IndianRupee, MapPin, Search, X } from "lucide-react";
import { TOP_CITIES } from "@/redux/slices/propertySlice";
import { DEFAULT_COUNTRY, resolveCountry } from "@/lib/countries";
import { citiesFor } from "@/lib/countryCities";
import { countryPath } from "@/lib/countryRoutes";
import { formatMoney } from "@/lib/money";
import { useCity } from "@/lib/useCity";
import { cn } from "@/lib/utils";

/*
 * Home hero search. All option data, state and the handleSearch() URL
 * contract are carried over unchanged from the previous pages/index.js —
 * only the presentation is new.
 */

const PROPERTY_TYPE_GROUPS = {
  residential: [
    { label: "Flat", value: "flat" },
    { label: "House/Villa", value: "house" },
    { label: "Plot", value: "plot" },
  ],
  commercial: [
    { label: "Office Space", value: "office_space" },
    { label: "Shop/Showroom", value: "shop" },
    { label: "Commercial Land", value: "commercial_land" },
  ],
  other: [
    { label: "Agricultural Land", value: "agricultural_land" },
    { label: "Farm House", value: "farm_house" },
  ],
};

const PROPERTY_TYPE_LOOKUP = Object.values(PROPERTY_TYPE_GROUPS)
  .flat()
  .reduce((acc, item) => {
    acc[item.value] = item.label;
    return acc;
  }, {});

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

const bhkOptions = ["1 BHK", "2 BHK", "3 BHK", "4 BHK", "5 BHK", "5+ BHK"];

const sizeUnits = [
  { label: "Sqft", value: "sqft", factor: 1 },
  { label: "Sqyd", value: "sqyd", factor: 9 },
  { label: "Acre", value: "acre", factor: 43560 },
];

const sizeOptions = ["", "200", "300", "400", "500", "1000", "1500", "2000", "3000", "4000", "5000"];

// Budget choices from the country's budget_steps, labelled like its prices
// (India: "₹5 Lac" … "₹5 Cr", the same lists as before).
function budgetOptionsFor(country) {
  const steps = resolveCountry(country).budget_steps;
  const toOptions = (values, emptyLabel) => [
    { label: emptyLabel, value: "" },
    ...values.map((v) => ({ label: formatMoney(v, country), value: String(v) })),
  ];
  return { min: toOptions(steps.min, "Min"), max: toOptions(steps.max, "Max") };
}

const panelMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 6 },
  transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
};

const panelClass =
  "absolute left-0 top-full z-40 mt-3 rounded-panel border border-line bg-white p-5 shadow-[0_30px_80px_-30px_rgba(22,20,15,0.4)]";

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
        active ? "border-ink bg-ink text-white" : "border-line text-ink-soft hover:border-ink/40",
      )}
    >
      {children}
    </button>
  );
}

function SectionToggle({ label, open, onClick }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="flex w-full items-center justify-between py-1 text-left"
      aria-expanded={open}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">{label}</span>
      <ChevronDown className={cn("h-4 w-4 text-ink-muted transition-transform", open && "rotate-180")} />
    </button>
  );
}

// `country`: which country's budgets and cities to offer (the page's own,
// from its URL). The search starts from the city picked in that country.
export default function HeroSearch({ activeTab, className, country = DEFAULT_COUNTRY }) {
  const router = useRouter();
  const { city: selectedCity, setCity, accountCity } = useCity();
  const budgetOptions = budgetOptionsFor(country);
  const countryCities = citiesFor(country);
  const quickCities = country === DEFAULT_COUNTRY ? TOP_CITIES : countryCities.slice(0, 6);
  const BudgetIcon = resolveCountry(country).currency.code === "INR" ? IndianRupee : Banknote;

  const [locationInput, setLocationInput] = useState("");
  const [selectedLocations, setSelectedLocations] = useState([]);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [showPropertyTypeDropdown, setShowPropertyTypeDropdown] = useState(false);
  const [showBudgetDropdown, setShowBudgetDropdown] = useState(false);
  const [selectedPropertyTypes, setSelectedPropertyTypes] = useState([]);
  const [selectedBHK, setSelectedBHK] = useState([]);
  const [sizeUnit, setSizeUnit] = useState("sqft");
  const [minSize, setMinSize] = useState("");
  const [maxSize, setMaxSize] = useState("");
  const [minBudget, setMinBudget] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [budgetTab, setBudgetTab] = useState("min");
  const [citySuggestions, setCitySuggestions] = useState(countryCities);
  const [expandedSections, setExpandedSections] = useState({
    residential: true,
    bhk: true,
    commercial: false,
    other: false,
    size: false,
  });

  const locationRef = useRef(null);
  const propertyTypeRef = useRef(null);
  const budgetRef = useRef(null);

  // Follow the city picked for this country (navbar, city index): its chip,
  // or none for All cities. Cities added here only shape this search.
  useEffect(() => {
    setSelectedLocations(selectedCity ? [selectedCity] : []);
  }, [selectedCity]);

  const showBhkOptions = selectedPropertyTypes.some((type) => BHK_PROPERTY_TYPES.has(type));
  const showSizeOptions = selectedPropertyTypes.some((type) => LAND_PROPERTY_TYPES.has(type));

  useEffect(() => {
    if (!showBhkOptions && selectedBHK.length > 0) setSelectedBHK([]);
  }, [showBhkOptions, selectedBHK.length]);

  useEffect(() => {
    if (!showSizeOptions && (minSize || maxSize)) {
      setMinSize("");
      setMaxSize("");
      setSizeUnit("sqft");
    }
  }, [showSizeOptions, minSize, maxSize]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (locationRef.current && !locationRef.current.contains(event.target)) setShowLocationDropdown(false);
      if (propertyTypeRef.current && !propertyTypeRef.current.contains(event.target)) setShowPropertyTypeDropdown(false);
      if (budgetRef.current && !budgetRef.current.contains(event.target)) setShowBudgetDropdown(false);
    };
    const handleKey = (e) => {
      if (e.key !== "Escape") return;
      setShowLocationDropdown(false);
      setShowPropertyTypeDropdown(false);
      setShowBudgetDropdown(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  useEffect(() => {
    const term = locationInput.trim().toLowerCase();
    if (!term) {
      setCitySuggestions(countryCities);
      return;
    }
    setCitySuggestions(countryCities.filter((city) => `${city.name} ${city.state}`.toLowerCase().includes(term)));
  }, [locationInput, countryCities]);

  const handleAddLocation = (location) => {
    if (!selectedLocations.includes(location)) setSelectedLocations([...selectedLocations, location]);
    setLocationInput("");
    setShowLocationDropdown(false);
  };

  const handleRemoveLocation = (location) => {
    setSelectedLocations(selectedLocations.filter((l) => l !== location));
  };

  const togglePropertyType = (type) => {
    if (selectedPropertyTypes.includes(type)) {
      setSelectedPropertyTypes(selectedPropertyTypes.filter((t) => t !== type));
    } else {
      setSelectedPropertyTypes([...selectedPropertyTypes, type]);
    }
  };

  const toggleBHK = (bhk) => {
    if (selectedBHK.includes(bhk)) setSelectedBHK(selectedBHK.filter((b) => b !== bhk));
    else setSelectedBHK([...selectedBHK, bhk]);
  };

  const toggleSection = (section) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (selectedLocations.length > 0) {
      params.set("city", selectedLocations.join(","));
    } else if (selectedCity) {
      // The picked city's chip was removed: search, and from now on show,
      // All cities (browse would otherwise apply the picked city again).
      setCity("");
    }
    if (selectedPropertyTypes.length > 0) params.set("type", selectedPropertyTypes.join(","));
    if (minBudget) params.set("minPrice", minBudget);
    if (maxBudget) params.set("maxPrice", maxBudget);
    if (selectedBHK.length > 0) params.set("bhk", selectedBHK.join(","));
    if (showSizeOptions) {
      const unitFactor = sizeUnits.find((unit) => unit.value === sizeUnit)?.factor || 1;
      const normalizedMinArea = minSize ? String(Math.round(Number(minSize) * unitFactor)) : "";
      const normalizedMaxArea = maxSize ? String(Math.round(Number(maxSize) * unitFactor)) : "";
      if (normalizedMinArea) params.set("minArea", normalizedMinArea);
      if (normalizedMaxArea) params.set("maxArea", normalizedMaxArea);
      params.set("areaUnit", sizeUnit);
    }

    const destination = countryPath(country, activeTab === "buy" ? "/browse" : "/new-projects");
    const qs = params.toString();
    router.push(qs ? `${destination}?${qs}` : destination);
  };

  const getPropertyTypeLabel = () => {
    if (selectedPropertyTypes.length === 0) return "Any type";
    const firstLabel = PROPERTY_TYPE_LOOKUP[selectedPropertyTypes[0]] || "Property type";
    if (selectedPropertyTypes.length === 1) return firstLabel;
    return `${firstLabel} +${selectedPropertyTypes.length - 1}`;
  };

  const getBudgetLabel = () => {
    const minLabel = budgetOptions.min.find((b) => b.value === minBudget)?.label || "";
    const maxLabel = budgetOptions.max.find((b) => b.value === maxBudget)?.label || "";
    if (minBudget && maxBudget) return `${minLabel} – ${maxLabel}`;
    if (minBudget) return `${minLabel}+`;
    if (maxBudget) return `Up to ${maxLabel}`;
    return "Any budget";
  };

  const fieldBtn =
    "flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-paper";

  return (
    <div
      className={cn(
        "relative grid grid-cols-1 gap-1 rounded-panel border border-line bg-white p-2 shadow-[0_30px_80px_-40px_rgba(22,20,15,0.45)] md:grid-cols-[1.6fr_1fr_1fr_auto] md:items-center md:gap-0",
        className,
      )}
    >
      {/* Location */}
      <div className="relative min-w-0" ref={locationRef}>
        <div
          className="flex cursor-text items-center gap-3 rounded-2xl px-4 py-3 transition-colors hover:bg-paper"
          onClick={() => setShowLocationDropdown(true)}
        >
          <MapPin className="h-5 w-5 shrink-0 text-terracotta-600" />
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Location</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedLocations.map((loc) => (
                <span key={loc} className="inline-flex items-center gap-1 rounded-full bg-mist px-2.5 py-0.5 text-sm text-ink">
                  {loc}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveLocation(loc);
                    }}
                    className="text-ink-muted hover:text-terracotta-700"
                    aria-label={`Remove ${loc}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                onFocus={() => setShowLocationDropdown(true)}
                placeholder={selectedLocations.length === 0 ? "All cities" : "Add city"}
                aria-label="Add a city"
                className="min-w-[80px] flex-1 bg-transparent text-[15px] font-medium text-ink outline-none placeholder:text-ink placeholder:font-medium"
              />
            </div>
          </div>
        </div>

        <AnimatePresence>
          {showLocationDropdown && (
            <motion.div {...panelMotion} className={cn(panelClass, "w-full md:w-[460px]")}>
              {accountCity && (
                <div className="mb-4 border-b border-line pb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Your city</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Chip active={selectedLocations.includes(accountCity)} onClick={() => handleAddLocation(accountCity)}>
                      <span className="inline-flex items-center gap-1.5">
                        <HomeIcon className="h-3.5 w-3.5" aria-hidden />
                        {accountCity}
                      </span>
                    </Chip>
                  </div>
                </div>
              )}
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Popular cities</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {quickCities.map((city) => (
                  <Chip
                    key={city.name}
                    active={selectedLocations.includes(city.name)}
                    onClick={() => handleAddLocation(city.name)}
                  >
                    {city.name}
                  </Chip>
                ))}
              </div>
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                  {locationInput.trim() ? "Matches" : "All cities"}
                </p>
                <div className="mt-2 grid max-h-52 grid-cols-2 gap-1 overflow-y-auto pr-1 sm:grid-cols-3">
                  {citySuggestions.map((city) => (
                    <button
                      type="button"
                      key={`${city.name}-${city.state}`}
                      onClick={() => handleAddLocation(city.name)}
                      className={cn(
                        "truncate rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                        selectedLocations.includes(city.name)
                          ? "font-semibold text-terracotta-700"
                          : "text-ink-muted hover:bg-mist hover:text-ink",
                      )}
                    >
                      {city.name}
                    </button>
                  ))}
                  {citySuggestions.length === 0 && (
                    <p className="col-span-full py-2 text-sm text-ink-muted">No matching city.</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Property type */}
      <div className="relative md:border-l md:border-line" ref={propertyTypeRef}>
        <button
          type="button"
          onClick={() => setShowPropertyTypeDropdown(!showPropertyTypeDropdown)}
          className={fieldBtn}
          aria-expanded={showPropertyTypeDropdown}
        >
          <HomeIcon className="h-5 w-5 shrink-0 text-ink-muted" />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Type</span>
            <span className="block truncate text-[15px] font-medium text-ink">{getPropertyTypeLabel()}</span>
          </span>
          <ChevronDown className={cn("h-4 w-4 text-ink-muted transition-transform", showPropertyTypeDropdown && "rotate-180")} />
        </button>

        <AnimatePresence>
          {showPropertyTypeDropdown && (
            <motion.div {...panelMotion} className={cn(panelClass, "w-full space-y-3 md:w-[340px]")}>
              <div>
                <SectionToggle label="Residential" open={expandedSections.residential} onClick={() => toggleSection("residential")} />
                {expandedSections.residential && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PROPERTY_TYPE_GROUPS.residential.map((type) => (
                      <Chip key={type.value} active={selectedPropertyTypes.includes(type.value)} onClick={() => togglePropertyType(type.value)}>
                        {type.label}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>

              {showBhkOptions && (
                <div className="border-t border-line pt-3">
                  <SectionToggle label="BHK" open={expandedSections.bhk} onClick={() => toggleSection("bhk")} />
                  {expandedSections.bhk && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {bhkOptions.map((bhk) => (
                        <Chip key={bhk} active={selectedBHK.includes(bhk)} onClick={() => toggleBHK(bhk)}>
                          {bhk}
                        </Chip>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="border-t border-line pt-3">
                <SectionToggle label="Commercial" open={expandedSections.commercial} onClick={() => toggleSection("commercial")} />
                {expandedSections.commercial && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PROPERTY_TYPE_GROUPS.commercial.map((type) => (
                      <Chip key={type.value} active={selectedPropertyTypes.includes(type.value)} onClick={() => togglePropertyType(type.value)}>
                        {type.label}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-line pt-3">
                <SectionToggle label="Other" open={expandedSections.other} onClick={() => toggleSection("other")} />
                {expandedSections.other && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PROPERTY_TYPE_GROUPS.other.map((type) => (
                      <Chip key={type.value} active={selectedPropertyTypes.includes(type.value)} onClick={() => togglePropertyType(type.value)}>
                        {type.label}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>

              {showSizeOptions && (
                <div className="border-t border-line pt-3">
                  <SectionToggle label="Size" open={expandedSections.size} onClick={() => toggleSection("size")} />
                  {expandedSections.size && (
                    <div className="mt-2 space-y-2">
                      <select
                        value={sizeUnit}
                        onChange={(e) => setSizeUnit(e.target.value)}
                        aria-label="Size unit"
                        className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm"
                      >
                        {sizeUnits.map((unit) => (
                          <option key={unit.value} value={unit.value}>
                            {unit.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2">
                        <select
                          value={minSize}
                          onChange={(e) => setMinSize(e.target.value)}
                          aria-label="Minimum size"
                          className="h-10 flex-1 rounded-xl border border-line bg-white px-3 text-sm"
                        >
                          {sizeOptions.map((value, i) => (
                            <option key={`min-${value}-${i}`} value={value}>
                              {value ? `${value} ${sizeUnit}` : "Min"}
                            </option>
                          ))}
                        </select>
                        <span className="text-sm text-ink-muted">to</span>
                        <select
                          value={maxSize}
                          onChange={(e) => setMaxSize(e.target.value)}
                          aria-label="Maximum size"
                          className="h-10 flex-1 rounded-xl border border-line bg-white px-3 text-sm"
                        >
                          {sizeOptions.map((value, i) => (
                            <option key={`max-${value}-${i}`} value={value}>
                              {value ? `${value} ${sizeUnit}` : "Max"}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Budget */}
      <div className="relative md:border-l md:border-line" ref={budgetRef}>
        <button
          type="button"
          onClick={() => setShowBudgetDropdown(!showBudgetDropdown)}
          className={fieldBtn}
          aria-expanded={showBudgetDropdown}
        >
          <BudgetIcon className="h-5 w-5 shrink-0 text-ink-muted" />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Budget</span>
            <span className="block truncate text-[15px] font-medium text-ink tabular-nums">{getBudgetLabel()}</span>
          </span>
          <ChevronDown className={cn("h-4 w-4 text-ink-muted transition-transform", showBudgetDropdown && "rotate-180")} />
        </button>

        <AnimatePresence>
          {showBudgetDropdown && (
            <motion.div {...panelMotion} className={cn(panelClass, "w-full p-3 md:left-auto md:right-0 md:w-[300px]")}>
              <div className="relative grid grid-cols-2 rounded-full bg-mist p-1">
                {[
                  ["min", "Min price"],
                  ["max", "Max price"],
                ].map(([key, label]) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => setBudgetTab(key)}
                    className={cn(
                      "relative z-10 rounded-full py-2 text-sm font-medium transition-colors",
                      budgetTab === key ? "text-white" : "text-ink-muted",
                    )}
                  >
                    {budgetTab === key && (
                      <motion.span
                        layoutId="budget-tab"
                        className="absolute inset-0 -z-10 rounded-full bg-ink"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-2 max-h-60 overflow-y-auto">
                {(budgetTab === "min" ? budgetOptions.min : budgetOptions.max).map((option) => {
                  const active = (budgetTab === "min" ? minBudget : maxBudget) === option.value;
                  return (
                    <button
                      type="button"
                      key={option.label}
                      onClick={() => {
                        if (budgetTab === "min") setMinBudget(option.value);
                        else setMaxBudget(option.value);
                      }}
                      className={cn(
                        "w-full rounded-xl px-3 py-2 text-left text-sm tabular-nums transition-colors",
                        active ? "bg-terracotta-50 font-semibold text-terracotta-700" : "text-ink-soft hover:bg-mist",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={handleSearch}
        className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-terracotta-600 px-7 text-[15px] font-semibold text-white transition-[background-color,transform] hover:bg-terracotta-700 active:scale-[0.98] md:ml-1 md:rounded-[1.25rem]"
      >
        <Search className="h-5 w-5" />
        Search
      </button>
    </div>
  );
}
