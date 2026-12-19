import { useRef } from "react";
import { useSelector } from "react-redux";
import { switchCountry } from "@/lib/countryPreference";
import { cn } from "@/lib/utils";

// Segmented "India · UAE" control. Shown only when more than one country is
// active. A radio group: Tab reaches it, arrow keys move between countries,
// Enter or Space switches (switching reloads the page in that country).
export default function CountrySwitcher({ className, variant = "pill" }) {
  const { selectedCountry, activeCountries } = useSelector((state) => state.property);
  const refs = useRef([]);
  if (activeCountries.length < 2) return null;

  const currentIndex = Math.max(
    0,
    activeCountries.findIndex((c) => c.code === selectedCountry),
  );

  const onKeyDown = (event, index) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + activeCountries.length) % activeCountries.length;
    refs.current[next]?.focus();
  };

  const pick = (code) => {
    if (code !== selectedCountry) switchCountry(code);
  };

  const row = variant === "row";

  return (
    <div
      role="radiogroup"
      aria-label="Country"
      className={cn(
        "flex rounded-full border border-line bg-white p-0.5",
        row && "w-full",
        className,
      )}
    >
      {activeCountries.map((country, index) => {
        const active = country.code === selectedCountry;
        return (
          <button
            key={country.code}
            ref={(el) => (refs.current[index] = el)}
            type="button"
            role="radio"
            aria-checked={active}
            // Roving tabindex: one stop in the tab order for the whole group.
            tabIndex={index === currentIndex ? 0 : -1}
            onClick={() => pick(country.code)}
            onKeyDown={(e) => onKeyDown(e, index)}
            title={country.name}
            className={cn(
              "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-600 focus-visible:ring-offset-1",
              row && "flex-1 text-sm",
              active ? "bg-ink text-white" : "text-ink-soft hover:text-ink",
            )}
          >
            {country.short_name}
          </button>
        );
      })}
    </div>
  );
}
