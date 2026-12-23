import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Plus, RotateCcw, X, Clock } from 'lucide-react';
import { formatTaskId, TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES } from '../utils/taskHelpers';
import CustomSelect from '../components/CustomSelect';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_STYLES = {
  todo: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300',
  in_progress: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  done: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
};

const DUE_HIGHLIGHTS = {
  overdue: {
    label: 'Overdue',
    marker: 'bg-rose-500',
    ring: 'ring-1 ring-rose-500',
    badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  },
  today: {
    label: 'Due today',
    marker: 'bg-amber-500',
    ring: 'ring-1 ring-amber-500',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  },
  soon: {
    label: 'Due in 1–3 days',
    marker: 'bg-orange-500',
    ring: 'ring-1 ring-orange-400',
    badge: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  },
};

const WORKLOAD_CELL_STYLES = {
  0: {
    current: 'bg-[#FFFDF9] dark:bg-stone-900',
    adjacent: 'bg-slate-50/70 dark:bg-stone-950/50',
  },
  1: {
    current: 'bg-[#EFECE6] dark:bg-amber-950/30',
    adjacent: 'bg-[#EFECE6]/50 dark:bg-amber-950/20',
  },
  2: {
    current: 'bg-indigo-100 dark:bg-indigo-900/45',
    adjacent: 'bg-indigo-100/60 dark:bg-indigo-900/30',
  },
  3: {
    current: 'bg-indigo-200 dark:bg-indigo-800/70',
    adjacent: 'bg-indigo-200/60 dark:bg-indigo-800/45',
  },
};

const toDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDueHighlight = (task, todayKey) => {
  if (task.status === 'done' || !task.dueDate) return null;

  const dueTime = Date.parse(`${task.dueDate}T00:00:00Z`);
  const todayTime = Date.parse(`${todayKey}T00:00:00Z`);
  if (Number.isNaN(dueTime) || Number.isNaN(todayTime)) return null;

  const daysUntilDue = Math.round((dueTime - todayTime) / 86400000);
  if (daysUntilDue < 0) return DUE_HIGHLIGHTS.overdue;
  if (daysUntilDue === 0) return DUE_HIGHLIGHTS.today;
  if (daysUntilDue <= 3) return DUE_HIGHLIGHTS.soon;
  return null;
};

const getTaskEffortMeta = (task) => {
  const estimated = Number(task?.estimated_hours) || 0;
  const completed = Number(task?.completed_hours) || 0;
  const remaining = Math.max(0, Math.round((estimated - completed) * 100) / 100);
  const isLocked = task?.status === 'done';

  const isStartEarly = !isLocked && remaining >= 5;
  const isPlanNext = !isLocked && remaining > 2 && remaining < 5;
  const isQuickTask = !isLocked && remaining > 0 && remaining <= 2;

  return { estimated, remaining, isLocked, isStartEarly, isPlanNext, isQuickTask };
};

