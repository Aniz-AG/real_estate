import { useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight, BadgeCheck, MapPin, Newspaper, Phone, Ruler } from "lucide-react";
import { Reveal, MaskLines, EASE } from "@/components/motion/Reveal";
import { pluralize } from "@/lib/format";
import { countryPath } from "@/lib/countryRoutes";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { cn } from "@/lib/utils";

/*
 * "Why VSK Estates": four cards, one motion idea per screen size.
 *   Phones (<640px)      a stacked deck: each card sticks under the navbar
 *                        and the next slides up over it; covered cards ease
 *                        back and dim. Scroll-driven, transform/opacity only.
 *   Tablets (640-1023px) a 2×2 grid; cards rise in one after another and
 *                        settle from a slight tilt.
 *   Desktop (≥1024px)    unchanged: the cards fan out of a stack on scroll.
 * Reduced motion: plain cards everywhere.
 */

const NAV_HEIGHT = 64;
const DECK_TOP = NAV_HEIGHT + 24; // where the first card sticks
const DECK_STEP = 14; // each later card sticks a little lower, so the edges show

// The first card promises RERA numbers only while listings actually show
// them (admin switches, Phase 2); otherwise it points to the desk instead.
// The area card speaks the country's units: Bigha and Gaj mean nothing in Dubai.
function whyCards(topCities, reraOnListings, country) {
  const uae = country === "AE";
  const cityNames = topCities.map((c) => c.city);
  const cityLine =
    cityNames.length > 1
      ? `${cityNames.slice(0, -1).join(", ")} and ${cityNames[cityNames.length - 1]}`
      : cityNames[0] || (uae ? "the UAE" : "major Indian cities");
  return [
    reraOnListings
      ? {
          tone: "bg-sand text-ink",
          icon: BadgeCheck,
          title: "RERA details, upfront",
          body: "Where a project is registered, its RERA number sits on the listing — no chasing.",
        }
      : {
          tone: "bg-sand text-ink",
          icon: Phone,
          title: "One call away",
          body: "Call our desk about any listing — no forms to fill first.",
          href: "/contact",
          cta: "Contact the desk",
        },
    {
      tone: "bg-sky text-ink",
      icon: MapPin,
      title: cityNames.length ? `${pluralize(cityNames.length, "city", "cities")}, one desk` : "One desk",
      body: `Listings across ${cityLine}, handled from our Jaipur office.`,
    },
    {
      tone: "bg-terracotta-600 text-white",
      icon: Ruler,
      title: uae ? "sq.ft to sq.m in a tap" : "Bigha to sq.ft in a tap",
      body: uae
        ? "Convert sq.ft, sq.m and more before you compare prices."
        : "Convert Gaj, Bigha, Acre and more before you compare prices.",
      href: countryPath(country, "/area-converter"),
      cta: "Open converter",
    },
    {
      tone: "bg-ink text-white",
      icon: Newspaper,
      title: "Read the market",
      body: "Guides and notes on buying, pricing and paperwork.",
      href: "/insights",
      cta: "Real estate insights",
    },
  ];
}

function CardFace({ card, className, animateIcon = false }) {
  const Icon = card.icon;
  return (
    <div className={cn("flex flex-col justify-between rounded-tile p-6", card.tone, className)}>
      {animateIcon ? (
        <motion.span
          className="inline-flex w-fit"
          initial={{ opacity: 0, scale: 0.55, rotate: -25 }}
          whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
          viewport={{ once: true, amount: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
        >
          <Icon className="h-6 w-6" aria-hidden />
        </motion.span>
      ) : (
        <Icon className="h-6 w-6" aria-hidden />
      )}
      <div>
        <p className="font-display text-2xl font-light leading-tight">{card.title}</p>
        <p className="mt-3 text-sm leading-relaxed opacity-80">{card.body}</p>
        {card.cta && (
          <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold">
            {card.cta}
            <ArrowUpRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </div>
  );
}

function CardLink({ card, children }) {
  return card.href ? (
    <Link href={card.href} className="block transition-transform duration-300 hover:-translate-y-1">
      {children}
    </Link>
  ) : (
    children
  );
}

/* ---------------- Phones: stacked deck ---------------- */

function DeckCard({ card, index, count, progress }) {
  const isLast = index === count - 1;
  // From the moment this card is reached until the deck ends, it eases back a
  // little more for every card that lands on top of it.
  const start = index / count;
  const scale = useTransform(progress, [start, 1], [1, 1 - (count - 1 - index) * 0.04]);
  const dim = useTransform(progress, [start, Math.min(1, start + 1 / count)], [0, isLast ? 0 : 0.22]);

  return (
    <li className="sticky" style={{ top: DECK_TOP + index * DECK_STEP }}>
      <motion.div className="relative mb-5 origin-top will-change-transform" style={{ scale }}>
        <CardLink card={card}>
          <CardFace card={card} animateIcon className="min-h-[15.5rem] shadow-[0_-18px_40px_-28px_rgba(22,20,15,0.45)]" />
        </CardLink>
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-tile bg-ink" style={{ opacity: dim }} />
      </motion.div>
    </li>
  );
}

function PhoneDeck({ cards }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: [`start ${DECK_TOP}px`, "end end"] });
  return (
    <ul ref={ref} className="mt-12">
      {cards.map((card, i) => (
        <DeckCard key={card.title} card={card} index={i} count={cards.length} progress={scrollYProgress} />
      ))}
    </ul>
  );
}

/* ---------------- Tablets: staggered tilt-in ---------------- */

const tabletGrid = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1 } },
};
const tabletCard = {
  hidden: (i) => ({ opacity: 0, y: 36, rotate: i % 2 ? 3 : -3 }),
  show: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.7, ease: EASE } },
};

