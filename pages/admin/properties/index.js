import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/router";
import Link from "next/link";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Building2,
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  MapPin,
  ArrowLeft,
  Bed,
  Bath,
  Maximize,
  IndianRupee,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Star,
  Crown,
  TrendingUp,
  ShieldCheck,
} from "lucide-react";
import axios from "axios";
import { formatMoneyFull } from "@/lib/money";
import { COUNTRY_CODES, DEFAULT_COUNTRY, normalizeCountryCode, resolveCountry } from "@/lib/countries";
import { propertyPath } from "@/lib/countryRoutes";
import { motion, AnimatePresence } from "framer-motion";

// Toast Component
const Toast = ({ message, type, onClose }) => (
  <motion.div
    initial={{ opacity: 0, y: 50, scale: 0.9 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: 20, scale: 0.9 }}
    className={`fixed bottom-4 right-4 z-[99999] flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl backdrop-blur-sm ${
      type === "success"
        ? "bg-emerald-500/90 text-white"
        : "bg-red-500/90 text-white"
    }`}
  >
    {type === "success" ? (
      <Check className="h-5 w-5" />
    ) : (
      <X className="h-5 w-5" />
    )}
    <span className="font-medium">{message}</span>
    <button onClick={onClose} className="ml-2 hover:opacity-70">
      <X className="h-4 w-4" />
    </button>
  </motion.div>
);

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { type: "spring", stiffness: 100 },
  },
};

