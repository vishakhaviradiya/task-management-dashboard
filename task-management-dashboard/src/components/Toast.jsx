import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

/**
 * Toast Notification Component.
 * Positioned prominently in the TOP-CENTER of the screen for maximum visibility.
 * 
 * Demonstrates:
 * - Dynamic color & border styling based on notification type
 * - Centered positioning: top-6 left-1/2 -translate-x-1/2
 * - Auto-dismiss and manual dismiss
 * - High z-index (z-[9999]) overlaying all views and modals
 */
export default function Toast({ toast, onClose }) {
  if (!toast || !toast.title) return null;

  const typeConfig = {
    success: {
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />,
      style: 'border-emerald-500/40 bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 shadow-2xl shadow-emerald-500/15 ring-1 ring-emerald-500/20',
      badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    },
    error: {
      icon: <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />,
      style: 'border-rose-500/40 bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 shadow-2xl shadow-rose-500/15 ring-1 ring-rose-500/20',
      badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
    },
    info: {
      icon: <Info className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />,
      style: 'border-indigo-500/40 bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 shadow-2xl shadow-indigo-500/15 ring-1 ring-indigo-500/20',
      badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
    },
  };

  const current = typeConfig[toast.type] || typeConfig.info;

  return (
    <aside
      aria-label="Notification alerts"
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-2 max-w-md w-[92%] sm:w-full transition-all duration-300 pointer-events-auto"
    >
      <div
        className={`flex items-start gap-3.5 p-4 sm:p-4.5 rounded-2xl border shadow-2xl backdrop-blur-lg transition-all ${current.style}`}
      >
        {current.icon}
        <div className="flex-1 min-w-0">
          <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            {toast.title}
          </h4>
          {toast.message && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              {toast.message}
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          aria-label="Close notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
