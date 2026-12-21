import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from '@/redux/store';
import { Toaster } from 'react-hot-toast';
import { getMyProfile } from '@/redux/slices/userSlice';
import { setCities, setSelectedCountry, setActiveCountries } from '@/redux/slices/propertySlice';
import { readStoredCities } from '@/lib/cityPreference';
import { DEFAULT_COUNTRY, normalizeCountryCode } from '@/lib/countries';
import { splitCountryPath } from '@/lib/countryRoutes';
import {
    bannerDismissed,
    countryFromTimezone,
    dismissBanner,
    readCountryPreference,
    saveCountryPreference,
    switchCountry,
} from '@/lib/countryPreference';
import RouteProgressBar from '@/components/RouteProgressBar';
import CountryBanner from '@/components/CountryBanner';
import axios from 'axios';
import { MotionConfig } from 'framer-motion';
import { Archivo, Manrope } from 'next/font/google';
import '@/styles/globals.css';

// Two families only: Archivo (display, variable width + weight) and Manrope (UI/body).
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700'], display: 'swap' });

// Configure axios to send cookies with requests
axios.defaults.withCredentials = true;

// Auth wrapper component that checks for existing session
// Routes that gate their content on the resolved auth state (redirecting to
// /login or bouncing non-admins away) — these must wait for the auth check
// before mounting, otherwise they'd redirect based on the default
// logged-out Redux state and bounce a genuinely logged-in user.
const AUTH_GATED_ROUTE_PREFIXES = ['/admin', '/profile'];