/* ---------------- Desktop: fan (unchanged) ---------------- */

const FAN = [
  { rotate: -7, x: "54%", y: 30 },
  { rotate: -2.5, x: "18%", y: 10 },
  { rotate: 2.5, x: "-18%", y: 10 },
  { rotate: 7, x: "-54%", y: 30 },
];

function FanCard({ progress, index, enabled, className, children }) {
  const f = FAN[index];
  // Cards start gathered in the middle, then spread into a row as the section scrolls in.
  const x = useTransform(progress, [0, 1], [f.x, "0%"]);
  const y = useTransform(progress, [0, 1], [f.y, 0]);
  const rotate = useTransform(progress, [0, 1], [f.rotate, f.rotate / 3]);
  return (
    <motion.li style={enabled ? { x, y, rotate } : undefined} className={cn("will-change-transform", className)}>
      {children}
    </motion.li>
  );
}

export default function WhySection({ topCities = [], reraOnListings = false, country = "IN" }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const isPhone = useMediaQuery("(max-width: 639px)");
  const isTablet = useMediaQuery("(min-width: 640px) and (max-width: 1023px)");
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const cards = whyCards(topCities, reraOnListings, country);

  let body;
  if (isPhone && reduce) {
    body = (
      <ul className="mt-12 space-y-4">
        {cards.map((card) => (
          <li key={card.title}>
            <CardLink card={card}>
              <CardFace card={card} className="min-h-[15.5rem]" />
            </CardLink>
          </li>
        ))}
      </ul>
    );
  } else if (isPhone) {
    body = <PhoneDeck cards={cards} />;
  } else if (isTablet && !reduce) {
    body = (
      <motion.ul
        className="mt-14 grid grid-cols-2 gap-4"
        variants={tabletGrid}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
      >
        {cards.map((card, i) => (
          <motion.li key={card.title} custom={i} variants={tabletCard} className="will-change-transform">
            <CardLink card={card}>
              <CardFace card={card} animateIcon className="aspect-[4/5]" />
            </CardLink>
          </motion.li>
        ))}
      </motion.ul>
    );
  } else {
    // Desktop, and the first render before the screen size is known (matches the server HTML).
    body = (
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, i) => (
          <FanCard key={card.title} progress={scrollYProgress} index={i} enabled={Boolean(isDesktop) && !reduce}>
            <CardLink card={card}>
              <CardFace card={card} className="aspect-[4/5]" />
            </CardLink>
          </FanCard>
        ))}
      </ul>
    );
  }

  return (
    <section ref={ref} className="relative overflow-x-clip py-20 sm:py-28" aria-labelledby="why-heading">
      <div className="container">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal y={12}>
            <p className="eyebrow justify-center">Why VSK Estates</p>
          </Reveal>
          <h2 id="why-heading" className="sr-only">Why VSK Estates</h2>
          <MaskLines
            as="p"
            lines={["Property search,", "minus the guesswork."]}
            className="mt-5 font-display text-[clamp(2rem,4.6vw,3.75rem)] font-light leading-[1] tracking-display text-ink"
          />
        </div>
        {body}
      </div>
    </section>
  );
}