export default function ManageProperties() {
  const router = useRouter();
  const { user, isAuthenticated } = useSelector((state) => state.user);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingFeature, setTogglingFeature] = useState(null);
  const [toast, setToast] = useState(null);
  const [mounted, setMounted] = useState(false);
  // { withNumber, shown, rera_mode } for the RERA bar above the grid
  const [reraStats, setReraStats] = useState(null);
  const [bulkRera, setBulkRera] = useState(false);
  // { IN: 13, AE: 6 }: listings per country, for the tabs.
  const [countryCounts, setCountryCounts] = useState({});
  // The country tab lives in the URL (?country=AE) so it survives a reload
  // and the edit page's back link. No country means all of them.
  const country = normalizeCountryCode(router.query.country);
  const addHref = country ? `/admin/properties/add?country=${country}` : "/admin/properties/add";

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    if (user?.role !== "admin") {
      router.push("/");
      return;
    }
  }, [isAuthenticated, user, router, mounted]);

  useEffect(() => {
    if (mounted && isAuthenticated && user?.role === "admin") {
      fetchProperties();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [page, country, isAuthenticated, user, mounted]);

  useEffect(() => {
    if (mounted && isAuthenticated && user?.role === "admin") fetchReraStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- effect is intentionally keyed on a subset of deps
  }, [isAuthenticated, user, mounted]);

  const fetchReraStats = async () => {
    try {
      const res = await axios.get("/api/admin/properties/rera-bulk");
      setReraStats(res.data);
    } catch (error) {
      console.error("Error fetching RERA counts:", error);
    }
  };

  const handleShowAllRera = async () => {
    if (!reraStats) return;
    const pending = reraStats.withNumber - reraStats.shown;
    if (
      !confirm(
        `Show the RERA number on the website for all ${pending} listing${pending === 1 ? "" : "s"} that have one but hide it now?`,
      )
    )
      return;
    setBulkRera(true);
    try {
      const res = await axios.post("/api/admin/properties/rera-bulk");
      showToast(res.data.message || "RERA numbers updated");
      await Promise.all([fetchProperties(), fetchReraStats()]);
    } catch (error) {
      console.error("RERA bulk update error:", error);
      showToast("Failed to update RERA display", "error");
    } finally {
      setBulkRera(false);
    }
  };

  const fetchProperties = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), search: searchQuery });
      if (country) params.set("country", country);
      const res = await axios.get(`/api/admin/properties?${params}`);
      setProperties(res.data.properties || []);
      setTotalPages(res.data.totalPages || 1);
      setTotal(res.data.total || 0);
      setCountryCounts(res.data.countryCounts || {});
    } catch (error) {
      console.error("Error fetching properties:", error);
      showToast("Failed to fetch properties", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchProperties();
  };

  const selectCountry = (code) => {
    setPage(1);
    router.push(
      { pathname: router.pathname, query: code ? { country: code } : {} },
      undefined,
      { shallow: true },
    );
  };

  const allCount = Object.values(countryCounts).reduce((sum, n) => sum + n, 0);

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this property?")) return;

    setDeletingId(id);
    try {
      await axios.delete(`/api/admin/properties?id=${id}`);
      showToast("Property deleted successfully");
      fetchProperties();
    } catch (error) {
      console.error("Error deleting property:", error);
      showToast("Failed to delete property", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleFeature = async (propertyId, featureType, currentValue) => {
    setTogglingFeature(`${propertyId}-${featureType}`);
    try {
      const res = await axios.put("/api/admin/properties/toggle-feature", {
        propertyId,
        featureType,
        value: !currentValue,
      });

      // Update local state
      setProperties((prev) =>
        prev.map((p) =>
          p._id === propertyId ? { ...p, ...res.data.property } : p,
        ),
      );

      if (featureType === "show_rera") {
        showToast(!currentValue ? "RERA number shown on the website" : "RERA number hidden from the website");
        fetchReraStats();
      } else {
        const featureName = featureType.replace("is_", "").replace("_", " ");
        showToast(
          `Property ${!currentValue ? "added to" : "removed from"} ${featureName}`,
        );
      }
    } catch (error) {
      console.error("Toggle feature error:", error);
      showToast("Failed to update property", "error");
    } finally {
      setTogglingFeature(null);
    }
  };

  // In the listing's own currency (₹ for India, AED for the UAE).
  const formatPrice = (price, country) => formatMoneyFull(price, country);

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <SeoHead title="Manage Properties - Admin" />

      <AnimatePresence>
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        )}
      </AnimatePresence>

      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-violet-50/30 py-8">
        <div className="container mx-auto px-4">
          {/* Header */}
          <motion.div
            className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-4">
              <Link href="/admin">
                <Button variant="outline" size="icon" className="rounded-xl">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                  Manage Properties
                </h1>
                <p className="text-muted-foreground">
                  {total} {country ? `in ${resolveCountry(country).short_name}` : "total properties"}
                </p>
              </div>
            </div>

            <Link href={addHref} className="w-full md:w-auto">
              <Button className="bg-gradient-to-r from-primary to-blue-600 hover:from-primary/90 hover:to-blue-600/90 rounded-xl shadow-lg shadow-primary/25 w-full md:w-auto">
                <Plus className="h-5 w-5 mr-2" />
                {country ? `Add listing in ${resolveCountry(country).short_name}` : "Add Property"}
              </Button>
            </Link>
          </motion.div>

          {/* Country tabs: each country's listings, and where "Add" puts a new one */}
          <nav aria-label="Country" className="mb-6 flex flex-wrap gap-2">
            {[null, ...COUNTRY_CODES].map((code) => {
              const active = code === country;
              const label = code ? resolveCountry(code).short_name : "All countries";
              const count = code ? countryCounts[code] || 0 : allCount;
              return (
                <button
                  key={code || "all"}
                  type="button"
                  onClick={() => selectCountry(code)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${
                    active
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      active ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Search */}
          <motion.form
            onSubmit={handleSearch}
            className="mb-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="flex flex-col sm:flex-row gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Search by address, city, or state..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-12 rounded-xl border-gray-200 focus:border-primary"
                />
              </div>
              <Button
                type="submit"
                className="h-12 px-6 rounded-xl w-full sm:w-auto"
              >
                Search
              </Button>
            </div>
          </motion.form>

          {/* RERA display: how many listings show their number, and a bulk switch */}
          {reraStats && reraStats.withNumber > 0 && (
            <div className="mb-8 flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-600" />
                <div>
                  <p className="font-medium">
                    RERA numbers: shown on {reraStats.shown} of {reraStats.withNumber} listing
                    {reraStats.withNumber === 1 ? "" : "s"} that have one
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {reraStats.rera_mode === "hidden" ? (
                      <>
                        Hidden everywhere right now by{" "}
                        <Link href="/admin/settings" className="underline">
                          Settings
                        </Link>
                        , whatever each listing says.
                      </>
                    ) : (
                      "Each listing's RERA switch decides whether its number is on the website."
                    )}
                  </p>
                </div>
              </div>
              {reraStats.shown < reraStats.withNumber && (
                <Button
                  variant="outline"
                  className="rounded-xl w-full sm:w-auto"
                  onClick={handleShowAllRera}
                  disabled={bulkRera}
                >
                  {bulkRera ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  Show RERA on all listings that have a number
                </Button>
              )}
            </div>
          )}

          {/* Properties Grid */}
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
            </div>
          ) : properties.length === 0 ? (
            <motion.div
              className="text-center py-20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <Building2 className="h-16 w-16 mx-auto text-gray-300 mb-4" />
              <h3 className="text-xl font-semibold text-gray-600 mb-2">
                No Properties Found
              </h3>
              <p className="text-gray-500 mb-6">
                {country
                  ? `No listings in ${resolveCountry(country).short_name} yet`
                  : "Start by adding your first property"}
              </p>
              <Link href={addHref}>
                <Button className="rounded-xl">
                  <Plus className="h-5 w-5 mr-2" />
                  {country ? `Add listing in ${resolveCountry(country).short_name}` : "Add Property"}
                </Button>
              </Link>
            </motion.div>
          ) : (
            <>
              <motion.div
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                {properties.map((property) => (
                  <motion.div key={property._id} variants={itemVariants}>
                    <Card className="group overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all bg-white rounded-2xl">
                      {/* Image */}
                      <div className="relative h-48 overflow-hidden">
                        <img
                          src={
                            property.photos?.[0]?.url ||
                            "/placeholder.svg"
                          }
                          alt={property.address?.property_address}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                        <div className="absolute top-3 right-3 flex flex-wrap gap-1">
                          {property.is_featured && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500 text-white flex items-center gap-1">
                              <Star className="h-3 w-3" /> Featured
                            </span>
                          )}
                          {property.is_top_project && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-500 text-white flex items-center gap-1">
                              <TrendingUp className="h-3 w-3" /> Top
                            </span>
                          )}
                          {property.is_premium && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gradient-to-r from-yellow-500 to-amber-500 text-white flex items-center gap-1">
                              <Crown className="h-3 w-3" /> Premium
                            </span>
                          )}
                        </div>
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1">
                          {property.country && property.country !== DEFAULT_COUNTRY && (
                            <span className="px-2 py-1 rounded-full text-xs font-semibold bg-white text-gray-900">
                              {resolveCountry(property.country).short_name}
                            </span>
                          )}
                          {property.is_sample && (
                            <span className="px-2 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900">
                              Sample
                            </span>
                          )}
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                              property.usage_type === "sale"
                                ? "bg-emerald-500 text-white"
                                : property.usage_type === "lease"
                                  ? "bg-amber-500 text-white"
                                  : "bg-blue-500 text-white"
                            }`}
                          >
                            For {property.usage_type}
                          </span>
                        </div>
                        <div className="absolute bottom-3 left-3 right-3">
                          <p className="text-white font-bold text-lg truncate">
                            {formatPrice(property.price, property.country)}
                          </p>
                        </div>
                      </div>

                      <CardContent className="p-4">
                        <h3 className="font-semibold text-lg mb-2 line-clamp-1">
                          {property.address?.property_address}
                        </h3>
                        <p className="text-muted-foreground text-sm mb-3 flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {property.address?.city}, {property.address?.state}
                        </p>

                        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 mb-4">
                          <span className="flex items-center gap-1">
                            <Bed className="h-4 w-4" />
                            {property.nums_bedrooms}
                          </span>
                          <span className="flex items-center gap-1">
                            <Bath className="h-4 w-4" />
                            {property.nums_bathrooms}
                          </span>
                          <span className="flex items-center gap-1">
                            <Maximize className="h-4 w-4" />
                            {property.square_feet} sqft
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t">
                          <Link
                            href={propertyPath(property)}
                            className="flex-1"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full rounded-lg"
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Button>
                          </Link>
                          <Link
                            href={`/admin/properties/edit/${property._id}`}
                            className="flex-1"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full rounded-lg"
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Edit
                            </Button>
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700 w-full sm:w-auto"
                            onClick={() => handleDelete(property._id)}
                            disabled={deletingId === property._id}
                          >
                            {deletingId === property._id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </div>

                        {/* Advertisement Controls */}
                        <div className="mt-3 pt-3 border-t">
                          <p className="text-xs text-gray-500 mb-2 font-medium">
                            Advertisement
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() =>
                                handleToggleFeature(
                                  property._id,
                                  "is_featured",
                                  property.is_featured,
                                )
                              }
                              disabled={
                                togglingFeature ===
                                `${property._id}-is_featured`
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                property.is_featured
                                  ? "bg-amber-100 text-amber-700 border border-amber-300"
                                  : "bg-gray-100 text-gray-600 hover:bg-amber-50 hover:text-amber-600 border border-gray-200"
                              }`}
                            >
                              {togglingFeature ===
                              `${property._id}-is_featured` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Star
                                  className={`h-3.5 w-3.5 ${property.is_featured ? "fill-current" : ""}`}
                                />
                              )}
                              Featured
                            </button>
                            <button
                              onClick={() =>
                                handleToggleFeature(
                                  property._id,
                                  "is_top_project",
                                  property.is_top_project,
                                )
                              }
                              disabled={
                                togglingFeature ===
                                `${property._id}-is_top_project`
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                property.is_top_project
                                  ? "bg-purple-100 text-purple-700 border border-purple-300"
                                  : "bg-gray-100 text-gray-600 hover:bg-purple-50 hover:text-purple-600 border border-gray-200"
                              }`}
                            >
                              {togglingFeature ===
                              `${property._id}-is_top_project` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <TrendingUp className="h-3.5 w-3.5" />
                              )}
                              Top Project
                            </button>
                            <button
                              onClick={() =>
                                handleToggleFeature(
                                  property._id,
                                  "is_premium",
                                  property.is_premium,
                                )
                              }
                              disabled={
                                togglingFeature === `${property._id}-is_premium`
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                property.is_premium
                                  ? "bg-gradient-to-r from-yellow-100 to-amber-100 text-amber-700 border border-amber-300"
                                  : "bg-gray-100 text-gray-600 hover:bg-amber-50 hover:text-amber-600 border border-gray-200"
                              }`}
                            >
                              {togglingFeature ===
                              `${property._id}-is_premium` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Crown className="h-3.5 w-3.5" />
                              )}
                              Premium
                            </button>
                          </div>
                        </div>

                        {/* RERA number on the website (only listings that have one) */}
                        {property.rera_number && (
                          <div className="mt-3 pt-3 border-t flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs text-gray-500 font-medium">RERA number</p>
                              <p className="text-xs text-gray-700 truncate" title={property.rera_number}>
                                {property.rera_number}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleFeature(property._id, "show_rera", property.show_rera)
                              }
                              disabled={togglingFeature === `${property._id}-show_rera`}
                              aria-pressed={Boolean(property.show_rera)}
                              className={`flex flex-shrink-0 items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                property.show_rera
                                  ? "bg-emerald-100 text-emerald-700 border border-emerald-300"
                                  : "bg-gray-100 text-gray-600 hover:bg-emerald-50 hover:text-emerald-600 border border-gray-200"
                              }`}
                            >
                              {togglingFeature === `${property._id}-show_rera` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="h-3.5 w-3.5" />
                              )}
                              {property.show_rera ? "Shown on website" : "Hidden on website"}
                            </button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>

              {/* Pagination */}
              {totalPages > 1 && (
                <motion.div
                  className="flex flex-col sm:flex-row justify-center items-center gap-4 mt-10"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="rounded-xl w-full sm:w-auto"
                  >
                    <ChevronLeft className="h-5 w-5 mr-1" />
                    Previous
                  </Button>
                  <span className="text-muted-foreground text-center">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="rounded-xl w-full sm:w-auto"
                  >
                    Next
                    <ChevronRight className="h-5 w-5 ml-1" />
                  </Button>
                </motion.div>
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
