import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Kanban, Table, RotateCcw, ChevronDown, User } from 'lucide-react';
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
        className={`relative flex h-7 w-full min-w-0 items-center rounded-lg border pl-1.5 pr-5 text-left text-[10px] font-medium focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 ${
          isActive
            ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
            : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-700 dark:border-stone-700/80 dark:bg-stone-800 dark:text-stone-300'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{selectedOption?.label || value}</span>
        <ChevronDown className="absolute right-1.5 h-2.5 w-2.5 text-stone-400" />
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
  const [isAssigneeMenuOpen, setIsAssigneeMenuOpen] = useState(false);
  const assigneeMenuRef = useRef(null);
  const selectedAssignee = assigneeOptions.find((option) => option.value === assigneeFilter);

  useEffect(() => {
    if (!isAssigneeMenuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!assigneeMenuRef.current?.contains(event.target)) setIsAssigneeMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsAssigneeMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isAssigneeMenuOpen]);

  return (
    <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-[#E7E5E0] dark:border-stone-800 rounded-2xl px-2 py-1.5 shadow-xs flex flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-between lg:gap-1.5">
      {/* Left side: View switcher & Filter Dropdowns */}
      <div className="flex min-w-0 flex-wrap items-center gap-1 lg:flex-nowrap">
        {/* Board vs Table View Toggle */}
        <div className="flex h-7 items-center shrink-0 bg-[#EFECE6] dark:bg-stone-800 p-0.5 rounded-lg border border-[#E7E5E0] dark:border-stone-700/60">
          <button
            onClick={() => onViewModeChange('board')}
            className={`flex items-center gap-0.5 px-1 py-0.5 rounded-md text-[10px] font-semibold transition ${viewMode === 'board'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Kanban className="w-2.5 h-2.5" />
            Board
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`flex items-center gap-0.5 px-1 py-0.5 rounded-md text-[10px] font-semibold transition ${viewMode === 'list'
              ? 'bg-[#FFFDF9] dark:bg-stone-900 text-[#C86D3B] dark:text-amber-400 shadow-xs'
              : 'text-stone-600 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
          >
            <Table className="w-2.5 h-2.5" />
            List
          </button>
        </div>

        {/* Status Filter */}
        <FilterDropdown
          value={statusFilter}
          onChange={onStatusChange}
          ariaLabel="Filter by status"
          widthClass="w-[92px]"
          options={[{ value: 'all', label: 'All Statuses' }, ...TASK_STATUSES.map(({ id, label }) => ({ value: id, label }))]}
        />

        {/* Priority Filter */}
        <FilterDropdown
          value={priorityFilter}
          onChange={onPriorityChange}
          ariaLabel="Filter by priority"
          widthClass="w-[100px]"
          options={[{ value: 'all', label: 'All Priorities' }, ...TASK_PRIORITIES.map(({ id, label }) => ({ value: id, label }))]}
        />

        {/* Category Filter */}
        <FilterDropdown
          value={categoryFilter}
          onChange={onCategoryChange}
          ariaLabel="Filter by category"
          widthClass="w-[106px]"
          options={[{ value: 'all', label: 'All Categories' }, ...TASK_CATEGORIES.map(({ id, label }) => ({ value: id, label }))]}
        />

        {/* Assignee Filter Dropdown (shows each person's name + task count) */}
        {onAssigneeChange && (
          <div className="relative inline-flex w-[130px] shrink-0" ref={assigneeMenuRef}>
            <button
              type="button"
              aria-label="Filter by assignee"
              aria-haspopup="listbox"
              aria-expanded={isAssigneeMenuOpen}
              onClick={() => setIsAssigneeMenuOpen((open) => !open)}
              className={`relative flex h-7 w-full min-w-0 items-center gap-1 rounded-lg border pl-1.5 pr-5 text-left text-[10px] font-medium focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 ${
                assigneeFilter !== 'all'
                  ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-700 dark:border-stone-700/80 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
            <User
              className={`h-3 w-3 shrink-0 ${
                assigneeFilter !== 'all'
                  ? 'text-[#C86D3B] dark:text-amber-400'
                  : 'text-stone-400'
              }`}
            />
              <span className="min-w-0 flex-1 truncate">
                {assigneeFilter === 'all' ? 'All Assignees' : `${selectedAssignee?.label || assigneeFilter} (${selectedAssignee?.count ?? 0})`}
              </span>
              <ChevronDown className="absolute right-1.5 h-2.5 w-2.5 text-stone-400" />
            </button>
            {isAssigneeMenuOpen && (
              <div role="listbox" aria-label="Assignee options" className="absolute left-0 top-full z-50 mt-1 max-h-56 w-[190px] overflow-y-auto rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] py-1 shadow-lg dark:border-stone-700 dark:bg-stone-900">
                <button
                  type="button"
                  role="option"
                  aria-selected={assigneeFilter === 'all'}
                  onClick={() => { onAssigneeChange('all'); setIsAssigneeMenuOpen(false); }}
                  className={`block w-full px-2.5 py-1.5 text-left text-[11px] hover:bg-[#EFECE6] dark:hover:bg-stone-800 ${assigneeFilter === 'all' ? 'font-semibold text-[#C86D3B] dark:text-amber-400' : 'text-stone-700 dark:text-stone-300'}`}
                >
                  All Assignees ({totalCount})
                </button>
                {assigneeOptions.map((option) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={assigneeFilter === option.value}
                    key={option.value}
                    onClick={() => { onAssigneeChange(option.value); setIsAssigneeMenuOpen(false); }}
                    className={`block w-full truncate px-2.5 py-1.5 text-left text-[11px] hover:bg-[#EFECE6] dark:hover:bg-stone-800 ${assigneeFilter === option.value ? 'font-semibold text-[#C86D3B] dark:text-amber-400' : 'text-stone-700 dark:text-stone-300'}`}
                  >
                    {option.label} ({option.count})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Reset Filter Button */}
        {hasActiveFilters && (
          <button
            onClick={onResetFilters}
            className="h-7 shrink-0 flex items-center gap-0.5 text-[10px] font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 px-0.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition whitespace-nowrap"
            title="Reset all filters"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
        )}
      </div>

      {/* Right side: Sorting & Count */}
      <div className="flex items-center justify-between lg:justify-end gap-1 shrink-0 pt-1.5 lg:pt-0 border-t lg:border-t-0 border-[#E7E5E0] dark:border-stone-800">
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-stone-500 dark:text-stone-400 whitespace-nowrap">
          Showing <span className="font-semibold text-stone-800 dark:text-stone-200">{filteredCount}</span> of {totalCount}
        </span>

        {/* Sort by Due Date (Hidden in list view where column header sorting is used) */}
        {viewMode !== 'list' && (
          <div className="flex items-center gap-0.5 text-[10px] font-medium text-stone-600 dark:text-stone-300 shrink-0">
            <ArrowUpDown className="w-2.5 h-2.5 text-stone-400 shrink-0" />
            <FilterDropdown
              value={sortBy}
              onChange={onSortChange}
              ariaLabel="Sort tasks"
              widthClass="w-[175px]"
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
