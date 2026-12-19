import { useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FeatureCard } from "@/components/property/PropertyCard";
import { cn } from "@/lib/utils";

/*
 * Phone-only coverflow for Featured properties.
 *
 * One motion value, `pos`, holds the (fractional) index at the centre. Every
 * card derives its own offset, turn, depth, scale and shade from it, so a
 * swipe only changes transform and opacity: the GPU composites it and nothing
 * re-lays out. Kept restrained for the editorial look: no autoplay, turns
 * capped at 32°, one small "peek" the first time it scrolls into view.
 */

const SPRING = { type: "spring", stiffness: 300, damping: 34, mass: 0.9 };
const MAX_TURN = 32; // degrees

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function CoverCard({ index, pos, cardW, active, count, onCardClick, onCardFocus, children }) {
  const d = useTransform(pos, (p) => index - p);
  // Neighbours sit close; cards further out bunch up behind them.
  const x = useTransform(d, (v) => {
    const a = Math.abs(v);
    return Math.sign(v) * (Math.min(a, 1) * 0.6 + Math.max(a - 1, 0) * 0.28) * cardW;
  });
  const rotateY = useTransform(d, (v) => clamp(-v * MAX_TURN, -MAX_TURN, MAX_TURN));
  const z = useTransform(d, (v) => -Math.min(Math.abs(v), 3) * 120);
  const scale = useTransform(d, (v) => 1 - Math.min(Math.abs(v), 2) * 0.05);
  const opacity = useTransform(d, (v) => clamp(1 - (Math.abs(v) - 1.6) / 1, 0, 1));
  const zIndex = useTransform(d, (v) => 100 - Math.round(Math.abs(v) * 10));
  const shade = useTransform(d, (v) => Math.min(Math.abs(v), 1.5) * 0.3);
  const far = Math.abs(index - active) > 2;

  return (
    <motion.div
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${count}`}
      aria-hidden={far || undefined}
      data-cover={index}
      className={cn("absolute left-1/2 top-0 will-change-transform", far && "pointer-events-none")}
      style={{ width: cardW, marginLeft: -cardW / 2, x, rotateY, z, scale, opacity, zIndex }}
      onClickCapture={(e) => onCardClick(e, index)}
      onFocusCapture={() => onCardFocus(index)}
    >
      {children}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-tile bg-ink"
        style={{ opacity: shade }}
      />
    </motion.div>
  );
}

// Reduced motion: a flat row that snaps card by card.
function SnapRow({ properties }) {
  return (
    <ul className="-mx-4 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 no-scrollbar" aria-label="Featured properties">
      {properties.map((property, i) => (
        <li key={property._id} className="w-[78%] shrink-0 snap-center">
          <FeatureCard property={property} index={i} />
        </li>
      ))}
    </ul>
  );
}

export default function FeaturedCoverflow({ properties }) {
  const reduce = useReducedMotion();
  const count = properties.length;
  const stageRef = useRef(null);
  const [cardW, setCardW] = useState(280);
  const [active, setActive] = useState(0);
  const pos = useMotionValue(0);
  const pan = useRef({ start: null, moved: false, card: null, centre: null, x: 0, y: 0 });
  const interacted = useRef(false);
  const inView = useInView(stageRef, { once: true, amount: 0.6 });
  const progressX = useTransform(pos, (p) => `${clamp(p, 0, count - 1) * 100}%`);

  // Card width follows the screen: about three quarters of it, at most 340px.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setCardW(Math.round(Math.min(el.clientWidth * 0.74, 340)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useMotionValueEvent(pos, "change", (v) => {
    const i = clamp(Math.round(v), 0, count - 1);
    setActive((prev) => (prev === i ? prev : i));
  });

  const go = useCallback(
    // animate() replaces whatever is running on `pos`. Stopping goes through
    // pos.stop(), never a kept handle: stop() on a finished animation re-ticks
    // it once and writes a stale value back.
    (i) => animate(pos, clamp(i, 0, count - 1), SPRING),
    [pos, count],
  );

  // A one-off nudge shows the row can be swiped.
  useEffect(() => {
    if (!inView || reduce || count < 2 || interacted.current) return;
    animate(pos, [0, 0.32, 0], { duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.25 });
  }, [inView, reduce, count, pos]);

  if (reduce) return <SnapRow properties={properties} />;
  if (!count) return null;

  const step = cardW * 0.85; // finger travel that moves one card

  // framer-motion runs onPanStart a frame late (postRender) but onPan at once,
  // so the session is reset on pointerdown and the start captured on the first
  // onPan. info.offset is measured from the pointerdown point, and pos hasn't
  // been moved by this gesture yet, so pos.get() there is the right start.
  // pointerdown also notes which card was touched and which card was centred,
  // for the tap handling below.
  const onPointerDown = (e) => {
    const card = e.target.closest?.("[data-cover]");
    pan.current = {
      start: null,
      moved: false,
      card: card ? Number(card.dataset.cover) : null,
      centre: Math.round(pos.get()),
      x: e.clientX,
      y: e.clientY,
    };
  };
  const onPan = (_, info) => {
    if (pan.current.start === null) {
      interacted.current = true;
      pos.stop();
      pan.current.start = pos.get();
    }
    if (Math.abs(info.offset.x) > 6) pan.current.moved = true;
    let next = pan.current.start - info.offset.x / step;
    // Rubber-band past the first and last card.
    if (next < 0) next *= 0.35;
    if (next > count - 1) next = count - 1 + (next - (count - 1)) * 0.35;
    pos.set(next);
  };
  const onPanEnd = (_, info) => {
    if (pan.current.start === null) return;
    const projected = pos.get() - (info.velocity.x / step) * 0.22;
    go(Math.round(projected));
  };

  // Tapping a side card brings it to the centre; tapping the centre card opens it.
  // Centring runs on pointerup, not click: Chrome drops the click of a tap that
  // lands while a swipe's fling is still winding down, so a tap right after a
  // swipe would otherwise do nothing.
  const onPointerUp = (e) => {
    const p = pan.current;
    if (p.moved || p.card === null || p.card === p.centre) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) return;
    interacted.current = true;
    go(p.card);
  };
  // The link inside each card still gets the click: let it through only for the
  // card that was centred when the finger went down, and never after a drag.
  // Keyboard clicks (detail 0) follow focus, which has already centred the card.
  const onCardClick = (e, index) => {
    if (e.detail === 0) return;
    const p = pan.current;
    if (p.moved || index !== (p.centre ?? Math.round(pos.get()))) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  // Keyboard focus on a side card's link brings it to the centre.
  const onCardFocus = (index) => {
    if (index === Math.round(pos.get())) return;
    interacted.current = true;
    go(index);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      interacted.current = true;
      go(active + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      interacted.current = true;
      go(active - 1);
    }
  };

  const pad = (n) => String(n).padStart(2, "0");

  return (
    <div
      className="mt-10"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured properties"
      onKeyDown={onKeyDown}
    >
      {/* Full screen width so side cards run to the edge, clipped there (x only, so shadows survive). */}
      <div className="mx-[calc(50%-50vw)] overflow-x-clip">
        <motion.div
          ref={stageRef}
          className="relative touch-pan-y select-none"
          style={{ height: Math.round(cardW * 1.25), perspective: 1100 }}
          onPointerDownCapture={onPointerDown}
          onPointerUpCapture={onPointerUp}
          onPan={onPan}
          onPanEnd={onPanEnd}
        >
          {properties.map((property, i) => (
            <CoverCard
              key={property._id}
              index={i}
              pos={pos}
              cardW={cardW}
              active={active}
              count={count}
              onCardClick={onCardClick}
              onCardFocus={onCardFocus}
            >
              <FeatureCard
                property={property}
                index={i}
                priority={i < 2}
                className="shadow-[0_30px_60px_-30px_rgba(22,20,15,0.45)]"
              />
            </CoverCard>
          ))}
        </motion.div>
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        <p className="font-display text-sm text-ink-muted tabular-nums" aria-live="polite">
          <span className="text-ink">{pad(active + 1)}</span> / {pad(count)}
        </p>
        {/* Hairline progress: the marker follows the finger, not just the settled card. */}
        <div className="relative h-px flex-1 overflow-hidden bg-ink/15" aria-hidden>
          <motion.span
            className="absolute inset-y-0 left-0 bg-ink"
            style={{ width: `${100 / count}%`, x: progressX }}
          />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              interacted.current = true;
              go(active - 1);
            }}
            disabled={active === 0}
            aria-label="Previous featured property"
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-ink disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              interacted.current = true;
              go(active + 1);
            }}
            disabled={active === count - 1}
            aria-label="Next featured property"
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-ink disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
