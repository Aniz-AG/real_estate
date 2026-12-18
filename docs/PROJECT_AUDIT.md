# Project Audit (branch `revamp`)

Read-only audit. No application code was changed. Date: 2026-12-18.

## 1. Architecture & Tech Stack

- **Framework:** Next.js 15 (Pages Router, not App Router), React 19, plain JS/JSX (tsconfig present, no TS sources).
- **Styling:** Tailwind 3.4 + shadcn-style primitives (`components/ui/*`, Radix, CVA), `tailwindcss-animate`, hand-rolled "aurora" CSS, `slick-carousel`/`react-slick`, `framer-motion` 12, `lucide-react` + `react-icons`.
- **State:** Redux Toolkit (`user`, `property`, `adminUser`, `adminProperty`, `adminContact`).
- **Backend:** API routes in `pages/api/**` (~40 endpoints), Mongoose 8 / MongoDB (`lib/db.js`), JWT in HTTP-only cookie (also copied to `localStorage`), Cloudinary (uploads via `formidable`), Fast2SMS Quick-SMS OTP, optional `ioredis`, in-process TTL cache (`lib/cache.js`).
- **Models:** User, Property, Builder, Insight, Contact, Testimonial, SiteSettings, Otp.
- **Hosting:** Hostinger Node.js (see DEPLOYMENT.md). `next-sitemap` runs on postbuild.
- **Largest files (refactor/risk hot spots):** `pages/browse.js` 3041 lines, `pages/index.js` 1540, `pages/property/[id].js` 1052, `components/Navbar.jsx` 786, `pages/admin/users.js` 635, `pages/about.js` 614.
- **Routes:** `/`, `/browse`, `/property/[id]`, `/new-projects`, `/builders/[id]`, `/agents`, `/agents/[id]`, `/insights`, `/about`, `/contact`, `/area-converter`, `/login`, `/register`, `/profile`, `/admin/{,users,properties,properties/add,properties/edit/[id],contacts,testimonials,builders,insights,settings}`, `/404`.
- Only `/`, `/about` use `getServerSideProps` (for SEO base URL); everything else is client-fetched via axios in `useEffect`.

## 2. Critical Features & Flows (MUST NOT break)

1. Phone-OTP login (`send-otp` -> `verify-otp` -> cookie) and registration with photo upload.
2. Browse/search with filters (`POST /api/property/search`, paginated with +1 `hasMore` trick, per-page cap 50), city selector + geolocation city detection (`_app.js`).
3. Property detail, like/unlike, agent contact info display.
4. Admin: property add/edit/feature toggle, users/roles, contacts, testimonials, builders, insights, site settings. Admin gating is client-side (`AuthWrapper`) **and** server-side (`isAuthenticated`/`adminOnly`) — keep both.
5. Public contact form, testimonial submission, builder storefront (+ cache, see docs/BUILDER_STOREFRONT_CACHING.md).
6. SEO: `SeoHead` JSON-LD, sitemap/robots generation.

## 3. Baseline Results

| Check | Result |
|---|---|
| `next build` | **Passes**, 24 static pages generated |
| `next lint` | **Passes, 0 errors, 16 warnings** (all `react-hooks/exhaustive-deps`; admin pages, `browse.js` x5, `property/[id].js`) |
| Type-check | N/A (no TS sources; `next build` ran its checks cleanly) |
| Tests | **None exist** (no test runner, no test files) |
| `npm audit --omit=dev` | **6 vulns: 2 critical, 2 high, 2 moderate** (zod flagged high; fix is a breaking major — not auto-applied). Re-run `npm audit` for the package-by-package list before fixing. |
| `next lint` | Deprecated in Next 15, removed in 16 — migrate to ESLint CLI later |

## 4. Bugs, Warnings & Conflicts Found

**Placeholder / dummy data**
- `components/Footer.jsx:17` and `pages/contact.js:12` fall back to `"123 Real Estate St, Property City, PC 12345"` when site settings are missing.
- `pages/about.js:227-247` hard-coded fake stats: "10,000+ Properties", "5,000+ Clients", "500+ Agents", **"98% Success Rate"** (the reported "0% Success Rate" is likely a count-up animation starting at 0, or a failure of the animated value; confirm visually in Phase 2). These should come from real data or be removed.
- `/new-projects` is documented as a static placeholder list (context.md).
- **Jaipur default** hard-coded in 6 places: `redux/slices/propertySlice.js:94` (initial state), `_app.js:67`, `pages/register.js:40-41`, `pages/api/auth/register.js:41`. The `_app.js` logic needs a fragile `cityIsAutoFallback` flag + "stored === Jaipur means unconfirmed" heuristic to compensate. Users who really pick Jaipur are repeatedly re-geolocated. Needs a proper "no city selected" state.

