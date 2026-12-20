import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import SeoHead from '@/components/SeoHead';
import AuthShell, { authButtonClass, authInputClass } from '@/components/auth/AuthShell';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { registerUser } from '@/redux/slices/userSlice';
import { citiesFor } from '@/lib/countryCities';
import { normalizeCountryCode, resolveCountry } from '@/lib/countries';
import { countryFromTimezone, readCountryPreference } from '@/lib/countryPreference';
import { User, Phone, MapPin, Loader2, Globe2 } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { z } from 'zod';

const registerSchema = z.object({
    username: z.string().min(2, 'Name must be at least 2 characters').max(50, 'Name is too long'),
    phone: z.string().regex(/^\d{10}$/, 'Phone must be exactly 10 digits'),
    city: z.string().min(2, 'City must be at least 2 characters').max(50, 'City is too long'),
    state: z.string().min(2, 'State must be at least 2 characters').max(50, 'State is too long'),
});

const iconClass = 'pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted';

export default function Register() {
    const router = useRouter();
    const dispatch = useDispatch();
    const { loading, isAuthenticated } = useSelector((state) => state.user);

    // Redirect if already authenticated
    useEffect(() => {
        if (isAuthenticated) {
            router.replace('/');
        }
    }, [isAuthenticated, router]);

    // The account's country is a field of its own. It starts as the visitor's
    // saved pick, else the browser's timezone guess, else the country being
    // browsed; the person can change it. Its cities fill the city list.
    const { selectedCity, selectedCountry, activeCountries } = useSelector((state) => state.property);
    const [country, setCountry] = useState(selectedCountry);
    const [countryTouched, setCountryTouched] = useState(false);
    const countryInfo = resolveCountry(country);
    const cities = citiesFor(country);
    const getStateForCity = (name) => cities.find((c) => c.name === name)?.state || '';
    const [formData, setFormData] = useState({
        username: '',
        phone: '',
        city: '',
        state: '',
    });
    const [cityTouched, setCityTouched] = useState(false);

    // The browsing country and the active list resolve after the first render.
    useEffect(() => {
        if (countryTouched) return;
        const guess =
            readCountryPreference().country ||
            (activeCountries.length > 1 ? countryFromTimezone(activeCountries) : null) ||
            selectedCountry;
        setCountry(normalizeCountryCode(guess) || selectedCountry);
    }, [selectedCountry, activeCountries, countryTouched]);

    // Prefill the site's city (picked or detected) while it belongs to the
    // chosen country, until the person chooses a city themselves.
    useEffect(() => {
        if (cityTouched || !selectedCity || country !== selectedCountry) return;
        const state = getStateForCity(selectedCity);
        if (!state) return; // not one of the dropdown's cities
        setFormData((prev) => (prev.city === selectedCity ? prev : { ...prev, city: selectedCity, state }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- getStateForCity follows country
    }, [selectedCity, selectedCountry, country, cityTouched]);

    // Don't render if authenticated
    if (isAuthenticated) {
        return null;
    }

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'country') {
            // A city of the old country makes no sense in the new one.
            setCountryTouched(true);
            setCountry(value);
            setFormData((prev) => ({ ...prev, city: '', state: '' }));
            setCityTouched(false);
            return;
        }
        if (name === 'city') {
            // City is a fixed dropdown of the country's known cities, so the state
            // can always be derived automatically instead of typed manually.
            setCityTouched(true);
            setFormData((prev) => ({ ...prev, city: value, state: getStateForCity(value) || prev.state }));
            return;
        }
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validate form data with Zod
        const validation = registerSchema.safeParse(formData);
        if (!validation.success) {
            toast.error(validation.error.issues[0]?.message || 'Invalid form data');
            return;
        }

        try {
            await dispatch(registerUser({ ...formData, country: countryInfo.code })).unwrap();
            toast.success('Registration successful! Please login.');
            router.push('/login');
        } catch (error) {
            toast.error(error || 'Registration failed');
        }
    };

    return (
        <Layout>
            <SeoHead title="Create account" description="Create a VSK Estates account to see owner and agent contact details and save listings." />
            <AuthShell
                eyebrow="Create account"
                title="Join VSK Estates."
                subtitle="Your country, name, phone number and city. You will sign in with a one-time code."
                footer={
                    <>
                        Already have an account?{' '}
                        <Link href="/login" className="font-semibold text-ink underline-offset-4 hover:underline">
                            Login
                        </Link>
                    </>
                }
            >
                <form onSubmit={handleSubmit} className="space-y-5">
                    {activeCountries.length > 1 && (
                        <div className="space-y-2">
                            <Label htmlFor="country">Country</Label>
                            <div className="relative">
                                <Globe2 className={iconClass} aria-hidden />
                                <select
                                    id="country"
                                    name="country"
                                    value={countryInfo.code}
                                    onChange={handleChange}
                                    autoComplete="country"
                                    className="h-12 w-full appearance-none rounded-xl border border-line bg-white pl-11 pr-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                                >
                                    {activeCountries.map((c) => (
                                        <option key={c.code} value={c.code}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="username">Full name</Label>
                        <div className="relative">
                            <User className={iconClass} aria-hidden />
                            <Input
                                id="username"
                                name="username"
                                type="text"
                                autoComplete="name"
                                value={formData.username}
                                onChange={handleChange}
                                className={`${authInputClass} pl-11`}
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="phone">Phone number</Label>
                        <div className="relative">
                            <Phone className={iconClass} aria-hidden />
                            <Input
                                id="phone"
                                name="phone"
                                type="tel"
                                inputMode="numeric"
                                autoComplete="tel-national"
                                placeholder="10-digit mobile number"
                                value={formData.phone}
                                onChange={(e) =>
                                    setFormData({
                                        ...formData,
                                        phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                                    })
                                }
                                className={`${authInputClass} pl-11 tabular-nums`}
                                required
                            />
                        </div>
                        {countryInfo.code !== 'IN' && (
                            <p className="text-xs text-ink-muted">
                                Sign-up needs an Indian mobile number for now. You can browse and send enquiries without an account.
                            </p>
                        )}
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="city">Preferred city</Label>
                            <div className="relative">
                                <MapPin className={iconClass} aria-hidden />
                                <select
                                    id="city"
                                    name="city"
                                    value={formData.city}
                                    onChange={handleChange}
                                    className="h-12 w-full appearance-none rounded-xl border border-line bg-white pl-11 pr-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                                >
                                    <option value="" disabled>Select your city</option>
                                    {cities.map((city) => (
                                        <option key={city.name} value={city.name}>
                                            {city.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="state">{countryInfo.region_label}</Label>
                            <Input
                                id="state"
                                name="state"
                                type="text"
                                placeholder="Set from your city"
                                value={formData.state}
                                readOnly
                                required
                                className={`${authInputClass} cursor-not-allowed bg-mist`}
                            />
                        </div>
                    </div>
                    <p className="-mt-2 text-xs text-ink-muted">
                        {!cityTouched && formData.city
                            ? `Filled in from the city you're browsing — change it if you live elsewhere. `
                            : ''}
                        Listings in your city open first after you sign in.
                    </p>

                    <button type="submit" className={authButtonClass} disabled={loading}>
                        {loading ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                                Creating account…
                            </>
                        ) : 'Create account'}
                    </button>
                </form>
            </AuthShell>
        </Layout>
    );
}
