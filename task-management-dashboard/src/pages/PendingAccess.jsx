import { Clock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';

export default function PendingAccess({ user, onLogout, onRefresh }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8F4] px-4 py-10 dark:bg-stone-950">
      <section className="w-full max-w-md rounded-3xl border border-[#E7E5E0] bg-[#FFFDF9] p-8 text-center shadow-xl shadow-slate-900/5 dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-[#C86D3B] dark:bg-amber-950/60 dark:text-amber-400">
          <Clock className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          Waiting for team access
        </h1>

        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Your account is verified, but you haven&apos;t been added as a team member yet.
        </p>

        <div className="mt-5 rounded-2xl border border-[#E7E5E0] bg-[#FAF8F4] px-4 py-3 text-left dark:border-stone-800 dark:bg-stone-950">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#C86D3B]" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                Ask your Admin to add this email:
              </p>
              <p className="mt-0.5 truncate text-xs font-mono text-stone-600 dark:text-stone-400">
                {user?.email || 'No email'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onRefresh || (() => window.location.reload())}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:border-[#C86D3B]/50 hover:text-[#C86D3B] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
          >
            <RefreshCw className="h-4 w-4" />
            Check again
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#C86D3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B45D2E]"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </section>
    </main>
  );
}
