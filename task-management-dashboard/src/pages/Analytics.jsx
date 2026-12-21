import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, ListTodo } from 'lucide-react';
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES } from '../utils/taskHelpers';

const STATUS_COLORS = {
  todo: '#8b5cf6',
  in_progress: '#3b82f6',
  done: '#10b981',
};

const PRIORITY_COLORS = {
  low: 'bg-emerald-500',
  medium: 'bg-amber-500',
  high: 'bg-rose-500',
};

const toDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function ChartCard({ title, description, children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-100/70 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-indigo-600/50 dark:hover:shadow-indigo-950/30 ${className}`}
    >
      <div className="mb-3.5">
        <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">{title}</h2>
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{description}</p>
      </div>
      {children}
    </section>
  );
}

function MetricCard({ label, value, caption, icon: Icon, iconClass }) {
  return (
    <article className="group rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-3.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-100/70 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-indigo-600/50 dark:hover:shadow-indigo-950/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">{label}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            {value}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">{caption}</p>
        </div>
        <span className={`rounded-xl p-2.5 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3 ${iconClass}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}

export default function Analytics({ tasks = [] }) {
  const [todayKey] = useState(() => toDateKey(new Date()));
  const analytics = useMemo(() => {
    const todayTime = Date.parse(`${todayKey}T00:00:00Z`);
    const countsByStatus = Object.fromEntries(
      TASK_STATUSES.map(({ id }) => [id, 0])
    );
    const countsByPriority = Object.fromEntries(
      TASK_PRIORITIES.map(({ id }) => [id, 0])
    );
    const countsByCategory = Object.fromEntries(
      TASK_CATEGORIES.map(({ id }) => [id, 0])
    );
    let overdue = 0;
    let dueNextSevenDays = 0;
    let totalEstimatedHours = 0;
    let totalCompletedHours = 0;
    let totalRemainingHours = 0;
    const workloadMap = new Map();

    const roundHours = (val) => Math.round(val * 100) / 100;

    tasks.forEach((task) => {
      if (Object.hasOwn(countsByStatus, task.status)) countsByStatus[task.status] += 1;
      if (Object.hasOwn(countsByPriority, task.priority)) countsByPriority[task.priority] += 1;
      if (Object.hasOwn(countsByCategory, task.category)) countsByCategory[task.category] += 1;

      const est = Number(task.estimated_hours) || 0;
      const comp = Number(task.completed_hours) || 0;
      const rem = Math.max(0, roundHours(est - comp));
      totalEstimatedHours += est;
      totalCompletedHours += comp;
      totalRemainingHours += rem;

      const assignees =
        Array.isArray(task.assignees) && task.assignees.length > 0
          ? task.assignees
          : ['Unassigned'];

      assignees.forEach((assignee) => {
        const key = String(assignee || 'Unassigned').trim() || 'Unassigned';
        const prev = workloadMap.get(key) || {
          name: key,
          tasks: 0,
          estimated: 0,
          completed: 0,
          remaining: 0,
        };
        prev.tasks += 1;
        prev.estimated = roundHours(prev.estimated + est);
        prev.completed = roundHours(prev.completed + comp);
        prev.remaining = roundHours(prev.remaining + rem);
        workloadMap.set(key, prev);
      });

      if (task.status === 'done' || !task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) {
        return;
      }

      const dueTime = Date.parse(`${task.dueDate}T00:00:00Z`);
      if (Number.isNaN(dueTime)) return;
      const daysUntilDue = Math.round((dueTime - todayTime) / 86400000);
      if (daysUntilDue < 0) overdue += 1;
      else if (daysUntilDue <= 7) dueNextSevenDays += 1;
    });

    totalEstimatedHours = roundHours(totalEstimatedHours);
    totalCompletedHours = roundHours(totalCompletedHours);
    totalRemainingHours = roundHours(totalRemainingHours);
    const totalOverHours =
      totalEstimatedHours > 0 && totalCompletedHours > totalEstimatedHours
        ? roundHours(totalCompletedHours - totalEstimatedHours)
        : 0;
    const workload = Array.from(workloadMap.values()).sort(
      (a, b) => b.remaining - a.remaining || b.tasks - a.tasks
    );

    const total = tasks.length;
    const completed = countsByStatus.done;
    return {
      total,
      completed,
      completionRate: total ? Math.round((completed / total) * 100) : 0,
      overdue,
      dueNextSevenDays,
      countsByStatus,
      countsByPriority,
      countsByCategory,
      totalEstimatedHours,
      totalCompletedHours,
      totalRemainingHours,
      totalOverHours,
      workload,
    };
  }, [tasks, todayKey]);

  const statusSegments = useMemo(() => {
    return TASK_STATUSES.map((status, index) => {
      const count = analytics.countsByStatus[status.id] || 0;
      const percentage = analytics.total ? (count / analytics.total) * 100 : 0;
      const offset = analytics.total
        ? TASK_STATUSES.slice(0, index).reduce((sum, previousStatus) => (
            sum + ((analytics.countsByStatus[previousStatus.id] || 0) / analytics.total) * 100
          ), 0)
        : 0;
      return { ...status, count, percentage, offset };
    });
  }, [analytics]);

  const maxCategoryCount = Math.max(
    1,
    ...TASK_CATEGORIES.map(({ id }) => analytics.countsByCategory[id] || 0)
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <header className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C86D3B] dark:text-amber-400">
            Workspace insights
          </p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
              Analytics
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              A live overview of task progress, priorities, and deadlines.
            </p>
          </div>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total tasks"
          value={analytics.total}
          caption="Across all task statuses"
          icon={ListTodo}
          iconClass="bg-[#EFECE6] text-[#C86D3B] dark:bg-amber-950/60 dark:text-amber-400"
        />
        <MetricCard
          label="Completion rate"
          value={`${analytics.completionRate}%`}
          caption={`${analytics.completed} completed`}
          icon={CheckCircle2}
          iconClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <MetricCard
          label="Overdue"
          value={analytics.overdue}
          caption="Unfinished past-due tasks"
          icon={AlertTriangle}
          iconClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
        />
        <MetricCard
          label="Due in 7 days"
          value={analytics.dueNextSevenDays}
          caption="Upcoming unfinished tasks"
          icon={Clock3}
          iconClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
      </section>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <ChartCard title="Tasks by status" description="How work is distributed across the board.">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-5">
            <div className="relative h-32 w-32 shrink-0">
              <svg
                viewBox="0 0 100 100"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label={`Task status distribution: ${statusSegments.map((item) => `${item.label} ${item.count}`).join(', ')}`}
              >
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-stone-100 dark:text-stone-800"
                />
                {statusSegments.map((segment) => segment.percentage > 0 && (
                  <circle
                    key={segment.id}
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke={STATUS_COLORS[segment.id]}
                    strokeWidth="12"
                    strokeDasharray={`${segment.percentage} ${100 - segment.percentage}`}
                    strokeDashoffset={-segment.offset}
                    pathLength="100"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
                  {analytics.total}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                  tasks
                </span>
              </div>
            </div>
            <div className="w-full space-y-3 sm:max-w-xs">
              {statusSegments.map((segment) => (
                <div key={segment.id} className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: STATUS_COLORS[segment.id] }}
                    />
                    <span className="truncate text-stone-600 dark:text-stone-300">{segment.label}</span>
                  </div>
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {segment.count}
                    <span className="ml-1 font-medium text-stone-400">
                      ({Math.round(segment.percentage)}%)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>

        <ChartCard title="Tasks by priority" description="Identify where high-priority work is concentrated.">
          <div className="space-y-3 pt-0.5">
            {TASK_PRIORITIES.slice().reverse().map((priority) => {
              const count = analytics.countsByPriority[priority.id] || 0;
              const percentage = analytics.total ? (count / analytics.total) * 100 : 0;
              return (
                <div key={priority.id}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold capitalize text-stone-700 dark:text-stone-300">
                      {priority.label}
                    </span>
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      {count} <span className="font-medium text-stone-400">({Math.round(percentage)}%)</span>
                    </span>
                  </div>
                  <div
                    className="h-2.5 overflow-hidden rounded-full bg-[#EFECE6] dark:bg-stone-800"
                    role="img"
                    aria-label={`${priority.label}: ${count} tasks`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${PRIORITY_COLORS[priority.id]}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCard>

        <ChartCard
          title="Tasks by category"
          description="Compare the number of tasks in each project area."
        >
          <div className="space-y-2.5">
            {TASK_CATEGORIES.map((category) => {
              const count = analytics.countsByCategory[category.id] || 0;
              const percentage = (count / maxCategoryCount) * 100;
              return (
                <div key={category.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-stone-700 dark:text-stone-300">
                      <span className={`h-2 w-2 rounded-full ${category.dotColor}`} />
                      {category.label}
                    </span>
                    <span className="font-bold text-stone-900 dark:text-stone-100">{count}</span>
                  </div>
                  <div
                    className="h-2.5 overflow-hidden rounded-full bg-[#EFECE6] dark:bg-stone-800"
                    role="img"
                    aria-label={`${category.label}: ${count} tasks`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${category.dotColor}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCard>
      </div>

      {/* Time Tracking & Member Workload (Azure DevOps style) */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <ChartCard
          title="Time Tracking (Hours)"
          description="Estimated vs completed vs remaining effort across this project."
        >
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 dark:border-stone-800 dark:bg-stone-950/60">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  Estimated
                </p>
                <p className="mt-1 text-lg font-extrabold text-stone-900 dark:text-stone-100">
                  {analytics.totalEstimatedHours}h
                </p>
              </div>
              <div className="rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 dark:border-stone-800 dark:bg-stone-950/60">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Completed
                </p>
                <p className="mt-1 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                  {analytics.totalCompletedHours}h
                </p>
              </div>
              <div className="rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 dark:border-stone-800 dark:bg-stone-950/60">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#C86D3B] dark:text-amber-400">
                  Remaining
                </p>
                <p className="mt-1 text-lg font-extrabold text-[#C86D3B] dark:text-amber-300">
                  {analytics.totalRemainingHours}h
                </p>
              </div>
            </div>

            {analytics.totalEstimatedHours === 0 && analytics.totalCompletedHours === 0 ? (
              <p className="py-4 text-center text-xs text-stone-400 dark:text-stone-500">
                No hours estimated or logged yet. Add Estimated Hours on tasks to track effort.
              </p>
            ) : (
              <div className="space-y-3">
                {[
                  {
                    label: 'Estimated',
                    value: analytics.totalEstimatedHours,
                    color: 'bg-stone-400 dark:bg-stone-600',
                  },
                  {
                    label: 'Completed',
                    value: analytics.totalCompletedHours,
                    color: 'bg-emerald-500',
                  },
                  {
                    label: 'Remaining',
                    value: analytics.totalRemainingHours,
                    color: 'bg-[#C86D3B]',
                  },
                ].map((bar) => {
                  const maxVal = Math.max(
                    1,
                    analytics.totalEstimatedHours,
                    analytics.totalCompletedHours,
                    analytics.totalRemainingHours
                  );
                  const widthPct = Math.round((bar.value / maxVal) * 100);
                  return (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-stone-700 dark:text-stone-300">
                          {bar.label}
                        </span>
                        <span className="font-bold text-stone-900 dark:text-stone-100">
                          {bar.value}h
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE6] dark:bg-stone-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${bar.color}`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {analytics.totalOverHours > 0 && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                    Total completed hours exceed estimate by {analytics.totalOverHours}h
                  </p>
                )}
              </div>
            )}
          </div>
        </ChartCard>

        <ChartCard
          title="Member Workload"
          description="Tasks and remaining vs completed hours per team member."
        >
          {analytics.workload.length === 0 ? (
            <p className="py-8 text-center text-xs text-stone-400 dark:text-stone-500">
              No tasks found for workload breakdown.
            </p>
          ) : (
            <div className="space-y-3.5">
              {analytics.workload.map((member) => {
                const maxMemberHours = Math.max(
                  1,
                  ...analytics.workload.map((m) => Math.max(m.estimated, m.completed))
                );
                const donePct = Math.round((member.completed / maxMemberHours) * 100);
                const remPct = Math.round((member.remaining / maxMemberHours) * 100);
                return (
                  <div key={member.name} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-stone-800 dark:text-stone-200">
                        {member.name}
                        <span className="ml-1.5 font-normal text-stone-400">
                          · {member.tasks} {member.tasks === 1 ? 'task' : 'tasks'}
                        </span>
                      </span>
                      <span className="font-medium text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {member.completed}h done
                        </span>
                        {' · '}
                        <span className="font-semibold text-[#C86D3B] dark:text-amber-400">
                          {member.remaining}h left
                        </span>
                      </span>
                    </div>
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE6] dark:bg-stone-800">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.min(100, donePct)}%` }}
                        title={`Completed: ${member.completed}h`}
                      />
                      <div
                        className="h-full bg-[#C86D3B] transition-all duration-300"
                        style={{ width: `${Math.min(100 - Math.min(100, donePct), remPct)}%` }}
                        title={`Remaining: ${member.remaining}h`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
