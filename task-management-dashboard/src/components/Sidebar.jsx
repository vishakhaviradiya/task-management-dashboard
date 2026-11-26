import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Users,
  BarChart3,
  Trash2,
  Sparkles,
  X,
} from 'lucide-react';
import { TASK_CATEGORIES, TASK_STATUSES, TASK_PRIORITIES } from '../utils/taskHelpers';

/**
 * Sidebar Navigation Component.
 * Matches the design aesthetics of modern workspace dashboards (Image 1 & 3).
 * 
 * Demonstrates:
 * - NavLink active state highlighting
 * - Conditional rendering for mobile drawer overlay
 * - Category filter fast-selection
 */
export default function Sidebar({
  isOpen,
  onClose,
  selectedCategory,
  onSelectCategory, 
  statusFilter = 'all',       
  onStatusChange,
  priorityFilter = 'all',     
  onPriorityChange,
  deletedTaskCount = 0,
  teamMemberCount = 0,
}) {
  const mainNav = [
    {
      to: '/dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4 transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6" />,
      highlightOnHover: true,
    },
    // { to: '/dashboard', label: 'Tasks', icon: <CheckSquare className="w-4 h-4" /> },
    {
      
      to: '/recycle-bin',
      label: 'Recycle Bin',
      icon: <Trash2 className="w-4 h-4" />,
      badge: deletedTaskCount,
    },
    {
      to: '/calendar',
      label: 'Calendar',
      icon: <Calendar className="w-4 h-4 transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6" />,
      highlightOnHover: true,
    },
    { to: '/team', label: 'Team Member', icon: <Users className="w-4 h-4" />, badge: teamMemberCount },
    {
      to: '/analytics',
      label: 'Analytics',
      icon: <BarChart3 className="w-4 h-4 transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6" />,
      highlightOnHover: true,
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col justify-between transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 flex-1 overflow-y-auto">
          {/* Logo & Close on mobile */}
          <div className="flex items-center justify-between pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/30">
                <Sparkles className="w-5 h-5" />
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Organix<span className="text-indigo-600">.</span>
              </span>
            </div>
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Main Navigation */}
          <div className="mt-6">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3">
              Main Menu
            </span>
            <nav className="mt-3 space-y-1">
              {mainNav.map((item, idx) => (
                <NavLink
                  key={idx}
                  to={item.to}
                  onClick={() => {
                    if (item.to === '/') onSelectCategory('all');
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                      isActive &&
                      (item.to === '/dashboard' ||
                        item.to === '/recycle-bin' ||
                      item.to === '/calendar' ||
                      item.to === '/analytics' ||
                      item.to === '/team')
                        ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                        : `text-slate-600 dark:text-slate-400 ${
                            item.highlightOnHover
                              ? 'hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                          }`
                    } group`
                  }
                >
                  <div className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* 👇 Active Selected Filters Widget (Sirf tab dikhega jab koi filter select hoga) */}
{(selectedCategory !== 'all' || statusFilter !== 'all' || priorityFilter !== 'all') && (
  <div className="mt-5 p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50">
    <div className="flex items-center justify-between mb-2">
      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
        Active Filters
      </span>
      {/* Sabhi filters ek saath clear karne ka button */}
      <button
        onClick={() => {
          onSelectCategory('all');
          onStatusChange('all');
          onPriorityChange('all');
        }}
        className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
      >
        Clear All
      </button>
    </div>

    <div className="space-y-1.5">
      {/* 1. Category Tag (Jab Category select ho) */}
      {selectedCategory !== 'all' && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs shadow-xs">
          <span className="text-slate-500 dark:text-slate-400">Category:</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {TASK_CATEGORIES.find((c) => c.id === selectedCategory)?.label || selectedCategory}
            </span>
            <button
              onClick={() => onSelectCategory('all')}
              className="text-slate-400 hover:text-rose-500 text-sm font-bold ml-1"
              title="Remove category filter"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* 2. Status Tag (Jab Status select ho) */}
      {statusFilter !== 'all' && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs shadow-xs">
          <span className="text-slate-500 dark:text-slate-400">Status:</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {TASK_STATUSES.find((s) => s.id === statusFilter)?.label || statusFilter}
            </span>
            <button
              onClick={() => onStatusChange('all')}
              className="text-slate-400 hover:text-rose-500 text-sm font-bold ml-1"
              title="Remove status filter"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* 3. Priority Tag (Jab Priority select ho) */}
      {priorityFilter !== 'all' && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs shadow-xs">
          <span className="text-slate-500 dark:text-slate-400">Priority:</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">
              {TASK_PRIORITIES.find((p) => p.id === priorityFilter)?.label || priorityFilter}
            </span>
            <button
              onClick={() => onPriorityChange('all')}
              className="text-slate-400 hover:text-rose-500 text-sm font-bold ml-1"
              title="Remove priority filter"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  </div>
)}
        </div>

      </aside>
    </>
  );
}
