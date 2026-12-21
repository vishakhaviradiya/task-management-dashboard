import React, { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { formatDate, formatTaskId, TASK_STATUSES } from '../utils/taskHelpers';
import ConfirmModal from '../components/ConfirmModal';

export default function RecycleBin({
  deletedTasks = [],
  isAdmin = false,
  onRestoreTask,
  onPermanentlyDeleteTask,
  onEmptyRecycleBin,
}) {
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [isEmptyModalOpen, setIsEmptyModalOpen] = useState(false);

  const handleConfirmSingleDelete = () => {
    if (!isAdmin) return;
    if (taskToDelete && onPermanentlyDeleteTask) {
      onPermanentlyDeleteTask(taskToDelete.id);
      setTaskToDelete(null);
    }
  };

  const handleConfirmEmpty = () => {
    if (!isAdmin) return;
    if (onEmptyRecycleBin) {
      onEmptyRecycleBin();
      setIsEmptyModalOpen(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Recycle Bin
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {isAdmin
              ? 'Deleted tasks stay here until you restore them or permanently delete them.'
              : 'Deleted tasks stay here until you restore them (only Admins can permanently delete tasks).'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-[#EFECE6] dark:bg-stone-800 px-3 py-1 text-xs font-semibold text-stone-600 dark:text-stone-300">
            {deletedTasks.length} {deletedTasks.length === 1 ? 'task' : 'tasks'}
          </span>

          {isAdmin && deletedTasks.length > 0 && onEmptyRecycleBin && (
            <button
              type="button"
              onClick={() => setIsEmptyModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition shadow-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Empty Recycle Bin
            </button>
          )}
        </div>
      </header>

      {deletedTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-[#FFFDF9] dark:bg-stone-900 p-12 text-center">
          <Trash2 className="mx-auto mb-3 h-10 w-10 text-stone-300 dark:text-stone-600" />
          <h2 className="text-sm font-semibold text-stone-700 dark:text-stone-200">
            Recycle Bin is empty
          </h2>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Tasks you delete will appear here, where you can restore them or permanently delete them.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-stone-100 dark:divide-stone-800 overflow-hidden rounded-2xl border border-stone-200/80 dark:border-stone-800 bg-[#FFFDF9] dark:bg-stone-900 shadow-xs">
          {deletedTasks.map((task) => {
            const status = TASK_STATUSES.find((item) => item.id === task.status);
            const deletedDate = task.deletedAt ? new Date(task.deletedAt) : null;
            const deletedDateLabel =
              deletedDate && !Number.isNaN(deletedDate.getTime())
                ? deletedDate.toLocaleString()
                : 'Unknown date';

            return (
              <div
                key={task.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 hover:bg-slate-50/50 dark:hover:bg-stone-800/30 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-[#E7E5E0] bg-[#EFECE6] px-2 py-0.5 text-[11px] font-mono font-bold text-stone-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-400">
                      {formatTaskId(task.id)}
                    </span>
                    {status && (
                      <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                        {status.label}
                      </span>
                    )}
                  </div>
                  <h2 className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {task.title}
                  </h2>
                  {task.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-stone-500 dark:text-stone-400">
                      {task.description}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-stone-400 dark:text-stone-500">
                    Deleted {deletedDateLabel}
                    {task.deletedBy ? ` · Deleted by ${task.deletedBy}` : ''}
                    {task.dueDate ? ` · Due ${formatDate(task.dueDate)}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestoreTask(task.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-[#EFECE6] px-3 py-1.5 text-xs font-semibold text-[#9E4F24] transition hover:bg-indigo-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-indigo-950"
                    title="Restore task to dashboard"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore Task
                  </button>

                  {isAdmin && onPermanentlyDeleteTask && (
                    <button
                      type="button"
                      onClick={() => setTaskToDelete(task)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 transition hover:bg-rose-100 dark:hover:bg-rose-900/60"
                      title="Permanently delete this task"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      Delete Permanently
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Modal for Single Task Permanent Delete */}
      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        title="Permanently delete this task?"
        message={`"${taskToDelete?.title}" will be permanently removed. This action cannot be undone.`}
        confirmText="Permanently Delete"
        cancelText="Cancel"
        onConfirm={handleConfirmSingleDelete}
        onCancel={() => setTaskToDelete(null)}
      />

      {/* Confirm Modal for Emptying Entire Recycle Bin */}
      <ConfirmModal
        isOpen={isEmptyModalOpen}
        title="Empty Recycle Bin?"
        message={`Are you sure you want to permanently delete all ${deletedTasks.length} task${deletedTasks.length === 1 ? '' : 's'}? This action cannot be undone.`}
        confirmText="Empty Recycle Bin"
        cancelText="Cancel"
        onConfirm={handleConfirmEmpty}
        onCancel={() => setIsEmptyModalOpen(false)}
      />
    </div>
  );
}
