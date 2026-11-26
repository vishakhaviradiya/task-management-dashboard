import React, { useMemo, useState } from 'react';
import { X, Clock, Activity, Search } from 'lucide-react';

const EVENT_LABELS = {
  create: 'Task Created',
  update: 'Task Updated',
  delete: 'Task Deleted',
  assign: 'Task Assigned',
  status: 'Status Changed',
  priority: 'Priority Changed',
  restore: 'Task Restored',
  member_added: 'Member Added',
  member_removed: 'Member Removed',
  member_updated: 'Member Updated',
  invite_saved: 'Invite Saved',
  invite_cancelled: 'Invite Cancelled',
};

const EVENT_FILTERS = [
  { value: 'all', label: 'All Activities' },
  { value: 'create', label: 'Task Created' },
  { value: 'update', label: 'Task Updated' },
  { value: 'delete', label: 'Task Deleted' },
  { value: 'assign', label: 'Task Assigned' },
  { value: 'status', label: 'Status Changed' },
  { value: 'priority', label: 'Priority Changed' },
  { value: 'restore', label: 'Task Restored' },
  { value: 'member_added', label: 'Member Added' },
  { value: 'member_removed', label: 'Member Removed' },
  { value: 'member_updated', label: 'Member Updated' },
  { value: 'invite', label: 'Invite Activity' },
];

const getEventLabel = (type) => EVENT_LABELS[type] || 'Activity';

const getEventColor = (type) => {
  if (type === 'create' || type === 'member_added') {
    return 'bg-emerald-500 ring-emerald-100 dark:ring-emerald-950';
  }
  if (type === 'delete' || type === 'member_removed') {
    return 'bg-rose-500 ring-rose-100 dark:ring-rose-950';
  }
  if (type === 'status') return 'bg-blue-500 ring-blue-100 dark:ring-blue-950';
  if (type === 'priority') return 'bg-orange-500 ring-orange-100 dark:ring-orange-950';
  if (type === 'assign') return 'bg-indigo-500 ring-indigo-100 dark:ring-indigo-950';
  return 'bg-amber-500 ring-amber-100 dark:ring-amber-950';
};

const formatDateTime = (time) => {
  if (!time) return 'Just now';
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function ActivityDrawer({
  isOpen,
  onClose,
  activityLogs = [],
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [eventFilter, setEventFilter] = useState('all');

  const filteredLogs = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return [...activityLogs]
      .sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0))
      .filter((log) => {
        const matchesFilter = eventFilter === 'all'
          || log.type === eventFilter
          || (eventFilter === 'invite' && ['invite_saved', 'invite_cancelled'].includes(log.type));
        if (!matchesFilter) return false;
        if (!query) return true;
        const searchableText = [
          getEventLabel(log.type),
          log.user,
          log.taskTitle,
          log.message,
          formatDateTime(log.time),
        ].join(' ').toLowerCase();
        return searchableText.includes(query);
      });
  }, [activityLogs, eventFilter, searchTerm]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <aside className="fixed top-0 bottom-0 right-0 z-50 w-80 sm:w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out animate-slide-left">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Activity History
              </h3>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Live project audit log
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close activity history"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search activities..."
              aria-label="Search activities"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:focus:ring-indigo-950"
            />
          </div>
          <select
            value={eventFilter}
            onChange={(event) => setEventFilter(event.target.value)}
            aria-label="Filter activities"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            {EVENT_FILTERS.map((filter) => (
              <option key={filter.value} value={filter.value}>{filter.label}</option>
            ))}
          </select>
          <p className="text-[10px] text-slate-400" aria-live="polite">
            Showing {filteredLogs.length} of {activityLogs.length} activities
          </p>
        </div>

        {/* Timeline List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {filteredLogs.length > 0 ? (
            filteredLogs.map((log) => {
              return (
                <div key={log.id} className="relative flex items-start gap-3 text-xs group">
                  {/* Avatar / Icon Dot */}
                  <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ring-4 ${getEventColor(log.type)}`} />

                  <div className="flex-1 min-w-0 bg-slate-50/70 dark:bg-slate-800/40 p-3 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                    <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      {getEventLabel(log.type)}
                    </p>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {log.user || 'You'}
                      </span>{' '}
                      {log.message}{' '}
                      <span className="font-medium text-indigo-600 dark:text-indigo-400">
                        "{log.taskTitle}"
                      </span>
                    </p>
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>{formatDateTime(log.time)}</span>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <Clock className="w-8 h-8 stroke-1 mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-semibold">
                {activityLogs.length ? 'No matching activities' : 'No recent activity yet'}
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                {activityLogs.length
                  ? 'Try another search or activity filter.'
                  : 'Task and team actions will appear here.'}
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
