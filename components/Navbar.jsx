import React, { useState, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import Link from "next/link";
import { useRouter } from "next/router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  User,
  Menu,
  MapPin,
  Search,
  Plus,
  ArrowUpRight,
  Ruler,
  Globe2,
  Home,
  X,
} from "lucide-react";
import { TOP_CITIES } from "@/redux/slices/propertySlice";
import toast from "react-hot-toast";
import { useCity } from "@/lib/useCity";
import { foreignCityNote } from "@/lib/cityPreference";
import { citiesFor, communitiesFor, communityHref, UAE_CITIES } from "@/lib/countryCities";
import { countryPlace, resolveCountry } from "@/lib/countries";
import { splitCountryPath } from "@/lib/countryRoutes";
import { useCountryHref } from "@/lib/useCountryRoute";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1];

// Primary links shown in the bar. "Buy" is a mega menu rendered separately.
const NAV_LINKS = [
  { label: "Properties", href: "/browse" },
  { label: "New Projects", href: "/new-projects" },
  { label: "Insights", href: "/insights" },
  { label: "Area Converter", href: "/area-converter" },
  { label: "About", href: "/about" },
];

// Budget bands per country, in its own currency (India: routes unchanged).
const BUDGETS = {
  IN: {
    budgetHomes: "/browse?maxPrice=5000000",
    premiumHomes: "/browse?minPrice=15000000",
    bands: [
      { label: "Under ₹50 Lac", href: "/browse?maxPrice=5000000" },
      { label: "₹50 Lac – ₹1 Cr", href: "/browse?minPrice=5000000&maxPrice=10000000" },
      { label: "₹1 Cr – ₹1.5 Cr", href: "/browse?minPrice=10000000&maxPrice=15000000" },
      { label: "Above ₹1.5 Cr", href: "/browse?minPrice=15000000" },
    ],
  },
  AE: {
    budgetHomes: "/browse?maxPrice=1000000",
    premiumHomes: "/browse?minPrice=5000000",
    bands: [
      { label: "Under AED 1M", href: "/browse?maxPrice=1000000" },
      { label: "AED 1M – 2M", href: "/browse?minPrice=1000000&maxPrice=2000000" },
      { label: "AED 2M – 5M", href: "/browse?minPrice=2000000&maxPrice=5000000" },
      { label: "Above AED 5M", href: "/browse?minPrice=5000000" },
    ],
  },
};

// Buy Dropdown Menu Data (routes unchanged; budgets in the country's currency)
const PROPERTY_TYPE_LINKS = [
  { label: "Flats / Apartments", href: "/browse?type=flat,apartment" },
  { label: "House / Villa", href: "/browse?type=house,villa,residential_house" },
  { label: "Plot", href: "/browse?type=plot,land" },
  { label: "Office Space", href: "/browse?category=commercial&type=office_space" },
  { label: "Commercial Space", href: "/browse?category=commercial" },
];

const buyMenuFor = (country) => {
  const budget = BUDGETS[country] || BUDGETS.IN;
  return {
    popularChoices: [
      { label: "Ready to Move", href: "/browse?possessionStatus=ready_to_move" },
      { label: "Owner Properties", href: "/browse?postedBy=owner" },
      { label: "Budget Homes", href: budget.budgetHomes },
      { label: "Premium Homes", href: budget.premiumHomes },
      { label: "New Projects", href: "/new-projects", highlight: true },
    ],
    propertyTypes: PROPERTY_TYPE_LINKS,
    budget: budget.bands,
  };
};

