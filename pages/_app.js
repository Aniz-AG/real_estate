import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from '@/redux/store';
import { Toaster } from 'react-hot-toast';
import { getMyProfile } from '@/redux/slices/userSlice';
import { setSelectedCity, INDIA_CITIES } from '@/redux/slices/propertySlice';
import { canonicalCity, readStoredCity, rememberCity } from '@/lib/cityPreference';
import RouteProgressBar from '@/components/RouteProgressBar';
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
    const isAuthGatedRoute = AUTH_GATED_ROUTE_PREFIXES.some(
        (prefix) => router.pathname === prefix || router.pathname.startsWith(`${prefix}/`),
    );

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

    useEffect(() => {
        if (isCheckingAuth) return;
        if (typeof window === 'undefined') return;

        // Personalise for one city. Priority: a city the visitor picked by hand,
        // then the signed-in account's city, then a saved detected city, then
        // fresh detection from the browser's location.
        const { city: storedCity, source } = readStoredCity();
        const profileCity = canonicalCity(user?.city);

        if (profileCity && source !== 'manual') {
            rememberCity(dispatch, profileCity, 'profile');
            return;
        }
        if (storedCity) {
            dispatch(setSelectedCity(storedCity));
            return;
        }

        // Nothing known yet: try to detect a city from the visitor's location.
        // If that fails the city stays unset and the UI shows every city.
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    try {
                        const { latitude, longitude } = position.coords;
                        const res = await fetch(
                            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
                        );
                        const data = await res.json();
                        const detected =
                            data?.address?.city ||
                            data?.address?.town ||
                            data?.address?.village ||
                            data?.address?.county ||
                            data?.address?.state_district;

                        if (!detected) return;

                        const match = INDIA_CITIES.find(
                            (c) => c.name.toLowerCase() === detected.toLowerCase(),
                        );
                        // Don't overwrite a city picked while detection was running.
                        if (match && !readStoredCity().city) {
                            rememberCity(dispatch, match.name, 'geo');
                        }
                    } catch (error) {
                        // Detection is best-effort; the user can pick a city manually.
                    }
                },
                () => {
                    // Permission denied or unavailable — user can pick a city manually.
                },
                { timeout: 8000 },
            );
        }
        // Keyed on the account's identity and city only, so unrelated profile
        // updates (likes, photo) don't re-run detection.
    }, [dispatch, isCheckingAuth, user?._id, user?.city]);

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

    return children;
}

function AppContent({ Component, pageProps }) {
    return (
        <AuthWrapper>
            <RouteProgressBar />
            <Component {...pageProps} />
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
