// The picture inside the home hero frame: the admin's video or image for the
// country (lib/heroMedia.js), else the newest listing's photo.
//
// A video's poster is the page's main image (eager, high priority); the
// video itself only loads after the page does, and never on data saver,
// 2G/3G connections or when the visitor asked for less motion. It plays
// muted and looped, and pauses while scrolled out of view.
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { optimizeImage, optimizeVideo } from "@/lib/images";

const SLOW_CONNECTIONS = ["slow-2g", "2g", "3g"];

function videoAllowed() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const c = navigator.connection;
  if (c?.saveData || SLOW_CONNECTIONS.includes(c?.effectiveType)) return false;
  return true;
}

// Same size and parallax drift as the listing photo always had.
const LAYER = "absolute inset-x-0 -top-[8%] h-[116%] w-full object-cover";

function HeroVideo({ video, poster, imageY }) {
  const ref = useRef(null);
  const [src, setSrc] = useState("");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!videoAllowed()) return undefined;
    setSrc(optimizeVideo(video.url, window.innerWidth < 768 ? 720 : 1280));
    // Stop if the visitor turns on "reduce motion" while here.
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onChange = (e) => {
      if (e.matches) {
        ref.current?.pause();
        setPlaying(false);
        setSrc("");
      }
    };
    mq?.addEventListener?.("change", onChange);
    return () => mq?.removeEventListener?.("change", onChange);
  }, [video.url]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !src || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) el.play().catch(() => {});
      else el.pause();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [src]);

  return (
    <motion.div style={{ y: imageY }} className="absolute inset-0 will-change-transform">
      {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL with its own resizing */}
      <img
        src={optimizeImage(poster.url, 1800)}
        alt=""
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className={LAYER}
      />
      {src && (
        <video
          ref={ref}
          src={src}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
          className={`${LAYER} transition-opacity duration-700 ${playing ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </motion.div>
  );
}

export default function HeroMedia({ hero, property, propertyAlt, imageY }) {
  const overlay = hero ? (
    <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: hero.overlay_opacity ?? 0.35 }} />
  ) : null;

  if (hero?.mode === "video" && hero.video?.url && hero.poster?.url) {
    return (
      <>
        <HeroVideo video={hero.video} poster={hero.poster} imageY={imageY} />
        {overlay}
      </>
    );
  }

  const image = hero?.mode === "image" ? hero.image?.url : property?.photos?.[0]?.url;
  if (!image) return null;
  return (
    <>
      <motion.img
        src={optimizeImage(image, 1800)}
        alt={hero?.mode === "image" ? "" : propertyAlt}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        style={{ y: imageY }}
        className={`${LAYER} will-change-transform`}
      />
      {overlay}
    </>
  );
}