const dropdownMotion = {
  initial: { opacity: 0, y: -6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
  transition: { duration: 0.18, ease: EASE },
};

const isActivePath = (pathname, href) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

const Navbar = () => {
  const router = useRouter();
  const { user, isAuthenticated } = useSelector((state) => state.user);
  const { activeCountries } = useSelector((state) => state.property);
  // The page's own country (from its URL) and the city picked in it: /in
  // only ever shows Indian cities, /ae only UAE ones.
  const { country: selectedCountry, city: selectedCity, setCity, accountCity } = useCity();
  const countryCities = citiesFor(selectedCountry);
  const topCities = selectedCountry === "AE" ? UAE_CITIES.slice(0, 4) : TOP_CITIES;
  const communities = communitiesFor(selectedCountry);
  // Country changes happen on the Explore International page; the bar shows
  // which one is being browsed and links there.
  const multiCountry = activeCountries.length > 1;
  const countryName = resolveCountry(selectedCountry).short_name;
  const buyMenuData = buyMenuFor(selectedCountry);
  // Links to country pages stay in the country being browsed.
  const to = useCountryHref();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [citySearch, setCitySearch] = useState("");
  const [cityResults, setCityResults] = useState(countryCities);
  const [cityLoading, setCityLoading] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setActiveDropdown(null);
      }
    };
    const handleKey = (e) => e.key === "Escape" && setActiveDropdown(null);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  // Hairline + shadow only once the page has scrolled (passive listener).
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus on route change.
  useEffect(() => {
    const close = () => {
      setActiveDropdown(null);
      setIsMobileMenuOpen(false);
    };
    router.events.on("routeChangeStart", close);
    return () => router.events.off("routeChangeStart", close);
  }, [router.events]);

  const toggleDropdown = (dropdown) => {
    setActiveDropdown(activeDropdown === dropdown ? null : dropdown);
  };

  const handleCityChange = (cityName) => {
    // Remembered for this country only; "" goes back to All cities. Another
    // country's city (typed by hand) is refused with a pointer to switch.
    if (setCity(cityName) === null) toast(foreignCityNote(cityName, selectedCountry));
    setActiveDropdown(null);
    setCitySearch("");
  };

  useEffect(() => {
    const query = citySearch.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setCityLoading(true);
        const res = await fetch(
          `/api/cities?query=${encodeURIComponent(query)}&limit=60&country=${selectedCountry}`,
          { signal: controller.signal },
        );
        const data = await res.json();
        if (data?.success) {
          setCityResults(data.cities || []);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          setCityResults(citiesFor(selectedCountry));
        }
      } finally {
        setCityLoading(false);
      }
    }, 300);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [citySearch, selectedCountry]);

  const normalizedCitySearch = citySearch.trim().toLowerCase();
  const filteredCities = normalizedCitySearch ? cityResults : countryCities;
  const matchingCommunities = normalizedCitySearch
    ? communities.filter((c) => `${c.name} ${c.city}`.toLowerCase().includes(normalizedCitySearch))
    : communities;

  // A community is a city plus a locality; the city becomes the visitor's city.
  const pickCommunity = (community) => {
    setCity(community.city);
    setActiveDropdown(null);
    setIsMobileMenuOpen(false);
    setCitySearch("");
  };

  // Login Dropdown Menu Data
  const loginMenuData =
    isAuthenticated && user
      ? [
          { label: "My Profile", href: "/profile" },
          { label: "My Properties", href: "/profile?tab=properties" },
          { label: "Saved Searches", href: "/profile?tab=saved" },
          ...(user.role === "admin" ? [{ label: "Admin Dashboard", href: "/admin" }] : []),
        ]
      : [
          { label: "Login", href: "/login" },
          { label: "Register", href: "/register" },
        ];

  // The page without its country prefix: /ae/browse?x → /browse.
  const pathname = splitCountryPath(router.asPath.split(/[?#]/)[0]).path;
  const close = () => setActiveDropdown(null);

  // "Your city" (signed in, on the account's own country) and the way back
  // to All cities, above the city lists.
  const renderQuickPicks = () =>
    accountCity || selectedCity ? (
      <div className="mt-3 flex flex-wrap gap-2">
        {accountCity && (
          <button
            type="button"
            onClick={() => handleCityChange(accountCity)}
            aria-pressed={selectedCity === accountCity}
            className={cn(
              "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
              selectedCity === accountCity
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-ink hover:border-ink/40",
            )}
          >
            <Home className="h-3.5 w-3.5" aria-hidden />
            Your city: {accountCity}
          </button>
        )}
        {selectedCity && (
          <button
            type="button"
            onClick={() => handleCityChange("")}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm text-ink-soft transition-colors hover:border-ink/40 hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            Show all cities
          </button>
        )}
      </div>
    ) : null;

  // Called as a function (not <CityList/>) so the search input keeps focus across renders.
  const renderCityList = ({ compact = false } = {}) => (
    <>
      {multiCountry && (
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-4">
          <p className="text-sm text-ink-muted">
            Browsing <span className="font-semibold text-ink">{countryName}</span>
          </p>
          <Link
            href="/international"
            onClick={close}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-terracotta-700 underline-offset-4 hover:underline"
          >
            <Globe2 className="h-4 w-4" aria-hidden />
            Explore International
          </Link>
        </div>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          value={citySearch}
          onChange={(e) => setCitySearch(e.target.value)}
          placeholder={`Search any city in ${countryPlace(selectedCountry)}`}
          aria-label="Search city"
          className="h-11 w-full rounded-full border border-line bg-paper pl-9 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />
      </div>
      {citySearch.trim().length > 0 && (
        <button
          type="button"
          onClick={() => handleCityChange(citySearch.trim())}
          className="mt-2 w-full rounded-xl bg-terracotta-50 px-3 py-2 text-left text-sm text-terracotta-700 hover:bg-terracotta-100"
        >
          Use “{citySearch.trim()}”
        </button>
      )}
      {cityLoading && <p className="mt-2 text-xs text-ink-muted">Searching…</p>}
      {!normalizedCitySearch && renderQuickPicks()}

      {!normalizedCitySearch && (
        <div className="mt-5">
          <p className="eyebrow mb-3">Top cities</p>
          <div className={cn("grid gap-1.5", compact ? "grid-cols-2" : "grid-cols-4")}>
            {topCities.map((city) => (
              <button
                type="button"
                key={city.name}
                onClick={() => handleCityChange(city.name)}
                className={cn(
                  "rounded-xl px-3 py-2 text-left text-sm transition-colors",
                  selectedCity === city.name
                    ? "bg-ink text-white"
                    : "text-ink-soft hover:bg-mist",
                )}
              >
                {city.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {matchingCommunities.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="eyebrow mb-3">Popular communities</p>
          <div className={cn("grid max-h-44 gap-1 overflow-y-auto pr-1", compact ? "grid-cols-1" : "grid-cols-2")}>
            {matchingCommunities.map((community) => (
              <Link
                key={community.name}
                href={to(communityHref(community))}
                onClick={() => pickCommunity(community)}
                className="flex items-baseline justify-between gap-2 truncate rounded-lg px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-mist hover:text-ink"
              >
                <span className="truncate">{community.name}</span>
                <span className="shrink-0 text-xs text-ink-muted">{community.city}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <p className="eyebrow mb-3">{normalizedCitySearch ? "Results" : "All cities"}</p>
        <div className={cn("grid max-h-60 gap-1 overflow-y-auto pr-1", compact ? "grid-cols-2" : "grid-cols-3")}>
          {filteredCities.map((city, i) => (
            <button
              type="button"
              key={`${city.name}-${i}`}
              onClick={() => handleCityChange(city.name)}
              className={cn(
                "truncate rounded-lg px-3 py-1.5 text-left text-sm transition-colors",
                selectedCity === city.name
                  ? "font-semibold text-terracotta-700"
                  : "text-ink-muted hover:bg-mist hover:text-ink",
              )}
            >
              {city.name}
            </button>
          ))}
          {filteredCities.length === 0 && (
            <p className="col-span-full px-2 py-3 text-sm text-ink-muted">No cities found.</p>
          )}
        </div>
      </div>
    </>
  );

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-[9999] w-full bg-paper/95 transition-[box-shadow,border-color] duration-300 supports-[backdrop-filter]:bg-paper/85 supports-[backdrop-filter]:backdrop-blur-md",
          scrolled ? "border-b border-line shadow-[0_8px_30px_-20px_rgba(22,20,15,0.25)]" : "border-b border-transparent",
        )}
      >
        <div className="container">
          <div className="flex h-16 items-center justify-between gap-4" ref={dropdownRef}>
            {/* Logo + city */}
            <div className="flex min-w-0 items-center gap-3">
              <Link href={to("/")} className="flex shrink-0 items-center" aria-label="VSK Estates home">
                <img
                  src="/logo.png"
                  alt="VSK Estates"
                  width={112}
                  height={47}
                  className="h-9 w-auto object-contain mix-blend-multiply sm:h-10"
                />
              </Link>

              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => toggleDropdown("city")}
                  aria-expanded={activeDropdown === "city"}
                  aria-haspopup="dialog"
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                    activeDropdown === "city"
                      ? "border-ink bg-ink text-white"
                      : "border-line bg-white text-ink hover:border-ink/40",
                  )}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span className="max-w-[9rem] truncate">{selectedCity || "All cities"}</span>
                  <ChevronDown
                    className={cn("h-3.5 w-3.5 transition-transform", activeDropdown === "city" && "rotate-180")}
                  />
                </button>

                <AnimatePresence>
                  {activeDropdown === "city" && (
                    <motion.div
                      {...dropdownMotion}
                      className="absolute left-0 top-full z-[9999] mt-3 w-[90vw] max-w-[540px] rounded-panel border border-line bg-white p-5 shadow-[0_30px_80px_-30px_rgba(22,20,15,0.35)]"
                    >
                      {renderCityList()}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {multiCountry && (
                <Link
                  href="/international"
                  aria-label={`Explore International (browsing ${countryName})`}
                  className={cn(
                    "hidden min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors md:flex",
                    pathname === "/international"
                      ? "border-ink bg-ink text-white"
                      : "border-line bg-white text-ink hover:border-ink/40",
                  )}
                >
                  <Globe2 className="h-3.5 w-3.5" aria-hidden />
                  {countryName}
                  <span className="hidden text-ink-muted 2xl:inline">· Explore International</span>
                </Link>
              )}
            </div>

            {/* Desktop navigation */}
            <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleDropdown("buy")}
                  aria-expanded={activeDropdown === "buy"}
                  className={cn(
                    "flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                    activeDropdown === "buy" ? "bg-mist text-ink" : "text-ink-soft hover:text-ink",
                  )}
                >
                  Buy
                  <ChevronDown
                    className={cn("h-3.5 w-3.5 transition-transform", activeDropdown === "buy" && "rotate-180")}
                  />
                </button>

                <AnimatePresence>
                  {activeDropdown === "buy" && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, x: "-50%" }}
                      animate={{ opacity: 1, y: 0, x: "-50%" }}
                      exit={{ opacity: 0, y: -4, x: "-50%" }}
                      transition={dropdownMotion.transition}
                      className="absolute left-1/2 top-full z-[9999] mt-3 grid w-[760px] grid-cols-[1fr_1fr_1fr_220px] gap-8 rounded-panel border border-line bg-white p-7 shadow-[0_30px_80px_-30px_rgba(22,20,15,0.35)]"
                    >
                      {[
                        ["Popular choices", buyMenuData.popularChoices],
                        ["Property types", buyMenuData.propertyTypes],
                        ["Budget", buyMenuData.budget],
                      ].map(([title, items]) => (
                        <div key={title}>
                          <p className="eyebrow mb-4">{title}</p>
                          <ul className="space-y-2.5">
                            {items.map((item) => (
                              <li key={item.label}>
                                <Link
                                  href={to(item.href)}
                                  onClick={close}
                                  className={cn(
                                    "inline-flex items-center gap-2 text-sm transition-colors hover:text-terracotta-700",
                                    item.highlight ? "font-semibold text-ink" : "text-ink-muted",
                                  )}
                                >
                                  {item.label}
                                  {item.highlight && (
                                    <span className="rounded-full bg-terracotta-100 px-1.5 py-0.5 text-[10px] font-semibold text-terracotta-700">
                                      New
                                    </span>
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      <Link
                        href={to("/browse")}
                        onClick={close}
                        className="group flex flex-col justify-between rounded-tile bg-ink p-5 text-white"
                      >
                        <span className="text-[11px] uppercase tracking-[0.18em] text-white/60">Explore</span>
                        <span>
                          <span className="block font-display text-2xl font-light leading-tight">
                            Every verified listing
                          </span>
                          <span className="mt-3 inline-flex items-center gap-1 text-sm text-terracotta-200">
                            Browse properties
                            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                          </span>
                        </span>
                      </Link>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {NAV_LINKS.map((link) => {
                const active = isActivePath(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={to(link.href)}
                    className={cn(
                      "relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                      active ? "text-ink" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 -z-10 rounded-full bg-mist"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right side */}
            <div className="flex items-center gap-2">
              <div className="relative hidden lg:block">
                <button
                  type="button"
                  onClick={() => toggleDropdown("login")}
                  aria-expanded={activeDropdown === "login"}
                  className={cn(
                    "flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-sm font-medium transition-colors",
                    activeDropdown === "login" ? "bg-mist" : "hover:bg-mist",
                  )}
                >
                  <span className="grid h-7 w-7 place-items-center overflow-hidden rounded-full bg-ink text-xs font-semibold text-white">
                    {isAuthenticated && user ? (
                      user.photo?.url ? (
                        <img src={user.photo.url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        user.username?.charAt(0).toUpperCase()
                      )
                    ) : (
                      <User className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="max-w-[7rem] truncate text-ink">
                    {isAuthenticated && user ? user.username : "Login"}
                  </span>
                  <ChevronDown
                    className={cn("h-3.5 w-3.5 text-ink-muted transition-transform", activeDropdown === "login" && "rotate-180")}
                  />
                </button>

                <AnimatePresence>
                  {activeDropdown === "login" && (
                    <motion.div
                      {...dropdownMotion}
                      className="absolute right-0 top-full z-[9999] mt-3 w-52 rounded-tile border border-line bg-white p-1.5 shadow-[0_30px_80px_-30px_rgba(22,20,15,0.35)]"
                    >
                      {loginMenuData.map((item) => (
                        <Link
                          key={item.href}
                          href={to(item.href)}
                          onClick={close}
                          className="block rounded-xl px-3 py-2.5 text-sm text-ink-soft transition-colors hover:bg-mist hover:text-ink"
                        >
                          {item.label}
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Post Property - Admin only */}
              {isAuthenticated && user?.role === "admin" ? (
                <Link
                  href="/admin/properties/add"
                  className="hidden items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink-soft lg:inline-flex"
                >
                  <Plus className="h-4 w-4" />
                  Add Property
                </Link>
              ) : (
                <Link
                  href="/contact"
                  className="hidden items-center gap-1.5 rounded-full bg-terracotta-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-terracotta-700 lg:inline-flex"
                >
                  Contact us
                </Link>
              )}

              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-ink lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetContent side="right" className="w-[88vw] max-w-sm overflow-y-auto p-0">
          <div className="flex h-full flex-col">
            <div className="border-b border-line p-5 pr-14">
              <SheetTitle className="text-lg">Menu</SheetTitle>
              <SheetDescription className="sr-only">Site navigation and city selection</SheetDescription>
            </div>

            <div className="space-y-6 p-5">
              {multiCountry && (
                <Link
                  href="/international"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex min-h-[56px] items-center justify-between gap-3 rounded-tile border border-line bg-white px-4 py-3"
                >
                  <span className="flex items-center gap-3">
                    <Globe2 className="h-5 w-5 text-terracotta-600" aria-hidden />
                    <span>
                      <span className="block text-sm font-semibold text-ink">Explore International</span>
                      <span className="block text-xs text-ink-muted">Browsing {countryName}</span>
                    </span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-ink-muted" aria-hidden />
                </Link>
              )}
              <div>
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                  <MapPin className="h-4 w-4 text-terracotta-600" />
                  {selectedCity ? `City: ${selectedCity}` : "City: All cities"}
                </p>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    value={citySearch}
                    onChange={(e) => setCitySearch(e.target.value)}
                    placeholder="Search city"
                    aria-label="Search city"
                    className="h-11 w-full rounded-full border border-line bg-paper pl-9 pr-4 text-sm focus:border-ink focus:outline-none"
                  />
                </div>
                {citySearch.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleCityChange(citySearch.trim())}
                    className="mt-2 w-full rounded-xl bg-terracotta-50 px-3 py-2 text-left text-sm text-terracotta-700"
                  >
                    Use “{citySearch.trim()}”
                  </button>
                )}
                {citySearch.trim().length === 0 && renderQuickPicks()}
                <div className="mt-3 flex max-h-52 flex-wrap gap-1.5 overflow-y-auto">
                  {(citySearch.trim().length > 0 ? cityResults : topCities.slice(0, 8)).map((city, i) => (
                    <button
                      type="button"
                      key={`${city.name}-${i}`}
                      onClick={() => handleCityChange(city.name)}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-sm transition-colors",
                        selectedCity === city.name
                          ? "bg-ink text-white"
                          : "border border-line bg-white text-ink-soft",
                      )}
                    >
                      {city.name}
                    </button>
                  ))}
                  {citySearch.trim().length > 0 && cityResults.length === 0 && matchingCommunities.length === 0 && (
                    <p className="text-sm text-ink-muted">No cities found.</p>
                  )}
                </div>
                {matchingCommunities.length > 0 && (
                  <div className="mt-4">
                    <p className="eyebrow mb-2">Popular communities</p>
                    <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                      {matchingCommunities.slice(0, 8).map((community) => (
                        <Link
                          key={community.name}
                          href={to(communityHref(community))}
                          onClick={() => pickCommunity(community)}
                          className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-ink-soft"
                        >
                          {community.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <nav aria-label="Mobile" className="border-t border-line pt-2">
                {[{ label: "Home", href: "/" }, ...NAV_LINKS, { label: "Contact", href: "/contact" }].map((link) => (
                  <Link
                    key={link.href}
                    href={to(link.href)}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between border-b border-line py-3.5 font-display text-xl font-light",
                      isActivePath(pathname, link.href) ? "text-terracotta-700" : "text-ink",
                    )}
                  >
                    {link.label}
                    <ArrowUpRight className="h-4 w-4 text-ink-muted" />
                  </Link>
                ))}
              </nav>

              <div>
                {isAuthenticated && user ? (
                  <div className="space-y-1">
                    <div className="mb-2 flex items-center gap-3 rounded-tile bg-mist p-3">
                      <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-ink font-semibold text-white">
                        {user.photo?.url ? (
                          <img src={user.photo.url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          user.username?.charAt(0).toUpperCase()
                        )}
                      </span>
                      <span>
                        <span className="block font-semibold text-ink">{user.username}</span>
                        <span className="block text-xs capitalize text-ink-muted">{user.role}</span>
                      </span>
                    </div>
                    {loginMenuData.map((item) => (
                      <Link
                        key={item.href}
                        href={to(item.href)}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="block rounded-xl px-3 py-2.5 text-sm text-ink-soft hover:bg-mist"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="inline-flex h-11 items-center justify-center rounded-full border border-ink text-sm font-semibold text-ink"
                    >
                      Login
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="inline-flex h-11 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white"
                    >
                      Register
                    </Link>
                  </div>
                )}

                {isAuthenticated && user?.role === "admin" && (
                  <Link
                    href="/admin/properties/add"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-terracotta-600 text-sm font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    Add Property
                  </Link>
                )}
              </div>

              <div className="flex items-center gap-3 rounded-tile bg-sand p-4 text-sm text-ink">
                <Ruler className="h-4 w-4 shrink-0 text-terracotta-700" />
                <span>
                  {selectedCountry === "AE" ? "Need to convert sq.ft and sq.m?" : "Need to convert Bigha, Gaj or Acre?"}{" "}
                  <Link href={to("/area-converter")} onClick={() => setIsMobileMenuOpen(false)} className="font-semibold underline underline-offset-2">
                    Area converter
                  </Link>
                </span>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default Navbar;
