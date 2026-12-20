import React from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import SeoHead from '@/components/SeoHead';
import { useCountryHref } from '@/lib/useCountryRoute';
import { ArrowRight } from 'lucide-react';

export default function Custom404() {
    const to = useCountryHref();
    return (
        <Layout>
            <SeoHead title="Page not found" description="The page you are looking for does not exist or has moved." />
            <section className="bg-paper">
                <div className="container flex min-h-[70vh] flex-col justify-center py-20">
                    <p className="eyebrow">Error 404</p>
                    <h1 className="mt-4 max-w-3xl font-display text-[clamp(2.75rem,7vw,5.5rem)] font-light leading-[0.95] tracking-display text-ink">
                        This address <span className="text-terracotta-600">doesn&apos;t exist.</span>
                    </h1>
                    <p className="mt-6 max-w-md text-ink-muted">
                        The page you are looking for has moved or was never here. The listings are still where you left them.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <Link
                            href={to("/browse")}
                            className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-terracotta-600"
                        >
                            Browse properties
                            <ArrowRight className="h-4 w-4" aria-hidden />
                        </Link>
                        <Link
                            href={to("/")}
                            className="inline-flex h-12 items-center rounded-full border border-ink/20 bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-ink"
                        >
                            Go home
                        </Link>
                    </div>
                </div>
            </section>
        </Layout>
    );
}