function AuthWrapper({ children }) {
    const dispatch = useDispatch();
    const router = useRouter();
    const [isCheckingAuth, setIsCheckingAuth] = useState(true);
    const { user } = useSelector((state) => state.user);
    const { selectedCountry, countryReady, activeCountries } = useSelector((state) => state.property);
    // A country detection suggests (banner), or null.
    const [suggestedCountry, setSuggestedCountry] = useState(null);
    const citiesLoaded = useRef(false);
    const isAuthGatedRoute = AUTH_GATED_ROUTE_PREFIXES.some(
        (prefix) => router.pathname === prefix || router.pathname.startsWith(`${prefix}/`),
    );

    // The country being browsed, before anything country-scoped loads: the
    // URL's /in or /ae (Phase 4c), else a ?country= link; else the saved
    // cookie, else India. A URL in another country than the saved one is a
    // pick (the visitor followed a link there); the same country keeps its
    // source, so a first visit's "default" stays open to the account's
    // country and the device's. Re-read on every navigation.
    useEffect(() => {
        // The city picked in each country, saved in this browser, loaded once.
        // Pages read the one for their own country (lib/useCity.js), so there
        // is nothing to swap when the country changes.
        if (!citiesLoaded.current) {
            citiesLoaded.current = true;
            dispatch(setCities(readStoredCities()));
        }
        const fromUrl =
            splitCountryPath(window.location.pathname).country ||
            normalizeCountryCode(new URLSearchParams(window.location.search).get('country'));
        if (fromUrl && fromUrl !== readCountryPreference().country) saveCountryPreference(fromUrl, 'manual');
        const code = fromUrl || readCountryPreference().country || DEFAULT_COUNTRY;
        dispatch(setSelectedCountry(code));
    }, [dispatch, router.asPath]);

    // Which countries the site serves (the switcher shows when there are two).
    useEffect(() => {
        let cancelled = false;
        fetch('/api/countries')
            .then((res) => res.json())
            .then((data) => {
                if (cancelled || !Array.isArray(data?.countries)) return;
                dispatch(
                    setActiveCountries(
                        data.countries.map(({ code, name, short_name, timezones }) => ({ code, name, short_name, timezones })),
                    ),
                );
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [dispatch]);

    // A signed-in account's country applies unless the visitor picked one by
    // hand. It loads the page again in that country (/in/browse becomes
    // /ae/browse), so every section is fetched for it. A listing stays put:
    // it belongs to its own country.
    useEffect(() => {
        if (isCheckingAuth || !countryReady || activeCountries.length === 0) return;
        const account = normalizeCountryCode(user?.country);
        if (!account || !activeCountries.some((c) => c.code === account)) return;
        if (readCountryPreference().source === 'manual') return;
        if (account === selectedCountry) {
            saveCountryPreference(account, 'profile');
            return;
        }
        const { country: urlCountry, path } = splitCountryPath(window.location.pathname);
        if (urlCountry && path.startsWith('/property/')) return;
        if (urlCountry) switchCountry(account, 'profile');
        else if (saveCountryPreference(account, 'profile')) window.location.reload();
    }, [isCheckingAuth, countryReady, activeCountries, user?._id, user?.country, selectedCountry]);

    // Signed out, no country picked yet: follow the device. A first visit
    // lands on India's pages (source "default"); if the device is in another
    // active country, that country's version of the page opens instead. The
    // CDN's country header first, if the host sends one, then the browser's
    // timezone (no permission prompt). On a listing, or when the country came
    // from an account, it is only offered in a banner. A pick by hand (the
    // International page, a link to the other country) is never overridden.
    useEffect(() => {
        if (isCheckingAuth || !countryReady || activeCountries.length < 2) return;
        const pref = readCountryPreference();
        if (user?._id || pref.source === 'manual') return;
        let cancelled = false;
        (async () => {
            let detected = null;
            try {
                const res = await fetch('/api/geo');
                const data = await res.json();
                detected = normalizeCountryCode(data?.country);
            } catch {
                // No header: fall through to the timezone.
            }
            if (!detected) detected = countryFromTimezone(activeCountries);
            if (cancelled || !detected || detected === selectedCountry) return;
            if (!activeCountries.some((c) => c.code === detected)) return;
            const { country: urlCountry, path } = splitCountryPath(window.location.pathname);
            if (pref.source === 'default' && urlCountry && !path.startsWith('/property/')) {
                switchCountry(detected, 'default');
                return;
            }
            if (!bannerDismissed()) setSuggestedCountry(detected);
        })();
        return () => {
            cancelled = true;
        };
    }, [isCheckingAuth, countryReady, activeCountries, user?._id, selectedCountry]);

    useEffect(() => {
        // Check if user is already logged in via cookies
        const checkAuth = async () => {
            try {
                await dispatch(getMyProfile()).unwrap();
            } catch (error) {
                // User is not logged in, that's fine
                // not logged in — expected
            } finally {
                setIsCheckingAuth(false);
            }
        };

        checkAuth();
    }, [dispatch]);

    const current = activeCountries.find((c) => c.code === selectedCountry);
    const suggested = activeCountries.find((c) => c.code === suggestedCountry);
    const banner =
        suggested && current && suggestedCountry !== selectedCountry ? (
            <CountryBanner
                current={current}
                suggested={suggested}
                onSwitch={() => switchCountry(suggested.code)}
                onStay={() => {
                    saveCountryPreference(current.code, 'manual');
                    setSuggestedCountry(null);
                }}
                onDismiss={() => {
                    dismissBanner();
                    setSuggestedCountry(null);
                }}
            />
        ) : null;

    // Only block rendering on routes that make access-control decisions from
    // auth state (admin/profile) — everywhere else, render immediately so the
    // page's own title/meta/JSON-LD are present in the server-rendered HTML
    // for search engines and link-preview crawlers instead of being hidden
    // behind this spinner until client-side auth resolves.
    if (isCheckingAuth && isAuthGatedRoute) {
        return (
            <div className="fixed inset-0 flex items-center justify-center bg-white z-50">
                <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                        <div className="h-16 w-16 rounded-full border-t-4 border-b-4 border-primary animate-spin"></div>
                        <div className="absolute top-0 left-0 h-16 w-16 rounded-full border-t-4 border-b-4 border-blue-300 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1s' }}></div>
                    </div>
                    <p className="text-gray-600 animate-pulse">Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <>
            {children}
            {banner}
        </>
    );
}

function AppContent({ Component, pageProps }) {
    // A country page starts fresh when the country changes (/in → /ae), so no
    // state from the other country carries over.
    const router = useRouter();
    const pageKey = typeof router.query.cc === 'string' ? router.query.cc : undefined;
    return (
        <AuthWrapper>
            <RouteProgressBar />
            <Component key={pageKey} {...pageProps} />
            <Toaster
                position="top-center"
                containerStyle={{
                    zIndex: 99999,
                }}
                toastOptions={{
                    style: {
                        zIndex: 99999,
                    },
                }}
            />
        </AuthWrapper>
    );
}

export default function App({ Component, pageProps }) {
    return (
        <Provider store={store}>
            {/* Expose next/font families as CSS variables on <html> so Tailwind and portals can use them */}
            <style jsx global>{`
                html {
                    --font-display: ${archivo.style.fontFamily};
                    --font-sans: ${manrope.style.fontFamily};
                }
            `}</style>
            {/* reducedMotion="user": honour the OS "reduce motion" setting everywhere */}
            <MotionConfig reducedMotion="user">
                <AppContent Component={Component} pageProps={pageProps} />
            </MotionConfig>
        </Provider>
    );
}
