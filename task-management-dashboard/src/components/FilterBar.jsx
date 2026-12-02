import React from 'react';
import { Filter, ArrowUpDown, Kanban, Table, RotateCcw, ChevronDown, User } from 'lucide-react';
import { TASK_STATUSES, TASK_PRIORITIES, TASK_CATEGORIES } from '../utils/taskHelpers';

/**
 * FilterBar Component.
 * Enables granular filtering by Status, Priority, Category, and sorting by Due Date.
 * Also toggles view layout between Kanban Board and Table/List view.
 * 
 * Demonstrates:
 * - Props and callback invocation for lifting filter state up to Dashboard.
 * - Conditional rendering of active filter badges and reset button.
 */
export default function FilterBar({
  statusFilter,
  onStatusChange,
  priorityFilter,
  onPriorityChange,
  categoryFilter,
  onCategoryChange,
  onlyMyTasks = false,
  onToggleMyTasks,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  onResetFilters,
  hasActiveFilters,
  filteredCount,
  totalCount,
}) {
  return (
    <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-[#E7E5E0] dark:border-stone-800 rounded-2xl p-4 shadow-xs space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-4">
      {/* Left side: View switcher & Filter Dropdowns */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Board vs Table View Toggle */}
        <div className="flex items-center bg-[#EFECE6] dark:bg-stone-800 p-1 rounded-xl border border-[#E7E5E0] dark:border-stone-700/60">
          <button
            onClick={() => onViewModeChange('board')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${viewMode === 'board'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Board
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${viewMode === 'list'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Table className="w-3.5 h-3.5" />
            List
          </button>
        </div>

        {/* Status Filter */}
        <div className="relative inline-flex items-center">
          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="appearance-none pl-3 pr-9 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3.5 pointer-events-none" />
        </div>

        {/* Priority Filter */}
        <div className="relative inline-flex items-center">
          <select
            value={priorityFilter}
            onChange={(e) => onPriorityChange(e.target.value)}
            className="appearance-none pl-3 pr-9 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3.5 pointer-events-none" />
        </div>

        {/* Category Filter */}
        <div className="relative inline-flex items-center">
          <select
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="appearance-none pl-3 pr-9 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
          >
            <option value="all">All Categories</option>
            {TASK_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3.5 pointer-events-none" />
        </div>

        {/* My Tasks (Assigned to Me) Toggle Button */}
        {onToggleMyTasks && (
          <button
            type="button"
            onClick={onToggleMyTasks}
            aria-pressed={onlyMyTasks}
            title="Show only tasks assigned to me"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              onlyMyTasks
                ? 'bg-[#C86D3B] text-white border-[#C86D3B] shadow-xs'
                : 'bg-[#FAF8F4] dark:bg-stone-800 border-[#E7E5E0] dark:border-stone-700/80 text-stone-700 dark:text-stone-300 hover:border-[#C86D3B]/50 hover:text-[#C86D3B] dark:hover:text-amber-400'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>My Tasks</span>
          </button>
        )}

        {/* Reset Filter Button */}
        {hasActiveFilters && (
          <button
            onClick={onResetFilters}
            className="flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition"
            title="Reset all filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Right side: Sorting & Count */}
      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E7E5E0] dark:border-stone-800">
        <span className="text-xs text-stone-500 dark:text-stone-400">
          Showing <span className="font-semibold text-stone-800 dark:text-stone-200">{filteredCount}</span> of {totalCount} tasks
        </span>

        {/* Sort by Due Date (Hidden in list view where column header sorting is used) */}
        {viewMode !== 'list' && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300">
            <ArrowUpDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            <div className="relative inline-flex items-center">
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value)}
                className="appearance-none pl-2.5 pr-8 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
              >
                <option value="due_date_asc">Due Date (Earliest first)</option>
                <option value="due_date_desc">Due Date (Latest first)</option>
                <option value="priority">Priority (High to Low)</option>
                <option value="title_asc">Title (A - Z)</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3 pointer-events-none" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
