import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { formatTaskId, TASK_PRIORITIES, TASK_STATUSES } from '../utils/taskHelpers';
import { supabase } from '../utils/supabaseClient';

const EVENT_TYPES = [
  {
    id: 'release',
    label: 'Release Day',
    pill: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    dot: 'bg-blue-500',
  },
  {
    id: 'leave',
    label: 'Leave',
    pill: 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
    dot: 'bg-purple-500',
  },
  {
    id: 'meeting',
    label: 'Meeting',
    pill: 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
    dot: 'bg-cyan-500',
  },
];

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

export default function CalendarView({
  tasks = [],
  onUpdateTask,
  members = [],
  currentUserName = '',
  currentUserId = null,
  projectId = null,
  onOpenCreateTask,
  onNotify,
  onRecordActivity,
}) {
  const navigate = useNavigate();
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [todayKey] = useState(() => toDateKey(new Date()));
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverDateKey, setDragOverDateKey] = useState(null);

  // Filters
  const [onlyMyTasks, setOnlyMyTasks] = useState(false);
  const [memberFilter, setMemberFilter] = useState('all');
  const [hideDone, setHideDone] = useState(false);

  // Team Calendar Events (Release Day, Leave, Meeting)
  const [events, setEvents] = useState([]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState('release');

  const fetchEvents = useCallback(async () => {
    if (!currentUserId) {
      setEvents([]);
      return;
    }
    try {
      let query = supabase
        .from('calendar_events')
        .select('*')
        .order('event_date', { ascending: true });
      if (projectId) query = query.eq('project_id', projectId);
      const { data, error } = await query;
      if (error) {
        console.warn('Calendar events fetch skipped:', error.message);
        return;
      }
      setEvents(data || []);
    } catch (err) {
      console.warn('Calendar events error:', err);
    }
  }, [currentUserId, projectId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleAddEvent = async (e) => {
    e.preventDefault();
    const cleanTitle = eventTitle.trim();
    if (!cleanTitle || !selectedDateKey) return;

    const newEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      project_id: projectId || null,
      title: cleanTitle,
      event_date: selectedDateKey,
      type: eventType,
      created_by: currentUserId || null,
    };

    setEvents((prev) => [...prev, newEvent]);
    setEventTitle('');
    setShowEventForm(false);

    if (currentUserId) {
      const { error } = await supabase.from('calendar_events').insert([newEvent]);
      if (error) {
        console.error('Supabase add calendar event error:', error.message);
        onNotify?.('error', 'Failed to Save Event', error.message);
        fetchEvents();
        return;
      }
    }
    const typeLabel = EVENT_TYPES.find((t) => t.id === eventType)?.label || eventType;
    onRecordActivity?.('calendar_event', cleanTitle, `added ${typeLabel} event on ${selectedDateKey}`);
    onNotify?.('success', 'Event Added', `"${cleanTitle}" added on ${selectedDateKey}.`);
  };

  const handleDeleteEvent = async (evt) => {
    setEvents((prev) => prev.filter((item) => item.id !== evt.id));
    if (currentUserId) {
      const { error } = await supabase.from('calendar_events').delete().eq('id', evt.id);
      if (error) {
        onNotify?.('error', 'Failed to Delete Event', error.message);
        fetchEvents();
        return;
      }
    }
    onRecordActivity?.('calendar_event', evt.title, `removed event on ${evt.event_date}`);
  };

  const filteredTasks = useMemo(() => {
    const me = (currentUserName || '').trim().toLowerCase();
    return tasks.filter((task) => {
      if (hideDone && task.status === 'done') return false;
      const assignees = Array.isArray(task.assignees) ? task.assignees : [];
      if (onlyMyTasks && me) {
        const isMine = assignees.some((a) => String(a || '').trim().toLowerCase() === me);
        if (!isMine) return false;
      }
      if (memberFilter !== 'all') {
        const target = memberFilter.trim().toLowerCase();
        const matchesMember = assignees.some(
          (a) => String(a || '').trim().toLowerCase() === target
        );
        if (!matchesMember) return false;
      }
      return true;
    });
  }, [tasks, hideDone, onlyMyTasks, memberFilter, currentUserName]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    events.forEach((evt) => {
      if (!evt?.event_date) return;
      const list = map.get(evt.event_date) || [];
      list.push(evt);
      map.set(evt.event_date, list);
    });
    return map;
  }, [events]);

  const tasksByDate = useMemo(() => {
    const result = new Map();
    filteredTasks.forEach((task) => {
      if (!task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) return;
      const dateTasks = result.get(task.dueDate) || [];
      dateTasks.push(task);
      result.set(task.dueDate, dateTasks);
    });
    return result;
  }, [filteredTasks]);

  const calendarDays = useMemo(() => {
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
  }, [currentMonth]);

  const monthLabel = currentMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const selectedDate = selectedDateKey
    ? new Date(`${selectedDateKey}T00:00:00`)
    : null;
  const selectedDateTasks = selectedDateKey ? tasksByDate.get(selectedDateKey) || [] : [];
  const selectedDateLabel = selectedDate
    ? selectedDate.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Select a date';

  const handleSelectDate = (date) => {
    setSelectedDateKey(toDateKey(date));
    if (
      date.getMonth() !== currentMonth.getMonth() ||
      date.getFullYear() !== currentMonth.getFullYear()
    ) {
      setCurrentMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  };

  return (
    <section className="max-w-7xl mx-auto space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const today = new Date();
              setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
              setSelectedDateKey(todayKey);
            }}
            className="rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-[#FAF8F4] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            Today
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                {
                  setSelectedDateKey(null);
                  setCurrentMonth(
                    (month) => new Date(month.getFullYear(), month.getMonth() - 1, 1)
                  );
                }
              }
              aria-label="Previous month"
              className="rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] p-2 text-stone-600 transition hover:bg-[#FAF8F4] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-36 text-center text-sm font-bold text-stone-800 dark:text-stone-100">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() =>
                {
                  setSelectedDateKey(null);
                  setCurrentMonth(
                    (month) => new Date(month.getFullYear(), month.getMonth() + 1, 1)
                  );
                }
              }
              aria-label="Next month"
              className="rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] p-2 text-stone-600 transition hover:bg-[#FAF8F4] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-3 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="inline-flex rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] p-0.5 dark:border-stone-700 dark:bg-stone-800">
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
        </div>

        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
          aria-label="Filter by member"
          className="rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-stone-700 outline-none focus:border-[#C86D3B] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <option value="all">All Members</option>
          {members.map((m) => (
            <option key={m.id} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>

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

        <span className="ml-auto text-[11px] font-medium text-stone-400">
          {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}
        </span>
      </div>

      <div
        className={`grid gap-5 ${
          selectedDateKey ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''
        }`}
      >
        <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-[#FFFDF9] shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="overflow-x-auto">
            <div className="min-w-[720px]">
              <div className="grid grid-cols-7 gap-px border-b border-[#E7E5E0] bg-slate-200 dark:border-stone-800 dark:bg-stone-800">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="bg-[#FAF8F4] px-3 py-2.5 text-center text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:bg-stone-900 dark:text-stone-400"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-px bg-slate-200 dark:bg-stone-800">
                {calendarDays.map((date) => {
                  const dateKey = toDateKey(date);
                  const dateTasks = tasksByDate.get(dateKey) || [];
                  const isCurrentMonth = date.getMonth() === currentMonth.getMonth();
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
                      className={`min-h-28 relative cursor-pointer p-2 transition-all ${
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
                        {dateTasks.length > 0 && (
                          <span className="text-[10px] font-medium text-stone-400">
                            {dateTasks.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {(eventsByDate.get(dateKey) || []).slice(0, 2).map((evt) => {
                          const cfg = EVENT_TYPES.find((t) => t.id === evt.type) || EVENT_TYPES[0];
                          return (
                            <div
                              key={evt.id}
                              title={`${cfg.label}: ${evt.title}`}
                              className={`flex items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${cfg.pill}`}
                            >
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cfg.dot}`} />
                              <span className="truncate">{evt.title}</span>
                            </div>
                          );
                        })}
                        {dateTasks.slice(0, 3).map((task) => {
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
                              <span className="truncate">{task.title}</span>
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

          {/* Quick Actions: + Add Task & + Event */}
          <div className="mt-3 flex items-center gap-2">
            {onOpenCreateTask && (
              <button
                type="button"
                onClick={() => onOpenCreateTask(selectedDateKey)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#C86D3B] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B45D2E]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowEventForm((prev) => !prev)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-[#C86D3B]/50 hover:text-[#C86D3B] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Event
            </button>
          </div>

          {showEventForm && (
            <form
              onSubmit={handleAddEvent}
              className="mt-3 space-y-2 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] p-3 dark:border-stone-800 dark:bg-stone-950/60"
            >
              <input
                type="text"
                required
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="e.g. Release v1.2, Team Leave"
                className="w-full rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] px-2.5 py-1.5 text-xs text-stone-900 outline-none focus:border-[#C86D3B] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="w-full appearance-none rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] pl-2.5 pr-8 py-1.5 text-xs font-medium text-stone-700 outline-none cursor-pointer dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500 dark:text-stone-400" />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#C86D3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B45D2E]"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {/* Events for selected date */}
          {(eventsByDate.get(selectedDateKey) || []).length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Events</p>
              {(eventsByDate.get(selectedDateKey) || []).map((evt) => {
                const cfg = EVENT_TYPES.find((t) => t.id === evt.type) || EVENT_TYPES[0];
                return (
                  <div
                    key={evt.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${cfg.pill}`}
                  >
                    <span className="truncate">{evt.title}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(evt)}
                      aria-label={`Delete ${evt.title}`}
                      className="shrink-0 opacity-70 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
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
                      <div className="flex items-center gap-1">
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
                    {status && (
                      <span
                        className={`mt-2 inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${status.color}`}
                      >
                        {status.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-stone-400 dark:text-stone-500">
              No tasks are due on this date.
            </p>
          )}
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
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-stone-700 dark:text-stone-300">Events:</span>
          {EVENT_TYPES.map((evt) => (
            <span key={evt.id} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${evt.dot}`} />
              {evt.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
