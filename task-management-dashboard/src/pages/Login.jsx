import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, MailCheck, Sparkles } from 'lucide-react';
import { Turnstile } from '@marsidev/react-turnstile';
import { Link } from 'react-router-dom';
import { lookupRegisteredEmail, requestPasswordReset, resendSignUpOtp, signUp, verifyEmailOtp } from '../utils/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_OTP_ATTEMPTS = 3;

const getPasswordChecks = (pwd = '') => [
  { label: '6+ characters', met: pwd.length >= 6 },
  { label: 'Lowercase (a-z)', met: /[a-z]/.test(pwd) },
  { label: 'Number (0-9)', met: /\d/.test(pwd) },
  { label: 'Special character (!@#$...)', met: /[^A-Za-z0-9]/.test(pwd) },
];

export default function Login({ onLogin, onSignUpSuccess }) {
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const [isSignUp, setIsSignUp] = useState(false);
  const [isSignUpEmailVerified, setIsSignUpEmailVerified] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [forgotStep, setForgotStep] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const isOtpLocked = otpAttempts >= MAX_OTP_ATTEMPTS;

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((sec) => sec - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const enterOtpStep = (targetEmail, message) => {
    setPendingEmail(targetEmail);
    setOtpCode('');
    setOtpAttempts(0);
    setOtpStep(true);
    setError('');
    setSuccessMessage(message);
    setResendCooldown(60);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    const cleanEmail = email.trim();
    const isValidEmail = Boolean(cleanEmail && EMAIL_REGEX.test(cleanEmail));

    // Step 1 of Sign Up: verify email format & check if account already exists
    if (isSignUp && !isSignUpEmailVerified) {
      if (!isValidEmail) {
        setError('Wrong email. Please enter a valid email address.');
        return;
      }
      setIsSubmitting(true);
      try {
        const alreadyExists = await lookupRegisteredEmail(cleanEmail);
        if (alreadyExists === true) {
          setError('This account already exists. Please sign in.');
          return;
        }
        setIsSignUpEmailVerified(true);
        setSuccessMessage('Email available! Enter your full name and password to continue.');
      } catch {
        setError('Could not verify email. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const validationErrors = [];
    if (!isValidEmail) {
      validationErrors.push('Wrong email. Please enter a valid email address.');
    }
    if (isSignUp) {
      if (!name.trim()) {
        validationErrors.push('Please enter your full name.');
      }
      const allPassed = getPasswordChecks(password).every((rule) => rule.met);
      if (!allPassed) {
        validationErrors.push('Password must be 6+ characters with lowercase, number, and special character.');
      }
      if (!confirmPassword) {
        validationErrors.push('Please confirm your password.');
      } else if (password !== confirmPassword) {
        validationErrors.push('Passwords do not match. Please enter the same password.');
      }
    } else if (!password || password.length < 6) {
      validationErrors.push('Wrong password. Password must be at least 6 characters long.');
    }

    if (validationErrors.length > 0) {
      setError(validationErrors.join('\n'));
      return;
    }
    if (!captchaToken) {
      setError('Please complete the CAPTCHA before continuing.');
      return;
    }
    setIsSubmitting(true);

    try {
      if (isSignUp) {
        // 1. Create account in Supabase (profile row is created automatically)
        const result = await signUp({
          email: cleanEmail,
          password,
          name: name.trim(),
          captchaToken,
        });
        if (result?.session) {
          if (onSignUpSuccess) {
            onSignUpSuccess(result.session);
          } else {
            await onLogin({ email: cleanEmail, password });
          }
        } else {
          enterOtpStep(
            cleanEmail,
            `We sent a 8-digit OTP to ${cleanEmail}. Enter it below to verify your account.`
          );
          setIsSignUp(false);
          setIsSignUpEmailVerified(false);
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        // Standard Log In
        await onLogin({ email: cleanEmail, password, captchaToken });
      }
    } catch (authError) {
      const msg = authError instanceof Error ? authError.message : 'Authentication failed. Please try again.';
      const lowerMsg = msg.toLowerCase();
      if (lowerMsg.includes('email not confirmed')) {
        enterOtpStep(
          email.trim(),
          `Your email ${email.trim()} is not verified yet. Enter your OTP or click Resend OTP.`
        );
      } else if (lowerMsg.includes('invalid login credentials')) {
        setError('Wrong email or password. Please check your credentials and try again.');
      } else {
        setError(msg);
      }
    } finally {
      setIsSubmitting(false);
      setCaptchaToken('');
      setCaptchaWidgetKey((key) => key + 1);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    if (isOtpLocked) {
      setError('Too many wrong OTP attempts (3/3). Please click Resend OTP to get a new code.');
      return;
    }

    const cleanOtp = otpCode.trim();
    if (cleanOtp.length < 8) {
      setError('Please enter the 8-digit OTP sent to your email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await verifyEmailOtp({ email: pendingEmail, token: cleanOtp });
      if (session && onSignUpSuccess) {
        onSignUpSuccess(session);
      } else {
        setOtpStep(false);
        setOtpCode('');
        setOtpAttempts(0);
        setSuccessMessage('Email verified! You can now log in with your email and password.');
      }
    } catch (otpError) {
      const nextAttempts = otpAttempts + 1;
      setOtpAttempts(nextAttempts);
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        setError('Too many wrong OTP attempts (3/3). Please click Resend OTP to get a new code.');
      } else {
        const baseMsg = otpError instanceof Error ? otpError.message : 'Invalid or expired OTP. Please try again.';
        const remaining = MAX_OTP_ATTEMPTS - nextAttempts;
        setError(`${baseMsg} (${remaining} attempt${remaining === 1 ? '' : 's'} left)`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setSuccessMessage('');
    if (!pendingEmail) {
      setError('Email address is missing. Please go back to login and try again.');
      return;
    }
    if (turnstileSiteKey && !captchaToken) {
      setError('Please complete the CAPTCHA above before resending the OTP.');
      return;
    }

    setIsSubmitting(true);
    try {
      await resendSignUpOtp({ email: pendingEmail, captchaToken });
      setOtpAttempts(0);
      setOtpCode('');
      setSuccessMessage(`A new OTP has been sent to ${pendingEmail}. Please check your inbox and Spam folder.`);
      setResendCooldown(60);
    } catch (resendError) {
      const msg = resendError instanceof Error ? resendError.message : 'Failed to resend OTP.';
      const waitMatch = msg.match(/after\s+(\d+)\s+second/i);
      if (waitMatch) {
        const waitSec = Number(waitMatch[1]);
        if (!Number.isNaN(waitSec) && waitSec > 0) {
          setResendCooldown(waitSec);
        }
      }
      setError(msg);
    } finally {
      setIsSubmitting(false);
      setCaptchaToken('');
      setCaptchaWidgetKey((key) => key + 1);
    }
  };

  const handleForgotSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setError('Wrong email. Please enter a valid email address.');
      return;
    }
    if (turnstileSiteKey && !captchaToken) {
      setError('Please complete the CAPTCHA before continuing.');
      return;
    }

    setIsSubmitting(true);
    try {
      await requestPasswordReset({ email: cleanEmail, captchaToken });
      setSuccessMessage(
        `Password reset link sent to ${cleanEmail}. Check your inbox (and Spam folder) and click the link to set a new password.`
      );
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Failed to send reset link.');
    } finally {
      setIsSubmitting(false);
      setCaptchaToken('');
      setCaptchaWidgetKey((key) => key + 1);
    }
  };

  const toggleMode = (event) => {
    event?.preventDefault();
    setIsSignUp((prev) => !prev);
    setIsSignUpEmailVerified(false);
    setConfirmPassword('');
    setShowConfirmPassword(false);
    setOtpStep(false);
    setForgotStep(false);
    setOtpCode('');
    setOtpAttempts(0);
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
              {otpStep ? (
                <MailCheck className="h-6 w-6" />
              ) : forgotStep ? (
                <KeyRound className="h-6 w-6" />
              ) : (
                <Sparkles className="h-6 w-6" />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                {otpStep
                  ? 'Verify your email'
                  : forgotStep
                    ? 'Forgot password'
                    : isSignUp
                      ? 'Create an account'
                      : 'Welcome back'}
              </h1>
              <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
                {otpStep
                  ? `Enter the 6-digit code sent to ${pendingEmail}`
                  : forgotStep
                    ? 'Enter your email to receive a password reset link.'
                    : isSignUp
                      ? 'Sign up to start organizing your tasks.'
                      : 'Sign in to open your Organix workspace.'}
              </p>
            </div>
          </div>

          {forgotStep ? (
            <form className="mt-8 space-y-4" onSubmit={handleForgotSubmit} noValidate>
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
                >
                  Email address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                  placeholder="you@example.com"
                />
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
                  CAPTCHA is not configured. Set VITE_TURNSTILE_SITE_KEY to continue.
                </p>
              )}

              {successMessage && (
                <p
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  {successMessage}
                </p>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || (turnstileSiteKey && !captchaToken)}
                className="flex w-full items-center justify-center rounded-xl bg-[#C86D3B] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Sending reset link…' : 'Send reset link'}
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setForgotStep(false);
                    setError('');
                    setSuccessMessage('');
                    setCaptchaToken('');
                    setCaptchaWidgetKey((key) => key + 1);
                  }}
                  className="text-xs font-medium text-stone-500 hover:text-[#C86D3B] dark:text-stone-400 dark:hover:text-[#C86D3B]"
                >
                  Back to login
                </button>
              </div>
            </form>
          ) : otpStep ? (
            <form className="mt-8 space-y-4" onSubmit={handleVerifyOtp}>
              <div>
                <label
                  htmlFor="login-otp"
                  className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
                >
                  6-digit OTP code
                </label>
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  required
                  disabled={isOtpLocked || isSubmitting}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\s+/g, ''))}
                  className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 text-center font-mono text-lg tracking-[0.35em] text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:disabled:bg-stone-800"
                  placeholder="12345678"
                />
              </div>

              {turnstileSiteKey && (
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
              )}

              {successMessage && (
                <p
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  {successMessage}
                </p>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isOtpLocked || otpCode.trim().length < 6}
                className="flex w-full items-center justify-center rounded-xl bg-[#C86D3B] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isOtpLocked ? 'Resend OTP Required' : isSubmitting ? 'Verifying…' : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isSubmitting || resendCooldown > 0}
                  className="font-semibold text-[#C86D3B] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(false);
                    setOtpCode('');
                    setOtpAttempts(0);
                    setError('');
                    setSuccessMessage('');
                  }}
                  className="font-medium text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                >
                  Back to login
                </button>
              </div>
            </form>
          ) : (
            <form className="mt-8 space-y-4" onSubmit={handleSubmit} noValidate>
              {/* Email input */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Email address
                  </label>
                  {isSignUp && isSignUpEmailVerified && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSignUpEmailVerified(false);
                        setConfirmPassword('');
                        setShowConfirmPassword(false);
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="text-xs font-semibold text-[#C86D3B] hover:underline dark:text-amber-400"
                    >
                      Change email
                    </button>
                  )}
                </div>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  readOnly={isSignUp && isSignUpEmailVerified}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full rounded-xl border border-[#E7E5E0] px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:text-stone-100 ${
                    isSignUp && isSignUpEmailVerified
                      ? 'bg-[#FAF8F4] text-stone-600 dark:bg-stone-800/70 dark:text-stone-300'
                      : 'bg-[#FFFDF9] dark:bg-stone-950'
                  }`}
                  placeholder="you@example.com"
                />
              </div>

              {/* Full Name input (shown in Sign Up mode only after email verification) */}
              {isSignUp && isSignUpEmailVerified && (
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

              {/* Password input (hidden during Sign Up step 1 email check) */}
              {(!isSignUp || isSignUpEmailVerified) && (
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
                      placeholder={isSignUp ? 'Min 6 chars (e.g. abc@123)' : 'Enter your password'}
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
              )}

              {/* Confirm Password input (shown in Sign Up step 2) */}
              {isSignUp && isSignUpEmailVerified && (
                <div>
                  <label
                    htmlFor="signup-confirm-password"
                    className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 pr-12 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                      placeholder="Re-enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((visible) => !visible)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus:outline-none dark:hover:bg-stone-800 dark:hover:text-stone-200"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {(!isSignUp || isSignUpEmailVerified) && (
                turnstileSiteKey ? (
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
                )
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
                  className="whitespace-pre-line rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  {error}
                </p>
              )}

              {/* Side-by-side Sign in & Sign up buttons */}
              <div className="grid grid-cols-2 gap-3">
                {isSignUp ? (
                  <>
                    <button
                      key="signup-back-to-signin"
                      type="button"
                      onClick={toggleMode}
                      disabled={isSubmitting}
                      className="flex w-full items-center justify-center rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-4 py-3 text-sm font-semibold text-stone-700 transition hover:border-[#C86D3B]/50 hover:text-[#C86D3B] disabled:cursor-not-allowed disabled:opacity-60 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:text-[#C86D3B]"
                    >
                      Sign in
                    </button>
                    <button
                      key="signup-submit-btn"
                      type="submit"
                      disabled={
                        isSubmitting ||
                        (isSignUpEmailVerified && (!captchaToken || !turnstileSiteKey))
                      }
                      className="flex w-full items-center justify-center rounded-xl bg-[#C86D3B] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSignUpEmailVerified
                        ? isSubmitting
                          ? 'Signing up…'
                          : 'Sign up'
                        : isSubmitting
                          ? 'Checking…'
                          : 'Continue'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      key="signin-submit-btn"
                      type="submit"
                      disabled={isSubmitting || !captchaToken || !turnstileSiteKey}
                      className="flex w-full items-center justify-center rounded-xl bg-[#C86D3B] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSubmitting ? 'Signing in…' : 'Sign in'}
                    </button>
                    <button
                      key="signin-switch-to-signup"
                      type="button"
                      onClick={toggleMode}
                      disabled={isSubmitting}
                      className="flex w-full items-center justify-center rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-4 py-3 text-sm font-semibold text-stone-700 transition hover:border-[#C86D3B]/50 hover:text-[#C86D3B] disabled:cursor-not-allowed disabled:opacity-60 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:text-[#C86D3B]"
                    >
                      Sign up
                    </button>
                  </>
                )}
              </div>

              {!isSignUp && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep(true);
                      setError('');
                      setSuccessMessage('');
                      setCaptchaToken('');
                      setCaptchaWidgetKey((key) => key + 1);
                    }}
                    className="text-sm font-semibold text-[#C86D3B] hover:underline underline-offset-4"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </form>
          )}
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
    </main >
  );
}