import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const highlights = [
  'Organize work into clear task boards',
  'Track deadlines, priorities, and progress',
  'Keep your team activity in one place',
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-8">
        <Link to="/" className="flex items-center gap-3 rounded-xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#C86D3B] to-[#E08E55] text-white shadow-lg shadow-[#C86D3B]/25">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">
            Organix<span className="text-[#C86D3B]">.</span>
          </span>
        </Link>
        <Link
          to="/login"
          className="rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:border-indigo-200 hover:text-[#C86D3B] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-[#C86D3B] dark:hover:text-indigo-400"
        >
          Log in
        </Link>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-80px)] max-w-7xl items-center gap-12 px-6 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-16">
        <section>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-[#EFECE6] px-3.5 py-2 text-xs font-semibold text-[#9E4F24] dark:border-indigo-900/70 dark:bg-amber-950/50 dark:text-amber-300">
            <Sparkles className="h-4 w-4" />
            A clearer way to work together
          </div>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Make teamwork feel
            <span className="block bg-gradient-to-r from-indigo-600 to-purple-500 bg-clip-text text-transparent">
              less like work.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-stone-600 dark:text-stone-400 sm:text-lg">
            Plan tasks, follow progress, and keep your team moving forward—all in one calm,
            organized workspace.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-[#C86D3B] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-[#B45D2E]"
            >
              Open your workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-sm text-stone-500 dark:text-stone-400">
              Sign in to continue to your dashboard
            </span>
          </div>
          <ul className="mt-10 space-y-3">
            {highlights.map((highlight) => (
              <li key={highlight} className="flex items-center gap-3 text-sm text-stone-600 dark:text-stone-300">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                {highlight}
              </li>
            ))}
          </ul>
        </section>

        <section className="relative flex items-center justify-center">
          <div className="absolute -inset-6 rounded-full bg-gradient-to-tr from-amber-200/40 via-purple-100/30 to-indigo-100/40 blur-3xl dark:from-amber-950/20 dark:via-purple-950/20 dark:to-indigo-950/20" />
          <div className="relative overflow-hidden rounded-3xl border border-stone-200/70 bg-[#FFFDF9]/60 p-2 shadow-2xl shadow-stone-900/10 backdrop-blur-sm dark:border-stone-800 dark:bg-stone-900/60">
            <img
              src="/hero-illustration.jpg"
              alt="Organix Workspace Illustration"
              className="h-auto w-full rounded-2xl object-cover shadow-sm transition-transform duration-500 hover:scale-[1.02]"
              loading="eager"
            />
          </div>
        </section>
      </main>
    </div>
  );
}
