import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Mail,
  Phone,
  MapPin,
  Facebook,
  Twitter,
  Instagram,
  Linkedin,
  Youtube,
} from "lucide-react";
import { fetchSiteSettings } from "@/lib/siteSettings";

// Real office details, used until /api/settings responds (or if it fails).
const DEFAULT_SETTINGS = {
  address_line:
    "E-SF14, Second Floor, R-Tech Capital Highstreet Mall, Main Mahal Road, Jagatpura",
  city: "Jaipur",
  state: "Rajasthan",
  pincode: "302017",
  phone: "7266006663",
  email: "connect@vskholdings.in",
  social: {},
};

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { label: "All properties", href: "/browse" },
      { label: "New projects", href: "/new-projects" },
      { label: "Ready to move", href: "/browse?possessionStatus=ready_to_move" },
      { label: "Commercial", href: "/browse?category=commercial" },
    ],
  },
  {
    title: "Tools & reading",
    links: [
      { label: "Area converter", href: "/area-converter" },
      { label: "Real estate insights", href: "/insights" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About us", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Login", href: "/login" },
    ],
  },
];

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    fetchSiteSettings().then((data) => {
      if (!data) return;
      const nonEmpty = Object.fromEntries(Object.entries(data).filter(([, v]) => v));
      setSettings((prev) => ({ ...prev, ...nonEmpty }));
    });
  }, []);

  const address = [settings.address_line, settings.city, settings.state, settings.pincode]
    .filter(Boolean)
    .join(", ");
  const phone = settings.phone;
  const email = settings.email;
  const social = settings.social || {};

  const socialLinks = [
    { key: "facebook", label: "Facebook", href: social.facebook, Icon: Facebook },
    { key: "twitter", label: "X / Twitter", href: social.twitter, Icon: Twitter },
    { key: "instagram", label: "Instagram", href: social.instagram, Icon: Instagram },
    { key: "linkedin", label: "LinkedIn", href: social.linkedin, Icon: Linkedin },
    { key: "youtube", label: "YouTube", href: social.youtube, Icon: Youtube },
  ].filter((s) => s.href);

  return (
    <footer className="mt-auto bg-ink text-white">
      <div className="container pb-10 pt-16 sm:pt-20">
        {/* Statement row */}
        <div className="grid gap-10 border-b border-white/10 pb-14 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">VSK Estates · A real estate hub</p>
            <h2 className="mt-5 max-w-xl font-display text-4xl font-light leading-[1.05] tracking-display sm:text-5xl">
              Find the address that fits the way you live.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link
              href="/browse"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink transition-colors hover:bg-sand"
            >
              Browse properties
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            {phone && (
              <a
                href={`tel:${phone.replace(/\s+/g, "")}`}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition-colors hover:border-white"
              >
                <Phone className="h-4 w-4" />
                Call {phone}
              </a>
            )}
          </div>
        </div>

        {/* Link grid */}
        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="space-y-5">
            <span className="inline-flex rounded-xl bg-white px-3 py-2">
              <img src="/logo.png" alt="VSK Estates" width={120} height={50} className="h-10 w-auto object-contain" />
            </span>
            <ul className="space-y-3 text-sm text-white/70">
              {address && (
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-400" />
                  <span className="max-w-xs leading-relaxed">{address}</span>
                </li>
              )}
              {email && (
                <li className="flex items-center gap-3">
                  <Mail className="h-4 w-4 shrink-0 text-terracotta-400" />
                  <a href={`mailto:${email}`} className="transition-colors hover:text-white">
                    {email}
                  </a>
                </li>
              )}
            </ul>
            {socialLinks.length > 0 && (
              <div className="flex gap-2">
                {socialLinks.map(({ key, label, href, Icon }) => (
                  <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-white hover:text-white"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-[11px] uppercase tracking-[0.2em] text-white/45">{col.title}</p>
              <ul className="mt-5 space-y-3 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-white/75 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {currentYear} VSK Estates — A Real Estate Hub. All rights reserved.</p>
          <p>Where a project is RERA-registered, its number is shown on the listing.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
