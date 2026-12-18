import React, { useState, useEffect } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowUpRight, Clock, Loader2, Mail, MapPin, Phone, Send } from "lucide-react";
import toast from "react-hot-toast";
import { fetchSiteSettings, OFFICE_DEFAULTS, officeAddress } from "@/lib/siteSettings";

const EASE = [0.22, 1, 0.36, 1];

const DEFAULT_SETTINGS = {
  ...OFFICE_DEFAULTS,
  support_email: "",
  office_hours: "",
};

const fieldClass = "h-12 rounded-xl border-line bg-white text-[15px] focus-visible:ring-ink";

export default function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    fetchSiteSettings().then((data) => {
      if (!data) return;
      const nonEmpty = Object.fromEntries(
        Object.entries(data).filter(([, v]) => v),
      );
      setSettings((prev) => ({ ...prev, ...nonEmpty }));
    });
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await axios.post("/api/contact", formData);
      toast.success("Message sent successfully! We will contact you soon.");
      setFormData({ name: "", email: "", phone: "", message: "" });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send message");
    } finally {
      setLoading(false);
    }
  };

  const address = officeAddress(settings);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

  return (
    <Layout>
      <SeoHead
        title="Contact"
        description={`Call, email or visit VSK Estates at ${address}.`}
      />

      <section className="border-b border-line bg-paper">
        <div className="container pb-10 pt-10 sm:pb-14 sm:pt-16">
          <p className="eyebrow">Contact</p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mt-4 max-w-4xl font-display text-[clamp(2.5rem,6vw,4.75rem)] font-light leading-[0.95] tracking-display text-ink"
          >
            Tell us what you are looking for. <span className="text-terracotta-600">We will take it from there.</span>
          </motion.h1>
          <p className="mt-6 max-w-xl text-ink-muted">
            Send a message and our team will get back to you within 24 hours, or call the desk directly.
          </p>
        </div>
      </section>

      <section className="bg-paper py-10 sm:py-16">
        <div className="container grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
          {/* Form */}
          <div className="rounded-panel border border-line bg-white p-6 sm:p-10">
            <h2 className="font-display text-3xl font-light tracking-display text-ink">Send a message</h2>
            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Full name</Label>
                  <Input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={formData.name}
                    onChange={handleChange}
                    className={fieldClass}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone number</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="10-digit mobile"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                      })
                    }
                    className={`${fieldClass} tabular-nums`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={fieldClass}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">Message</Label>
                <textarea
                  id="message"
                  name="message"
                  placeholder="City, budget, the kind of home or plot you want, and when you would like to visit."
                  value={formData.message}
                  onChange={handleChange}
                  rows="5"
                  className="w-full rounded-xl border border-line bg-white px-3 py-3 text-[15px] placeholder:text-ink-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-terracotta-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-terracotta-700 disabled:opacity-60 sm:w-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Send message
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Office */}
          <aside className="flex flex-col gap-4">
            <div className="rounded-panel bg-ink p-6 text-white sm:p-10">
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">The office</p>
              <address className="mt-4 font-display text-2xl font-light not-italic leading-snug tracking-display">
                {settings.address_line}
                <span className="mt-1 block text-white/70">
                  {[settings.city, settings.state, settings.pincode].filter(Boolean).join(", ")}
                </span>
              </address>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink transition-colors hover:bg-terracotta-50"
              >
                <MapPin className="h-4 w-4" aria-hidden />
                Get directions
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </a>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {settings.phone && (
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                  className="group rounded-tile bg-sand p-6 transition-colors hover:bg-terracotta-50"
                >
                  <Phone className="h-5 w-5 text-terracotta-700" aria-hidden />
                  <p className="mt-6 text-[11px] uppercase tracking-[0.16em] text-ink-muted">Call</p>
                  <p className="mt-1 text-lg font-semibold text-ink tabular-nums">{settings.phone}</p>
                </a>
              )}
              {settings.email && (
                <a
                  href={`mailto:${settings.email}`}
                  className="group rounded-tile bg-sky p-6 transition-colors hover:bg-mist"
                >
                  <Mail className="h-5 w-5 text-ink" aria-hidden />
                  <p className="mt-6 text-[11px] uppercase tracking-[0.16em] text-ink-muted">Email</p>
                  <p className="mt-1 break-all text-lg font-semibold text-ink">{settings.email}</p>
                  {settings.support_email && (
                    <p className="mt-1 break-all text-sm text-ink-muted">{settings.support_email}</p>
                  )}
                </a>
              )}
            </div>

            {settings.office_hours && (
              <div className="rounded-tile border border-line bg-white p-6">
                <div className="flex items-center gap-2 text-ink">
                  <Clock className="h-5 w-5 text-terracotta-600" aria-hidden />
                  <h3 className="font-semibold">Office hours</h3>
                </div>
                <div className="mt-3 space-y-1 text-sm text-ink-muted">
                  {settings.office_hours.split("\n").map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </section>
    </Layout>
  );
}