**Broken references**
- `/placeholder.jpg` is referenced (`pages/agents/[id].js`) but **does not exist** in `public/` -> 404 image.
- `_document.js` links `/favicon.ico`, which does not exist (only `favicon.svg`).
- `public/` contains only logo, favicon.svg, robots, sitemaps. No OG default image.

**Concatenated badges (`For saleavailablevilla`)**
- Source: `pages/property/[id].js:329-338` renders three adjacent `<span>` pills (`For {usage_type}`, `{status}`, `{property_type}`) with raw DB values: `usage_type` "sale", `status` "available", `property_type` "villa". Visually separated by flex gap, but raw/unformatted (no underscore -> space on property_type, "For sale" is cased by CSS only), and any text extraction/screen reader/SEO crawler/copy-paste sees them run together. Same raw-value pattern at `pages/agents/[id].js:135` (`{property.status}`). Fix: add a shared `formatLabel()` helper and `aria`/separator semantics (list of badges).
- `browse.js:350-380` formats correctly (regex title-case) and can serve as the pattern.

**Quality / correctness**
- 16 exhaustive-deps warnings; in `browse.js` four effects omit `handleSearch` => potential stale-closure filters (search may use outdated state).
- 10 stray `console.log` in app code (e.g. `_app.js` "No existing session found").
- Auth token duplicated in `localStorage` (`userSlice.js`) in addition to the HTTP-only cookie: defeats HttpOnly protection if any XSS exists.
- No rate limiting on `send-otp`/`verify-otp`/`contact` (grep found none) -> SMS cost abuse / brute force risk. Verify before fixing.
- `SeoHead` uses `dangerouslySetInnerHTML` for JSON-LD (acceptable, but ensure `</script>` escaping of user-provided property text).
- Security headers include deprecated `X-XSS-Protection`; no CSP.
- `images.domains` is deprecated in Next 15 (use `remotePatterns`).
- Admin routes (`/admin/*`) are statically built and client-gated; fine as API is protected, but admin bundle shares `_app` with public site.
- CSS: `overflow-x:hidden` on `html`, `body`, `#__next` **and** `.container` max-width override masks layout overflow bugs and breaks `position:sticky` in some cases; Tailwind `container` config (padding 2rem) conflicts with the overriding `.container` rule in globals.css.
- Design token conflict: `--primary` is `0 76% 51%` (red hsl) but the pages use hard-coded `#C4302B` in dozens of places; two reds in use. `about.js` uses cyan/violet/pink/amber gradients that contradict the red brand theme. `components/ui/aceternity/AuroraBackground.jsx` + CSS aurora blobs duplicate each other.
- Three font families loaded (Playfair, Manrope, Space Grotesk) via a render-blocking CSS `@import` from Google Fonts in globals.css.

## 5. Performance & Latency Bottlenecks

- **Zero use of `next/image`**; 15 files use raw `<img>` (`@next/next/no-img-element` is turned off in ESLint). Cloudinary originals served with no `f_auto,q_auto,w_*` transforms, no `srcset`/`sizes`, no `loading="lazy"`/`decoding="async"` verified, no `width`/`height` => **CLS and oversized downloads**.
- **First Load JS:** shared 147 kB; `/` 221 kB, `/browse` 210 kB, `/about` 200 kB, admin ~195-204 kB. `_app` 132 kB baseline includes slick CSS + axios + redux + toast + framer-motion on every page. `react-slick` + `slick-carousel` (jQuery-era) CSS is global; `react-icons` + `lucide-react` both bundled (dedupe).
- **No code splitting** of heavy, below-the-fold or modal parts (`browse.js` is 3041 lines in a single page chunk, 17.8 kB page + many components inline).
- **Client-side waterfall:** Home does 4+ axios calls in `useEffect` after hydration (`/api/property/top-cities`, `/api/builders`, `/api/settings`, latest/featured) and the app waits on `/api/user/me` before gated routes mount; no SSR/ISR for public data, so LCP depends on JS + sequential API trips. `/api/settings` is fetched separately by Footer/Contact/Home (redundant).
- `User.updateOne(last_seen)` runs on **every authenticated request** (`lib/middleware.js`) -> a write per call; also an extra `findById` per request.
- Search endpoint: verify indexes in `propertyModel.js` match filter combos (not yet inspected in depth); uses skip/limit pagination (fine at this scale).
- In-process cache (`lib/cache.js`) is per-instance and unbounded by size (no eviction other than TTL on read).
- Render-blocking Google Fonts `@import`; should use `next/font`.
- Aurora blobs use `filter: blur(80px)` + `mix-blend-mode: screen` + infinite animation on large elements: GPU heavy on mobile.

