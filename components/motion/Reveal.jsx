import { motion } from "framer-motion";

// Motion vocabulary taken from the reference recording: short (≤0.7s),
// expo-out easing, transform/opacity only.
export const EASE = [0.22, 1, 0.36, 1];
export const VIEWPORT = { once: true, amount: 0.15 };

// Fade + rise when scrolled into view.
export function Reveal({ as = "div", delay = 0, y = 24, className, children, ...rest }) {
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.6, ease: EASE, delay }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

// Parent/child pair for staggered grids.
export const staggerParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};
export const staggerChild = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

// Headline whose lines rise out of a clipping mask (the hero/section-title
// move in the reference). `lines` is an array of strings/nodes; `animate`
// plays on mount, otherwise on scroll into view.
export function MaskLines({ lines, className, lineClassName = "", delay = 0, onMount = false, as = "h2" }) {
  const Tag = as;
  const trigger = onMount
    ? { initial: "hidden", animate: "show" }
    : { initial: "hidden", whileInView: "show", viewport: VIEWPORT };
  return (
    <Tag className={className}>
      <motion.span
        className="block"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: delay } } }}
        {...trigger}
      >
        {lines.map((line, i) => (
          <span key={i} className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
            <motion.span
              className={`block ${lineClassName}`}
              variants={{
                hidden: { y: "105%" },
                show: { y: "0%", transition: { duration: 0.65, ease: EASE } },
              }}
            >
              {line}
            </motion.span>
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}
