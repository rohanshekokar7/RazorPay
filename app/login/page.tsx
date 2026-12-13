'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Mail, Lock, User, Eye, EyeOff, Loader2, Phone } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult } from 'firebase/auth';

function BuyBuddyLogo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 focus:outline-none">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="7" width="18" height="14" rx="3" stroke="#087F8C" strokeWidth="1.9" />
        <path d="M8 7V6a4 4 0 0 1 8 0v1" stroke="#087F8C" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M9.5 13.5c.8 1 1.6 1.5 2.5 1.5s1.7-.5 2.5-1.5" stroke="#087F8C" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
      <span className="text-[22px] font-bold tracking-[-0.03em] text-[#111827]">
        BuyBuddy <span className="text-[#087F8C] font-semibold">AI</span>
      </span>
    </Link>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');

  // UI states
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // OTP states (preserved for Firebase Phone Auth when configured)
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  useEffect(() => {
    document.title = isLogin ? 'Sign In | BuyBuddy AI' : 'Create Account | BuyBuddy AI';
  }, [isLogin]);

  useEffect(() => {
    if (auth && !window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
        callback: () => {
          // reCAPTCHA solved
        },
      });
    }

    if (!localStorage.getItem('userLocation') && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords;
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            const data = await response.json();
            const city = data.address?.city || data.address?.town || data.address?.village || data.address?.county || '';
            const postcode = data.address?.postcode || '';
            const locationString = `${city} ${postcode}`.trim();
            if (locationString) {
              localStorage.setItem('userLocation', locationString);
            }
          } catch {
            // Ignore geolocation reverse-lookup errors
          }
        },
        () => {
          // Ignore geolocation permission errors
        }
      );
    }
  }, []);

  const switchMode = (toLogin: boolean) => {
    setIsLogin(toLogin);
    setErrorMessage(null);
    setIsOtpSent(false);
    setOtp('');
  };

  const handleSendOtp = async () => {
    if (!auth) {
      setErrorMessage('Firebase Phone Auth is not configured in .env.local.');
      return;
    }

    if (!phone.trim()) {
      setErrorMessage('Please enter a valid phone number (e.g. +919876543210).');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const appVerifier = window.recaptchaVerifier;
      const formattedPhone = phone.trim().startsWith('+') ? phone.trim() : `+91${phone.trim()}`;
      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(confirmation);
      setIsOtpSent(true);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to send OTP. Please check your phone number.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtpAndSignup = async () => {
    if (!otp.trim() || !confirmationResult) {
      setErrorMessage('Please enter the verification code sent to your phone.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      await confirmationResult.confirm(otp.trim());
      const displayName = name.trim() || email.split('@')[0];
      localStorage.setItem('userName', displayName);
      router.push('/');
    } catch {
      setErrorMessage('Invalid verification code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter your email address and password.');
      return;
    }

    if (isLogin) {
      setIsLoading(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMessage(data.error || 'Invalid email address or password.');
          return;
        }
        localStorage.setItem('userName', data.user?.name || email.split('@')[0]);
        if (data.user?.role === 'ADMIN') {
          localStorage.setItem('isAdmin', 'true');
        } else {
          localStorage.removeItem('isAdmin');
        }
        if (data.user?.address) {
          localStorage.setItem('userLocation', data.user.address);
        }
        router.push('/');
        return;
      } catch {
        setErrorMessage('Unable to reach authentication server.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Registration validation
    if (!name.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (isOtpSent) {
      await handleVerifyOtpAndSignup();
      return;
    }

    if (auth && phone.trim()) {
      await handleSendOtp();
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Failed to create account.');
        return;
      }
      localStorage.setItem('userName', data.user?.name || name.trim());
      localStorage.removeItem('isAdmin');
      router.push('/');
    } catch {
      setErrorMessage('Unable to reach registration server.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#FFFFFF]">
      <div id="recaptcha-container" />

      {/* Left Section — 44% Width Lifestyle Photography */}
      <aside className="hidden lg:flex lg:w-[44%] bg-[#F2EFEB] relative overflow-hidden flex-col justify-between">
        <div className="relative z-10 p-10">
          <BuyBuddyLogo />
        </div>
        <Image
          src="/images/auth-lifestyle.jpg"
          alt="Minimalist wireless headphones and wristwatch on stone pedestals"
          fill
          priority
          sizes="44vw"
          className="object-cover object-center"
        />
        <div className="relative z-10 p-10 pointer-events-none" />
      </aside>

      {/* Right Section — 56% Width Authentication Form */}
      <main className="flex-1 lg:w-[56%] bg-[#FFFFFF] flex flex-col items-center justify-center px-6 py-12">
        {/* Mobile Logo */}
        <div className="lg:hidden mb-10">
          <BuyBuddyLogo />
        </div>

        <div className="w-full max-w-[420px]">
          <h1 className="text-[36px] sm:text-[40px] font-bold tracking-[-0.02em] text-[#111827] text-center mb-8">
            {isLogin ? 'Sign In' : 'Create Account'}
          </h1>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {!isLogin && (
              <div className="h-[52px] rounded-[9px] border border-[#D1D5DB] focus-within:border-[#087F8C] px-4 flex items-center gap-3 bg-[#FFFFFF] transition-colors">
                <User className="w-[18px] h-[18px] text-[#111827] shrink-0" strokeWidth={1.7} />
                <input
                  type="text"
                  aria-label="Full name"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isLoading}
                  className="flex-1 h-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>
            )}

            <div className="h-[52px] rounded-[9px] border border-[#D1D5DB] focus-within:border-[#087F8C] px-4 flex items-center gap-3 bg-[#FFFFFF] transition-colors">
              <Mail className="w-[18px] h-[18px] text-[#111827] shrink-0" strokeWidth={1.7} />
              <input
                type="email"
                aria-label="Email address"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                autoComplete="email"
                className="flex-1 h-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
              />
            </div>

            {!isLogin && Boolean(auth) && (
              <div className="h-[52px] rounded-[9px] border border-[#D1D5DB] focus-within:border-[#087F8C] px-4 flex items-center gap-3 bg-[#FFFFFF] transition-colors">
                <Phone className="w-[18px] h-[18px] text-[#111827] shrink-0" strokeWidth={1.7} />
                <input
                  type="tel"
                  aria-label="Phone number"
                  placeholder="Phone number (e.g. +919876543210)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isLoading || isOtpSent}
                  className="flex-1 h-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>
            )}

            <div className="h-[52px] rounded-[9px] border border-[#D1D5DB] focus-within:border-[#087F8C] px-4 flex items-center gap-3 bg-[#FFFFFF] transition-colors">
              <Lock className="w-[18px] h-[18px] text-[#111827] shrink-0" strokeWidth={1.7} />
              <input
                type={showPassword ? 'text' : 'password'}
                aria-label="Password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                className="flex-1 h-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="text-[#111827] hover:text-[#6B7280] transition-colors p-1"
              >
                {showPassword ? <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.7} /> : <Eye className="w-[18px] h-[18px]" strokeWidth={1.7} />}
              </button>
            </div>

            {!isLogin && (
              <div className="h-[52px] rounded-[9px] border border-[#D1D5DB] focus-within:border-[#087F8C] px-4 flex items-center gap-3 bg-[#FFFFFF] transition-colors">
                <Lock className="w-[18px] h-[18px] text-[#111827] shrink-0" strokeWidth={1.7} />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  aria-label="Confirm password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                  autoComplete="new-password"
                  className="flex-1 h-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="text-[#111827] hover:text-[#6B7280] transition-colors p-1"
                >
                  {showConfirmPassword ? <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.7} /> : <Eye className="w-[18px] h-[18px]" strokeWidth={1.7} />}
                </button>
              </div>
            )}

            {!isLogin && isOtpSent && (
              <div className="h-[52px] rounded-[9px] border border-[#087F8C] px-4 flex items-center gap-3 bg-[#FFFFFF]">
                <input
                  type="text"
                  aria-label="Verification code"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  disabled={isLoading}
                  className="flex-1 h-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>
            )}

            {errorMessage && (
              <p role="alert" className="text-[13px] text-[#DC2626] font-medium">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="h-[52px] w-full rounded-[9px] bg-[#087F8C] hover:bg-[#066570] disabled:opacity-60 text-[#FFFFFF] text-[16px] font-semibold transition-colors flex items-center justify-center gap-2 mt-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isLogin ? 'Signing in...' : 'Creating account...'}</span>
                </>
              ) : (
                <span>{isLogin ? 'Sign In' : isOtpSent ? 'Verify & Create Account' : 'Create Account'}</span>
              )}
            </button>
          </form>

          <p className="text-[14px] text-[#6B7280] text-center mt-6">
            {isLogin ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode(false)}
                  className="font-semibold text-[#087F8C] hover:underline"
                >
                  Create Account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className="font-semibold text-[#087F8C] hover:underline"
                >
                  Sign In
                </button>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
