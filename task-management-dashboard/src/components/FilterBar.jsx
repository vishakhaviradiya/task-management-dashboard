import React from 'react';
import { ArrowUpDown, Kanban, Table, RotateCcw, ChevronDown, User } from 'lucide-react';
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
  assigneeFilter = 'all',
  onAssigneeChange,
  assigneeOptions = [],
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
    <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-[#E7E5E0] dark:border-stone-800 rounded-2xl px-3.5 py-3 shadow-xs flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
      {/* Left side: View switcher & Filter Dropdowns */}
      <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 min-w-0">
        {/* Board vs Table View Toggle */}
        <div className="flex items-center shrink-0 bg-[#EFECE6] dark:bg-stone-800 p-1 rounded-xl border border-[#E7E5E0] dark:border-stone-700/60">
          <button
            onClick={() => onViewModeChange('board')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${viewMode === 'board'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Board
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${viewMode === 'list'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Table className="w-3.5 h-3.5" />
            List
          </button>
        </div>

        {/* Status Filter */}
        <div className="relative inline-flex items-center shrink-0">
          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="appearance-none pl-2.5 pr-7 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
        </div>

        {/* Priority Filter */}
        <div className="relative inline-flex items-center shrink-0">
          <select
            value={priorityFilter}
            onChange={(e) => onPriorityChange(e.target.value)}
            className="appearance-none pl-2.5 pr-7 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
        </div>

        {/* Category Filter */}
        <div className="relative inline-flex items-center shrink-0">
          <select
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="appearance-none pl-2.5 pr-7 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
          >
            <option value="all">All Categories</option>
            {TASK_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
        </div>

        {/* Assignee Filter Dropdown (shows each person's name + task count) */}
        {onAssigneeChange && (
          <div className="relative inline-flex items-center min-w-0">
            <User
              className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${
                assigneeFilter !== 'all'
                  ? 'text-[#C86D3B] dark:text-amber-400'
                  : 'text-stone-400'
              }`}
            />
            <select
              value={assigneeFilter}
              onChange={(e) => onAssigneeChange(e.target.value)}
              aria-label="Filter by assignee"
              className={`appearance-none max-w-[165px] truncate pl-7 pr-7 py-1.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer ${
                assigneeFilter !== 'all'
                  ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 font-semibold'
                  : 'border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-stone-700 dark:text-stone-300'
              }`}
            >
              <option value="all">All Assignees ({totalCount})</option>
              {assigneeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.count})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
          </div>
        )}

        {/* Reset Filter Button */}
        {hasActiveFilters && (
          <button
            onClick={onResetFilters}
            className="shrink-0 flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 px-2 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition whitespace-nowrap"
            title="Reset all filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Right side: Sorting & Count */}
      <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E7E5E0] dark:border-stone-800">
        <span className="text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap">
          Showing <span className="font-semibold text-stone-800 dark:text-stone-200">{filteredCount}</span> of {totalCount}
        </span>

        {/* Sort by Due Date (Hidden in list view where column header sorting is used) */}
        {viewMode !== 'list' && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            <div className="relative inline-flex items-center">
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value)}
                className="appearance-none pl-2.5 pr-7 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/80 bg-[#FAF8F4] dark:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
              >
                <option value="due_date_asc">Due Date (Earliest first)</option>
                <option value="due_date_desc">Due Date (Latest first)</option>
                <option value="priority">Priority (High to Low)</option>
                <option value="title_asc">Title (A - Z)</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
