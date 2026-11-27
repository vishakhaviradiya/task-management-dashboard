import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Trash2,
  CheckCircle2,
  FolderOpen,
  ChevronDown,
  CheckSquare,
  Square,
  Plus,
  Save,
  FileText,
  MessageSquare,
} from 'lucide-react';
import {
  formatDate,
  formatTaskId,
  TASK_STATUSES,
  TASK_PRIORITIES,
  TASK_CATEGORIES,
  findTaskById,
} from '../utils/taskHelpers';
import ConfirmModal from '../components/ConfirmModal';
import CommentsSection from '../components/CommentsSection';

/**
 * TaskDetails Page.
 * Dedicated route for viewing in-depth task information (`/task/:id`).
 * 
 * Demonstrates:
 * - React Router hooks: useParams to retrieve :id and useNavigate for programmatic redirects.
 * - Full CRUD capabilities: editing task directly, deleting with confirmation, toggling status.
 * - Conditional rendering: Fallback empty/not found screen when task ID does not exist.
 */
export default function TaskDetails({
  tasks,
  onUpdateTask,
  onDeleteTask,
  onToggleSubtask,
  onAddComment,
  onDeleteComment,
  onUpdateComment,
}) {
  const { id } = useParams();
  const navigate = useNavigate();

  // Find task flexibly by full id ('task-1') or short index ('1')
  const task = findTaskById(tasks, id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isSavedNotice, setIsSavedNotice] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('details');

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setDueDate(task.dueDate || '');
      setTagsInput(Array.isArray(task.tags) ? task.tags.join(', ') : '');
    }
  }, [task]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isDeleteModalOpen) {
        setIsDeleteModalOpen(false);
        return;
      }
      navigate('/');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleteModalOpen, navigate]);

  // If task not found
  if (!task) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center mb-4">
          <FolderOpen className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Task Not Found
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
          The task you are looking for may have been deleted or moved.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const priorityConfig = TASK_PRIORITIES.find((p) => p.id === task.priority) || TASK_PRIORITIES[1];
  const categoryConfig = TASK_CATEGORIES.find((c) => c.id === task.category) || {
    label: task.category,
    dotColor: 'bg-indigo-500',
  };

  const parsedTags = tagsInput
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const hasUnsavedChanges =
    title.trim() !== (task.title || '').trim() ||
    description.trim() !== (task.description || '').trim() ||
    dueDate !== (task.dueDate || '') ||
    tagsInput.trim() !== (Array.isArray(task.tags) ? task.tags.join(', ') : '');

  const handleSaveTask = (e) => {
    if (e) e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || !onUpdateTask) return;
    onUpdateTask(task.id, {
      title: trimmedTitle,
      description: description.trim(),
      dueDate,
      tags: parsedTags,
    });
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2000);
  };

  const handleDeleteConfirm = () => {
    onDeleteTask(task.id);
    navigate('/');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-3">
      {/* Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 shadow-xs hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400 dark:hover:border-indigo-800 transition-all duration-200"
        >
          <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="flex items-center gap-2">
          {isSavedNotice && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Saved!
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveTask}
            disabled={!title.trim() || !hasUnsavedChanges}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Save Changes
          </button>
          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Main Task Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        {/* Meta selectors & status */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Task ID */}
            <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {formatTaskId(task.id)}
            </span>

            {/* Category Selector */}
            <div className="relative inline-flex items-center">
              <span
                className={`w-2 h-2 rounded-full ${categoryConfig.dotColor} absolute left-3 pointer-events-none`}
              />
              <select
                value={task.category}
                onChange={(e) => onUpdateTask(task.id, { category: e.target.value })}
                aria-label="Task category"
                className="appearance-none pl-7 pr-8 py-1 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-slate-400 absolute right-3 pointer-events-none" />
            </div>

            {/* Priority Selector */}
            <div className="relative inline-flex items-center">
              <select
                value={task.priority}
                onChange={(e) => onUpdateTask(task.id, { priority: e.target.value })}
                aria-label="Task priority"
                className={`appearance-none pl-3 pr-8 py-1 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer ${priorityConfig.badgeClass}`}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} Priority
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 currentColor opacity-60 absolute right-3 pointer-events-none" />
            </div>
          </div>

          {/* Quick status selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Status:</span>
            <div className="relative inline-flex items-center">
              <select
                value={task.status}
                onChange={(e) => onUpdateTask(task.id, { status: e.target.value })}
                aria-label="Task status"
                className="appearance-none pl-3 pr-9 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3.5 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Editable Task Fields */}
        <form onSubmit={handleSaveTask} className="space-y-3.5">
          {/* Task Title (always visible) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="task-title-input"
                className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500"
              >
                Task Title
              </label>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Created on {formatDate(task.createdAt || '2026-11-10')}
                {task.updatedAt && ' • Updated recently'}
              </span>
            </div>
            <input
              id="task-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title..."
              className="w-full px-3.5 py-2 text-lg sm:text-xl font-extrabold rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          {/* Section Tabs: Details | Subtasks | Comments */}
          <div
            role="tablist"
            aria-label="Task sections"
            className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'details'}
              onClick={() => setActiveTab('details')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'details'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Details</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'subtasks'}
              onClick={() => setActiveTab('subtasks')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'subtasks'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Subtasks</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'subtasks'
                    ? 'bg-white/20 text-white'
                    : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {task.subtasks ? task.subtasks.length : 0}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'comments'}
              onClick={() => setActiveTab('comments')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'comments'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Comments</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'comments'
                    ? 'bg-white/20 text-white'
                    : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {task.comments ? task.comments.length : 0}
              </span>
            </button>
          </div>

          {activeTab === 'details' && (
            <div className="space-y-3.5">
              {/* Description Section */}
              <div>
                <label
                  htmlFor="task-description-input"
                  className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1"
                >
                  Description
                </label>
                <textarea
                  id="task-description-input"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Write detailed description or notes for this task..."
                  className="w-full px-3.5 py-2 text-sm rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 leading-relaxed placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
                />
              </div>

              {/* Attributes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                {/* Due Date */}
                <div className="p-3 rounded-2xl bg-slate-50/60 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/60">
                  <label
                    htmlFor="task-duedate-input"
                    className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block"
                  >
                    Due Date
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
                    <input
                      id="task-duedate-input"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                {/* Tags */}
                <div className="p-3 rounded-2xl bg-slate-50/60 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/60">
                  <label
                    htmlFor="task-tags-input"
                    className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block"
                  >
                    Tags (comma separated)
                  </label>
                  <input
                    id="task-tags-input"
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="e.g. UI, Figma, Sprint"
                    className="mt-1.5 w-full px-3 py-1.5 text-xs font-medium rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  {parsedTags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {parsedTags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Subtasks / Checklist Tab */}
        {activeTab === 'subtasks' && (
          <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Subtasks ({task.subtasks ? task.subtasks.length : 0})
              </h3>
              {task.subtasks && task.subtasks.length > 0 && (
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  · {task.subtasks.filter((s) => s.completed || s.status === 'done').length} of {task.subtasks.length} completed
                </span>
              )}
            </div>
            <Link
              to={`/task/${task.id}/subtask/new`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Subtask
            </Link>
          </div>

          {/* Subtasks Kanban Board (3 columns matching Dashboard) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {TASK_STATUSES.map((column) => {
              const columnSubtasks = (task.subtasks || []).filter(
                (st) => (st.status || (st.completed ? 'done' : 'todo')) === column.id
              );

              return (
                <div
                  key={column.id}
                  className="rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 p-2.5 flex flex-col gap-2"
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between px-1 py-0.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${column.color}`}
                    >
                      {column.label}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                      {columnSubtasks.length}
                    </span>
                  </div>

                  {/* Column Cards (internal scroll if many items so page stays fixed) */}
                  <div className="space-y-2 max-h-[calc(100vh-25rem)] overflow-y-auto pr-0.5">
                    {columnSubtasks.length > 0 ? (
                      columnSubtasks.map((subtask) => {
                        const isDone = column.id === 'done';

                        return (
                          <div
                            key={subtask.id}
                            className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700/60 p-2.5 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition space-y-2"
                          >
                            <div className="flex items-start gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleSubtask && onToggleSubtask(task.id, subtask.id)
                                }
                                className="mt-0.5 text-slate-400 hover:text-indigo-600 transition shrink-0"
                                title={isDone ? 'Mark as To Do' : 'Mark as Done'}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                                )}
                              </button>
                              <Link
                                to={`/task/${task.id}/subtask/${subtask.id}`}
                                className="min-w-0 flex-1 group/link"
                              >
                                <span className="text-xs font-semibold block text-slate-800 dark:text-slate-200 group-hover/link:text-indigo-600 dark:group-hover/link:text-indigo-400 transition">
                                  {subtask.title}
                                </span>
                                {subtask.description && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                    {subtask.description}
                                  </p>
                                )}
                              </Link>
                            </div>

                            {/* Compact Assignee Badge */}
                            <div className="flex flex-wrap items-center gap-1 pt-1">
                              <span
                                className="inline-flex items-center justify-center w-24 h-5 px-2 text-[10px] font-semibold rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 whitespace-nowrap truncate"
                                title={subtask.assignee || 'Unassigned'}
                              >
                                <span className="truncate">
                                  👤 {subtask.assignee ? subtask.assignee : 'Unassigned'}
                                </span>
                              </span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center py-4">
                        No subtasks
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* Comments / Discussion Tab */}
        {activeTab === 'comments' && (
          <CommentsSection
            comments={task.comments || []}
            onAddComment={(text) => onAddComment && onAddComment(task.id, text, 'Vishakha')}
            onUpdateComment={(commentId, text) =>
              onUpdateComment && onUpdateComment(task.id, commentId, text)
            }
            onDeleteComment={(commentId) => onDeleteComment && onDeleteComment(task.id, commentId)}
            title="Activity & Comments"
            placeholder="Write a comment or note about this task..."
            emptyMessage="No comments yet. Start a discussion or leave a note above!"
          />
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete this task?"
        message={`Are you sure you want to delete "${task.title}"? This action cannot be undone.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
}