export default function CalendarView({
  tasks = [],
  activityLogs = [],
  onUpdateTask,
  members = [],
  currentUserName = '',
  onOpenCreateTask,
}) {
  const navigate = useNavigate();
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [calendarViewMode, setCalendarViewMode] = useState('week'); // 'week' | 'month'
  const [isCustomRange, setIsCustomRange] = useState(false);
  const [isRangePickerOpen, setIsRangePickerOpen] = useState(false);
  const [rangeStart, setRangeStart] = useState(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    return toDateKey(start);
  });
  const [rangeEnd, setRangeEnd] = useState(() => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + 6);
    return toDateKey(end);
  });
  const [draftRangeStart, setDraftRangeStart] = useState(rangeStart);
  const [draftRangeEnd, setDraftRangeEnd] = useState(rangeEnd);
  const rangePickerRef = useRef(null);

  useEffect(() => {
    if (!isRangePickerOpen) return;
    const handleClickOutside = (event) => {
      if (rangePickerRef.current && !rangePickerRef.current.contains(event.target)) {
        setIsRangePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isRangePickerOpen]);
  const [todayKey] = useState(() => toDateKey(new Date()));
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverDateKey, setDragOverDateKey] = useState(null);

  // Filters
  const [onlyMyTasks, setOnlyMyTasks] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [hideDone, setHideDone] = useState(false);

  const hasActiveFilters =
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    categoryFilter !== 'all' ||
    memberFilter !== 'all' ||
    hideDone;

  const handleResetFilters = () => {
    setStatusFilter('all');
    setPriorityFilter('all');
    setCategoryFilter('all');
    setMemberFilter('all');
    setHideDone(false);
  };

  const filteredTasks = useMemo(() => {
    const me = (currentUserName || '').trim().toLowerCase();
    return tasks.filter((task) => {
      if (hideDone && task.status === 'done') return false;
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
      const assignees = Array.isArray(task.assignees) ? task.assignees : [];
      if (onlyMyTasks && me) {
        const isMine = assignees.some((a) => String(a || '').trim().toLowerCase() === me);
        if (!isMine) return false;
      }
      if (memberFilter !== 'all') {
        if (memberFilter === 'unassigned') {
          if (assignees.length > 0) return false;
        } else {
          const target = memberFilter.trim().toLowerCase();
          const matchesMember = assignees.some(
            (a) => String(a || '').trim().toLowerCase() === target
          );
          if (!matchesMember) return false;
        }
      }
      return true;
    });
  }, [tasks, hideDone, statusFilter, priorityFilter, categoryFilter, onlyMyTasks, memberFilter, currentUserName]);

  const tasksByDate = useMemo(() => {
    const result = new Map();
    const priorityRank = { high: 3, medium: 2, low: 1 };
    filteredTasks.forEach((task) => {
      if (!task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) return;
      const dateTasks = result.get(task.dueDate) || [];
      dateTasks.push(task);
      result.set(task.dueDate, dateTasks);
    });
    result.forEach((list) => {
      list.sort((a, b) => {
        if ((a.status === 'done') !== (b.status === 'done')) {
          return a.status === 'done' ? 1 : -1;
        }
        const remA = Math.max(0, (Number(a.estimated_hours) || 0) - (Number(a.completed_hours) || 0));
        const remB = Math.max(0, (Number(b.estimated_hours) || 0) - (Number(b.completed_hours) || 0));
        if (remA !== remB) return remB - remA;
        return (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
      });
    });
    return result;
  }, [filteredTasks]);

  const calendarDays = useMemo(() => {
    if (isCustomRange) {
      const parseLocal = (key) => {
        if (!key || typeof key !== 'string') return null;
        const parts = key.split('-').map(Number);
        if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
        return new Date(parts[0], parts[1] - 1, parts[2]);
      };

      let start = parseLocal(rangeStart) || new Date();
      let end = parseLocal(rangeEnd) || new Date(start);
      if (start > end) {
        [start, end] = [end, start];
      }

      const days = [];
      const MAX_RANGE_DAYS = 62;
      const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      while (cursor <= end && days.length < MAX_RANGE_DAYS) {
        days.push(new Date(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
      return days;
    }

    if (calendarViewMode === 'week') {
      const startOfWeek = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth(),
        anchorDate.getDate() - anchorDate.getDay()
      );
      return Array.from({ length: 7 }, (_, index) => {
        const date = new Date(startOfWeek);
        date.setDate(startOfWeek.getDate() + index);
        return date;
      });
    }

    const firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const gridStart = new Date(
      firstDay.getFullYear(),
      firstDay.getMonth(),
      firstDay.getDate() - firstDay.getDay()
    );

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      return date;
    });
  }, [currentMonth, calendarViewMode, anchorDate, isCustomRange, rangeStart, rangeEnd]);

  const projectActivityLogs = useMemo(() => {
    const taskIds = new Set(tasks.map((t) => String(t.id)));
    const taskTitles = new Set(tasks.map((t) => String(t.title || '').trim().toLowerCase()));
    return (activityLogs || []).filter((log) => {
      if (log.taskId && taskIds.has(String(log.taskId))) return true;
      if (!log.taskId && log.taskTitle) {
        return taskTitles.has(String(log.taskTitle).trim().toLowerCase());
      }
      return false;
    });
  }, [activityLogs, tasks]);

  const activityByDate = useMemo(() => {
    const map = new Map();
    projectActivityLogs.forEach((log) => {
      if (!log?.time) return;
      const d = new Date(log.time);
      if (Number.isNaN(d.getTime())) return;
      const key = toDateKey(d);
      const list = map.get(key) || [];
      list.push(log);
      map.set(key, list);
    });
    return map;
  }, [projectActivityLogs]);

  const monthLabel =
    (isCustomRange || calendarViewMode === 'week') && calendarDays.length > 0
      ? calendarDays.length === 1
        ? calendarDays[0].toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : `${calendarDays[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${calendarDays[calendarDays.length - 1].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
      : currentMonth.toLocaleDateString(undefined, {
          month: 'long',
          year: 'numeric',
        });

  const isCompactRange = isCustomRange && calendarDays.length <= 7;
  const isMultiWeekRange = isCustomRange && calendarDays.length > 7;

  const shiftRange = (deltaDays) => {
    const parseLocal = (key) => {
      const parts = (key || '').split('-').map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date();
      return new Date(parts[0], parts[1] - 1, parts[2]);
    };
    const nextStart = parseLocal(rangeStart);
    nextStart.setDate(nextStart.getDate() + deltaDays);
    const nextEnd = parseLocal(rangeEnd);
    nextEnd.setDate(nextEnd.getDate() + deltaDays);
    setRangeStart(toDateKey(nextStart));
    setRangeEnd(toDateKey(nextEnd));
    setCurrentMonth(new Date(nextStart.getFullYear(), nextStart.getMonth(), 1));
  };
  const selectedDate = selectedDateKey
    ? new Date(`${selectedDateKey}T00:00:00`)
    : null;
  const selectedDateTasks = selectedDateKey ? tasksByDate.get(selectedDateKey) || [] : [];
  const selectedDateActivity = selectedDateKey ? activityByDate.get(selectedDateKey) || [] : [];
  const selectedDateLabel = selectedDate
    ? selectedDate.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Select a date';

  const handleSelectDate = (date) => {
    const key = toDateKey(date);
    setSelectedDateKey(key);
    setAnchorDate(date);
    if (
      date.getMonth() !== currentMonth.getMonth() ||
      date.getFullYear() !== currentMonth.getFullYear()
    ) {
      setCurrentMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  };

  return (
    <section className="max-w-7xl mx-auto space-y-6">
      <header className="space-y-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-[#C86D3B] dark:text-amber-400" />
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Calendar
            </h1>
          </div>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Tasks are shown on their due dates. Drag and drop any task to reschedule it to a new date.
          </p>
        </div>

        {/* Below Calendar heading: Month / Week Toggle + < Month > */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex shrink-0 items-center whitespace-nowrap rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] p-0.5 dark:border-stone-700 dark:bg-stone-900">
              {['week', 'month'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setIsCustomRange(false);
                    setIsRangePickerOpen(false);
                    setCalendarViewMode(mode);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    !isCustomRange && calendarViewMode === mode
                      ? 'bg-[#C86D3B] text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-stone-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="relative flex shrink-0 items-center gap-1" ref={rangePickerRef}>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  if (isCustomRange) {
                    shiftRange(-(calendarDays.length || 1));
                  } else if (calendarViewMode === 'week') {
                    const prevWeek = new Date(anchorDate);
                    prevWeek.setDate(anchorDate.getDate() - 7);
                    setAnchorDate(prevWeek);
                    setCurrentMonth(new Date(prevWeek.getFullYear(), prevWeek.getMonth(), 1));
                  } else {
                    setCurrentMonth(
                      (month) => new Date(month.getFullYear(), month.getMonth() - 1, 1)
                    );
                  }
                }}
                aria-label={
                  isCustomRange
                    ? 'Previous range'
                    : calendarViewMode === 'week'
                      ? 'Previous week'
                      : 'Previous month'
                }
                className="rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] p-2 text-stone-600 transition hover:bg-[#FAF8F4] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isRangePickerOpen) {
                    if (!isCustomRange && calendarDays.length > 0) {
                      setDraftRangeStart(toDateKey(calendarDays[0]));
                      setDraftRangeEnd(toDateKey(calendarDays[calendarDays.length - 1]));
                    } else {
                      setDraftRangeStart(rangeStart);
                      setDraftRangeEnd(rangeEnd);
                    }
                  }
                  setIsRangePickerOpen((open) => !open);
                }}
                aria-expanded={isRangePickerOpen}
                aria-label="Select custom date range"
                className={`inline-flex min-w-32 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-sm font-bold transition ${
                  isCustomRange || isRangePickerOpen
                    ? 'border-[#C86D3B] bg-[#FFFDF9] text-[#9E4F24] dark:border-amber-500 dark:bg-stone-900 dark:text-amber-300'
                    : 'border-transparent text-stone-800 hover:border-[#E7E5E0] hover:bg-[#FFFDF9] dark:text-stone-100 dark:hover:border-stone-700 dark:hover:bg-stone-900'
                }`}
              >
                <span>{monthLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  if (isCustomRange) {
                    shiftRange(calendarDays.length || 1);
                  } else if (calendarViewMode === 'week') {
                    const nextWeek = new Date(anchorDate);
                    nextWeek.setDate(anchorDate.getDate() + 7);
                    setAnchorDate(nextWeek);
                    setCurrentMonth(new Date(nextWeek.getFullYear(), nextWeek.getMonth(), 1));
                  } else {
                    setCurrentMonth(
                      (month) => new Date(month.getFullYear(), month.getMonth() + 1, 1)
                    );
                  }
                }}
                aria-label={
                  isCustomRange
                    ? 'Next range'
                    : calendarViewMode === 'week'
                      ? 'Next week'
                      : 'Next month'
                }
                className="rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] p-2 text-stone-600 transition hover:bg-[#FAF8F4] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              {isRangePickerOpen && (
                <div className="absolute left-0 top-full z-30 mt-2 w-72 rounded-2xl border border-[#E7E5E0] bg-[#FFFDF9] p-3.5 shadow-lg dark:border-stone-700 dark:bg-stone-900">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                      Select Date Range
                    </span>
                    {isCustomRange && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomRange(false);
                          setIsRangePickerOpen(false);
                        }}
                        className="text-[11px] font-semibold text-[#C86D3B] hover:underline dark:text-amber-400"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                        From
                      </span>
                      <input
                        type="date"
                        value={draftRangeStart}
                        onChange={(e) => setDraftRangeStart(e.target.value)}
                        aria-label="Range start date"
                        className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold text-stone-700 outline-none focus:border-[#C86D3B] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                        To
                      </span>
                      <input
                        type="date"
                        value={draftRangeEnd}
                        onChange={(e) => setDraftRangeEnd(e.target.value)}
                        aria-label="Range end date"
                        className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold text-stone-700 outline-none focus:border-[#C86D3B] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                      />
                    </label>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsRangePickerOpen(false)}
                        className="rounded-xl border border-[#E7E5E0] px-3 py-1.5 text-xs font-semibold text-stone-600 transition hover:bg-[#FAF8F4] dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!draftRangeStart || !draftRangeEnd) return;
                          setRangeStart(draftRangeStart);
                          setRangeEnd(draftRangeEnd);
                          setIsCustomRange(true);
                          setIsRangePickerOpen(false);
                          setSelectedDateKey(null);
                        }}
                        className="rounded-xl bg-[#C86D3B] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B45D2E]"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200/60 bg-[#FFFDF9] px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:border-stone-800/80 dark:bg-stone-900">
        <div className="inline-flex rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] p-0.5 dark:border-stone-700 dark:bg-stone-800">
          <button
            type="button"
            onClick={() => setOnlyMyTasks(true)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              onlyMyTasks
                ? 'bg-[#C86D3B] text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
            }`}
          >
            My Tasks
          </button>
          <button
            type="button"
            onClick={() => setOnlyMyTasks(false)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              !onlyMyTasks
                ? 'bg-[#C86D3B] text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
            }`}
          >
            All Tasks
          </button>
        </div>

        <CustomSelect
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            ...TASK_STATUSES.map(({ id, label }) => ({ value: id, label })),
          ]}
          ariaLabel="Filter by status"
          className="w-auto min-w-[116px]"
          buttonClassName={`rounded-xl border pl-3 pr-7 py-1.5 text-xs font-semibold focus:border-[#C86D3B] ${
            statusFilter !== 'all'
              ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200'
          }`}
          menuClassName="left-0 w-40"
          chevronClassName="right-2 h-3.5 w-3.5 text-stone-400"
        />

        <CustomSelect
          value={priorityFilter}
          onChange={setPriorityFilter}
          options={[
            { value: 'all', label: 'All Priorities' },
            ...TASK_PRIORITIES.map(({ id, label }) => ({ value: id, label })),
          ]}
          ariaLabel="Filter by priority"
          className="w-auto min-w-[122px]"
          buttonClassName={`rounded-xl border pl-3 pr-7 py-1.5 text-xs font-semibold focus:border-[#C86D3B] ${
            priorityFilter !== 'all'
              ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200'
          }`}
          menuClassName="left-0 w-40"
          chevronClassName="right-2 h-3.5 w-3.5 text-stone-400"
        />

        <CustomSelect
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { value: 'all', label: 'All Categories' },
            ...TASK_CATEGORIES.map(({ id, label }) => ({ value: id, label })),
          ]}
          ariaLabel="Filter by category"
          className="w-auto min-w-[128px]"
          buttonClassName={`rounded-xl border pl-3 pr-7 py-1.5 text-xs font-semibold focus:border-[#C86D3B] ${
            categoryFilter !== 'all'
              ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200'
          }`}
          menuClassName="left-0 w-44"
          chevronClassName="right-2 h-3.5 w-3.5 text-stone-400"
        />

        <CustomSelect
          value={memberFilter}
          onChange={setMemberFilter}
          options={[
            { value: 'all', label: 'All Assignees' },
            { value: 'unassigned', label: 'Unassigned' },
            ...members.map((m) => ({ value: m.name, label: m.name })),
          ]}
          ariaLabel="Filter by assignee"
          className="w-auto min-w-[128px]"
          buttonClassName={`rounded-xl border pl-3 pr-7 py-1.5 text-xs font-semibold focus:border-[#C86D3B] ${
            memberFilter !== 'all'
              ? 'border-[#C86D3B]/60 bg-[#EFECE6]/80 text-[#9E4F24] dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200'
          }`}
          menuClassName="left-0 w-52"
          chevronClassName="right-2 h-3.5 w-3.5 text-stone-400"
          searchable
          searchPlaceholder="Search assignee..."
        />

        <button
          type="button"
          onClick={() => setHideDone((prev) => !prev)}
          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            hideDone
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-[#E7E5E0] bg-[#FAF8F4] text-stone-600 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
          }`}
        >
          {hideDone ? 'Showing Pending Only' : 'Hide Done'}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold text-stone-600 transition hover:text-[#C86D3B] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:text-amber-400"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}

        <span className="ml-auto text-[11px] font-medium text-stone-400">
          {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}
        </span>
      </div>

      <div
        className={`grid gap-5 ${
          selectedDateKey ? 'lg:grid-cols-[minmax(0,1fr)_330px]' : ''
        }`}
      >
        <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-[#FFFDF9] shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="overflow-x-auto">
            <div className="min-w-[720px]">
              {!isMultiWeekRange && (
                <div
                  style={
                    isCompactRange
                      ? { gridTemplateColumns: `repeat(${calendarDays.length}, minmax(0, 1fr))` }
                      : undefined
                  }
                  className={`${
                    isCompactRange ? 'grid' : 'grid grid-cols-7'
                  } gap-px border-b border-[#E7E5E0] bg-slate-200 dark:border-stone-800 dark:bg-stone-800`}
                >
                  {isCompactRange
                    ? calendarDays.map((date) => (
                        <div
                          key={toDateKey(date)}
                          className="bg-[#FAF8F4] px-3 py-2.5 text-center text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:bg-stone-900 dark:text-stone-400"
                        >
                          {WEEKDAYS[date.getDay()]}
                        </div>
                      ))
                    : WEEKDAYS.map((day) => (
                        <div
                          key={day}
                          className="bg-[#FAF8F4] px-3 py-2.5 text-center text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:bg-stone-900 dark:text-stone-400"
                        >
                          {day}
                        </div>
                      ))}
                </div>
              )}

              <div
                style={
                  isCompactRange
                    ? { gridTemplateColumns: `repeat(${calendarDays.length}, minmax(0, 1fr))` }
                    : undefined
                }
                className={`${
                  isCompactRange ? 'grid' : 'grid grid-cols-7'
                } gap-px bg-slate-200 dark:bg-stone-800`}
              >
                {calendarDays.map((date) => {
                  const dateKey = toDateKey(date);
                  const dateTasks = tasksByDate.get(dateKey) || [];
                  const isCurrentMonth = isCustomRange
                    ? true
                    : date.getMonth() === currentMonth.getMonth();
                  const isToday = dateKey === todayKey;
                  const isSelectedDate = dateKey === selectedDateKey;
                  const workloadStyle = WORKLOAD_CELL_STYLES[Math.min(dateTasks.length, 3)];

                  return (
                    <div
                      key={dateKey}
                      data-hover-highlight
                      aria-label={`${date.toLocaleDateString()}${
                        dateTasks.length > 0
                          ? `, ${dateTasks.length} task${dateTasks.length === 1 ? '' : 's'} due`
                          : ', no tasks due'
                      }`}
                      onClick={() => handleSelectDate(date)}
                      onDragOver={(event) => {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = 'move';
                        if (dragOverDateKey !== dateKey) {
                          setDragOverDateKey(dateKey);
                        }
                      }}
                      onDragEnter={(event) => {
                        event.preventDefault();
                        if (dragOverDateKey !== dateKey) {
                          setDragOverDateKey(dateKey);
                        }
                      }}
                      onDragLeave={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) {
                          if (dragOverDateKey === dateKey) {
                            setDragOverDateKey(null);
                          }
                        }
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setDragOverDateKey(null);
                        setDraggedTaskId(null);
                        const taskId = event.dataTransfer.getData('text/plain');
                        if (taskId && onUpdateTask) {
                          onUpdateTask(taskId, { dueDate: dateKey });
                        }
                      }}
                      className={`${(!isCustomRange && calendarViewMode === 'week') || isCompactRange ? 'min-h-56' : 'min-h-28'} relative cursor-pointer p-2 transition-all ${
                        isCurrentMonth ? workloadStyle.current : workloadStyle.adjacent
                      } ${
                        dragOverDateKey === dateKey
                          ? 'ring-2 ring-dashed ring-[#C86D3B] bg-amber-100/80 dark:bg-amber-950/70 z-10 scale-[1.01]'
                          : isSelectedDate
                            ? 'ring-2 ring-inset ring-[#C86D3B]'
                            : ''
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleSelectDate(date);
                            }}
                            aria-label={`Show tasks for ${date.toLocaleDateString()}`}
                            className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold transition ${
                              isSelectedDate
                                ? 'bg-indigo-100 text-[#9E4F24] ring-1 ring-[#C86D3B] dark:bg-indigo-900 dark:text-indigo-200'
                                : isToday
                                  ? 'bg-[#C86D3B] text-white'
                                  : isCurrentMonth
                                    ? 'text-stone-700 dark:text-stone-200'
                                    : 'text-stone-400 dark:text-stone-600'
                            }`}
                          >
                            {date.getDate()}
                          </button>
                          {isMultiWeekRange && (
                            <span className="text-[10px] font-semibold uppercase text-stone-400 dark:text-stone-500">
                              {WEEKDAYS[date.getDay()]}
                            </span>
                          )}
                        </div>
                        {dateTasks.length > 0 && (
                          <span className="text-[10px] font-medium text-stone-400">
                            {dateTasks.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {dateTasks.slice(0, 3).map((task) => {
                          const dueHighlight = getDueHighlight(task, todayKey);
                          const effort = getTaskEffortMeta(task);
                          const isBeingDragged = draggedTaskId === task.id || String(draggedTaskId) === String(task.id);
                          return (
                            <button
                              key={task.id}
                              type="button"
                              draggable
                              onDragStart={(event) => {
                                event.stopPropagation();
                                event.dataTransfer.setData('text/plain', String(task.id));
                                event.dataTransfer.effectAllowed = 'move';
                                setDraggedTaskId(task.id);
                              }}
                              onDragEnd={() => {
                                setDraggedTaskId(null);
                                setDragOverDateKey(null);
                              }}
                              onClick={(event) => {
                                event.stopPropagation();
                                navigate(`/task/${task.id}`);
                              }}
                              title={
                                dueHighlight
                                  ? `${task.title} — ${dueHighlight.label} (Drag to reschedule)`
                                  : `${task.title} (Drag to reschedule)`
                              }
                              className={`flex w-full items-center gap-1.5 truncate rounded-md px-1.5 py-1 text-left text-[10px] font-semibold cursor-grab active:cursor-grabbing transition hover:ring-1 hover:ring-indigo-400 ${
                                isBeingDragged ? 'opacity-40 scale-95 ring-2 ring-indigo-400' : ''
                              } ${
                                STATUS_STYLES[task.status] || STATUS_STYLES.todo
                              } ${dueHighlight ? dueHighlight.ring : ''}`}
                            >
                              {dueHighlight && (
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${dueHighlight.marker}`}
                                />
                              )}
                              <span className="min-w-0 flex-1 truncate">{task.title}</span>
                              {effort.estimated > 0 && !effort.isLocked && (
                                <span
                                  className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-bold ${
                                    effort.isStartEarly
                                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                      : effort.isQuickTask
                                        ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
                                        : 'bg-amber-100 text-[#9E4F24] dark:bg-amber-950/70 dark:text-amber-300'
                                  }`}
                                >
                                  {effort.remaining}h
                                </span>
                              )}
                            </button>
                          );
                        })}
                        {dateTasks.length > 3 && (
                          <p className="px-1 text-[10px] font-medium text-stone-500 dark:text-stone-400">
                            +{dateTasks.length - 3} more
                          </p>
                        )}
                      </div>

                      {dragOverDateKey === dateKey && (
                        <div className="mt-1 flex items-center justify-center rounded border border-dashed border-[#C86D3B] bg-[#C86D3B]/10 py-0.5 text-[9px] font-bold text-[#9E4F24] dark:text-amber-300">
                          Drop to move
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {selectedDateKey && (
          <aside className="calendar-panel-enter self-start rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-start justify-between gap-3 border-b border-[#E7E5E0] pb-3 dark:border-stone-800">
            <div>
              <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Day Details
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {selectedDateLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDateKey(null)}
              aria-label="Close day details"
              className="rounded-lg p-1 text-stone-400 transition hover:bg-[#EFECE6] hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Action: + Add Task */}
          {onOpenCreateTask && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => onOpenCreateTask(selectedDateKey)}
                className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#C86D3B] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B45D2E]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            </div>
          )}

          {selectedDateTasks.length > 0 ? (
            <div className="mt-3 space-y-2">
              <p className="mb-2 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                {selectedDateTasks.length} task{selectedDateTasks.length === 1 ? '' : 's'} due
              </p>
              {selectedDateTasks.map((task) => {
                const status = TASK_STATUSES.find((item) => item.id === task.status);
                const priority =
                  TASK_PRIORITIES.find((item) => item.id === task.priority) ||
                  TASK_PRIORITIES[1];
                const dueHighlight = getDueHighlight(task, todayKey);

                const isBeingDragged = draggedTaskId === task.id || String(draggedTaskId) === String(task.id);
                return (
                  <button
                    key={task.id}
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      event.stopPropagation();
                      event.dataTransfer.setData('text/plain', String(task.id));
                      event.dataTransfer.effectAllowed = 'move';
                      setDraggedTaskId(task.id);
                    }}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverDateKey(null);
                    }}
                    onClick={() => navigate(`/task/${task.id}`)}
                    title="Click to view details, or drag onto a calendar date to reschedule"
                    className={`w-full cursor-grab active:cursor-grabbing rounded-xl border p-3 text-left transition hover:border-indigo-200 hover:bg-[#EFECE6]/50 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/20 ${
                      isBeingDragged ? 'opacity-40 scale-95 ring-2 ring-indigo-400' : ''
                    } ${
                      dueHighlight ? dueHighlight.ring : 'border-[#E7E5E0] dark:border-stone-800'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold text-stone-400">
                        {formatTaskId(task.id)}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {dueHighlight && (
                          <span className={`rounded-md border px-1.5 py-0.5 text-[9px] font-semibold ${dueHighlight.badge}`}>
                            {dueHighlight.label}
                          </span>
                        )}
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${priority.badgeClass}`}
                        >
                          {priority.label}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">
                      {task.title}
                    </p>
                    {(() => {
                      const effort = getTaskEffortMeta(task);
                      return (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                          {status && (
                            <span
                              className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${status.color}`}
                            >
                              {status.label}
                            </span>
                          )}
                          {effort.estimated > 0 && !effort.isLocked && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                effort.isStartEarly
                                  ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300'
                                  : effort.isQuickTask
                                    ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300'
                                    : 'border-amber-200 bg-amber-50 text-[#9E4F24] dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300'
                              }`}
                            >
                              <Clock className="h-2.5 w-2.5" />
                              {effort.isStartEarly
                                ? `${effort.remaining}h · Start Early`
                                : effort.isPlanNext
                                  ? `${effort.remaining}h · Plan Next`
                                  : effort.isQuickTask
                                    ? `${effort.remaining}h · Quick`
                                    : `${effort.remaining}h left`}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-4 text-center text-xs text-stone-400 dark:text-stone-500">
              No tasks are due on this date.
            </p>
          )}

          {/* Work Activity on Selected Day (e.g. Yesterday / Today) */}
          <div className="mt-4 border-t border-[#E7E5E0] pt-3 dark:border-stone-800">
            <div className="mb-2 flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                <Clock className="h-3.5 w-3.5 text-[#C86D3B]" />
                Work Activity ({selectedDateActivity.length})
              </p>
            </div>
            {selectedDateActivity.length > 0 ? (
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                {selectedDateActivity.map((log) => {
                  const timeLabel = log.time
                    ? new Date(log.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '';
                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => log.taskId && navigate(`/task/${log.taskId}`)}
                      className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-2.5 py-2 text-left transition hover:border-[#C86D3B]/40 dark:border-stone-800 dark:bg-stone-800/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-bold text-stone-800 dark:text-stone-200">
                          {log.taskTitle}
                        </span>
                        {timeLabel && (
                          <span className="shrink-0 text-[10px] text-stone-400">{timeLabel}</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-600 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          {log.user}
                        </span>{' '}
                        {log.message}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="py-2 text-center text-[11px] text-stone-400 dark:text-stone-500">
                No logged activity on this day.
              </p>
            )}
          </div>
          </aside>
        )}
      </div>

      <div className="space-y-2 text-[11px] font-medium text-stone-500 dark:text-stone-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-stone-700 dark:text-stone-300">Workload:</span>
          {[
            ['0', 'No tasks', 'bg-[#FFFDF9] dark:bg-stone-900'],
            ['1', '1 task', 'bg-[#EFECE6] dark:bg-amber-950/30'],
            ['2', '2 tasks', 'bg-indigo-100 dark:bg-indigo-900/45'],
            ['3+', '3+ tasks', 'bg-indigo-200 dark:bg-indigo-800/70'],
          ].map(([count, label, color]) => (
            <span key={count} className="inline-flex items-center gap-1.5">
              <span className={`h-3 w-3 rounded-sm border border-[#E7E5E0] dark:border-stone-700 ${color}`} />
              {label}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-stone-700 dark:text-stone-300">Status:</span>
          {[
            ['todo', 'To Do'],
            ['in_progress', 'In Progress'],
            ['done', 'Completed'],
          ].map(([status, label]) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  status === 'todo'
                    ? 'bg-purple-500'
                    : status === 'in_progress'
                      ? 'bg-blue-500'
                      : 'bg-emerald-500'
                }`}
              />
              {label}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-stone-700 dark:text-stone-300">Due:</span>
          {Object.entries(DUE_HIGHLIGHTS).map(([key, highlight]) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${highlight.marker}`} />
              {highlight.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
