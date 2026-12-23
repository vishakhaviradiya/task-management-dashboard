import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Kanban, Table, RotateCcw, ChevronDown } from 'lucide-react';
import { TASK_STATUSES, TASK_PRIORITIES, TASK_CATEGORIES } from '../utils/taskHelpers';

function FilterDropdown({ value, options, onChange, widthClass, ariaLabel, highlight = true }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const selectedOption = options.find((option) => option.value === value);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [isOpen]);

  const isActive = highlight && value !== 'all';
  return (
    <div className={`relative inline-flex shrink-0 ${widthClass}`} ref={dropdownRef}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`relative flex h-8 w-full min-w-0 items-center rounded-xl border pl-2.5 pr-7 text-left text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 ${
          isActive
            ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
            : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-700 dark:border-stone-700/80 dark:bg-stone-800 dark:text-stone-300'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{selectedOption?.label || value}</span>
        <ChevronDown className="absolute right-2 h-3.5 w-3.5 text-stone-400" />
      </button>
      {isOpen && (
        <div role="listbox" aria-label={ariaLabel} className="absolute left-0 top-full z-50 mt-1 max-h-56 w-[180px] overflow-y-auto rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] py-1 shadow-lg dark:border-stone-700 dark:bg-stone-900">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              onClick={() => { onChange(option.value); setIsOpen(false); }}
              className={`block w-full truncate px-2.5 py-1.5 text-left text-[11px] hover:bg-[#EFECE6] dark:hover:bg-stone-800 ${value === option.value ? 'font-semibold text-[#C86D3B] dark:text-amber-400' : 'text-stone-700 dark:text-stone-300'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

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
    <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/80 rounded-2xl px-3 py-2 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-2">
      {/* Left side: View switcher & Filter Dropdowns */}
      <div className="flex min-w-0 flex-wrap items-center gap-2 lg:flex-nowrap">
        {/* Board vs Table View Toggle */}
        <div className="flex h-8 items-center shrink-0 bg-[#EFECE6] dark:bg-stone-800 p-0.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700/60">
          <button
            onClick={() => onViewModeChange('board')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${viewMode === 'board'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Board
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${viewMode === 'list'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Table className="w-3.5 h-3.5" />
            List
          </button>
        </div>

        {/* Status Filter */}
        <FilterDropdown
          value={statusFilter}
          onChange={onStatusChange}
          ariaLabel="Filter by status"
          widthClass="w-[125px]"
          options={[{ value: 'all', label: 'All Statuses' }, ...TASK_STATUSES.map(({ id, label }) => ({ value: id, label }))]}
        />

        {/* Priority Filter */}
        <FilterDropdown
          value={priorityFilter}
          onChange={onPriorityChange}
          ariaLabel="Filter by priority"
          widthClass="w-[130px]"
          options={[{ value: 'all', label: 'All Priorities' }, ...TASK_PRIORITIES.map(({ id, label }) => ({ value: id, label }))]}
        />

        {/* Category Filter */}
        <FilterDropdown
          value={categoryFilter}
          onChange={onCategoryChange}
          ariaLabel="Filter by category"
          widthClass="w-[138px]"
          options={[{ value: 'all', label: 'All Categories' }, ...TASK_CATEGORIES.map(({ id, label }) => ({ value: id, label }))]}
        />

        {/* Reset Filter Button */}
        {hasActiveFilters && (
          <button
            onClick={onResetFilters}
            className="h-8 shrink-0 flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 px-2 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition whitespace-nowrap"
            title="Reset all filters"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>

      {/* Right side: Sorting & Count */}
      <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0 pt-1.5 lg:pt-0 border-t lg:border-t-0 border-[#E7E5E0] dark:border-stone-800">
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap">
          Showing <span className="font-semibold text-stone-800 dark:text-stone-200">{filteredCount}</span> of {totalCount}
        </span>

        {/* Sort by Due Date (Hidden in list view where column header sorting is used) */}
        {viewMode !== 'list' && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            <FilterDropdown
              value={sortBy}
              onChange={onSortChange}
              ariaLabel="Sort tasks"
              widthClass="w-[195px]"
              highlight={false}
              options={[
                { value: 'smart_start', label: 'Start First (Deadline + Hrs)' },
                { value: 'due_date_asc', label: 'Due Date (Earliest first)' },
                { value: 'due_date_desc', label: 'Due Date (Latest first)' },
                { value: 'priority', label: 'Priority (High to Low)' },
                { value: 'title_asc', label: 'Title (A - Z)' },
              ]}
            />
          </div>
        )}
      </div>
    </div>
  );
}
