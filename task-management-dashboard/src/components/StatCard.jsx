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
      icon: <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />,
      bg: 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200/60 dark:border-indigo-800/40',
      activeRing: 'ring-2 ring-indigo-500 shadow-indigo-100 dark:shadow-none',
    },
    todo: {
      icon: <ListTodo className="w-5 h-5 text-purple-600 dark:text-purple-400" />,
      bg: 'bg-purple-50/70 dark:bg-purple-950/40 border-purple-200/60 dark:border-purple-800/40',
      activeRing: 'ring-2 ring-purple-500 shadow-purple-100 dark:shadow-none',
    },
    in_progress: {
      icon: <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />,
      bg: 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-800/40',
      activeRing: 'ring-2 ring-blue-500 shadow-blue-100 dark:shadow-none',
    },
    done: {
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      bg: 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-800/40',
      activeRing: 'ring-2 ring-emerald-500 shadow-emerald-100 dark:shadow-none',
    },
  };

  const current = configs[type] || configs.total;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={Boolean(isActive)}
      className={`group w-full p-4 text-left rounded-2xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        current.bg
      } ${
        isActive
          ? current.activeRing
          : 'hover:-translate-y-1 hover:border-indigo-300 hover:shadow-lg dark:hover:border-indigo-600/50'
      } shadow-sm`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 shadow-xs transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
          {current.icon}
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {count}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          tasks
        </span>
      </div>
    </button>
  );
}
