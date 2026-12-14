import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  ArrowLeft,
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
  activeProject = null,
  isAdmin = false,
}) {
  const projectBasePath = activeProject ? `/project/${activeProject.id}` : null;

  const mainNav = projectBasePath
    ? [
        {
          to: projectBasePath,
          label: 'Tasks / Board',
          end: true,
          icon: <LayoutDashboard className="w-4 h-4 transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6" />,
          highlightOnHover: true,
        },
        {
          to: `${projectBasePath}/calendar`,
          label: 'Calendar',
          icon: <Calendar className="w-4 h-4 transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6" />,
          highlightOnHover: true,
        },
        {
          to: `${projectBasePath}/analytics`,
          label: 'Analytics',
          icon: <BarChart3 className="w-4 h-4 transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6" />,
          highlightOnHover: true,
        },
        {
          to: `${projectBasePath}/recycle-bin`,
          label: 'Recycle Bin',
          icon: <Trash2 className="w-4 h-4" />,
          badge: deletedTaskCount,
        },
        {
          to: `${projectBasePath}/members`,
          label: 'Members',
          icon: <Users className="w-4 h-4" />,
          badge: teamMemberCount,
        },
      ]
    : [
        {
          to: '/projects',
          label: 'Projects',
          icon: <FolderKanban className="w-4 h-4 transition-transform duration-200 ease-out group-hover:scale-110 group-hover:-rotate-6" />,
          highlightOnHover: true,
        },
        ...(isAdmin
          ? [{ to: '/team', label: 'Team Member', icon: <Users className="w-4 h-4" />, badge: teamMemberCount }]
          : []),
      ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-stone-900/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-64 bg-[#EFECE6] dark:bg-stone-900 border-r border-[#E7E5E0] dark:border-stone-800 flex flex-col justify-between transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 flex-1 overflow-y-auto">
          {/* Logo & Close on mobile */}
          <div className="flex items-center justify-between pb-6 border-b border-[#E2DFD7] dark:border-stone-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#C86D3B] to-[#E08E55] flex items-center justify-center text-white shadow-md shadow-[#C86D3B]/25">
                <Sparkles className="w-5 h-5" />
              </div>
              <span className="text-lg font-bold tracking-tight text-stone-900 dark:text-stone-100">
                Organix<span className="text-[#C86D3B]">.</span>
              </span>
            </div>
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-stone-500 hover:text-stone-700 dark:hover:text-stone-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Back to Projects + Active Project Banner (Azure DevOps style) */}
          {activeProject && (
            <div className="mt-5 space-y-2">
              <NavLink
                to="/projects"
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-stone-500 transition hover:text-[#C86D3B] dark:text-stone-400 dark:hover:text-amber-400"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Projects</span>
              </NavLink>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-2.5 dark:border-stone-700 dark:bg-stone-800">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100/80 text-[#C86D3B] dark:bg-amber-950/60 dark:text-amber-400">
                  <FolderKanban className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    Project
                  </p>
                  <p className="truncate text-xs font-bold text-stone-900 dark:text-stone-100">
                    {activeProject.name}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Main Navigation */}
          <div className="mt-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 px-3">
              {activeProject ? 'Project Menu' : 'Workspace'}
            </span>
            <nav className="mt-3 space-y-1">
              {mainNav.map((item, idx) => (
                <NavLink
                  key={idx}
                  to={item.to}
                  end={item.end}
                  onClick={() => {
                    if (item.to === '/') onSelectCategory('all');
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                      isActive
                        ? 'bg-[#FFFDF9] text-[#C86D3B] shadow-xs border border-[#E7E5E0] dark:bg-stone-800 dark:text-amber-400 dark:border-stone-700'
                        : `text-stone-600 dark:text-stone-400 ${
                            item.highlightOnHover
                              ? 'hover:bg-[#FFFDF9]/75 hover:text-[#C86D3B] dark:hover:bg-stone-800/70 dark:hover:text-amber-400'
                              : 'hover:bg-[#FFFDF9]/75 dark:hover:bg-stone-800/60 hover:text-stone-900 dark:hover:text-stone-200'
                          }`
                    } group`
                  }
                >
                  <div className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#FFFDF9] border border-[#E7E5E0] dark:bg-stone-800 dark:border-stone-700 text-stone-600 dark:text-stone-400">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* 👇 Active Selected Filters Widget (Sirf tab dikhega jab project open ho aur koi filter select ho) */}
{activeProject && (selectedCategory !== 'all' || statusFilter !== 'all' || priorityFilter !== 'all') && (
  <div className="mt-5 p-3 rounded-2xl bg-[#FFFDF9]/80 dark:bg-stone-800/60 border border-[#E7E5E0] dark:border-stone-700">
    <div className="flex items-center justify-between mb-2">
      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-700 dark:text-stone-200">
        Active Filters
      </span>
      {/* Sabhi filters ek saath clear karne ka button */}
      <button
        onClick={() => {
          onSelectCategory('all');
          onStatusChange('all');
          onPriorityChange('all');
        }}
        className="text-[10px] text-[#C86D3B] dark:text-amber-400 hover:underline font-semibold"
      >
        Clear All
      </button>
    </div>

    <div className="space-y-1.5">
      {/* 1. Category Tag (Jab Category select ho) */}
      {selectedCategory !== 'all' && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 text-xs shadow-xs">
          <span className="text-stone-500 dark:text-stone-400">Category:</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-stone-800 dark:text-stone-200">
              {TASK_CATEGORIES.find((c) => c.id === selectedCategory)?.label || selectedCategory}
            </span>
            <button
              onClick={() => onSelectCategory('all')}
              className="text-stone-400 hover:text-rose-500 text-sm font-bold ml-1"
              title="Remove category filter"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* 2. Status Tag (Jab Status select ho) */}
      {statusFilter !== 'all' && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 text-xs shadow-xs">
          <span className="text-stone-500 dark:text-stone-400">Status:</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-stone-800 dark:text-stone-200">
              {TASK_STATUSES.find((s) => s.id === statusFilter)?.label || statusFilter}
            </span>
            <button
              onClick={() => onStatusChange('all')}
              className="text-stone-400 hover:text-rose-500 text-sm font-bold ml-1"
              title="Remove status filter"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* 3. Priority Tag (Jab Priority select ho) */}
      {priorityFilter !== 'all' && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 text-xs shadow-xs">
          <span className="text-stone-500 dark:text-stone-400">Priority:</span>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-stone-800 dark:text-stone-200 capitalize">
              {TASK_PRIORITIES.find((p) => p.id === priorityFilter)?.label || priorityFilter}
            </span>
            <button
              onClick={() => onPriorityChange('all')}
              className="text-stone-400 hover:text-rose-500 text-sm font-bold ml-1"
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
