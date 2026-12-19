# Revamp plan: six client features

Branch: `revamp` (never merged into `main`). Status: **approved (decisions in §3 are locked in). Phases 0, 6, 1 and 2 are live (backfill applied on production). Phase 3 is built on `revamp-p3-country`, awaiting approval.**
Date: 2026-12-19. Based on a read of the current `revamp` code and `docs/PROJECT_AUDIT.md`. Nothing in the application has been changed for this plan.

---

## 0. Read this first: facts that change the plan

1. **Pushing to `revamp` deploys to production.** Hostinger auto-deploys vskestates.com from the `revamp` branch on every push. "Don't merge into `main`" therefore does not keep unfinished work off the live site. Proposal: build each phase on a short-lived branch (`revamp-p1-schema`, `revamp-p6-mobile`, ...; Git can't create `revamp/…` names while a branch called `revamp` exists), verify it locally, then merge it into `revamp` only when that phase is ready to go live.
2. **There is no infinite scroll in the code today.** `/browse` already pages with Previous/Next at 12 per page (`pages/browse.js:1966-1986`), but it never shows a total, so the visitor can't tell how long the list is. On a phone, the long scroll is most likely the **home page**: up to 8 city listings, 4 "other cities", 8 featured, 8 latest and 4 elite projects, all stacked in one column. Feature 1 covers both. Please confirm with the client which screen they meant.
3. **Today, RERA numbers reach the browser in every property API response.** Hiding them in the UI alone would leave them readable in the JSON. Feature 5 strips them on the server.
4. **Turning on Feature 5 removes RERA numbers from the live site.** With `show_rera` defaulting to `false`, every RERA number that shows today disappears until an admin turns it back on. The copy also has to change: the home hero line ("with prices, RERA details…"), the "RERA details, upfront" card and the footer line all promise RERA numbers.
5. **Several India-only assumptions block UAE:**
   - `address.pincode` is required and must be exactly 6 characters. The UAE has no postal codes.
   - `User.phone` must be exactly 10 digits, and OTP is sent through Fast2SMS, which delivers only to Indian numbers. **UAE buyers cannot sign up or log in without a new OTP provider** (see Decisions).
   - Prices are formatted as ₹ Lac / Cr in about 13 files (`lib/format.js`, `lib/constants.js`, `HeroSearch.jsx` budget lists, browse filters, admin forms).
   - City data comes from `lib/indiaCities.js` (98 cities), which 14 files import.
6. **The microphone is blocked site-wide.** `next.config.js` sends `Permissions-Policy: microphone=()`. Voice input (Feature 6) needs `microphone=(self)`.
7. **Hostinger's CDN (`hcdn`) sits in front of the app.** It might pass the visitor's country to the server in a header, but this is unverified. Phase 4 starts by checking. If it doesn't, the plan falls back to the browser's timezone, which needs no permission prompt and no network call.

---

## 1. Database schema and migration (Features 4 and 5)

### 1.1 Approach: expand, backfill, contract

Every schema change follows three steps, so the site works at every point in between:

1. **Expand.** Add new fields as optional, with defaults. Code that reads them tolerates documents that lack them; for India the filter is `country ∈ {"IN", missing}`.
2. **Backfill.** A standalone, idempotent script writes the new fields only where they are missing. It never rewrites, deletes or re-creates a listing. It runs after a full backup and supports a dry run.
3. **Contract.** Once the counts check out, tighten the filters to `country: "IN"` and make the field required.

A failed or partial backfill can't hide listings, because until step 3 the India filter still matches documents with no `country`.

### 1.2 New collection: `countries` (data-driven, one document per country)

Adding a future country means adding a document (seed or admin), not writing code. Code-level defaults for IN and AE live in `lib/countries.js` so the site still renders if the database is unreachable.

```js
// models/countryModel.js
{
  code: "IN",                 // ISO 3166-1 alpha-2, unique, uppercase ("AE" for the UAE; see Decisions)
  name: "India", short_name: "India",
  is_active: true, is_default: true, sort_order: 0,

  currency: { code: "INR", symbol: "₹", locale: "en-IN",
              style: "indian" },           // "indian" → Lac/Cr, "compact" → 1.85M (AE)
  budget_steps: [500000, 1000000, ...],    // replaces the hard-coded HeroSearch / browse lists

  area_units: ["sqft","sqyd","sqm","acre","bigha", ...],   // AE: ["sqft","sqm"]
  default_area_unit: "sqft",

  region_label: "State",                   // AE: "Emirate"
  postal_code: { label: "Pincode", pattern: "^\\d{6}$", required: true },  // AE: required:false
  phone: { dial_code: "+91", national_length: [10] },                      // AE: "+971", [9]
  timezones: ["Asia/Kolkata", "Asia/Calcutta"],                            // AE: ["Asia/Dubai"]

  regulatory: { label: "RERA", number_label: "RERA no." },  // AE: label agreed with client
  cities: [{ name: "Jaipur", region: "Rajasthan", slug: "jaipur" }, ...], // IN seeded from lib/indiaCities.js

  hero: {                                   // Feature 4: per-country hero (falls back to global)
    mode: "property_photo" | "video" | "image",
    video:  { public_id, url, duration },
    poster: { public_id, url },             // required whenever mode = video
    overlay_opacity: 0.35,
  },
  copy: { why_cards: [...] },               // optional per-country text for the four-card section
}
```

### 1.3 Changes to `Property` (`models/propertyModel.js`)

| Field | Change | Why |
|---|---|---|
| `country` | **new**: `String`, uppercase, `default: "IN"`, indexed | Feature 4. The default covers newly created listings; the backfill covers existing ones. |
| `show_rera` | **new**: `Boolean`, `default: false` | Feature 5. Mongoose returns `false` for old documents that lack it, so nothing shows before the backfill either. |
| `is_sample` | **new**: `Boolean`, `default: false` | Marks the seeded UAE demo listings so they can be hidden or removed in one step (see 1.6). |
| `address.pincode` | `required` and 6-character length only when `country === "IN"` (validator reads the country's `postal_code`) | UAE listings have no postal code. Existing India data is unaffected. |
| `address.state` | unchanged; holds the emirate for AE; label comes from `region_label` | No migration needed. |
| `property_type` enum | add `"townhouse"` | Common UAE listing type. |
| `rera_number` | unchanged, still optional | Feature 5 keeps the field optional. |
| Indexes | add `{country:1, "address.city":1, createdAt:-1}`, `{country:1, is_featured:1, status:1}`, `{country:1, is_project:1}` | Every public query becomes country-scoped. |

Price fields stay as plain numbers in the listing's own currency, which comes from its country. There is no per-listing currency field to drift out of sync.

### 1.4 Other models

- **`User`**: add `country` (default `"IN"`, backfilled to `"IN"`). Phone and OTP changes for UAE numbers are a separate sub-phase (4b) and wait on the OTP-provider decision. They mean adding `phone_country` and changing the unique index to `(phone_country, phone)`, which needs its own careful migration.
- **`SiteSettings`**: add `rera_mode: "per_property" | "hidden"` (default `"per_property"`), `show_sample_listings` (default `false`), and `hero` with the same shape as `Country.hero`, used as the global fallback.
- **New `ConciergeSession`** (Phase 7): `{ _id, country, messages[], created_at }` with a 24-hour TTL index.

### 1.5 The backfill script (`scripts/migrations/2026-12-country-backfill.mjs`)

- Run it from a local machine against the production `MONGO_URI` (Hostinger's SSH has no Node.js on PATH), **after** `mongodump` of the whole database.
- `--dry-run` (the default) only prints counts. `--apply` writes.
- Steps:
  1. Insert the `IN` and `AE` country documents if they are missing (`$setOnInsert`, so later admin edits are never overwritten). IN cities come from `lib/indiaCities.js`. AE is seeded with `is_active: false` until Phase 4 switches the UAE on.
  2. `Property.updateMany({ country: { $exists: false } }, { $set: { country: "IN" } })`.
  3. `Property.updateMany({ show_rera: { $exists: false } }, { $set: { show_rera: false } })`.
  4. `Property.updateMany({ is_sample: { $exists: false } }, { $set: { is_sample: false } })`, so later filters such as `{ is_sample: false }` match old listings too.
  5. `User.updateMany({ country: { $exists: false } }, { $set: { country: "IN" } })`.
  6. Build the new indexes.
- The dry run also lists India listings whose pincode isn't 6 digits: the new validator would refuse to save them from the admin until fixed.
- Writing to a database that isn't on this machine also needs `--confirm=<database name>`.
- Note: Mongoose builds schema indexes automatically when the app starts, so deploying the Phase 1 code also builds the three property indexes. That is harmless; the script builds them first so the timing is ours.
- Before writing, it saves the `_id`s it is about to touch to `scripts/migrations/out/<timestamp>-<db>-ids.json`. Rollback (`--rollback=<that file>`, a dry run unless `--apply`) unsets the new fields on exactly those ids, removes the country documents it inserted and drops the indexes it built.
- Afterwards it asserts that the total property count is unchanged, that `count(country:"IN")` equals the old total, and that no documents are left without `country`.
- Running it a second time changes nothing, because every write is guarded by `$exists: false`.

### 1.6 Sample UAE listings (`scripts/seed/uae-sample-listings.mjs`)

About 6 listings across Dubai Marina, Downtown Dubai, JVC, Palm Jumeirah, Abu Dhabi (Saadiyat) and Sharjah, priced in AED with sq.ft areas, using photos we are licensed to use, uploaded to Cloudinary.

**Fake listings on a live property site can mislead buyers**, and the UAE regulates property advertising. So every seeded listing gets `is_sample: true`. Public APIs exclude samples unless `SiteSettings.show_sample_listings` is on, and when they do show, they carry a visible "Sample listing" badge. Admins always see them, so the UAE experience can be previewed before real listings exist. Removing them all takes one command: `--remove`.

---

## 2. Phases

Each phase is small, ships on its own, and has a verification checklist that must pass before the next phase starts. There is no `/verify` command in this project, so "verify" below means the listed checks. Phase 0 adds a Playwright smoke script so those checks can be repeated.

```
P0 safety net ─► P1 schema + backfill ─► P2 RERA controls
                         │
                         └─► P3 country-aware data ─► P4 detection + switcher ─► P5 admin + hero video
P6 mobile UI (6a, 6b, 6c): no dependencies, can run any time (good early visible win)
P7 AI concierge: after P3 (needs the country-scoped search library)
```

### Phase 0: Safety net (small)

- **Create:** `scripts/smoke.mjs`, a Playwright script (Playwright is already a devDependency) that loads `/`, `/browse`, one `/property/[id]`, `/login` and `/admin` (expects a redirect) at 360, 390, 768 and 1280 px. It saves screenshots to `scripts/smoke-out/` and fails on console errors or horizontal overflow.
- **Modify:** `package.json` (add a `smoke` script), `.gitignore` (`scripts/smoke-out/`, `scripts/migrations/out/`).
- **Do:** take a `mongodump` of production, and write down the property and user counts.
- **Verify:** `npm run build` and `npm run lint` pass; `npm run smoke` passes against `npm run dev`; the baseline screenshots are saved.

### Phase 1: Schema and backfill (Features 4 and 5, data layer only)

- **Create:** `models/countryModel.js`; `lib/countries.js` (IN and AE defaults, `getCountry(code)`, `countryFilter(code)`, which returns `{country:{$in:[code,null]}}` for IN until the contract step); `scripts/migrations/2026-12-country-backfill.mjs`.
- **Modify:** `models/propertyModel.js` (`country`, `show_rera`, `is_sample`, the conditional pincode validator, `townhouse`, indexes), `models/userModel.js` (`country`), `models/siteSettingsModel.js` (`rera_mode`, `show_sample_listings`, `hero`).
- **No visible change.** No API filters by country yet.
- **New packages and keys:** none.
- **Verify:**
  - Dry run against a **local copy** of the database restored from the dump; check the counts, then `--apply`, then re-run to confirm it changes nothing.
  - Then the same on production after a fresh dump.
  - `db.properties.countDocuments({country:{$exists:false}})` returns 0, and the total equals the Phase 0 number.
  - Smoke screenshots match the baseline.
  - Creating and editing a property in admin still works, including the 6-digit pincode rule for India.

### Phase 2: RERA visibility controls (Feature 5)

- **Create:** `lib/publicProperty.js` with `toPublicProperty(doc, settings)`. It removes `rera_number` unless `settings.rera_mode !== "hidden" && doc.show_rera`, and removes `is_sample` and other admin-only fields.
- **Modify, server side.** Apply the serializer in every public route that returns property documents: `api/property/{search,featured,latest,projects,[id]}.js`, `api/property/agent/{[id],properties/[id]}.js`, `api/property/like/[...params].js`, `api/builders/[id].js`, `api/user/like/[pid]/[uid].js`, and `api/user/me.js` if it populates likes. The phase ends with a grep for `Property.find` / `findById` under `pages/api` (outside `admin`) to confirm none were missed. *(Done: `agent/[id]`, `property/like` and `user/like` return no listing data, and `top-cities` returns only city counts, so they need no serializer. No page outside `pages/api` reads the database.)*
- **Modify, admin:**
  - `api/admin/properties.js` and `api/property/create.js` accept `show_rera`.
  - `pages/admin/properties/add.js` and `edit/[id].js` get a "Show RERA number on the website" switch next to the RERA field.
  - `pages/admin/properties/index.js` gets an inline toggle per row plus a bulk action: "Show RERA on all listings that have a number".
  - `pages/admin/settings.js` and `api/admin/settings.js` get a global "RERA display" control (per property / hide everywhere).
- **Modify, frontend:** no logic change needed, since the field is simply absent. Copy updates in `pages/index.js` (hero line and the "RERA details, upfront" card become conditional or reworded) and `components/Footer.jsx:159`.
- **New packages and keys:** none.
- **Verify:**
  - `curl /api/property/<id>` for a listing that has a RERA number but `show_rera=false`: the JSON contains no `rera_number`.
  - Flip the toggle in admin: it appears on the detail page and card pill. (The detail page's JSON-LD has never carried a RERA field, and Phase 2 leaves it that way.)
  - Set the global mode to "hidden": it disappears everywhere, even for `show_rera=true`.
  - Admin edit forms still show the stored number.

### Phase 3: Country-aware data and formatting (Feature 4)

- **Create:**
  - `lib/propertySearch.js`: the filter builder moved out of `api/property/search.js`, plus a `country` parameter. Phase 7 reuses it.
  - `lib/money.js`: `formatPrice(value, country)`. Indian style keeps today's ₹ Lac/Cr output exactly; compact style gives `AED 1.85M`.
  - `scripts/seed/uae-sample-listings.mjs`.
  - `api/countries.js`: public list of active countries (code, name, currency, units, cities, hero), cached with `lib/cache.js`.
- **Modify:**
  - Public APIs take `country` (from the query, else the `vsk_country` cookie, else `IN`): `search`, `featured`, `latest`, `projects`, `top-cities`, `api/cities.js`, `api/builders.js`.
  - `lib/format.js` (`displayPrice`, `propertyArea` take the listing's country), `lib/constants.js`, `components/home/HeroSearch.jsx` (budget lists from `budget_steps`), `pages/browse.js` (budget and unit lists from the country), `components/property/PropertyCard.jsx`.
  - `pages/property/[id].js`: price and area use the listing's own country, whatever country the visitor has selected. The area converter shows the country's units.
  - `pages/area-converter.js`: default units per country.
  - `next-sitemap.config.js`: UAE property URLs (samples excluded).
- **New packages and keys:** none.
- **Verify:**
  - With no country set, the site is identical to before (smoke diff).
  - `/browse?country=AE` shows only UAE listings in AED.
  - India prices render character-for-character as before (spot-check 10 listings against production).
  - Searches with every filter combination still return the same India results as before (compare counts for 5 saved filter sets).
- **As built (notes):**
  - Country comes from `?country=` (or `country` in the search body), else the `vsk_country` cookie, else IN (`lib/requestCountry.js`). Nothing sets the cookie yet; that is Phase 4.
  - Sample listings: every public query also excludes `is_sample` unless Settings → "Show sample listings" is on (new admin switch); a hidden sample's page is a 404; shown samples carry a "Sample listing" badge. The serializer drops hidden samples as a safety net and sends `is_sample` only when true.
  - `api/builders.js`: builders have no country; India lists them all as before, other countries list builders with a visible listing there.
  - `top-cities` now breaks count ties by city name (the old tie order was arbitrary and changed with the new `$match`).
  - `/api/countries` lists only active countries, so it returns India alone until Phase 4 switches the UAE on.
  - **Deferred:** `next-sitemap.config.js`. The sitemap has no property URLs for any country today, and its `siteUrl` falls back to `http://localhost:3000` because `NEXT_PUBLIC_SITE_URL` isn't set (a pre-existing bug). UAE URLs wait for real UAE listings. The Navbar's ₹ budget links move to Phase 4 with the switcher.

### Phase 4: Country detection and switcher (Feature 4)

- **Step 1, check the CDN header:** a temporary admin-only route logs request headers on production to see whether `hcdn` sends a country (for example `cf-ipcountry`, `x-hcdn-country`). Remove it the same day.
- **Detection order** (mirrors the city logic in `lib/cityPreference.js`): visitor's own pick (cookie) → signed-in account's `country` → CDN country header (if one exists) → browser timezone matched against `Country.timezones` → the `country_code` from the existing Nominatim lookup in `_app.js` → default `IN`.
- **No hard redirects.** Search engines crawl from abroad, and a buyer may be researching another country on purpose. When the detected country differs from the one shown and the visitor hasn't chosen one, a small banner offers "You seem to be in the UAE. View UAE properties?"
- **City memory per country:** switching to the UAE and back restores the India city.
- **Create:** `lib/countryPreference.js`; `components/CountrySwitcher.jsx` (a segmented "India · UAE" pill in the navbar, plus a full-width row in the mobile menu); `components/CountryBanner.jsx`; optional `middleware.js` to honour `?country=ae` on any URL and set the cookie server-side, so the server-rendered home page uses the right country.
- **Modify:**
  - `pages/_app.js` (detection), `components/Navbar.jsx` (switcher; the city picker lists the active country's cities), `redux/slices/propertySlice.js` (`selectedCountry`; `INDIA_CITIES` becomes country cities).
  - `pages/register.js` and `api/auth/register.js` (country field, defaulting to the detected country), `pages/login.js` and `verify-otp` (apply the profile country on sign-in), `components/EditProfileModal.jsx`.
  - `pages/index.js` (`getServerSideProps` reads the cookie).
- **4b, UAE phone login:** only after the OTP-provider decision. It covers `send-otp.js`, `verify-otp.js`, `register.js`, `userModel.js` (`phone_country` and the compound unique index, with its own backfill) and the login and register forms (dial-code picker). Until then, UAE visitors can browse and send enquiries without an account.
- **New packages and keys:** none for 4. For 4b, the chosen OTP provider's key.
- **Verify:**
  - Playwright with `timezoneId: "Asia/Dubai"` and a clean profile gets the UAE banner; with `Asia/Kolkata`, no banner.
  - A manual pick survives reloads and sign-in.
  - A signed-in user with `country: "AE"` lands on the UAE view.
  - The switcher works with a keyboard and has 44 px touch targets.
  - Smoke screenshots at all four widths.
- **As built (notes):**
  - Cookies `vsk_country` + `vsk_country_src` (`manual` or `profile`); detection never writes them. `?country=` on any URL is saved as a manual pick by `_app.js` and read by the home page's `getServerSideProps`, so no `middleware.js` was needed.
  - CDN header: `/api/geo` returns a country only if a known header (`cf-ipcountry`, `x-hcdn-country`, …) arrives, and never echoes headers. If it returns `null` on production, `hcdn` sends none and the timezone decides.
  - Pages wait for `countryReady` in Redux before country-scoped fetches; thunks and the search send `country` explicitly instead of relying on the cookie.
  - Switching reloads the page (on `/browse` it drops city, locality, budget and page). An account country applies once per sign-in, unless the visitor picked by hand.
  - UAE cities are the emirate cities (Dubai, Abu Dhabi, Sharjah, …). Communities (Dubai Marina, Downtown Dubai, Saadiyat Island, …) are a city plus `address.locality`: the picker links to `/browse?city=Dubai&locality=Dubai%20Marina`, and browse shows a removable "Community" chip.
  - The pill sits in the bar at 768–1023 px and from 1280 px; between 1024 and 1279 px there's no room, so it moves to the top of the city panel.
  - The register phone stays Indian until 4b; UAE sign-ups see a note saying so. Profile editing gains a Country field.
  - `COUNTRY_DEFAULTS.AE.is_active` is now `true`, but the production `countries` document wins, so the UAE goes live only when that document is switched on.

### Phase 5: Admin per country and hero background video (Feature 4)

- **Admin listings:**
  - `pages/admin/properties/index.js` gets country tabs with counts (All · India · UAE), and its free-text search stops using raw regex (`api/admin/properties.js:54` passes user input straight into `$regex`; switch to `literalRegExp`, already used elsewhere).
  - `add.js` and `edit/[id].js` get a Country select at the top. It drives the city list, the region label, postal-code rules, the currency prefix on price inputs, a live formatted-price preview and the unit options. These two files are 1,477 and 1,654 lines long, so the shared part becomes `components/admin/CountryFields.jsx`.
- **Countries admin:** a new `pages/admin/countries.js` and `api/admin/countries.js` to edit a country (active flag, currency, units, cities, budget steps, hero). This is what makes a future country a data-only change.
- **Hero video:**
  - **Upload:** the browser uploads directly to Cloudinary with a signed request (`api/admin/cloudinary-signature.js`), so large videos never pass through the Hostinger Node process (the current form upload is capped at 10 MB). The upload records `public_id` and `url`, plus a poster image, either uploaded or generated from the first frame.
  - **Settings UI:** a "Homepage hero" section with one tab per country plus "Global fallback", a preview player, replace and remove buttons, a mode choice (featured-property photo / video / image) and overlay strength.
  - **Delivery** (`components/home/HeroMedia.jsx`, used by `Hero` in `pages/index.js`):
    - Cloudinary renditions: `q_auto,f_auto:video,w_1280` for desktop and `w_720` for mobile.
    - The poster is the high-priority LCP image.
    - `<video muted autoplay loop playsInline preload="metadata">`, paused when off-screen.
    - **Poster only** (no video download) when `navigator.connection.saveData` is on, the connection is 2G/3G, or "reduce motion" is on.
    - The search bar and the featured-listing card stay docked exactly as today.
- **New packages and keys:** none (Cloudinary is already configured). Check the Cloudinary plan's video size and bandwidth limits.
- **Verify:**
  - Upload a 40 MB clip: it plays on the home page for that country.
  - The other country falls back to the global hero.
  - In DevTools with "Slow 3G" or Save-Data on, only the poster loads.
  - With "reduce motion" on, the poster stays still.
  - Lighthouse mobile LCP is no worse than the Phase 0 baseline.
  - The admin list filters by country.
  - Adding an `IN` listing without a pincode is rejected; an `AE` listing without one is accepted.

### Phase 6: Mobile UI (Features 1, 2 and 3), three independent sub-phases

**6a: Pagination and shorter lists (Feature 1).**
- `api/property/search.js` also returns `total` (a `countDocuments` on the same filter, run in parallel), and the Redux slice stores it.
- `/browse` shows "Showing 13–24 of 48 properties".
- A new `components/ui/Pagination.jsx`. On phones it shows `‹ Prev · Page 2 of 4 · Next ›` with a page picker; on desktop `1 … 4 5 6 … 12`.
- The page number goes in the URL (`?page=3`), so refresh and the back button keep the place, and changing pages scrolls to the top of the results.
- On the home page on phones, the city, latest and other-cities sections show 4 cards in a horizontal snap row (or cap at 4) with a clear "See all 23 in Jaipur →" button.
- Files: `pages/browse.js`, `redux/slices/propertySlice.js`, `pages/api/property/search.js`, `pages/index.js`, `components/property/CityExplore.jsx`, new `components/ui/Pagination.jsx`.
- If the client prefers it, a "Load 12 more" button (with the same counter) can replace numbered pages on phones only.

**6b: Featured coverflow on phones (Feature 2).**
- New `components/home/FeaturedCoverflow.jsx`, loaded only below `md` with `next/dynamic` and a media query. Desktop keeps the current grid.
- Built with framer-motion (already installed), so **no new package**. Horizontal drag with a velocity-aware spring snap.
- Each card's position comes from its distance to the active card: `rotateY` (capped at ±32°), `translateX`, `translateZ` depth, scale and opacity, inside a `perspective` container.
- Only `transform` and `opacity` change, so the GPU composites everything and nothing re-lays out. Images more than two cards away load lazily.
- Restrained, to match the editorial look: no autoplay, no spin, one short "peek" motion the first time it scrolls into view. A counter (`03 / 08`) and dots, arrow-key support, `aria-roledescription="carousel"`.
- With "reduce motion" on, it becomes a flat CSS scroll-snap row.
- Files: the new component and `pages/index.js` (featured section).

**6c: The four "Why VSK" cards on phone and tablet (Feature 3).**
- Today below 1024 px the four cards have no motion and stack as four tall 4:5 cards (about 1,800 px of scrolling on a phone).
- **Phones, a stacked deck:** each card is `position: sticky` with a small top offset. As the next card slides up over it, the earlier one scales to about 0.92 and dims slightly, driven by scroll. The cards become shorter (about 4:3), and each icon draws in when its card arrives.
- **Tablets (640–1023 px):** a 2×2 grid with a staggered reveal that tilts in from ±3° to 0.
- **Desktop:** the current fan animation is unchanged.
- The card text becomes country-aware. For example, "Bigha to sq.ft" fits India only; the UAE version could be "sq.ft to sq.m".
- Files: `pages/index.js` (`WhySection` moves to `components/home/WhySection.jsx`).

**New packages and keys:** none.

**Verify (all three):**
- Smoke screenshots at 360, 390 and 768 px.
- Chrome performance trace with 4× CPU slowdown on a mid-range Android profile: swiping the coverflow and scrolling the deck show no long tasks and no layout or paint storms, at about 60 fps.
- "Reduce motion" on gives static fallbacks.
- No horizontal overflow (the smoke script checks this).
- `/browse?page=3` reloads on page 3, and the counter matches the API `total`.
- The desktop layout is unchanged against the baseline.

### Phase 7: AI property concierge (Feature 6)

**Architecture (lowest latency on the current stack).**

```
Browser (/concierge page + floating "Ask" button)
  │  text ───────────────────────────────┐
  │  voice: MediaRecorder → /api/concierge/transcribe → STT provider (auto language) → text
  ▼
POST /api/concierge/chat   (Pages API route, streams Server-Sent Events)
  │  country taken from the cookie on the server, never from the model
  ▼
Claude API: @anthropic-ai/sdk, Tool Runner (client.beta.messages.toolRunner, stream: true)
  model claude-sonnet-5-5 (decision 8) · effort "low" (chat) · thinking adaptive
  tools (strict, Zod schemas via betaZodTool; zod is already a dependency):
    search_properties     → lib/propertySearch.js (country forced, available only, samples per setting, RERA per Phase 2)
    get_property_details  → one listing, country-checked
    list_cities           → the active country's cities with live counts
    convert_area          → lib/areaUnits.js (exact arithmetic, no model maths)
  ▼
SSE events to the browser: "text" (streamed tokens), "listings" (cards built from tool results), "done"
```

- **Listing cards come from tool results, not from the model's text.** The UI never shows a price, link or photo the model wrote itself, so it can't show an invented listing.
- **Language:** the system prompt tells the model to reply in the visitor's language and script (Hindi, Hinglish, Arabic, Tamil and so on). Tool inputs use canonical English values through schema enums. The country's city list is in the prompt, so a city written in another script maps to the right listing city. Message bubbles use `dir="auto"` for Arabic.
- **General questions** (buying process, ROI, financing, neighbourhoods) come from the model's own knowledge, guided by a system prompt specific to each country. The prompt requires a "general information, not legal or financial advice" note and tells the model not to state rates that change, such as stamp duty or the DLD fee, without saying they need confirming.
- **Conversation state** is kept on the server in `ConciergeSession` (24-hour TTL), with history appended and never edited. The model's thinking blocks must be sent back unchanged on later turns, and keeping history server-side also stops visitors from tampering with it.
- **Prompt caching:** fixed tool order, then the stable system prompt with `cache_control`, then the country block. Check that `usage.cache_read_input_tokens` is above zero from the second message on.
- **Safety and cost controls:**
  - The `lib/rateLimit.js` limit per IP and per session (for example 20 messages per 10 minutes).
  - At most 4 tool rounds per message.
  - Server-side refusal fallback enabled (`fallbacks: "default"` with beta `server-side-fallback-2026-07-01`).
  - Every turn's token usage is logged, so the monthly cost can be read from the logs.
- **Streaming through Hostinger's CDN** has to be confirmed. The response sends `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform` and `X-Accel-Buffering: no`. If `hcdn` holds the stream until it ends, the fallback is a non-streaming response with a typing indicator.
- **Why the Messages API and not Managed Agents:** Anthropic's Managed Agents (beta) would host the agent loop and a sandbox container for each session. They bill session runtime on top of tokens and keep session history until it is deleted. For a public chat whose tools are our own database queries, that adds container start-up time to the first reply and keeps buyers' chats on Anthropic's side by default. A tool loop inside our own API route is simpler and faster here.
- **Model and cost:** `claude-sonnet-5-5` (decision 8, chosen for lower latency and cost) costs $2 per million input tokens and $10 per million output tokens, about half of `claude-opus-5-5` ($4/$20). A typical message with one or two searches is an estimated $0.015–0.03, so 1,000 messages a month comes to roughly $15–30. Measure this in 7a; re-check prices before launch.

**Voice.** The Claude API reference I checked does not cover audio input, so this plan turns speech into text first. Check the live Claude docs again before 7b; if native audio input exists by then, the speech-to-text step can go.
- *Browser speech recognition (Web Speech API):* free and gives live partial text, but it isn't available in Firefox, is unreliable on iOS, and needs the language chosen in advance, which conflicts with "any language".
- *Recommended:* record with `MediaRecorder` (webm/opus, or mp4 on iOS), send it to a speech-to-text service with automatic language detection, then feed the text into the same chat. This adds about 0.5–1.5 s per voice message. Before choosing a provider, test 10 sample clips (Hindi, Hinglish, Tamil, Arabic, English with Indian and Gulf accents).
- Spoken replies are optional. The browser's `speechSynthesis` costs nothing.

**Sub-phases:**
- **7a, text concierge.** Create `pages/concierge.js`, `components/concierge/{ChatPanel,MessageBubble,ListingResult,ConciergeLauncher}.jsx`, `pages/api/concierge/chat.js`, `lib/concierge/{tools,prompt,session}.js` and `models/conciergeSessionModel.js`. Modify `components/Navbar.jsx` (Concierge link) and `components/Layout.jsx` (launcher button on mobile). Package: `@anthropic-ai/sdk`. Key: `ANTHROPIC_API_KEY` in Hostinger's environment variables. Never commit it.
- **7b, voice.** Create `components/concierge/VoiceButton.jsx` and `pages/api/concierge/transcribe.js`. Modify `next.config.js` (`microphone=(self)`). Package and key: the chosen speech-to-text provider.
- **7c, quality.** A set of 30 test prompts: 10 search, 10 general questions, 10 in other languages, across IN and AE. The pass rule: listings shown actually match the filters, replies are in the visitor's language, no invented listings, and the right currency.

**Verify:**
- The test set passes.
- Asking "3 BHK in Jaipur under 80 lakh" in Hindi returns real Jaipur listings as cards, with the reply in Hindi.
- On the UAE view, "2 bed in Dubai Marina under 2M" returns AED listings only. Asking for Indian listings from the UAE view does not leak them unless the visitor switches country.
- The time to the first word is recorded on 4G throttling.
- The rate limit returns a friendly message.
- No `rera_number` appears in tool output when it is hidden.

---

## 3. Decisions needed from you or the client

| # | Decision | Default if nobody objects |
|---|---|---|
| 1 | Which screen did the client mean by "infinite scroll": `/browse`, or the home page on a phone? | Do both (6a). |
| 2 | Numbered pages or "Load more" on phones? | Numbered pages with a counter. |
| 3 | Country code for the UAE: `AE` (the ISO standard) or `UAE`? | `AE` internally, shown as "UAE". |
| 4 | OTP for UAE numbers: which international SMS or WhatsApp provider? It costs money per message. | UAE visitors browse and enquire without an account until this is decided (4b on hold). |
| 5 | RERA in the UAE: Dubai's regulator generally expects ads to show a permit number. Should UAE listings follow the same "hidden unless enabled" default? | Same default, flagged to the client to confirm with their UAE advisor. |
| 6 | Sample UAE listings on the live site: hidden (admin preview only) or shown with a "Sample" badge? | Hidden. |
| 7 | Four-card section on phones: stacked deck, or a horizontal snap carousel? | Stacked deck. |
| 8 | AI model: `claude-opus-5-5` (the plan's default), or a cheaper Sonnet 5.5 or Haiku 5.5? | **Decided:** `claude-sonnet-5-5`, for latency and monthly cost. |
| 9 | Which speech-to-text provider (after testing sample clips)? | Decide after the 7b clip test. |
| 10 | Should a country show in the URL (`/ae/...`) for SEO later, or stay a cookie plus `?country=`? | Cookie plus `?country=` now; URL prefix later if UAE search traffic matters. |

---

## 4. New packages and secrets

| Phase | Package | Secret (Hostinger environment variables only, never committed) |
|---|---|---|
| 0–6 | none | none |
| 4b | OTP provider SDK, or plain `fetch` | `OTP_PROVIDER_API_KEY` |
| 7a | `@anthropic-ai/sdk` | `ANTHROPIC_API_KEY` |
| 7b | speech-to-text provider SDK, or plain `fetch` | `STT_API_KEY` |

---

## 5. Rough size

| Phase | Size | Risk |
|---|---|---|
| P0 safety net | S | low |
| P1 schema + backfill | S–M | medium (production data; protected by backup, dry run and the expand/contract steps) |
| P2 RERA controls | M | low |
| P3 country-aware data | L | medium (touches search and price formatting everywhere) |
| P4 detection + switcher | M (4b: M) | medium (4b touches login) |
| P5 admin + hero video | L | low–medium |
| P6 mobile UI | M (three S/M parts) | low |
| P7 concierge | L | medium (cost, CDN streaming, quality) |
