import { ArrowRight, CheckCircle2, LayoutDashboard, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const highlights = [
  'Organize work into clear task boards',
  'Track deadlines, priorities, and progress',
  'Keep your team activity in one place',
];

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-8">
        <Link to="/" className="flex items-center gap-3 rounded-xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 text-white shadow-lg shadow-indigo-500/25">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">
            Organix<span className="text-indigo-600">.</span>
          </span>
        </Link>
        <Link
          to="/login"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
        >
          Log in
        </Link>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-80px)] max-w-7xl items-center gap-14 px-6 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-16">
        <section>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:border-indigo-900/70 dark:bg-indigo-950/50 dark:text-indigo-300">
            <Sparkles className="h-4 w-4" />
            A clearer way to work together
          </div>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Make teamwork feel
            <span className="block bg-gradient-to-r from-indigo-600 to-purple-500 bg-clip-text text-transparent">
              less like work.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-400 sm:text-lg">
            Plan tasks, follow progress, and keep your team moving forward—all in one calm,
            organized workspace.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700"
            >
              Open your workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Sign in to continue to your dashboard
            </span>
          </div>
          <ul className="mt-10 space-y-3">
            {highlights.map((highlight) => (
              <li key={highlight} className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                {highlight}
              </li>
            ))}
          </ul>
        </section>

        <section className="relative mx-auto w-full max-w-xl">
          <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-indigo-200/70 via-purple-100/50 to-sky-100/70 blur-2xl dark:from-indigo-950/50 dark:via-purple-950/30 dark:to-sky-950/40" />
          <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-5 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Your workspace
                </p>
                <h2 className="mt-1 text-lg font-bold">Project overview</h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                <LayoutDashboard className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              {[
                ['To do', '08', 'bg-slate-100 dark:bg-slate-800'],
                ['In progress', '05', 'bg-indigo-50 dark:bg-indigo-950/60'],
                ['Completed', '12', 'bg-emerald-50 dark:bg-emerald-950/40'],
              ].map(([label, count, color]) => (
                <div key={label} className={`rounded-2xl p-4 ${color}`}>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-2 text-2xl font-bold">{count}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-3">
              {[
                ['Prepare sprint plan', 'In progress', 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'],
                ['Review project updates', 'To do', 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'],
                ['Share weekly summary', 'Completed', 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'],
              ].map(([title, status, badgeClass]) => (
                <div
                  key={title}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3 dark:border-slate-800"
                >
                  <span className="truncate text-sm font-medium">{title}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${badgeClass}`}>
                    {status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
