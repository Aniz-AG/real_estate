import { motion } from "framer-motion";
import { Globe2, X } from "lucide-react";
import { countryPlace } from "@/lib/countries";

// "You seem to be in the UAE" — shown when detection finds a different active
// country than the one being browsed and the visitor hasn't picked one. It
// never redirects: search engines crawl from abroad, and a buyer may be
// looking at another country on purpose.
export default function CountryBanner({ current, suggested, onSwitch, onStay, onDismiss }) {
  const place = countryPlace(suggested.code);
  return (
    <motion.section
      role="region"
      aria-label="Country suggestion"
      aria-live="polite"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-3 bottom-3 z-[10000] rounded-panel border border-line bg-white p-5 shadow-[0_30px_80px_-30px_rgba(22,20,15,0.45)] sm:inset-x-auto sm:left-6 sm:bottom-6 sm:w-[380px]"
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Not now"
        className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-ink-muted transition-colors hover:bg-mist hover:text-ink"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3 pr-8">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-terracotta-50 text-terracotta-700">
          <Globe2 className="h-4 w-4" />
        </span>
        <div>
          <p className="font-semibold text-ink">You seem to be in {place}.</p>
          <p className="mt-1 text-sm text-ink-muted">
            View properties in {place}? You can switch back any time from the menu.
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onSwitch}
          className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink-soft"
        >
          Show {suggested.short_name}
        </button>
        <button
          type="button"
          onClick={onStay}
          className="inline-flex h-11 items-center justify-center rounded-full border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-ink"
        >
          Stay on {current.short_name}
        </button>
      </div>
    </motion.section>
  );
}
