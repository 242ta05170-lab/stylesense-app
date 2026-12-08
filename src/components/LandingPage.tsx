import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Compass,
  Layers,
  Loader2,
  MessageSquare,
  Palette,
  Sparkles,
  X,
} from 'lucide-react';
import { useStyleSense } from '../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../lib/firestoreError.ts';

type AuthMode = 'login' | 'register' | 'forgot';

export function LandingPage() {
  const { signInWithEmail, registerWithEmail, signInWithGoogle, sendPasswordReset } =
    useStyleSense();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);

  const openAuth = (mode: AuthMode) => {
    setAuthMode(mode);
    setErrorMsg(null);
    setResetSentMsg(null);
    setAuthModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSentMsg(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (authMode === 'register' && fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    if (authMode !== 'forgot' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === 'login') {
        await signInWithEmail(email, password);
      } else if (authMode === 'register') {
        await registerWithEmail(fullName, email, password);
      } else {
        await sendPasswordReset(email);
        setResetSentMsg(
          'Password reset instructions have been sent to your email address if an account exists.'
        );
      }
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#232120] flex flex-col">
      <header className="border-b border-[#E5DDD3] bg-[#FAF8F5]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#232120] whitespace-nowrap shrink-0"
          >
            StyleSense
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6E5D53]">
            <a href="#intro" className="hover:text-[#232120] transition-colors whitespace-nowrap shrink-0">
              Overview
            </a>
            <a href="#how-it-works" className="hover:text-[#232120] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#232120] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#previews" className="hover:text-[#232120] transition-colors whitespace-nowrap shrink-0">
              Previews
            </a>
            <a href="#benefits" className="hover:text-[#232120] transition-colors whitespace-nowrap shrink-0">
              Benefits
            </a>
          </nav>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#232120] text-[#FAF8F5] hover:bg-[#3A3533] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-[#9E5E64] mb-4">
              Your Wardrobe · Your Style · Your AI Assistant
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.1] tracking-tight text-[#232120] mb-6 [text-wrap:balance]">
              Dress with clarity from the closet you already own.
            </h1>
            <p className="text-base sm:text-lg text-[#6E5D53] leading-relaxed max-w-xl mb-8">
              StyleSense turns your personal clothing collection into a curated digital wardrobe—composing
              daily outfits, matching color palettes, planning your week, and packing capsule luggage with
              real AI styling guidance.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#9E5E64] text-white font-medium text-sm hover:bg-[#844B50] transition-colors whitespace-nowrap shrink-0"
              >
                Create Your Wardrobe
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="inline-flex items-center px-6 py-3 rounded-lg border border-[#D8CEC2] bg-white text-[#232120] font-medium text-sm hover:bg-[#F2EDE7] transition-colors whitespace-nowrap shrink-0"
              >
                Sign In to Account
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[360px] rounded-2xl overflow-hidden border border-[#E5DDD3] bg-[#F2EDE7]">
              <img
                src="/src/assets/images/hero_wardrobe_atelier_1796670884626.jpg"
                alt="Curated minimalist personal wardrobe atelier in warm ivory and oak"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </section>

        <section id="intro" className="border-t border-[#E5DDD3] bg-white py-16">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <h2 className="font-display text-3xl font-semibold text-[#232120] [text-wrap:balance]">
                Built around your real garments, never generic shopping feeds.
              </h2>
            </div>
            <div className="lg:col-span-7 text-base text-[#6E5D53] leading-relaxed space-y-4">
              <p>
                Most people wear roughly a fifth of their closet while standing in front of full shelves
                every morning. StyleSense bridges that gap by cataloging what you already own and
                reasoning across seasons, weather conditions, color harmony, and upcoming plans.
              </p>
              <p>
                Every user account operates inside a private, authenticated space backed by Cloud
                Firestore—ensuring your clothing photos, outfits, travel checklists, and style goals stay
                yours across every device.
              </p>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#E5DDD3] bg-[#F2EDE7]">
              <img
                src="/src/assets/images/editorial_outfit_flatlay_1796670884383.jpg"
                alt="Curated linen shirt, charcoal trousers, leather loafers, and rose silk scarf flatlay"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-medium text-[#9E5E64]">How StyleSense Works</p>
              <h2 className="font-display text-3xl font-semibold text-[#232120]">
                Three steps from closet clutter to effortless mornings
              </h2>
              <div className="space-y-5 text-sm text-[#6E5D53]">
                <div className="border-b border-[#E5DDD3] pb-5">
                  <p className="font-semibold text-[#232120] mb-1">01. Digitize your wardrobe</p>
                  <p>
                    Upload photos from your device or add items manually. Vision recognition suggests the
                    category, dominant color hex, pattern, and season for quick review.
                  </p>
                </div>
                <div className="border-b border-[#E5DDD3] pb-5">
                  <p className="font-semibold text-[#232120] mb-1">02. Generate outfits & color pairings</p>
                  <p>
                    Select occasion, local weather, and aesthetic. StyleSense AI composes complete looks
                    exclusively using pieces in your account and explains why they harmonize.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#232120] mb-1">03. Plan your week, pack light, and learn</p>
                  <p>
                    Assign outfits to Monday–Sunday dates, build capsule packing checklists for trips, and
                    track wear counts to rediscover under-worn pieces.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="border-t border-[#E5DDD3] bg-[#F2EDE7]/60 py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#9E5E64] mb-2">Core Platform</p>
              <h2 className="font-display text-3xl font-semibold text-[#232120] mb-3">
                Every workflow you need in one cohesive studio
              </h2>
              <p className="text-[#6E5D53] text-base">
                Designed like a modern personal styling suite—clean, fast, and grounded in your real data.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: Layers,
                  title: '01. Digital Wardrobe Management',
                  desc: '14 clothing categories, instant search, multi-filter gallery, wear tracking, and AI photo auto-tagging.',
                },
                {
                  icon: Sparkles,
                  title: '02. AI Outfit Generator',
                  desc: 'Composes tops, bottoms, outerwear, footwear, and accessories strictly from your existing closet.',
                },
                {
                  icon: MessageSquare,
                  title: '03. StyleSense AI Chat',
                  desc: 'Conversational fashion assistant that answers styling questions using your real wardrobe context.',
                },
                {
                  icon: Palette,
                  title: '04. Color Matching Assistant',
                  desc: 'Generates neutral, complementary, analogous, and contrasting palettes linked to owned garments.',
                },
                {
                  icon: Calendar,
                  title: '05. Weekly Outfit Planner',
                  desc: 'Monday-to-Sunday outfit scheduling with duplicate-wear warnings and daily visual look cards.',
                },
                {
                  icon: Compass,
                  title: '06. Smart Travel Packing',
                  desc: 'Day-by-day capsule itineraries and interactive packing checklists built around item reuse.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-[#E5DDD3] bg-white p-6 flex flex-col gap-3"
                  >
                    <Icon className="w-5 h-5 text-[#9E5E64]" />
                    <h3 className="font-semibold text-base text-[#232120]">{feat.title}</h3>
                    <p className="text-sm text-[#6E5D53] leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="previews" className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-[#9E5E64] mb-2">Editorial Archive Preview</p>
              <h2 className="font-display text-3xl font-semibold text-[#232120]">
                Designed with calm, tactile restraint
              </h2>
            </div>
            <p className="text-sm text-[#6E5D53] max-w-md">
              Warm ivory surfaces, subtle travertine tones, and uncluttered typography keep your garments
              the visual focal point.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4 rounded-2xl overflow-hidden border border-[#E5DDD3] bg-white flex flex-col">
              <img
                src="/src/assets/images/wardrobe_trench_coat_1796670885527.jpg"
                alt="Camel wool tailored trench coat in wardrobe archive"
                className="w-full h-72 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-5">
                <p className="text-xs text-[#6E5D53] mb-1">Jackets · Camel Beige · Autumn</p>
                <p className="font-semibold text-[#232120]">Tailored Wool Trench</p>
              </div>
            </div>

            <div className="md:col-span-4 rounded-2xl overflow-hidden border border-[#E5DDD3] bg-white flex flex-col">
              <img
                src="/src/assets/images/wardrobe_silk_blouse_1796670885507.jpg"
                alt="Dusty rose silk blouse on dress form"
                className="w-full h-72 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-5">
                <p className="text-xs text-[#6E5D53] mb-1">Shirts · Muted Rose · Office</p>
                <p className="font-semibold text-[#232120]">Dusty Rose Silk Blouse</p>
              </div>
            </div>

            <div className="md:col-span-4 rounded-2xl overflow-hidden border border-[#E5DDD3] bg-white flex flex-col">
              <img
                src="/src/assets/images/wardrobe_leather_tote_1796670885803.jpg"
                alt="Espresso leather tote and loafers on travertine"
                className="w-full h-72 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-5">
                <p className="text-xs text-[#6E5D53] mb-1">Bags & Footwear · Espresso Brown</p>
                <p className="font-semibold text-[#232120]">Structured Calfskin Pairings</p>
              </div>
            </div>

            <div className="md:col-span-12 rounded-2xl overflow-hidden border border-[#E5DDD3] bg-white grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <img
                  src="/src/assets/images/editorial_packing_capsule_1796670886245.jpg"
                  alt="Travel capsule wardrobe arranged beside canvas weekender"
                  className="w-full h-full min-h-[260px] max-h-[340px] object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="lg:col-span-5 p-8 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#9E5E64] mb-2">Smart Capsule Packing</p>
                <h3 className="font-display text-2xl font-semibold text-[#232120] mb-3">
                  Pack fewer pieces, create more outfits
                </h3>
                <p className="text-sm text-[#6E5D53] leading-relaxed mb-6">
                  Enter your destination, dates, and weather forecast. StyleSense plans each day around
                  interchangeable wardrobe staples and tracks every packed item.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => openAuth('register')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#232120] hover:text-[#9E5E64] transition-colors"
                  >
                    Start Planning Free
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="benefits" className="border-t border-[#E5DDD3] bg-white py-16">
          <div className="max-w-7xl mx-auto px-6">
            <h2 className="font-display text-3xl font-semibold text-[#232120] mb-10">
              Why intentional wardrobe management works
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="border-t border-[#E5DDD3] pt-5">
                <CheckCircle2 className="w-5 h-5 text-[#9E5E64] mb-3" />
                <h3 className="font-semibold text-base text-[#232120] mb-2">Maximize Existing Clothes</h3>
                <p className="text-sm text-[#6E5D53] leading-relaxed">
                  Discover fresh combinations from garments already in your closet instead of buying
                  redundant pieces.
                </p>
              </div>
              <div className="border-t border-[#E5DDD3] pt-5">
                <CheckCircle2 className="w-5 h-5 text-[#9E5E64] mb-3" />
                <h3 className="font-semibold text-base text-[#232120] mb-2">Save Morning Decision Time</h3>
                <p className="text-sm text-[#6E5D53] leading-relaxed">
                  Combine live weather awareness with your weekly outfit calendar so tomorrow&apos;s look
                  is decided in seconds.
                </p>
              </div>
              <div className="border-t border-[#E5DDD3] pt-5">
                <CheckCircle2 className="w-5 h-5 text-[#9E5E64] mb-3" />
                <h3 className="font-semibold text-base text-[#232120] mb-2">Private Cloud Persistence</h3>
                <p className="text-sm text-[#6E5D53] leading-relaxed">
                  Every garment, saved outfit, history log, and trip checklist belongs strictly to your
                  authenticated account.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
          <div className="rounded-2xl bg-[#232120] text-[#FAF8F5] p-10 lg:p-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold mb-3 [text-wrap:balance]">
                Ready to see your wardrobe with fresh eyes?
              </h2>
              <p className="text-[#D8CEC2] text-sm sm:text-base">
                Create your personal StyleSense studio in seconds using your email or Google account.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="px-6 py-3 rounded-lg bg-[#9E5E64] text-white font-medium text-sm hover:bg-[#B26E75] transition-colors whitespace-nowrap shrink-0"
              >
                Get Started Now
              </button>
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="px-6 py-3 rounded-lg border border-[#4E4743] text-[#FAF8F5] font-medium text-sm hover:bg-[#332F2D] transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5DDD3] bg-[#FAF8F5] py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E5D53]">
          <div className="flex items-center gap-4">
            <span className="font-display text-base font-semibold text-[#232120]">StyleSense</span>
            <span aria-hidden="true">·</span>
            <span>Your Wardrobe. Your Style. Your AI Assistant.</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-[#232120]">Features</a>
            <a href="#how-it-works" className="hover:text-[#232120]">How It Works</a>
            <button type="button" onClick={() => openAuth('login')} className="hover:text-[#232120]">
              Sign In
            </button>
          </div>
        </div>
      </footer>

      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#232120]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DDD3] bg-white p-7 relative shadow-xl">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close authentication modal"
              className="absolute right-5 top-5 p-1.5 rounded-lg text-[#6E5D53] hover:bg-[#F2EDE7] hover:text-[#232120]"
            >
              <X className="w-4 h-4" />
            </button>

            <p className="text-xs font-medium text-[#9E5E64] mb-1">StyleSense Account</p>
            <h2 className="font-display text-2xl font-semibold text-[#232120] mb-5">
              {authMode === 'login'
                ? 'Welcome back'
                : authMode === 'register'
                ? 'Create your wardrobe'
                : 'Reset your password'}
            </h2>

            {errorMsg && (
              <div className="mb-4 rounded-lg border border-[#B94A48]/30 bg-[#B94A48]/10 px-4 py-3 text-xs text-[#8C2F2D]">
                {errorMsg}
              </div>
            )}

            {resetSentMsg && (
              <div className="mb-4 rounded-lg border border-[#3E7B5A]/30 bg-[#3E7B5A]/10 px-4 py-3 text-xs text-[#2B593F]">
                {resetSentMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aria Patel"
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
                  required
                />
              </div>

              {authMode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-[#6E5D53]">Password</label>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('forgot');
                          setErrorMsg(null);
                        }}
                        className="text-xs text-[#9E5E64] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
                    required
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#232120] text-[#FAF8F5] text-sm font-medium hover:bg-[#3A3533] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {authMode === 'login'
                  ? 'Sign In'
                  : authMode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Email'}
              </button>
            </form>

            {authMode !== 'forgot' && (
              <>
                <div className="my-4 flex items-center gap-3 text-xs text-[#8C7F77]">
                  <div className="h-px flex-1 bg-[#E5DDD3]" />
                  <span>or</span>
                  <div className="h-px flex-1 bg-[#E5DDD3]" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg border border-[#D8CEC2] bg-white text-[#232120] text-sm font-medium hover:bg-[#F2EDE7] disabled:opacity-60 transition-colors"
                >
                  Continue with Google
                </button>
              </>
            )}

            <div className="mt-5 text-center text-xs text-[#6E5D53]">
              {authMode === 'login' ? (
                <>
                  New to StyleSense?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setErrorMsg(null);
                    }}
                    className="font-semibold text-[#9E5E64] hover:underline"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setErrorMsg(null);
                      setResetSentMsg(null);
                    }}
                    className="font-semibold text-[#9E5E64] hover:underline"
                  >
                    Back to sign in
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
