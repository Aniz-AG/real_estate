import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import SeoHead from '@/components/SeoHead';
import AuthShell, { authButtonClass, authInputClass } from '@/components/auth/AuthShell';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { sendOtp, verifyOtp } from '@/redux/slices/userSlice';
import { Phone, Lock, Loader2 } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { rememberCity } from '@/lib/cityPreference';

// Only same-site paths: "/property/123" yes, "//evil.com" or "https://…" no.
const safeRedirect = (value) =>
    typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';

export default function Login() {
    const router = useRouter();
    const dispatch = useDispatch();
    const { loading, isAuthenticated } = useSelector((state) => state.user);
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false); // Local state for immediate UI feedback

    // Redirect if already authenticated
    useEffect(() => {
        if (isAuthenticated) {
            router.replace(safeRedirect(router.query.redirect));
        }
    }, [isAuthenticated, router]);

    const handleSendOtp = async (e) => {
        e.preventDefault();

        // Prevent multiple clicks - return early if already submitting
        if (isSubmitting) return;

        if (phone.length !== 10) {
            toast.error('Please enter a valid 10-digit phone number');
            return;
        }

        // Immediately disable button (optimistic UI)
        setIsSubmitting(true);

        try {
            const result = await dispatch(sendOtp(phone)).unwrap();
            toast.success(result.message || 'OTP sent successfully');
            setOtpSent(true);
        } catch (error) {
            toast.error(error || 'Failed to send OTP');
        } finally {
            // Re-enable button after request completes
            setIsSubmitting(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();

        // Prevent multiple clicks
        if (isSubmitting) return;

        if (otp.length !== 6) {
            toast.error('Please enter a valid 6-digit OTP');
            return;
        }

        setIsSubmitting(true);

        try {
            const signedIn = await dispatch(verifyOtp({ phone, otp })).unwrap();
            // A fresh sign-in personalises the site for the account's city, in
            // the account's own country (not the one being browsed).
            if (signedIn?.city) rememberCity(dispatch, signedIn.city, 'profile', signedIn.country || 'IN');
            toast.success('Login successful!');
            router.replace(safeRedirect(router.query.redirect));
        } catch (error) {
            toast.error(error || 'Invalid OTP');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Don't render login page if authenticated
    if (isAuthenticated) {
        return null;
    }

    const busy = isSubmitting || loading;

    return (
        <Layout>
            <SeoHead title="Login" description="Sign in to VSK Estates with your phone number and a one-time code." />
            <AuthShell
                eyebrow="Login"
                title="Welcome back."
                subtitle={otpSent ? `Enter the 6-digit code sent to +91 ${phone}.` : 'Sign in with your phone number. We will text you a one-time code.'}
                footer={
                    <>
                        Don&apos;t have an account?{' '}
                        <Link href="/register" className="font-semibold text-ink underline-offset-4 hover:underline">
                            Create one
                        </Link>
                    </>
                }
            >
                {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-5">
                        <div className="space-y-2">
                            <Label htmlFor="phone">Phone number</Label>
                            <div className="relative">
                                <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                                <Input
                                    id="phone"
                                    type="tel"
                                    inputMode="numeric"
                                    autoComplete="tel-national"
                                    placeholder="10-digit mobile number"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                    className={`${authInputClass} pl-11 tabular-nums`}
                                    required
                                    disabled={isSubmitting}
                                />
                            </div>
                        </div>
                        <button type="submit" className={authButtonClass} disabled={busy}>
                            {busy ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                                    Sending code…
                                </>
                            ) : 'Send code'}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-5">
                        <div className="space-y-2">
                            <Label htmlFor="otp">One-time code</Label>
                            <div className="relative">
                                <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
                                <Input
                                    id="otp"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder="••••••"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    className={`${authInputClass} pl-11 text-center text-lg tracking-[0.5em] tabular-nums`}
                                    required
                                    disabled={isSubmitting}
                                    autoFocus
                                />
                            </div>
                        </div>
                        <button type="submit" className={authButtonClass} disabled={busy}>
                            {busy ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                                    Verifying…
                                </>
                            ) : 'Verify and sign in'}
                        </button>
                        <button
                            type="button"
                            className="h-11 w-full rounded-full text-sm font-semibold text-ink-muted transition-colors hover:text-ink disabled:opacity-60"
                            onClick={() => {
                                setOtpSent(false);
                                setOtp('');
                            }}
                            disabled={isSubmitting}
                        >
                            Change phone number
                        </button>
                    </form>
                )}
            </AuthShell>
        </Layout>
    );
}
