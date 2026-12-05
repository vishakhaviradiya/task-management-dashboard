import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Sparkles } from 'lucide-react';
import { Turnstile } from '@marsidev/react-turnstile';
import { Link } from 'react-router-dom';
import { signUp } from '../utils/auth';

export default function Login({ onLogin, onSignUpSuccess }) {
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');
    if (!captchaToken) {
      setError('Please complete the CAPTCHA before continuing.');
      return;
    }
    setIsSubmitting(true);

    try {
      if (isSignUp) {
        // 1. Create account in Supabase (profile row is created automatically)
        const result = await signUp({
          email: email.trim(),
          password,
          name: name.trim(),
          captchaToken,
        });
        if (result?.session) {
          if (onSignUpSuccess) {
            onSignUpSuccess(result.session);
          } else {
            await onLogin({ email: email.trim(), password });
          }
        } else {
          setSuccessMessage('Account created! Please check your email to confirm your account, then log in.');
          setIsSignUp(false);
          setPassword('');
        }
      } else {
        // Standard Log In
        await onLogin({ email: email.trim(), password, captchaToken });
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
      setCaptchaToken('');
      setCaptchaWidgetKey((key) => key + 1);
    }
  };

  const toggleMode = () => {
    setIsSignUp((prev) => !prev);
    setError('');
    setSuccessMessage('');
    setCaptchaToken('');
    setCaptchaWidgetKey((key) => key + 1);
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8F4] px-4 py-10 dark:bg-stone-950">
      <section className="relative z-10 w-full max-w-md">
        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition hover:text-[#C86D3B] dark:text-stone-400 dark:hover:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <div className="rounded-3xl border border-[#E7E5E0] bg-[#FFFDF9] p-7 shadow-xl shadow-slate-900/5 dark:border-stone-800 dark:bg-stone-900 sm:p-9">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#C86D3B] to-[#E08E55] text-white shadow-lg shadow-[#C86D3B]/25">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                {isSignUp ? 'Create an account' : 'Welcome back'}
              </h1>
              <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
                {isSignUp
                  ? 'Sign up to start organizing your tasks.'
                  : 'Sign in to open your Organix workspace.'}
              </p>
            </div>
          </div>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            {/* Full Name input (only shown in Sign Up mode) */}
            {isSignUp && (
              <div>
                <label
                  htmlFor="signup-name"
                  className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
                >
                  Full name
                </label>
                <div className="relative">
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    placeholder="your name"
                  />
                </div>
              </div>
            )}

            {/* Email input */}
            <div>
              <label
                htmlFor="login-email"
                className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                placeholder="you@example.com"
              />
            </div>

            {/* Password input */}
            <div>
              <label
                htmlFor="login-password"
                className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 pr-12 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                  placeholder={isSignUp ? 'At least 6 characters' : 'Enter your password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus:outline-none dark:hover:bg-stone-800 dark:hover:text-stone-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {turnstileSiteKey ? (
              <div className="flex justify-center">
                <Turnstile
                  key={captchaWidgetKey}
                  siteKey={turnstileSiteKey}
                  onSuccess={setCaptchaToken}
                  onExpire={() => setCaptchaToken('')}
                  onError={() => {
                    setCaptchaToken('');
                    setError('CAPTCHA could not be loaded. Please try again.');
                  }}
                />
              </div>
            ) : (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                CAPTCHA is not configured. Set VITE_TURNSTILE_SITE_KEY to enable sign in.
              </p>
            )}

            {/* Success banner */}
            {successMessage && (
              <p
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                {successMessage}
              </p>
            )}

            {/* Error banner */}
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {error}
              </p>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={isSubmitting || !captchaToken || !turnstileSiteKey}
              className="flex w-full items-center justify-center rounded-xl bg-[#C86D3B] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? isSignUp
                  ? 'Creating account…'
                  : 'Signing in…'
                : isSignUp
                ? 'Create account'
                : 'Log in'}
            </button>
          </form>

          {/* Toggle between Sign In and Sign Up */}
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={toggleMode}
              className="text-sm font-medium text-stone-600 hover:text-[#C86D3B] dark:text-stone-400 dark:hover:text-[#C86D3B]"
            >
              {isSignUp ? (
                <>
                  Already have an account?{' '}
                  <span className="font-semibold text-[#C86D3B] underline underline-offset-4">
                    Sign in
                  </span>
                </>
              ) : (
                <>
                  Don't have an account?{' '}
                  <span className="font-semibold text-[#C86D3B] underline underline-offset-4">
                    Create one
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Decorative illustration */}
      <aside
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-4 z-0 hidden select-none lg:block lg:w-72 xl:right-8 xl:w-84 2xl:right-16 2xl:w-96"
      >
        <img
          src="/login-illustration.png"
          alt=""
          className="h-auto w-full object-contain drop-shadow-sm transition-opacity dark:opacity-85"
          loading="lazy"
        />
      </aside>
    </main>
  );
}