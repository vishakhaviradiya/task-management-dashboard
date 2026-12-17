import React, { useState, useEffect } from 'react';
import { X, AlertCircle, ChevronDown } from 'lucide-react';
import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  TASK_CATEGORIES,
  validateTask,
  getAssigneeLabel,
  CURRENT_USER_NAME,
} from '../utils/taskHelpers';

/**
 * TaskForm Component (Modal Dialog).
 * Handles both creating new tasks and editing existing tasks.
 * 
 * Demonstrates:
 * - Controlled components: form inputs bound to local state.
 * - Form validation with dynamic error messages.
 * - useEffect: pre-populates form state when initialData changes (edit mode).
 * - Conditional rendering: different headings/buttons for Add vs Edit mode.
 */
export default function TaskForm({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  teamMembers = [],
  currentUserName = CURRENT_USER_NAME,
}) {
  const isEditing = Boolean(initialData && initialData.id);

  // Form state (Controlled Components)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'design',
    priority: 'medium',
    status: 'todo',
    dueDate: '',
    estimated_hours: '',
    assignees: [],
  });

  const isDoneTask = isEditing && initialData?.status === 'done' && formData.status === 'done';

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const initialId = initialData?.id || null;
  const initialStatus = initialData?.status || 'todo';
  const initialDueDate = initialData?.dueDate || '';

  // Reset or pre-fill form ONLY when modal opens or the edited task changes
  useEffect(() => {
    if (!isOpen) return;
    if (initialId && initialData) {
      setFormData({
        title: initialData.title || '',
        description: initialData.description || '',
        category: initialData.category || 'design',
        priority: initialData.priority || 'medium',
        status: initialData.status || 'todo',
        dueDate: initialData.dueDate || '',
        estimated_hours:
          initialData.estimated_hours !== undefined && Number(initialData.estimated_hours) > 0
            ? String(initialData.estimated_hours)
            : '',
        assignees: Array.isArray(initialData.assignees)
          ? initialData.assignees.slice(0, 1)
          : [],
      });
    } else {
      setFormData({
        title: '',
        description: '',
        category: 'design',
        priority: 'medium',
        status: initialStatus,
        dueDate: initialDueDate || new Date().toISOString().split('T')[0],
        estimated_hours: '',
        assignees: [],
      });
    }
    setErrors({});
    setTouched({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialId, initialStatus, initialDueDate]);

  if (!isOpen) return null;

  // Handle controlled input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear error on change if already touched
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  const handleAssigneeChange = (memberName) => {
    setFormData((previous) => ({
      ...previous,
      assignees: memberName ? [memberName] : [],
    }));
  };

  // Submit handler with validation
  const handleSubmit = (e) => {
    e.preventDefault();

    const { isValid, errors: validationErrors } = validateTask(formData);

    if (!isValid) {
      setErrors(validationErrors);
      setTouched({
        title: true,
        category: true,
        priority: true,
        status: true,
        dueDate: true,
      });
      return;
    }

    // Submit valid data (normalize numeric fields so empty string never breaks DB numeric columns)
    onSubmit({
      ...formData,
      estimated_hours: Number(formData.estimated_hours) || 0,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 dark:bg-stone-950/70 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg bg-[#FFFDF9] dark:bg-stone-900 rounded-3xl shadow-2xl border border-[#E7E5E0] dark:border-stone-800 p-6 sm:p-8 transform transition-all my-8 animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E7E5E0] dark:border-stone-800">
          <div>
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
              {isEditing ? 'Edit Task' : 'Create New Task'}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              {isEditing ? 'Update task attributes and details' : 'Organize and assign your next milestone'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-xl hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Completed notice */}
          {isDoneTask && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>This task is completed. Title & Description can be edited; other fields are locked.</span>
            </div>
          )}

          {/* Task Title */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
              Task Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="What needs to be done?"
              className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium bg-[#FAF8F4] dark:bg-stone-800/60 text-stone-900 dark:text-stone-100 transition focus:outline-none focus:ring-2 ${errors.title && touched.title
                  ? 'border-rose-300 ring-rose-200 dark:border-rose-700 dark:ring-rose-950'
                  : 'border-[#E7E5E0] dark:border-stone-700 focus:border-[#C86D3B] focus:ring-indigo-200 dark:focus:ring-indigo-950'
                }`}
            />
            {errors.title && touched.title && (
              <p className="mt-1 flex items-center gap-1 text-xs text-rose-500 font-medium">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.title}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
              Description
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={3}
              placeholder="Add key objectives, links, or notes..."
              className="w-full px-4 py-2.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-sm font-normal bg-[#FAF8F4] dark:bg-stone-800/60 text-stone-900 dark:text-stone-100 transition focus:outline-none focus:ring-2 focus:border-[#C86D3B] focus:ring-indigo-200 dark:focus:ring-indigo-950 resize-none"
            />
          </div>

          {/* Assignees */}
          <div>
            <label htmlFor="task-assignee" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Assign to team
            </label>
            {teamMembers.length === 0 ? (
              <p className="rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 text-xs text-stone-500 dark:border-stone-700 dark:bg-stone-800/60 dark:text-stone-400">
                No team members available. Add members from the Team Members page.
              </p>
            ) : (
              <div className="relative">
                <select
                  id="task-assignee"
                  disabled={isDoneTask}
                  value={formData.assignees[0] || ''}
                  onChange={(event) => handleAssigneeChange(event.target.value)}
                  className={`w-full appearance-none rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3.5 py-2.5 pr-9 text-sm font-medium text-stone-900 transition focus:border-[#C86D3B] focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-stone-700 dark:bg-stone-800/60 dark:text-stone-100 dark:focus:ring-indigo-950 ${isDoneTask ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                    }`}
                >
                  <option value="">Unassigned</option>
                  {teamMembers.map((member) => (
                    <option key={member.id} value={member.name}>
                      {getAssigneeLabel(member.name, currentUserName)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              </div>
            )}
          </div>

          {/* Category & Priority Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
                Category <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  name="category"
                  disabled={isDoneTask}
                  value={formData.category}
                  onChange={handleChange}
                  className={`w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-sm font-medium bg-[#FAF8F4] dark:bg-stone-800/60 text-stone-900 dark:text-stone-100 transition focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-950 ${isDoneTask ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                    }`}
                >
                  {TASK_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
                Priority <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  name="priority"
                  disabled={isDoneTask}
                  value={formData.priority}
                  onChange={handleChange}
                  className={`w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-sm font-medium bg-[#FAF8F4] dark:bg-stone-800/60 text-stone-900 dark:text-stone-100 transition focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-950 ${isDoneTask ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                    }`}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Status, Due Date & Estimated Hours Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
                Status <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-sm font-medium bg-[#FAF8F4] dark:bg-stone-800/60 text-stone-900 dark:text-stone-100 transition focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-950 cursor-pointer"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
                Due Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  name="dueDate"
                  disabled={isDoneTask}
                  value={formData.dueDate}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium bg-[#FAF8F4] dark:bg-stone-800/60 text-stone-900 dark:text-stone-100 transition focus:outline-none focus:ring-2 ${isDoneTask ? 'cursor-not-allowed opacity-70' : ''
                    } ${errors.dueDate && touched.dueDate
                      ? 'border-rose-300 ring-rose-200 dark:border-rose-700 dark:ring-rose-950'
                      : 'border-[#E7E5E0] dark:border-stone-700 focus:border-[#C86D3B] focus:ring-indigo-200 dark:focus:ring-indigo-950'
                    }`}
                />
              </div>
              {errors.dueDate && touched.dueDate && (
                <p className="mt-1 flex items-center gap-1 text-xs text-rose-500 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.dueDate}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300 mb-1.5">
                Estimated (Hrs)
              </label>
              <input
                type="number"
                name="estimated_hours"
                min="0"
                step="0.5"
                disabled={isDoneTask}
                value={formData.estimated_hours}
                onChange={handleChange}
                placeholder="e.g. 5"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-sm font-medium bg-[#FAF8F4] dark:bg-stone-800/60 text-stone-900 dark:text-stone-100 transition focus:outline-none focus:ring-2 focus:border-[#C86D3B] focus:ring-indigo-200 dark:focus:ring-indigo-950 disabled:cursor-not-allowed disabled:opacity-70"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#E7E5E0] dark:border-stone-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-stone-600 dark:text-stone-400 hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] active:bg-[#9E4F24] shadow-md shadow-indigo-500/25 transition"
            >
              {isEditing ? 'Save Changes' : 'Save Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
