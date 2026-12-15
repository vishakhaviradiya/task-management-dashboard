import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { updateUserPassword } from '../utils/auth';

const getPasswordChecks = (pwd = '') => [
  { label: '6+ characters', met: pwd.length >= 6 },
  { label: 'Lowercase (a-z)', met: /[a-z]/.test(pwd) },
  { label: 'Number (0-9)', met: /\d/.test(pwd) },
  { label: 'Special character (!@#$...)', met: /[^A-Za-z0-9]/.test(pwd) },
];

export default function ResetPassword({ hasSession = false, onComplete }) {
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!getPasswordChecks(newPassword).every((rule) => rule.met)) {
      setError('Password must be 6+ characters with lowercase, number, and special character.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Wrong password. New password and confirm password do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateUserPassword(newPassword);
      setSuccessMessage('Your password has been updated successfully! Redirecting…');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        if (onComplete) {
          onComplete();
        } else {
          navigate('/dashboard', { replace: true });
        }
      }, 1500);
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : 'Could not update password. Your reset link may have expired.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF8F4] px-4 py-10 dark:bg-stone-950">
      <section className="relative z-10 w-full max-w-md">
        <Link
          to="/login"
          onClick={() => onComplete?.()}
          className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition hover:text-[#C86D3B] dark:text-stone-400 dark:hover:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to login
        </Link>

        <div className="rounded-3xl border border-[#E7E5E0] bg-[#FFFDF9] p-7 shadow-xl shadow-slate-900/5 dark:border-stone-800 dark:bg-stone-900 sm:p-9">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#C86D3B] to-[#E08E55] text-white shadow-lg shadow-[#C86D3B]/25">
              <KeyRound className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                Set new password
              </h1>
              <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
                Enter your new password below.
              </p>
            </div>
          </div>

          {!hasSession ? (
            <div className="mt-8 space-y-4">
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                This password reset link is invalid or has expired. Please request a new reset link from the login page.
              </p>
              <Link
                to="/login"
                onClick={() => onComplete?.()}
                className="flex w-full items-center justify-center rounded-xl bg-[#C86D3B] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E]"
              >
                Go to Login
              </Link>
            </div>
          ) : (
            <form className="mt-8 space-y-4" onSubmit={handleSubmit} noValidate>
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
                >
                  New password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 pr-12 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    placeholder="Min 6 chars (e.g. abc@123)"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((visible) => !visible)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus:outline-none dark:hover:bg-stone-800 dark:hover:text-stone-200"
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="mb-2 block text-sm font-semibold text-stone-700 dark:text-stone-300"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 pr-12 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#C86D3B] focus:ring-4 focus:ring-[#C86D3B]/10 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    placeholder="Re-enter your new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus:outline-none dark:hover:bg-stone-800 dark:hover:text-stone-200"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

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
                disabled={isSubmitting}
                className="flex w-full items-center justify-center rounded-xl bg-[#C86D3B] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Updating password…' : 'Update password'}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