## 6. UI/UX & Motion Readiness

**Findings**
- **Typography:** 3 families, no scale; sizes ad hoc (`text-base`, `text-3xl sm:text-4xl`...). Heading/display usage inconsistent between pages.
- **Color:** CSS variables exist (shadcn tokens, red primary) but are bypassed by hard-coded `#C4302B`, `bg-gray-50`, `text-gray-*`, `bg-blue-100`, `bg-green-100`, plus the off-brand about-page gradients. Dark-mode tokens are defined but no toggle/usage.
- **Spacing/radius:** mix of `rounded-lg/xl/2xl/full`, `p-4/5/6` with no pattern; `--radius: 0.5rem` rarely honored.
- **CLS risks:** raw images without dimensions/aspect ratio (browse cards use fixed `h-48` which is OK, but gallery/builder logos/carousel images don't); slick carousels render before measuring; skeletons exist (`components/skeletons/*`) but are not matched to final dimensions; fonts swap without metric fallback; auth gating on `/admin` and `/profile` hides content until `/me` resolves.
- **Mobile:** `browse.js` uses a bottom-sheet filter (good) but with a 3000-line single component; Navbar is 786 lines with city selector + menus (verify touch targets >= 44px, which has not been measured yet); global `overflow-x:hidden` may be hiding real overflow. Needs device-width visual pass (Phase 2 with Playwright, which is already a devDependency).
- **Motion:** `framer-motion` is present and used in admin and browse; no shared motion tokens, no `prefers-reduced-motion` handling found; page transitions limited to a top `RouteProgressBar`.

**Proposed design system baseline (for approval)**
- Tokens in `tailwind.config.js` + CSS vars: brand `#C4302B` as `--primary` (single source), neutral ramp, semantic success/warn/info for badges, one accent. Remove cyan/violet/pink gradients.
- Type: two families max (display serif for headings, Manrope for UI) via `next/font`; scale 12/14/16/18/20/24/30/36/48/60, line heights fixed.
- Spacing: 4px base grid; section rhythm 64/96; container 1280 with 16/24/32 gutters.
- Radius: 8 (inputs/buttons), 16 (cards), full (pills). Elevation: 3 shadow levels.
- Shared components: `Badge` (variants), `PropertyCard`, `SectionHeader`, `Price`, `EmptyState`, `ImageWithFallback` (wraps `next/image` + Cloudinary loader + aspect ratio).
- Motion: durations 150/250/400ms, easing `cubic-bezier(.22,1,.36,1)`, fade/translate-up reveal only, honor `prefers-reduced-motion`, no infinite blur animations on mobile.

## 7. Recommended Order of Work

**Phase A: Critical fixes (no visual redesign)**
1. Add `/placeholder.jpg` (or inline SVG) + `favicon.ico`/OG image; fix dummy address fallbacks (hide the block when settings are empty).
2. Remove fake stats / wire real counts (or drop section); verify the "0% Success Rate" display.
3. Introduce shared `formatLabel`/`Badge`; fix concatenated badges on property detail and agent pages.
4. Replace Jaipur hard default with an explicit "Select city" state; simplify `_app.js` city logic.
5. Fix `browse.js` stale-closure effects (the 5 warnings) and the other exhaustive-deps warnings.
6. Security: remove `localStorage` token, add rate limiting on OTP/contact, address `npm audit` criticals (inspect each; avoid blind `--force`).
7. Remove stray `console.log`; migrate `images.domains` -> `remotePatterns`.

**Phase B: Performance**
8. Swap `<img>` to `next/image` with Cloudinary `f_auto,q_auto,w_*`, explicit aspect ratios; `next/font` replacing `@import`.
9. SSR/ISR for home/browse first page data; dedupe `/api/settings` into one context; dynamic-import carousels, framer-motion pieces, admin-only code.
10. Cache `/me`; throttle `last_seen` writes; verify Mongo indexes.

**Phase C: UI/UX revamp**
11. Land design tokens + shared components; then restyle Navbar/Footer, Home, Browse (split `browse.js` into components), Property detail, auth pages, admin shells.
12. Add motion layer (reveal, hover, page transitions) with reduced-motion support.
13. Mobile pass at 360/390/768/1024/1440 via Playwright screenshots; Lighthouse CLS/LCP check.

**Phase D: Safety net**
14. Add a minimal Playwright smoke suite (login mock, browse search, property detail, admin gate) before big refactors, ideally before Phase C.

## Caveats

- Static analysis plus build/lint only; the site was **not run** in a browser, so visual items (0% Success Rate, badge rendering, CLS numbers, mobile layout) are inferred from code and need confirmation.
- Mongo indexes, API authorization per endpoint, and the specific `npm audit` packages were not reviewed in depth.
