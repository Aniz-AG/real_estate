import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// 1 … 4 5 6 … 12: first, last, and one page either side of the current one.
export function pageWindow(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= totalPages - 2) [totalPages - 3, totalPages - 2, totalPages - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

const stepClass =
  "inline-flex h-11 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-ink disabled:pointer-events-none disabled:opacity-40";

/*
 * Numbered pagination.
 * Phones: Prev · "Page 2 of 4" (a native picker to jump) · Next.
 * Wider screens: Prev · 1 … 4 5 6 … 12 · Next.
 * All targets are 44px tall.
 */
export default function Pagination({ page, totalPages, onChange, disabled = false, className }) {
  if (!totalPages || totalPages <= 1) return null;
  const go = (p) => {
    if (disabled || p < 1 || p > totalPages || p === page) return;
    onChange(p);
  };

  return (
    <nav aria-label="Pages" className={cn("flex items-center justify-between gap-3 sm:justify-center", className)}>
      <button type="button" onClick={() => go(page - 1)} disabled={disabled || page <= 1} className={stepClass}>
        <ChevronLeft className="h-4 w-4" aria-hidden />
        <span>Prev</span>
      </button>

      {/* Phones: compact page picker */}
      <label className="relative inline-flex items-center sm:hidden">
        <span className="sr-only">Go to page</span>
        <select
          value={page}
          disabled={disabled}
          onChange={(e) => go(Number(e.target.value))}
          className="h-11 appearance-none rounded-full border border-line bg-white pl-4 pr-9 text-sm font-semibold text-ink tabular-nums focus:border-ink focus:outline-none"
        >
          {Array.from({ length: totalPages }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              Page {i + 1} of {totalPages}
            </option>
          ))}
        </select>
        <ChevronRight className="pointer-events-none absolute right-3 h-4 w-4 rotate-90 text-ink-muted" aria-hidden />
      </label>

      {/* Wider screens: numbered pages */}
      <ol className="hidden items-center gap-1 sm:flex">
        {pageWindow(page, totalPages).map((p) =>
          typeof p === "string" ? (
            <li key={p} aria-hidden className="w-6 text-center text-ink-muted">
              …
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                onClick={() => go(p)}
                disabled={disabled}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
                className={cn(
                  "inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-semibold tabular-nums transition-colors disabled:pointer-events-none",
                  p === page ? "bg-ink text-white" : "text-ink hover:bg-mist",
                )}
              >
                {p}
              </button>
            </li>
          ),
        )}
      </ol>

      <button type="button" onClick={() => go(page + 1)} disabled={disabled || page >= totalPages} className={stepClass}>
        <span>Next</span>
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </nav>
  );
}
