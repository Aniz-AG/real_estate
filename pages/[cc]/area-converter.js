import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import { ArrowRightLeft } from "lucide-react";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { cn } from "@/lib/utils";

import { ALL_UNITS, areaDefaults, formatAreaValue } from "@/lib/areaUnits";
import { normalizeCountryCode } from "@/lib/countries";
import { countryFromSlug } from "@/lib/countryRoutes";
import { withCountryPage } from "@/lib/countryPage";

const EASE = [0.22, 1, 0.36, 1];


const fieldClass =
  "h-12 w-full rounded-xl border border-line bg-white px-4 text-[15px] text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink";

const unitLabel = (value) => ALL_UNITS.find((u) => u.value === value)?.label || value;

export default function AreaConverter() {
  // Default units follow the URL's country (/in, /ae), else ?country=, else the country being browsed.
  const router = useRouter();
  const { selectedCountry, countryReady } = useSelector((state) => state.property);
  const country =
    countryFromSlug(router.query.cc) || normalizeCountryCode(router.query.country) || (countryReady ? selectedCountry : null);
  const uae = country === "AE";
  const units = areaDefaults(country);
  const formatValue = (value, maxDigits) => formatAreaValue(value, maxDigits, units.locale);
  // Quick references; clicking one loads "1 <unit>" into the converter.
  const POPULAR = units.popular;

  const [fromUnit, setFromUnit] = useState("sqft");
  const [toUnit, setToUnit] = useState(units.to);
  const [inputValue, setInputValue] = useState("1000");

  // The query and the country are only known after hydration: apply the
  // default "to" unit then.
  useEffect(() => {
    if (router.isReady) setToUnit(units.to);
  }, [router.isReady, units.to]);

  const conversion = useMemo(() => {
    const value = parseFloat(inputValue);
    const from = ALL_UNITS.find((unit) => unit.value === fromUnit);
    const to = ALL_UNITS.find((unit) => unit.value === toUnit);

    if (!from || !to || !Number.isFinite(value)) {
      return { sqft: null, result: null };
    }

    const sqft = value * from.sqft;
    const result = sqft / to.sqft;
    return { sqft, result };
  }, [inputValue, fromUnit, toUnit]);

  const handleSwap = () => {
    setFromUnit(toUnit);
    setToUnit(fromUnit);
  };

  const loadPopular = (unit) => {
    setInputValue("1");
    setFromUnit(unit);
    setToUnit("sqft");
  };

  return (
    <Layout>
      <SeoHead
        title="Area Converter"
        description="Convert land and property area units used across India."
      />

      <section className="border-b border-line bg-paper">
        <div className="container pb-10 pt-10 sm:pb-14 sm:pt-16">
          <p className="eyebrow">Area converter</p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mt-4 max-w-4xl font-display text-[clamp(2.5rem,6vw,4.75rem)] font-light leading-[0.95] tracking-display text-ink"
          >
            {uae ? "Square feet or metres?" : "Gaj, bigha or acre?"}{" "}
            <span className="text-terracotta-600">Convert in one step.</span>
          </motion.h1>
          <p className="mt-6 max-w-xl text-ink-muted">
            {uae
              ? `Convert property measurements between sq.ft, sq.m and ${ALL_UNITS.length - 2} other units, for buyers, sellers and agents.`
              : `Convert land and property measurements across ${ALL_UNITS.length} standard and regional Indian units, for buyers, sellers and agents.`}
          </p>
        </div>
      </section>

      <section className="bg-paper py-10 sm:py-16">
        <div className="container grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
          {/* Converter */}
          <div className="rounded-panel border border-line bg-white p-6 sm:p-10">
            <div className="grid items-end gap-4 md:grid-cols-[1fr_auto_1fr]">
              <div className="space-y-2">
                <label htmlFor="area-value" className="text-sm font-medium text-ink">
                  From
                </label>
                <input
                  id="area-value"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  className={cn(fieldClass, "tabular-nums")}
                />
                <select
                  value={fromUnit}
                  onChange={(e) => setFromUnit(e.target.value)}
                  aria-label="Convert from unit"
                  className={fieldClass}
                >
                  {ALL_UNITS.map((unit) => (
                    <option key={`from-${unit.value}`} value={unit.value}>
                      {unit.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap units"
                className="mx-auto mb-[3.75rem] grid h-12 w-12 place-items-center rounded-full border border-line text-ink transition-colors hover:border-ink max-md:mb-0 max-md:rotate-90"
              >
                <ArrowRightLeft className="h-5 w-5" />
              </button>

              <div className="space-y-2">
                <span className="text-sm font-medium text-ink">To</span>
                <output
                  htmlFor="area-value"
                  className="flex h-12 items-center rounded-xl bg-mist px-4 text-[15px] font-semibold text-ink tabular-nums"
                >
                  {formatValue(conversion.result)}
                </output>
                <select
                  value={toUnit}
                  onChange={(e) => setToUnit(e.target.value)}
                  aria-label="Convert to unit"
                  className={fieldClass}
                >
                  {ALL_UNITS.map((unit) => (
                    <option key={`to-${unit.value}`} value={unit.value}>
                      {unit.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-8 rounded-tile bg-terracotta-600 p-6 text-white">
              <p className="text-[11px] uppercase tracking-[0.16em] text-white/70">Result</p>
              <p className="mt-2 font-display text-[clamp(2rem,5vw,3.5rem)] font-light leading-none tabular-nums">
                {formatValue(conversion.result)} <span className="text-lg">{unitLabel(toUnit)}</span>
              </p>
              <p className="mt-4 border-t border-white/20 pt-4 text-sm text-white/80 tabular-nums">
                = {formatValue(conversion.sqft)} sq ft · For official land records, verify locally.
              </p>
            </div>
          </div>

          {/* Side */}
          <aside className="space-y-6">
            <div className="rounded-panel border border-line bg-white p-6 sm:p-8">
              <h2 className="font-display text-2xl font-light text-ink">Popular conversions</h2>
              <ul className="mt-5 divide-y divide-line">
                {POPULAR.map((value) => {
                  const unit = ALL_UNITS.find((u) => u.value === value);
                  return (
                    <li key={value}>
                      <button
                        type="button"
                        onClick={() => loadPopular(value)}
                        className="flex w-full items-center justify-between gap-4 py-3 text-left text-sm transition-colors hover:text-terracotta-700"
                      >
                        <span className="text-ink-muted">1 {unit.label}</span>
                        <span className="font-semibold text-ink tabular-nums">{formatValue(unit.sqft)} sq ft</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="rounded-panel bg-sand p-6 sm:p-8">
              <h2 className="font-display text-2xl font-light text-ink">About land units</h2>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-soft">
                <p>
                  Regional units like <strong>Bigha</strong>, <strong>Biswa</strong>, <strong>Guntha</strong> and{" "}
                  <strong>Katha</strong> vary between districts and states.
                </p>
                <p>
                  We use widely accepted standard values for quick reference. Always confirm with the local revenue
                  authority for exact figures.
                </p>
              </div>
            </div>
          </aside>
        </div>

        {/* Every unit */}
        <div className="container mt-6">
          <div className="rounded-panel border border-line bg-white p-6 sm:p-10">
            <h2 className="font-display text-2xl font-light text-ink">
              {formatValue(parseFloat(inputValue))} {unitLabel(fromUnit)} in every unit
            </h2>
            <dl className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_UNITS.filter((u) => u.value !== fromUnit).map((unit) => (
                <div key={unit.value} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                  <dt className="text-sm text-ink-muted">{unit.label}</dt>
                  <dd className="text-right text-sm font-semibold text-ink tabular-nums">
                    {conversion.sqft == null ? "-" : formatValue(conversion.sqft / unit.sqft)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </Layout>
  );
}

// /in/area-converter, /ae/area-converter: the country comes from the URL (Phase 4c).
export const getServerSideProps = withCountryPage();
