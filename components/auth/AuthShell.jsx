import { motion } from "framer-motion";
import { Check } from "lucide-react";

const EASE = [0.22, 1, 0.36, 1];

// What an account actually unlocks on this site.
const PERKS = [
  "Owner and agent phone, email and WhatsApp on every listing",
  "Save listings and come back to your shortlist",
  "Your preferred city opens by default after you sign in",
];

// Split layout shared by /login and /register: a dark statement panel and the
// form on paper. Pages keep their own form logic and pass it as children.
export default function AuthShell({ eyebrow, title, subtitle, children, footer }) {
  return (
    <section className="bg-paper">
      <div className="container grid min-h-[calc(100vh-4rem)] gap-6 py-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        <div className="relative hidden flex-col justify-between overflow-hidden rounded-panel bg-ink p-10 text-white lg:flex xl:p-14">
          <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">VSK Estates · A real estate hub</p>
          <div>
            <h2 className="font-display text-[clamp(2.5rem,4vw,3.75rem)] font-light leading-[0.98] tracking-display">
              One account. <span className="text-terracotta-400">Every contact detail.</span>
            </h2>
            <ul className="mt-10 space-y-4">
              {PERKS.map((perk) => (
                <li key={perk} className="flex gap-3 text-white/80">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-terracotta-600">
                    <Check className="h-3 w-3" aria-hidden />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-white/50">Sign in with your phone number and a one-time code. No password to remember.</p>
        </div>

        <div className="flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="w-full max-w-md"
          >
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="mt-4 font-display text-5xl font-light leading-none tracking-display text-ink">{title}</h1>
            {subtitle && <p className="mt-3 text-ink-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 border-t border-line pt-6 text-sm text-ink-muted">{footer}</div>}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export const authInputClass = "h-12 rounded-xl border-line bg-white text-[15px] focus-visible:ring-ink";

export const authButtonClass =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-terracotta-600 disabled:cursor-not-allowed disabled:opacity-60";
