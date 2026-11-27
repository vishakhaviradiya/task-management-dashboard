import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ArrowLeft } from 'lucide-react';

/**
 * NotFound Component (404 Page).
 * Renders for unmatched paths.
 */
export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <div className="w-20 h-20 rounded-3xl bg-[#EFECE6] dark:bg-amber-950/60 text-[#C86D3B] dark:text-amber-400 flex items-center justify-center mb-6 shadow-sm">
        <HelpCircle className="w-10 h-10" />
      </div>
      <h1 className="text-3xl font-extrabold text-stone-900 dark:text-stone-100">
        404 - Page Not Found
      </h1>
      <p className="text-sm text-stone-500 dark:text-stone-400 max-w-sm mt-2 leading-relaxed">
        The dashboard view or task resource you are trying to visit does not exist.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] shadow-md shadow-indigo-500/25 transition active:scale-95"
      >
        <ArrowLeft className="w-4 h-4" />
        Return to Dashboard
      </Link>
    </div>
  );
}
