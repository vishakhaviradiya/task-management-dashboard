import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderOpen, Trash2, ChevronDown, ChevronUp, Lock, Edit3 } from 'lucide-react';
import TaskCard from '../components/TaskCard';
import StatCard from '../components/StatCard';
import FilterBar from '../components/FilterBar';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';
import CustomSelect from '../components/CustomSelect';
import { TASK_STATUSES, CURRENT_USER_NAME, formatDate, formatTaskId, getAssigneeLabel, TASK_PRIORITIES, TASK_CATEGORIES } from '../utils/taskHelpers';

/**
 * Dashboard Page Component.
 * Displays metrics, Kanban Board view, and Table view.
 * 
 * Demonstrates:
 * - useMemo: Computing status counters and filtered/sorted lists.
 * - useCallback: Event handlers for filters and drag & drop.
 * - Conditional Rendering: Kanban Board vs Table view, empty states.
 * - List Rendering: .map() for status columns, task cards, and table rows.
 */
export default function Dashboard({
  tasks,
  onUpdateTask,
  onEditTask,
  onDeleteRequest,
  onDeleteMultipleTasks,
  onMoveMultipleTasksStatus,
  onMoveStatus,
  searchTerm,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  statusFilter,          
  onStatusChange,     
  priorityFilter,
  onPriorityChange,
  viewMode = 'board',
  onViewModeChange,
  onOpenCreateModal,
  teamMembers = [],
  currentUserName = CURRENT_USER_NAME,
}) {
  const navigate = useNavigate();

  const handleViewModeChange = useCallback(
    (mode) => {
      onViewModeChange?.(mode);
    },
    [onViewModeChange]
  );

  // Filter & Sort states
  const setStatusFilter = onStatusChange;       
  const setPriorityFilter = onPriorityChange;   
  const [sortBy, setSortBy] = useState('smart_start');

  // Table view column sorting state (null = natural order without forced due date sorting)
  const [tableSort, setTableSort] = useState({ column: null, direction: 'asc' });

  const handleTableSort = useCallback((columnKey) => {
    setTableSort((prev) => {
      if (prev.column === columnKey) {
        return {
          column: columnKey,
          direction: prev.direction === 'asc' ? 'desc' : 'asc',
        };
      }
      return {
        column: columnKey,
        direction: 'asc',
      };
    });
  }, []);

  // Multi-select & Bulk Delete state
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const selectedTasks = useMemo(
    () => tasks.filter((task) => selectedTaskIds.includes(task.id)),
    [tasks, selectedTaskIds]
  );

  // Table pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Drag over column state
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const [draggedTaskCount, setDraggedTaskCount] = useState(0);

  // 1. useMemo for Status Statistics
  const stats = useMemo(() => {
    return {
      total: tasks.length,
      todo: tasks.filter((t) => t.status === 'todo').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      done: tasks.filter((t) => t.status === 'done').length,
    };
  }, [tasks]);

  // Assignee filter ('all' | 'unassigned' | <assigneeName>)
  const [assigneeFilter, setAssigneeFilter] = useState('all');

  const assigneeOptions = useMemo(() => {
    let unassignedCount = 0;
    const countsByPerson = new Map();
    const normalizedCurrentUser = (currentUserName || '').trim().toLowerCase();

    tasks.forEach((task) => {
      const assignees = Array.isArray(task.assignees)
        ? task.assignees.map((n) => String(n || '').trim()).filter(Boolean)
        : [];
      if (assignees.length === 0) {
        unassignedCount += 1;
        return;
      }

      const seenInTask = new Set();
      assignees.forEach((name) => {
        const lower = name.toLowerCase();
        const isCurrentUser = lower === 'you' || (normalizedCurrentUser !== '' && lower === normalizedCurrentUser);
        const key = isCurrentUser ? '__current_user__' : lower;
        if (seenInTask.has(key)) return;
        seenInTask.add(key);

        const existing = countsByPerson.get(key);
        if (existing) {
          existing.count += 1;
          if (!isCurrentUser && existing.displayName === existing.displayName.toLowerCase() && name !== lower) {
            existing.displayName = name;
          }
        } else {
          countsByPerson.set(key, {
            displayName: isCurrentUser ? 'You' : name,
            count: 1,
          });
        }
      });
    });

    const options = Array.from(countsByPerson.entries())
      .map(([key, info]) => ({
        value: key,
        label: getAssigneeLabel(info.displayName, currentUserName),
        count: info.count,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    if (unassignedCount > 0) {
      options.push({ value: 'unassigned', label: 'Unassigned', count: unassignedCount });
    }
    return options;
  }, [tasks, currentUserName]);

  const hasActiveFilters = Boolean(
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    selectedCategory !== 'all' ||
    assigneeFilter !== 'all' ||
    searchTerm.trim() !== ''
  );

  const handleResetFilters = useCallback(() => {
    setStatusFilter('all');
    setPriorityFilter('all');
    onSelectCategory('all');
    onSearchChange('');
    setAssigneeFilter('all');
    setTableSort({ column: null, direction: 'asc' });
    setCurrentPage(1);
  }, [onSelectCategory, onSearchChange]);

  const handleAssigneeChange = useCallback((value) => {
    setAssigneeFilter(value);
    setCurrentPage(1);
  }, []);

  // 2. useMemo for Filtered and Sorted Tasks
  const filteredAndSortedTasks = useMemo(() => {
    let result = [...tasks];

    // Search filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q))
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter((t) => t.status === statusFilter);
    }

    // Priority filter
    if (priorityFilter !== 'all') {
      result = result.filter((t) => t.priority === priorityFilter);
    }

    // Category filter
    if (selectedCategory !== 'all') {
      result = result.filter((t) => t.category === selectedCategory);
    }

    // Assignee filter ('unassigned', '__current_user__', or normalized lowercase person name)
    if (assigneeFilter === 'unassigned') {
      result = result.filter((t) => !Array.isArray(t.assignees) || t.assignees.length === 0);
    } else if (assigneeFilter === '__current_user__') {
      const normalizedCurrentUser = (currentUserName || '').trim().toLowerCase();
      result = result.filter(
        (t) =>
          Array.isArray(t.assignees) &&
          t.assignees.some((a) => {
            const lower = String(a || '').trim().toLowerCase();
            return lower === 'you' || (normalizedCurrentUser !== '' && lower === normalizedCurrentUser);
          })
      );
    } else if (assigneeFilter !== 'all') {
      result = result.filter(
        (t) =>
          Array.isArray(t.assignees) &&
          t.assignees.some((a) => String(a || '').trim().toLowerCase() === assigneeFilter)
      );
    }

    // Sorting
    if (viewMode === 'list') {
      // In List View: only sort when user explicitly clicks a column header
      if (tableSort.column) {
        result.sort((a, b) => {
          let compareVal = 0;

          if (tableSort.column === 'id') {
            const numA = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
            const numB = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
            compareVal = numA - numB || String(a.id).localeCompare(String(b.id));
          } else if (tableSort.column === 'title') {
            compareVal = (a.title || '').localeCompare(b.title || '');
          } else if (tableSort.column === 'category') {
            compareVal = (a.category || '').localeCompare(b.category || '');
          } else if (tableSort.column === 'priority') {
            const order = { high: 3, medium: 2, low: 1 };
            compareVal = (order[a.priority] || 0) - (order[b.priority] || 0);
          } else if (tableSort.column === 'assignees') {
            const nameA = a.assignees?.[0] ? getAssigneeLabel(a.assignees[0], currentUserName) : '';
            const nameB = b.assignees?.[0] ? getAssigneeLabel(b.assignees[0], currentUserName) : '';
            if (!nameA && nameB) compareVal = 1;
            else if (nameA && !nameB) compareVal = -1;
            else compareVal = nameA.localeCompare(nameB);
          } else if (tableSort.column === 'status') {
            const statusOrder = { todo: 1, in_progress: 2, done: 3 };
            compareVal = (statusOrder[a.status] || 0) - (statusOrder[b.status] || 0);
          } else if (tableSort.column === 'dueDate') {
            const dateA = a.dueDate ? new Date(a.dueDate).getTime() : 0;
            const dateB = b.dueDate ? new Date(b.dueDate).getTime() : 0;
            if (!dateA && dateB) compareVal = 1;
            else if (dateA && !dateB) compareVal = -1;
            else compareVal = dateA - dateB;
          }

          return tableSort.direction === 'asc' ? compareVal : -compareVal;
        });
      }
      // If tableSort.column is null, maintain natural order (no forced due date sort!)
    } else {
      // In Board View: sort according to the Board sortBy dropdown
      result.sort((a, b) => {
        if (sortBy === 'smart_start') {
          const dateA = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
          const dateB = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
          if (dateA !== dateB) return dateA - dateB;

          const remA = Math.max(0, (Number(a.estimated_hours) || 0) - (Number(a.completed_hours) || 0));
          const remB = Math.max(0, (Number(b.estimated_hours) || 0) - (Number(b.completed_hours) || 0));
          if (remA !== remB) return remB - remA;

          const order = { high: 3, medium: 2, low: 1 };
          return (order[b.priority] || 0) - (order[a.priority] || 0);
        }
        if (sortBy === 'due_date_asc') return new Date(a.dueDate) - new Date(b.dueDate);
        if (sortBy === 'due_date_desc') return new Date(b.dueDate) - new Date(a.dueDate);
        if (sortBy === 'priority') {
          const order = { high: 3, medium: 2, low: 1 };
          return (order[b.priority] || 0) - (order[a.priority] || 0);
        }
        if (sortBy === 'title_asc') return a.title.localeCompare(b.title);
        return 0;
      });
    }

    return result;
  }, [
    tasks,
    searchTerm,
    statusFilter,
    priorityFilter,
    selectedCategory,
    assigneeFilter,
    currentUserName,
    sortBy,
    viewMode,
    tableSort,
  ]);

  // Paginated tasks for table view
  const paginatedTasks = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredAndSortedTasks.slice(start, start + itemsPerPage);
  }, [filteredAndSortedTasks, currentPage, itemsPerPage]);

  const handleMoveStatus = useCallback((taskId, newStatus) => {
    onMoveStatus(taskId, newStatus);
    if (statusFilter !== 'all' && statusFilter !== newStatus) {
      setStatusFilter('all');
      setCurrentPage(1);
    }
  }, [onMoveStatus, statusFilter]);

  const handleMoveMultipleTasksStatus = useCallback((taskIds, newStatus) => {
    onMoveMultipleTasksStatus(taskIds, newStatus);
    if (statusFilter !== 'all' && statusFilter !== newStatus) {
      setStatusFilter('all');
      setCurrentPage(1);
    }
  }, [onMoveMultipleTasksStatus, statusFilter]);

  // Drag and drop handlers
  const handleDragOver = (e, columnId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(columnId);
  };

  const handleDragLeave = (e) => {
    // Sirf tab reset karo jab mouse column ke bahar jaye (child elements pe nahi)
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDragOverColumn(null);
    }
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverColumn(null);
    const taskId = e.dataTransfer.getData('text/plain');

    if (!taskId) return;

    // Agar multiple tasks selected hain aur dragged task unme se ek hai
    if (selectedTaskIds.length > 1 && selectedTaskIds.includes(taskId)) {
      if (onMoveMultipleTasksStatus) {
        handleMoveMultipleTasksStatus(selectedTaskIds, targetStatus);
      } else {
        selectedTaskIds.forEach((id) => handleMoveStatus(id, targetStatus));
      }
      setSelectedTaskIds([]);
    } else {
      // Single task move — always works for any task, any direction
      handleMoveStatus(taskId, targetStatus);
    }
  };

  // Multi-select calculations and handlers
  const allVisibleIds = useMemo(
    () => filteredAndSortedTasks.map((t) => t.id),
    [filteredAndSortedTasks]
  );

  const isAllSelected =
    allVisibleIds.length > 0 && allVisibleIds.every((id) => selectedTaskIds.includes(id));

  const handleToggleSelect = useCallback((taskId) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  }, []);

  const handleToggleSelectTasks = useCallback((taskIds) => {
    setSelectedTaskIds((prev) => {
      const taskIdSet = new Set(taskIds);
      const areAllSelected =
        taskIds.length > 0 && taskIds.every((id) => prev.includes(id));

      if (areAllSelected) {
        return prev.filter((id) => !taskIdSet.has(id));
      }

      return [...new Set([...prev, ...taskIds])];
    });
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    if (isAllSelected) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(allVisibleIds);
    }
  }, [isAllSelected, allVisibleIds]);

  const handleConfirmBulkDelete = useCallback(() => {
    if (selectedTaskIds.length > 0 && onDeleteMultipleTasks) {
      onDeleteMultipleTasks(selectedTaskIds);
      setSelectedTaskIds([]);
      setIsBulkDeleteModalOpen(false);
    }
  }, [selectedTaskIds, onDeleteMultipleTasks]);

  const renderSortableHeader = (columnKey, label, className = '') => {
    const isSorted = tableSort.column === columnKey;
    const isAsc = isSorted && tableSort.direction === 'asc';
    const isDesc = isSorted && tableSort.direction === 'desc';

    return (
      <th
        scope="col"
        onClick={() => handleTableSort(columnKey)}
        className={`py-3.5 px-4 cursor-pointer select-none transition group hover:bg-[#EFECE6]/60 dark:hover:bg-stone-800/80 ${
          isSorted ? 'text-[#C86D3B] dark:text-amber-400 font-extrabold' : 'text-stone-500 dark:text-stone-400'
        } ${className}`}
        title={`Sort by ${label} (${isSorted ? (isAsc ? 'Click for Descending' : 'Click for Ascending') : 'Click to Sort'})`}
      >
        <div className="inline-flex items-center gap-1.5">
          <span>{label}</span>
          <div className="inline-flex flex-col items-center justify-center -space-y-1 shrink-0">
            <ChevronUp
              className={`w-3.5 h-3.5 transition-all ${
                isAsc
                  ? 'text-[#C86D3B] dark:text-amber-400 stroke-[3] scale-110'
                  : 'text-stone-300 dark:text-stone-600 group-hover:text-stone-400 stroke-[2]'
              }`}
            />
            <ChevronDown
              className={`w-3.5 h-3.5 transition-all ${
                isDesc
                  ? 'text-[#C86D3B] dark:text-amber-400 stroke-[3] scale-110'
                  : 'text-stone-300 dark:text-stone-600 group-hover:text-stone-400 stroke-[2]'
              }`}
            />
          </div>
        </div>
      </th>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <span>Project Tasks</span>

          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Organize, track progress, and drag tasks between columns to update status.
          </p>
        </div>
        <button
          onClick={() => onOpenCreateModal('todo')}
          className="self-start sm:self-auto inline-flex h-9 w-32 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] active:bg-[#9E4F24] shadow-sm shadow-[#C86D3B]/25 transition transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Add Task</span>
        </button>
      </div>

      {/* 4 Dashboard Metric Stat Cards using StatCard Component */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          type="total"
          label="Total Tasks"
          count={stats.total}
          isActive={statusFilter === 'all'}
          onClick={() => setStatusFilter('all')}
        />
        <StatCard
          type="todo"
          label="To-Do"
          count={stats.todo}
          isActive={statusFilter === 'todo'}
          onClick={() => setStatusFilter((p) => (p === 'todo' ? 'all' : 'todo'))}
        />
        <StatCard
          type="in_progress"
          label="In Progress"
          count={stats.in_progress}
          isActive={statusFilter === 'in_progress'}
          onClick={() => setStatusFilter((p) => (p === 'in_progress' ? 'all' : 'in_progress'))}
        />
        <StatCard
          type="done"
          label="Completed"
          count={stats.done}
          isActive={statusFilter === 'done'}
          onClick={() => setStatusFilter((p) => (p === 'done' ? 'all' : 'done'))}
        />
      </div>

      {/* Filter and View Bar */}
      <FilterBar
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        priorityFilter={priorityFilter}
        onPriorityChange={setPriorityFilter}
        categoryFilter={selectedCategory}
        onCategoryChange={onSelectCategory}
        assigneeFilter={assigneeFilter}
        onAssigneeChange={handleAssigneeChange}
        assigneeOptions={assigneeOptions}
        sortBy={sortBy}
        onSortChange={setSortBy}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        onResetFilters={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
        filteredCount={filteredAndSortedTasks.length}
        totalCount={tasks.length}
      />

      {/* Selection Summary Bar */}
      {(filteredAndSortedTasks.length > 0 || selectedTaskIds.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs px-1 text-stone-500 dark:text-stone-400">
          {viewMode === 'list' && filteredAndSortedTasks.length > 0 && (
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium hover:text-stone-900 dark:hover:text-stone-100 select-none">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={handleToggleSelectAll}
                className="w-4 h-4 rounded text-[#C86D3B] focus:ring-[#C86D3B] border-stone-300 dark:border-stone-700 dark:bg-stone-800 cursor-pointer accent-indigo-600"
              />
              <span>Select All ({filteredAndSortedTasks.length})</span>
            </label>
          )}

          {selectedTaskIds.length > 0 && (
            <div className="flex items-center gap-3">
              <span className="font-semibold text-[#C86D3B] dark:text-amber-400">
                {selectedTaskIds.length} selected
              </span>
              <button
                onClick={() => setIsBulkDeleteModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Selected
              </button>
            </div>
          )}
        </div>
      )}

      {/* Kanban Board vs Table View */}
      {viewMode === 'board' && draggedTaskCount > 1 && (
        <div
          role="status"
          className="rounded-xl border border-indigo-200 bg-[#EFECE6] px-4 py-2.5 text-xs font-semibold text-[#9E4F24] dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
        >
          Moving {draggedTaskCount} tasks — drop them into a status column to move them together.
        </div>
      )}
      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {TASK_STATUSES.map((status) => {
            const columnTasks = filteredAndSortedTasks.filter((t) => t.status === status.id);
            const columnTaskIds = columnTasks.map((task) => task.id);
            const hasColumnSelection = columnTaskIds.some((id) => selectedTaskIds.includes(id));
            const areAllColumnTasksSelected =
              columnTaskIds.length > 0 &&
              columnTaskIds.every((id) => selectedTaskIds.includes(id));
            const isTarget = dragOverColumn === status.id;

            return (
              <div
                key={status.id}
                onDragOver={(e) => handleDragOver(e, status.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, status.id)}
                className={`bg-[#EFECE6]/70 dark:bg-stone-900/50 rounded-2xl p-3 border transition-all min-h-[300px] flex flex-col ${isTarget
                  ? 'border-[#C86D3B] bg-amber-50/40 dark:bg-amber-950/20 ring-2 ring-[#C86D3B]/20'
                  : 'border-[#E7E5E0] dark:border-stone-800'
                  }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#E2DFD7] dark:border-stone-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-stone-800 dark:text-stone-100">
                      {status.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#FFFDF9] dark:bg-stone-800 text-stone-600 dark:text-stone-400 border border-[#E7E5E0] dark:border-stone-700">
                      {columnTasks.length}
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[10px] font-medium text-stone-500 dark:text-stone-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={areAllColumnTasksSelected}
                        disabled={columnTaskIds.length === 0}
                        onChange={() => handleToggleSelectTasks(columnTaskIds)}
                        className="w-3.5 h-3.5 rounded text-[#C86D3B] focus:ring-[#C86D3B] border-stone-300 dark:border-stone-700 dark:bg-stone-800 cursor-pointer accent-indigo-600 disabled:cursor-not-allowed"
                        aria-label={`Select all ${status.label} tasks`}
                      />
                      Select All
                    </label>
                  </div>
                </div>

                {/* Cards List */}
                <div className="space-y-2.5 flex-1">
                  {columnTasks.length > 0 ? (
                    columnTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onEdit={onEditTask}
                        onDelete={onDeleteRequest}
                        onMoveStatus={handleMoveStatus}
                        onUpdatePriority={(newPriority) => onUpdateTask(task.id, { priority: newPriority })} 
                        onUpdateAssignee={(newAssignee) =>
                          onUpdateTask(task.id, { assignees: newAssignee ? [newAssignee] : [] })
                        }
                        teamMembers={teamMembers}
                        isSelected={selectedTaskIds.includes(task.id)}
                        onToggleSelect={handleToggleSelect}
                        hasAnySelection={hasColumnSelection}
                        selectedTasks={selectedTasks}
                        onDragSelectionChange={setDraggedTaskCount}
                        currentUserName={currentUserName}
                      />
                    ))
                  ) : (
                    <div className="h-40 border-2 border-dashed border-[#E7E5E0] dark:border-stone-800 rounded-xl flex flex-col items-center justify-center text-stone-400 p-4 text-center">
                      <FolderOpen className="w-8 h-8 stroke-1 mb-2 text-stone-300 dark:text-stone-600" />
                      <p className="text-xs font-medium">No tasks in {status.label}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table / List View */
        <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#FAF8F4] dark:bg-stone-800/50 border-b border-[#E7E5E0] dark:border-stone-800 text-[11px] font-bold uppercase tracking-wider">
                  {renderSortableHeader('id', 'ID', 'w-24')}
                  {renderSortableHeader('title', 'Task')}
                  {renderSortableHeader('category', 'Category')}
                  {renderSortableHeader('priority', 'Priority')}
                  {renderSortableHeader('assignees', 'Assignees')}
                  {renderSortableHeader('status', 'Status')}
                  {renderSortableHeader('dueDate', 'Due Date')}
                  <th className="py-3 px-4 text-center text-stone-500 dark:text-stone-400 w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {paginatedTasks.length > 0 ? (
                  paginatedTasks.map((task) => {
                    const priorityConfig = TASK_PRIORITIES.find((p) => p.id === task.priority) || TASK_PRIORITIES[1];
                    const categoryConfig = TASK_CATEGORIES.find((c) => c.id === task.category) || {
                      label: task.category,
                      dotColor: 'bg-[#EFECE6]0',
                    };
                    const isSelected = selectedTaskIds.includes(task.id);
                    const assignees = Array.isArray(task.assignees) ? task.assignees : [];

                    return (
                      <tr
                        key={task.id}
                        onClick={() => navigate(`/task/${task.id}`)}
                        className={`transition group cursor-pointer ${isSelected
                          ? 'bg-[#EFECE6]/50 dark:bg-amber-950/30'
                          : 'hover:bg-slate-50/70 dark:hover:bg-stone-800/30'
                          }`}
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className={`overflow-hidden transition-all duration-200 ease-in-out flex items-center ${
                                isSelected || selectedTaskIds.length > 0
                                  ? 'w-6 opacity-100'
                                  : 'w-0 opacity-0 pointer-events-none'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(task.id)}
                                className="w-4 h-4 shrink-0 rounded text-[#C86D3B] focus:ring-[#C86D3B] border-stone-300 dark:border-stone-700 dark:bg-stone-800 cursor-pointer accent-indigo-600"
                                aria-label={`Select ${task.title}`}
                              />
                            </div>
                            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#EFECE6] dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-[#E7E5E0] dark:border-stone-700">
                              {formatTaskId(task.id)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs sm:max-w-md">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-semibold text-stone-900 dark:text-stone-100 group-hover:text-[#C86D3B] dark:group-hover:text-amber-400 block truncate transition"
                            >
                              {task.title}
                            </span>
                            {task.status === 'done' && (
                              <span
                                className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                                title="Completed & locked (read-only). Change status to edit."
                              >
                                <Lock className="w-2.5 h-2.5" /> Locked
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300">
                            <span className={`w-2 h-2 rounded-full ${categoryConfig.dotColor}`} />
                            {categoryConfig.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold border ${priorityConfig.badgeClass}`}>
                            {priorityConfig.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          {assignees.length > 0 ? (
                            <div className="flex min-w-32 flex-wrap items-center gap-1">
                              {assignees.slice(0, 1).map((assignee) => (
                                <span
                                  key={assignee}
                                  title={getAssigneeLabel(assignee, currentUserName)}
                                  className="max-w-36 truncate rounded-full bg-[#EFECE6] px-2 py-0.5 text-[10px] font-semibold text-[#9E4F24] dark:bg-amber-950/60 dark:text-amber-300"
                                >
                                  {getAssigneeLabel(assignee, currentUserName)}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs font-medium text-stone-400 dark:text-stone-500">
                              Unassigned
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <CustomSelect
                            value={task.status}
                            onChange={(val) => handleMoveStatus(task.id, val)}
                            options={TASK_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
                            ariaLabel="Task status"
                            stopPropagation
                            className="inline-flex min-w-[115px]"
                            buttonClassName="text-xs font-semibold pl-2.5 pr-8 py-1 rounded-lg border border-[#E7E5E0] dark:border-stone-700 bg-[#FFFDF9] dark:bg-stone-800 text-stone-700 dark:text-stone-200"
                            menuClassName="left-0 w-36"
                            chevronClassName="right-2.5 h-3 w-3 text-stone-400"
                          />
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-xs text-stone-600 dark:text-stone-400 font-medium">
                          {formatDate(task.dueDate)}
                        </td>

                        <td className="py-3.5 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => onEditTask(task)}
                              className="p-1.5 text-[#C86D3B] dark:text-amber-400 hover:bg-[#EFECE6] dark:hover:bg-stone-800 rounded-lg transition"
                              title="Edit Task"
                              aria-label={`Edit ${task.title}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onDeleteRequest(task)}
                              className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                              title="Delete Task"
                              aria-label={`Delete ${task.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-stone-400 dark:text-stone-500">
                      <FolderOpen className="w-10 h-10 mx-auto mb-2 text-stone-300 dark:text-stone-600" />
                      <p className="text-sm font-semibold">No tasks matched your criteria.</p>
                      <button
                        onClick={handleResetFilters}
                        className="mt-2 text-xs text-[#C86D3B] dark:text-amber-400 font-semibold hover:underline"
                      >
                        Reset filters
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Reusable Pagination Component */}
          <Pagination
            currentPage={currentPage}
            totalItems={filteredAndSortedTasks.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isBulkDeleteModalOpen}
        title="Move Selected Tasks to Recycle Bin?"
        message={`You have selected ${selectedTaskIds.length} task${selectedTaskIds.length === 1 ? '' : 's'}. You can restore them later from the Recycle Bin.`}
        confirmText="Move to Recycle Bin"
        cancelText="Cancel"
        onConfirm={handleConfirmBulkDelete}
        onCancel={() => setIsBulkDeleteModalOpen(false)}
      />
    </div>
  );
}
