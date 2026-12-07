import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Plus, FolderOpen, Layers, ChevronDown } from 'lucide-react';
import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  TASK_CATEGORIES,
  formatTaskId,
  getAssigneeLabel,
  CURRENT_USER_NAME,
  findTaskById,
} from '../utils/taskHelpers';

/**
 * AddSubtask Page.
 * Dedicated route (`/task/:taskId/subtask/new`) for creating a new subtask under a task.
 */
export default function AddSubtask({
  tasks,
  onAddSubtask,
  teamMembers = [],
  currentUserName = CURRENT_USER_NAME,
}) {
  const { taskId } = useParams();
  const navigate = useNavigate();

  const task = findTaskById(tasks, taskId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('todo');
  const [priority, setPriority] = useState('medium');
  const [category, setCategory] = useState(task?.category || 'development');
  const [assignee, setAssignee] = useState('');

  useEffect(() => {
    if (task?.category) {
      setCategory(task.category);
    }
  }, [task?.category]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        navigate(task ? `/task/${task.id}` : '/');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, task]);

  if (!task) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#EFECE6] dark:bg-stone-800 text-stone-400 mx-auto flex items-center justify-center mb-4">
          <FolderOpen className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          Task Not Found
        </h2>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-2">
          The parent task may have been deleted or moved.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || !onAddSubtask) return;

    onAddSubtask(task.id, {
      title: trimmedTitle,
      description: description.trim(),
      status,
      priority,
      category,
      assignee,
    });

    navigate(`/task/${task.id}`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-3">
      {/* Navigation Header */}
      <div className="flex items-center justify-between">
        <Link
          to={`/task/${task.id}`}
          className="group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-300 shadow-xs hover:bg-[#EFECE6] hover:text-[#C86D3B] hover:border-indigo-200 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400 dark:hover:border-indigo-800 transition-all duration-200"
        >
          <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
          <span>Back to {task.title}</span>
        </Link>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-[#EFECE6] dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-[#E7E5E0] dark:border-stone-700">
          <Layers className="w-3.5 h-3.5 text-indigo-500" />
          {formatTaskId(task.id)}
        </span>
      </div>

      {/* Add Subtask Card */}
      <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="pb-3 border-b border-[#E7E5E0] dark:border-stone-800">
          <h1 className="text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-100">
            Add New Subtask
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Creating subtask under <span className="font-semibold text-stone-700 dark:text-stone-300">{task.title}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Subtask Title */}
          <div>
            <label
              htmlFor="subtask-title"
              className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-1"
            >
              Subtask Title *
            </label>
            <input
              id="subtask-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Design header mockup"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF8F4] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B]"
            />
          </div>

          {/* Subtask Description */}
          <div>
            <label
              htmlFor="subtask-description"
              className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-1"
            >
              Description
            </label>
            <textarea
              id="subtask-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add detailed notes or instructions for this subtask..."
              className="w-full px-3.5 py-2 text-sm rounded-2xl bg-[#FAF8F4] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B] resize-none"
            />
          </div>

          {/* Attributes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Status */}
            <div>
              <label
                htmlFor="subtask-status"
                className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-1"
              >
                Status
              </label>
              <div className="relative">
                <select
                  id="subtask-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-10 py-2 text-sm rounded-xl bg-[#FAF8F4] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-100 outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Priority */}
            <div>
              <label
                htmlFor="subtask-priority"
                className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-1"
              >
                Priority
              </label>
              <div className="relative">
                <select
                  id="subtask-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-10 py-2 text-sm rounded-xl bg-[#FAF8F4] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-100 outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} Priority
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Category */}
            <div>
              <label
                htmlFor="subtask-category"
                className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-1"
              >
                Category
              </label>
              <div className="relative">
                <select
                  id="subtask-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-10 py-2 text-sm rounded-xl bg-[#FAF8F4] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-100 outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
                >
                  {TASK_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Assignee */}
            <div>
              <label
                htmlFor="subtask-assignee"
                className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-1"
              >
                Assignee
              </label>
              <div className="relative">
                <select
                  id="subtask-assignee"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-10 py-2 text-sm rounded-xl bg-[#FAF8F4] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-100 outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
                >
                  <option value="">Unassigned</option>
                  {(teamMembers || []).map((m) => (
                    <option key={m.id} value={m.name}>
                      {getAssigneeLabel(m.name, currentUserName)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E7E5E0] dark:border-stone-800">
            <Link
              to={`/task/${task.id}`}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={!title.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] disabled:opacity-50 transition"
            >
              <Plus className="w-4 h-4" />
              Create Subtask
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
