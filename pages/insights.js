import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { optimizeImage } from "@/lib/images";
import Layout from "@/components/Layout";
import SeoHead from "@/components/SeoHead";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { InsightGridSkeleton } from "@/components/skeletons/InsightCardSkeleton";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1];

const formatDate = (dateString) => {
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
};

// Helper to clean up standard RSS descriptions
const cleanDescription = (html) => {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent || "";
};

// Feed titles arrive double-escaped ("India&amp;#039;s"): decode until stable.
const decodeTitle = (text) => {
  let out = text || "";
  for (let i = 0; i < 3 && /&[#a-z0-9]+;/i.test(out); i += 1) out = cleanDescription(out);
  return out;
};

// One card for both admin insights and feed stories. The whole card is the
// link when there is one (stretched title link).
function ArticleCard({ title, href, image, date, summary, source, index }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, ease: EASE, delay: Math.min(index, 5) * 0.06 }}
      className="group relative flex h-full flex-col overflow-hidden rounded-tile border border-line bg-white transition-colors hover:border-ink/30 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ink"
    >
      {image && (
        <div className="aspect-[16/10] overflow-hidden bg-mist">
          <img
            src={image}
            loading="lazy"
            decoding="async"
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
          {source && <span className="text-terracotta-700">{source}</span>}
          {source && date && <span aria-hidden>·</span>}
          {date && <time className="tabular-nums">{date}</time>}
        </p>
        <h3 className="mt-3 line-clamp-3 font-display text-xl font-light leading-snug text-ink">
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0 focus-visible:outline-none">
              {title}
            </a>
          ) : (
            title
          )}
        </h3>
        {summary && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-muted">{summary}</p>}
        {href && (
          <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-ink transition-colors group-hover:text-terracotta-700">
            Read the article
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
    </motion.article>
  );
}

function SectionHead({ eyebrow, title, className }) {
  return (
    <div className={cn("mb-8", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 font-display text-[clamp(1.75rem,3.5vw,2.75rem)] font-light leading-[1.05] tracking-display text-ink">
        {title}
      </h2>
    </div>
  );
}

export default function Insights() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [adminInsights, setAdminInsights] = useState([]);

  useEffect(() => {
    fetch("/api/insights")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setAdminInsights(data.insights || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchNews = async () => {
      try {
        // Using Economic Times India Real Estate RSS feed via RSS2JSON public API
        const rssUrl = encodeURIComponent(
          "https://realty.economictimes.indiatimes.com/rss/topstories"
        );
        const response = await fetch(
          `https://api.rss2json.com/v1/api.json?rss_url=${rssUrl}`
        );

        if (!response.ok) throw new Error("Failed to fetch news");

        const data = await response.json();
        if (data.status === "ok") {
          setArticles(data.items);
        } else {
          throw new Error("Invalid data format received");
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchNews();
  }, []);

  const topStories = articles.slice(0, 3);
  const otherStories = articles.slice(3, 10); // Limit list to next 7 items for performance

  return (
    <Layout>
      <SeoHead
        title="Real Estate Insights"
        description="Latest news, trends, and market insights for the Indian real estate sector."
      />

      <section className="border-b border-line bg-paper">
        <div className="container pb-10 pt-10 sm:pb-14 sm:pt-16">
          <p className="eyebrow">Insights</p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mt-4 max-w-4xl font-display text-[clamp(2.5rem,6vw,4.75rem)] font-light leading-[0.95] tracking-display text-ink"
          >
            Market news, <span className="text-terracotta-600">read in a minute.</span>
          </motion.h1>
          <p className="mt-6 max-w-xl text-ink-muted">
            Trends, policy changes and the market pulse across Indian real estate, with notes from our own desk.
          </p>
        </div>
      </section>

      <div className="bg-paper">
        <div className="container space-y-16 py-12 sm:py-16">
          {adminInsights.length > 0 && (
            <section>
              <SectionHead eyebrow="From our desk" title="Featured insights" />
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {adminInsights.map((insight, i) => (
                  <ArticleCard
                    key={insight._id}
                    index={i}
                    title={insight.title}
                    href={insight.link}
                    image={insight.thumbnail?.url ? optimizeImage(insight.thumbnail.url, 600) : null}
                    date={formatDate(insight.createdAt)}
                    summary={insight.description}
                    source="VSK Estates"
                  />
                ))}
              </div>
            </section>
          )}

          {loading && (
            <section>
              <p className="mb-4 flex items-center gap-2 text-sm text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin text-terracotta-600" aria-hidden />
                Fetching the latest market news…
              </p>
              <InsightGridSkeleton count={3} />
            </section>
          )}

          {error && (
            <div className="mx-auto max-w-2xl rounded-panel border border-line bg-white p-8 text-center">
              <p className="font-display text-2xl font-light text-ink">The news feed is not responding right now.</p>
              <p className="mt-2 text-sm text-ink-muted">Please try again in a little while. ({error})</p>
            </div>
          )}

          {!loading && !error && articles.length > 0 && (
            <>
              <section>
                <SectionHead eyebrow="Economic Times Realty" title="Top stories" />
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {topStories.map((article, index) => (
                    <ArticleCard
                      key={article.link || index}
                      index={index}
                      title={decodeTitle(article.title)}
                      href={article.link}
                      image={article.thumbnail || null}
                      date={formatDate(article.pubDate)}
                      summary={decodeTitle(cleanDescription(article.description))}
                    />
                  ))}
                </div>
              </section>

              {otherStories.length > 0 && (
                <section>
                  <SectionHead eyebrow="Also today" title="More market updates" />
                  <ol className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white">
                    {otherStories.map((article, index) => (
                      <li key={article.link || index}>
                        <a
                          href={article.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center gap-4 p-4 transition-colors hover:bg-paper sm:gap-6 sm:p-5"
                        >
                          <span className="hidden w-8 shrink-0 font-display text-sm text-ink-muted tabular-nums sm:block">
                            {String(index + 4).padStart(2, "0")}
                          </span>
                          {article.thumbnail && (
                            <span className="hidden aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-mist sm:block">
                              <img
                                src={article.thumbnail}
                                loading="lazy"
                                decoding="async"
                                alt=""
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                              />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <time className="block text-xs text-ink-muted tabular-nums">{formatDate(article.pubDate)}</time>
                            <span className="mt-1 line-clamp-2 block font-medium text-ink transition-colors group-hover:text-terracotta-700">
                              {decodeTitle(article.title)}
                            </span>
                          </span>
                          <ArrowUpRight className="h-5 w-5 shrink-0 text-ink-muted transition-colors group-hover:text-ink" aria-hidden />
                        </a>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
