import React from 'react';
import { Layers, Clock, CheckCircle2, ListTodo } from 'lucide-react';

/**
 * StatCard Component.
 * Displays metric cards for Total, Pending (To-Do), In Progress, and Completed tasks.
 * 
 * Demonstrates:
 * - Reusable UI component with flexible props
 * - Dynamic color styling based on metric type
 */
export default function StatCard({ type, label, count, onClick, isActive }) {
  const configs = {
    total: {
      icon: <Layers className="w-5 h-5 text-[#C86D3B] dark:text-amber-400" />,
      bg: 'bg-[#FFFDF9] dark:bg-stone-900 border-[#E7E5E0] dark:border-stone-800',
      activeRing: 'ring-2 ring-[#C86D3B] shadow-amber-100 dark:shadow-none',
    },
    todo: {
      icon: <ListTodo className="w-5 h-5 text-stone-600 dark:text-stone-300" />,
      bg: 'bg-[#FAF8F4] dark:bg-stone-900 border-[#E7E5E0] dark:border-stone-800',
      activeRing: 'ring-2 ring-stone-500 shadow-stone-200 dark:shadow-none',
    },
    in_progress: {
      icon: <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400" />,
      bg: 'bg-amber-50/50 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-800/40',
      activeRing: 'ring-2 ring-amber-600 shadow-amber-100 dark:shadow-none',
    },
    done: {
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />,
      bg: 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-800/40',
      activeRing: 'ring-2 ring-emerald-600 shadow-emerald-100 dark:shadow-none',
    },
  };

  const current = configs[type] || configs.total;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={Boolean(isActive)}
      className={`group w-full p-3 text-left rounded-2xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C86D3B] ${
        current.bg
      } ${
        isActive
          ? current.activeRing
          : 'hover:-translate-y-1 hover:border-[#C86D3B]/50 hover:shadow-md dark:hover:border-amber-600/50'
      } shadow-xs`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          {label}
        </span>
        <div className="p-1.5 rounded-xl bg-[#EFECE6]/70 dark:bg-stone-800 shadow-xs transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
          {current.icon}
        </div>
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          {count}
        </span>
        <span className="text-xs text-stone-500 dark:text-stone-400">
          tasks
        </span>
      </div>
    </button>
  );
}
