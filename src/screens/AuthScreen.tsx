import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Eye, EyeOff, Mail} from 'lucide-react';
import {Link} from 'react-router-dom';
import {ForgotPasswordCard} from '../components/ForgotPasswordCard';
import {useToast} from '../components/Toast';
import {BrandMark, Button, Card} from '../components/UiPrimitives';
import {SUPABASE_ANON_KEY, SUPABASE_URL, supabase} from '../lib/supabase';

interface SlideData {
  headline: string;
  caption: string;
}

const WELCOME_SLIDES: SlideData[] = [
  {
    headline: 'Stay connected to the people who matter',
    caption: 'No noisy feeds or endless group chats — just real check-ins with your circle.',
  },
  {
    headline: 'Get a Gee: someone in your Circle to reach out to',
    caption: 'Every cycle, you are paired with someone to call, chat on WhatsApp, or meet.',
  },
  {
    headline: 'Confirm it, keep your streak, keep everyone close',
    caption: 'Tap once when you connect, build gentle momentum, and never lose touch.',
  },
];

function SlideIllustration({index}: {index: number}) {
  if (index === 0) {
    return (
      <svg viewBox="0 0 180 120" className="mx-auto h-28 w-44" fill="none" aria-hidden="true">
        <circle cx="90" cy="60" r="46" fill="var(--blue-tint-bg)" />
        <circle cx="64" cy="58" r="21" fill="var(--blue-fill)" />
        <circle cx="116" cy="58" r="21" fill="var(--green)" />
        <circle cx="90" cy="70" r="14" fill="var(--orange)" />
        <circle cx="90" cy="56" r="8" fill="var(--yellow)" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg viewBox="0 0 180 120" className="mx-auto h-28 w-44" fill="none" aria-hidden="true">
        <rect x="24" y="22" width="132" height="76" rx="22" fill="var(--orange-tint-bg)" />
        <circle cx="62" cy="60" r="18" fill="var(--blue-fill)" />
        <circle
          cx="118"
          cy="60"
          r="18"
          fill="var(--green-tint-bg)"
          stroke="var(--green)"
          strokeWidth="3"
        />
        <path
          d="M84 60H96M92 55L97 60L92 65"
          stroke="var(--orange-text)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 120" className="mx-auto h-28 w-44" fill="none" aria-hidden="true">
      <rect x="28" y="20" width="124" height="80" rx="24" fill="var(--green-tint-bg)" />
      <circle cx="90" cy="60" r="26" fill="var(--green)" />
      <path
        d="M78 60L86 68L103 51"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="136" cy="36" r="12" fill="var(--yellow)" />
    </svg>
  );
}

export function AuthScreen({pendingInviteCode}: {pendingInviteCode?: string | null}) {
  const {showError, showSuccess} = useToast();
  const [step, setStep] = useState<'slides' | 'auth' | 'forgot'>('slides');
  const [slideIndex, setSlideIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    let active = true;

    fetch(`${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: {apikey: SUPABASE_ANON_KEY},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((settings: {external?: {google?: boolean}} | null) => {
        if (active && settings?.external?.google === true) {
          setGoogleEnabled(true);
        }
      })
      .catch(() => {
        // Hide Google button if provider settings cannot be verified
      });

    return () => {
      active = false;
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;

    if (delta < -40 && slideIndex < WELCOME_SLIDES.length - 1) {
      setSlideIndex((prev) => prev + 1);
    } else if (delta > 40 && slideIndex > 0) {
      setSlideIndex((prev) => prev - 1);
    }
  };

  const openAuth = (targetMode: 'signin' | 'signup') => {
    setMode(targetMode);
    setConfirmationNotice(null);
    setStep('auth');
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    const {error} = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      setGoogleLoading(false);
      showError(error.message || 'Could not start Google sign-in.');
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      showError('Enter your email and password.');
      return;
    }

    setLoading(true);
    setConfirmationNotice(null);

    if (mode === 'signin') {
      const {error} = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      setLoading(false);
      if (error) {
        showError(error.message || 'Could not sign in.');
      }
      return;
    }

    const {data, error} = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    setLoading(false);

    if (error) {
      showError(error.message || 'Could not create your account.');
      return;
    }

    if (!data.session) {
      setConfirmationNotice(
        `We sent a confirmation link to ${cleanEmail}. Open it to finish signing in.`,
      );
      showSuccess('Check your email to confirm your account.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <BrandMark className={step === 'slides' ? 'w-40 h-auto' : 'w-16 h-auto'} />
          <span className="mt-3 text-lg font-bold tracking-tight text-[var(--text)]">My Gee</span>
        </div>

        {pendingInviteCode ? (
          <div className="rounded-3xl border border-[var(--orange-tint-border)] bg-[var(--orange-tint-bg)] px-5 py-3.5 text-center">
            <p className="text-xs font-semibold text-[var(--orange-text)]">Circle invite waiting</p>
            <p className="mt-0.5 text-sm text-[var(--text)]">
              Continue to join with code{' '}
              <span className="font-mono font-bold tracking-wider text-[var(--text)]">
                {pendingInviteCode}
              </span>
            </p>
          </div>
        ) : null}

        {step === 'slides' ? (
          <div className="space-y-5">
            {/* Swipeable 3-Slide Onboarding Carousel */}
            <Card
              className="overflow-hidden p-0"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <div
                className="flex transition-transform duration-300 ease-out"
                style={{transform: `translateX(-${slideIndex * 100}%)`}}
              >
                {WELCOME_SLIDES.map((slide, idx) => (
                  <div
                    key={slide.headline}
                    className="w-full shrink-0 px-6 pb-6 pt-8 text-center"
                  >
                    <SlideIllustration index={idx} />
                    <h1 className="mt-6 text-xl font-bold leading-snug text-[var(--text)] text-balance">
                      {slide.headline}
                    </h1>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-2)]">
                      {slide.caption}
                    </p>
                  </div>
                ))}
              </div>

              {/* Slide Progress Dots & Next/Prev Controls */}
              <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-3">
                <button
                  type="button"
                  onClick={() => setSlideIndex((prev) => Math.max(0, prev - 1))}
                  disabled={slideIndex === 0}
                  className="min-h-[44px] px-2 text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)] disabled:opacity-35"
                >
                  Back
                </button>

                <div className="flex items-center gap-2" role="tablist" aria-label="Welcome slides">
                  {WELCOME_SLIDES.map((slide, idx) => {
                    const active = idx === slideIndex;
                    return (
                      <button
                        key={slide.headline}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Slide ${idx + 1}`}
                        onClick={() => setSlideIndex(idx)}
                        className={`h-2.5 rounded-full transition-all ${
                          active
                            ? 'w-7 bg-[var(--primary)]'
                            : 'w-2.5 bg-[var(--border-strong)] hover:bg-[var(--text-2)]'
                        }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    slideIndex < WELCOME_SLIDES.length - 1
                      ? setSlideIndex((prev) => prev + 1)
                      : openAuth('signup')
                  }
                  className="min-h-[44px] px-2 text-xs font-semibold text-[var(--link)] hover:opacity-80"
                >
                  {slideIndex < WELCOME_SLIDES.length - 1 ? 'Next' : 'Start'}
                </button>
              </div>
            </Card>

            {/* Primary CTAs */}
            <div className="space-y-2.5">
              <Button fullWidth className="min-h-[52px]" onClick={() => openAuth('signup')}>
                Get started
              </Button>
              <Button
                variant="secondary"
                fullWidth
                className="min-h-[52px]"
                onClick={() => openAuth('signin')}
              >
                I already have an account
              </Button>
            </div>

            <div className="pt-1 text-center text-xs text-[var(--text-2)]">
              <Link
                to="/privacy"
                className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
              >
                Privacy notice
              </Link>
              <span className="mx-2 text-[var(--border-strong)]" aria-hidden="true">
                ·
              </span>
              <Link
                to="/terms"
                className="font-medium text-[var(--text-2)] hover:text-[var(--text)] hover:underline"
              >
                Terms
              </Link>
            </div>
          </div>
        ) : step === 'forgot' ? (
          <ForgotPasswordCard
            initialEmail={email}
            onBack={() => {
              setMode('signin');
              setStep('auth');
            }}
          />
        ) : (
          <Card className="sm:p-6">
            <button
              type="button"
              onClick={() => setStep('slides')}
              className="mb-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>

            {googleEnabled ? (
              <>
                <Button
                  variant="secondary"
                  fullWidth
                  loading={googleLoading}
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
                </Button>

                <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-2)]">
                  <span className="h-px flex-1 bg-[var(--border)]" />
                  <span>or with email</span>
                  <span className="h-px flex-1 bg-[var(--border)]" />
                </div>
              </>
            ) : null}

            <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--track)] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setConfirmationNotice(null);
                }}
                className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                  mode === 'signin'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-2)] hover:text-[var(--text)]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setConfirmationNotice(null);
                }}
                className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-2)] hover:text-[var(--text)]'
                }`}
              >
                Create account
              </button>
            </div>

            {confirmationNotice ? (
              <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] p-3.5 text-xs leading-relaxed text-[var(--text)]">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--link)]" aria-hidden="true" />
                <p>{confirmationNotice}</p>
              </div>
            ) : null}

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--text)]">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-2)]/70 focus:border-[var(--link)] focus:bg-[var(--card)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] pl-4 pr-12 text-sm text-[var(--text)] placeholder:text-[var(--text-2)]/70 focus:border-[var(--link)] focus:bg-[var(--card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-2)] hover:text-[var(--text)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {mode === 'signin' ? (
                  <div className="mt-1.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setStep('forgot')}
                      className="min-h-[36px] px-1 text-xs font-semibold text-[var(--link)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                ) : null}
              </div>

              {mode === 'signup' ? (
                <p className="text-xs leading-relaxed text-[var(--text-2)]">
                  By continuing you agree to the{' '}
                  <Link
                    to="/privacy"
                    className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
                  >
                    privacy notice
                  </Link>
                  . Your WhatsApp number is only shown to the person assigned to contact you.
                </p>
              ) : null}

              <Button
                type="submit"
                fullWidth
                loading={loading}
                disabled={googleLoading}
                className="mt-2 min-h-[50px]"
              >
                {loading
                  ? mode === 'signin'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'signin'
                    ? 'Sign in'
                    : 'Create account'}
              </Button>
            </form>

            {mode === 'signin' ? (
              <div className="mt-4 border-t border-[var(--border)] pt-3.5 text-center text-xs text-[var(--text-2)]">
                <Link
                  to="/privacy"
                  className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
                >
                  Privacy notice
                </Link>
                <span className="mx-2 text-[var(--border-strong)]" aria-hidden="true">
                  ·
                </span>
                <Link
                  to="/terms"
                  className="font-medium text-[var(--text-2)] hover:text-[var(--text)] hover:underline"
                >
                  Terms
                </Link>
              </div>
            ) : null}
          </Card>
        )}
      </div>
    </div>
  );
}
