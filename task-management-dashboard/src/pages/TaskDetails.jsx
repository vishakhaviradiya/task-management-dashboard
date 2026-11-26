import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Tag,
  Edit3,
  Trash2,
  CheckCircle2,
  User,
  AlertCircle,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CheckSquare,
  Square,
  Plus,
  MessageSquare,
  Send,
  Layers,
  Filter,
} from 'lucide-react';
import {
  formatDate,
  formatTaskId,
  TASK_STATUSES,
  TASK_PRIORITIES,
  TASK_CATEGORIES,
  getAssigneeLabel,
} from '../utils/taskHelpers';
import TaskForm from '../components/TaskForm';
import ConfirmModal from '../components/ConfirmModal';

function SubtaskDropdown({ value, options, onChange, ariaLabel }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const selectedOption = options.find((option) => option.value === value) || options[0];

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs text-slate-700 outline-none hover:border-indigo-300 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
      >
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-800"
        >
          {options.map((option) => (
            <button
              key={option.value || 'all'}
              type="button"
              role="option"
              aria-selected={value === option.value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
                triggerRef.current?.focus();
              }}
              className={`w-full px-3 py-2 text-left text-xs transition ${
                value === option.value
                  ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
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
  onAddSubtask,
  onUpdateSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onAddSubtaskComment,
  onUpdateSubtaskComment,
  onDeleteSubtaskComment,
  onAddComment,
  onDeleteComment,
  onUpdateComment,
  teamMembers = [],
  autoEdit = false,
}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Find task flexibly by full id ('task-1') or short index ('1')
  const task = tasks.find((t) => {
    if (!t?.id || !id) return false;
    const currentId = String(t.id).toLowerCase();
    const queryId = String(id).toLowerCase();
    return (
      currentId === queryId ||
      currentId === `task-${queryId}` ||
      (queryId.startsWith('task-') && currentId === queryId.replace('task-', ''))
    );
  });

  const subtaskMemberStats = useMemo(() => {
    const statsByMember = new Map();

    (task?.subtasks || []).forEach((subtask) => {
      const assignee = typeof subtask.assignee === 'string' ? subtask.assignee.trim() : '';
      if (!assignee) return;

      const stats = statsByMember.get(assignee) || {
        name: assignee,
        total: 0,
        completed: 0,
        inProgress: 0,
      };
      const status = subtask.status || (subtask.completed ? 'done' : 'todo');
      stats.total += 1;
      if (status === 'done') stats.completed += 1;
      if (status === 'in_progress') stats.inProgress += 1;
      statsByMember.set(assignee, stats);
    });

    return Array.from(statsByMember.values());
  }, [task?.subtasks]);

  const shouldAutoEdit =
    Boolean(autoEdit) ||
    location.pathname.endsWith('/edit') ||
    searchParams.get('edit') === 'true';

  const [isEditModalOpen, setIsEditModalOpen] = useState(shouldAutoEdit);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Subtask creation states
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [subtaskAssignee, setSubtaskAssignee] = useState('');
  const [subtaskStatus, setSubtaskStatus] = useState('');
  const [subtaskPriority, setSubtaskPriority] = useState('');
  const [subtaskCategory, setSubtaskCategory] = useState('');
  const [subtaskDescription, setSubtaskDescription] = useState('');
  const [showAdvancedSubtask, setShowAdvancedSubtask] = useState(false);

  // Subtask expandable states
  const [expandedSubtaskId, setExpandedSubtaskId] = useState(null);
  const [subtaskCommentInputs, setSubtaskCommentInputs] = useState({});

  // Subtask comment edit state
  const [editingSubtaskCommentId, setEditingSubtaskCommentId] = useState(null);
  const [editingSubtaskCommentText, setEditingSubtaskCommentText] = useState('');

  // Subtask description edit state
  const [editingSubtaskDescId, setEditingSubtaskDescId] = useState(null);
  const [editingSubtaskDescText, setEditingSubtaskDescText] = useState('');

  // Task comment states
  const [newCommentText, setNewCommentText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');

  const handleAddSubtaskSubmit = (e) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim() || !onAddSubtask) return;
    onAddSubtask(task.id, {
      title: newSubtaskTitle.trim(),
      description: subtaskDescription.trim(),
      assignee: subtaskAssignee,
      status: subtaskStatus,
      priority: subtaskPriority,
      category: subtaskCategory || task?.category || 'development',
    });
    setNewSubtaskTitle('');
    setSubtaskDescription('');
    setSubtaskAssignee('');
    setSubtaskStatus('');
    setSubtaskPriority('');
    setSubtaskCategory('');
    setShowAdvancedSubtask(false);
  };

  const handleAddSubtaskComment = (e, subtaskId) => {
    e.preventDefault();
    const text = (subtaskCommentInputs[subtaskId] || '').trim();
    if (!text || !onAddSubtaskComment) return;
    onAddSubtaskComment(task.id, subtaskId, text, 'Vishakha');
    setSubtaskCommentInputs((prev) => ({ ...prev, [subtaskId]: '' }));
  };

  const handleUpdateSubtaskComment = (e, subtaskId, commentId) => {
    e.preventDefault();
    const updatedText = editingSubtaskCommentText.trim();
    if (!updatedText || !onUpdateSubtaskComment) return;
    onUpdateSubtaskComment(task.id, subtaskId, commentId, updatedText);
    setEditingSubtaskCommentId(null);
    setEditingSubtaskCommentText('');
  };

  const handleCancelSubtaskCommentEdit = () => {
    setEditingSubtaskCommentId(null);
    setEditingSubtaskCommentText('');
  };

  const handleSaveSubtaskDescription = (subtaskId) => {
    if (!onUpdateSubtask) return;
    onUpdateSubtask(task.id, subtaskId, { description: editingSubtaskDescText.trim() });
    setEditingSubtaskDescId(null);
    setEditingSubtaskDescText('');
  };

  const handleAddCommentSubmit = (e) => {
    e.preventDefault();
    if (!newCommentText.trim() || !onAddComment) return;
    onAddComment(task.id, newCommentText.trim(), 'Vishakha');
    setNewCommentText('');
  };

  const handleUpdateCommentSubmit = (e, commentId) => {
    e.preventDefault();
    const updatedText = editingCommentText.trim();
    if (!updatedText || !onUpdateComment) return;
    onUpdateComment(task.id, commentId, updatedText);
    setEditingCommentId(null);
    setEditingCommentText('');
  };

  const handleCancelCommentEdit = () => {
    setEditingCommentId(null);
    setEditingCommentText('');
  };

  // Sync state if navigation or query param triggers edit mode
  useEffect(() => {
    if (shouldAutoEdit) {
      setIsEditModalOpen(true);
    }
  }, [shouldAutoEdit]);

  const handleCloseEdit = useCallback(() => {
    setIsEditModalOpen(false);
    if (task && (location.pathname.endsWith('/edit') || searchParams.has('edit'))) {
      navigate(`/task/${task.id}`, { replace: true });
    }
  }, [task, location.pathname, searchParams, navigate]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isDeleteModalOpen) {
        setIsDeleteModalOpen(false);
        return;
      }
      if (isEditModalOpen) {
        handleCloseEdit();
        return;
      }
      navigate('/');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleteModalOpen, isEditModalOpen, handleCloseEdit, navigate]);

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
  const statusConfig = TASK_STATUSES.find((s) => s.id === task.status) || TASK_STATUSES[0];

  const handleUpdate = (updatedFields) => {
    onUpdateTask(task.id, updatedFields);
    handleCloseEdit();
  };

  const handleDeleteConfirm = () => {
    onDeleteTask(task.id);
    navigate('/');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Navigation Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsEditModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100 transition"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Main Task Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Meta badges & status */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Task ID */}
            <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {formatTaskId(task.id)}
            </span>

            {/* Category */}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <span className={`w-2 h-2 rounded-full ${categoryConfig.dotColor}`} />
              {categoryConfig.label}
            </span>

            {/* Priority */}
            <span
              className={`inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold border ${priorityConfig.badgeClass}`}
            >
              {priorityConfig.label} Priority
            </span>
          </div>

          {/* Quick status selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Status:</span>
            <div className="relative inline-flex items-center">
              <select
                value={task.status}
                onChange={(e) => onUpdateTask(task.id, { status: e.target.value })}
                className="appearance-none pl-3 pr-8 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Task Title */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
            {task.title}
          </h1>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 flex items-center gap-2">
            <span>Created on {formatDate(task.createdAt || '2026-11-10')}</span>
            {task.updatedAt && <span>• Updated recently</span>}
          </p>
        </div>

        {/* Description Section */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
            Description
          </h3>
          <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
            {task.description || 'No detailed description provided for this task.'}
          </div>
        </div>

        {/* Attributes Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          {/* Due Date */}
          <div className="p-4 rounded-2xl bg-slate-50/60 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/60">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Due Date
            </span>
            <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span>{formatDate(task.dueDate)}</span>
            </div>
          </div>

          {/* Tags */}
          <div className="p-4 rounded-2xl bg-slate-50/60 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/60">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tags
            </span>
            <div className="mt-2 flex flex-wrap gap-1">
              {(task.tags && task.tags.length > 0 ? task.tags : ['General']).map((tag, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Subtasks / Checklist Section */}
        <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Subtasks / Mini-Tasks ({task.subtasks ? task.subtasks.length : 0})
              </h3>
            </div>
            {task.subtasks && task.subtasks.length > 0 && (
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {task.subtasks.filter((s) => s.completed || s.status === 'done').length} of {task.subtasks.length} completed
              </span>
            )}
          </div>

          {/* Progress Bar */}
          {task.subtasks && task.subtasks.length > 0 && (
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                style={{
                  width: `${
                    (task.subtasks.filter((s) => s.completed || s.status === 'done').length /
                      task.subtasks.length) *
                    100
                  }%`,
                }}
              />
            </div>
          )}

          {subtaskMemberStats.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/40">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Member Progress
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {subtaskMemberStats.map((member) => {
                  const completion = Math.round((member.completed / member.total) * 100);
                  return (
                    <div
                      key={member.name}
                      className="rounded-xl border border-slate-200/70 bg-white p-3 dark:border-slate-700 dark:bg-slate-900/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {getAssigneeLabel(member.name)}
                        </span>
                        <span className="shrink-0 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                          {completion}%
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {member.completed}/{member.total} completed
                        {member.inProgress > 0 && ` · ${member.inProgress} in progress`}
                      </p>
                      <div
                        className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                        role="progressbar"
                        aria-label={`${getAssigneeLabel(member.name)} subtask progress`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={completion}
                      >
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${completion}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subtasks List */}
          <div className="space-y-2 pt-1">
            {(task.subtasks || []).map((subtask) => {
              const currentStatus = subtask.status || (subtask.completed ? 'done' : 'todo');
              const isDone = currentStatus === 'done';
              const currentPriority = subtask.priority || 'medium';
              const currentCategory = subtask.category || task.category || 'development';
              const isExpanded = expandedSubtaskId === subtask.id;
              const subtaskComments = subtask.comments || [];

              return (
                <div
                  key={subtask.id}
                  className="group rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 p-3 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    {/* Left: Checkbox & Title & Description Preview */}
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleSubtask && onToggleSubtask(task.id, subtask.id)}
                        className="mt-0.5 text-slate-400 hover:text-indigo-600 transition shrink-0"
                        title={isDone ? 'Mark as To Do' : 'Mark as Done'}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`text-xs font-semibold block ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {subtask.title}
                        </span>
                        {subtask.description && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {subtask.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Middle: Attributes (Status, Priority, Category, Assignee) */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-6 sm:pl-0">
                      {/* Status Dropdown Badge */}
                      <select
                        value={currentStatus}
                        onChange={(e) =>
                          onUpdateSubtask &&
                          onUpdateSubtask(task.id, subtask.id, { status: e.target.value })
                        }
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border outline-none cursor-pointer transition ${
                          currentStatus === 'done'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                            : currentStatus === 'in_progress'
                            ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
                            : 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800'
                        }`}
                        title="Change subtask status"
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>

                      {/* Priority Dropdown Badge */}
                      <select
                        value={currentPriority}
                        onChange={(e) =>
                          onUpdateSubtask &&
                          onUpdateSubtask(task.id, subtask.id, { priority: e.target.value })
                        }
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border outline-none cursor-pointer transition ${
                          currentPriority === 'high'
                            ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                            : currentPriority === 'low'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                            : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                        }`}
                        title="Change subtask priority"
                      >
                        <option value="low">Low Priority</option>
                        <option value="medium">Medium Priority</option>
                        <option value="high">High Priority</option>
                      </select>

                      {/* Category Dropdown Badge */}
                      <select
                        value={currentCategory}
                        onChange={(e) =>
                          onUpdateSubtask &&
                          onUpdateSubtask(task.id, subtask.id, { category: e.target.value })
                        }
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600 outline-none cursor-pointer"
                        title="Change subtask category"
                      >
                        {TASK_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>

                      {/* Assignee Dropdown Badge */}
                      <select
                        value={subtask.assignee || ''}
                        onChange={(e) =>
                          onUpdateSubtask &&
                          onUpdateSubtask(task.id, subtask.id, { assignee: e.target.value })
                        }
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 outline-none cursor-pointer"
                        title="Change subtask assignee"
                      >
                        <option value="">👤 Unassigned</option>
                        {(teamMembers || []).map((m) => (
                          <option key={m.id} value={m.name}>
                            👤 {m.name}
                          </option>
                        ))}
                      </select>

                      {/* Expand / Details Toggle Button */}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSubtaskId(isExpanded ? null : subtask.id)
                        }
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                          isExpanded
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'
                            : 'text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                        title="View description & comments"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>{subtaskComments.length}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>

                      {/* Delete Subtask Button */}
                      {onDeleteSubtask && (
                        <button
                          type="button"
                          onClick={() => onDeleteSubtask(task.id, subtask.id)}
                          className="p-1 text-slate-400 hover:text-rose-500 focus-visible:text-rose-500 transition rounded"
                          title="Delete subtask"
                          aria-label={`Delete subtask: ${subtask.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Section: Description & Subtask Comments */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 space-y-3 pl-6">
                      {/* Subtask Description */}
                      <div className="group/description p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Subtask Description
                          </span>
                          {editingSubtaskDescId !== subtask.id && (
                            <div className="flex items-center gap-1 opacity-0 group-hover/description:opacity-100 focus-within:opacity-100 transition">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSubtaskDescId(subtask.id);
                                  setEditingSubtaskDescText(subtask.description || '');
                                }}
                                className="p-1 text-slate-300 hover:text-indigo-500 transition rounded"
                                title={subtask.description ? 'Edit description' : 'Add description'}
                                aria-label={`${subtask.description ? 'Edit' : 'Add'} description for ${subtask.title}`}
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        {editingSubtaskDescId === subtask.id ? (
                          <div className="space-y-2">
                            <textarea
                              rows={2}
                              value={editingSubtaskDescText}
                              onChange={(e) => setEditingSubtaskDescText(e.target.value)}
                              placeholder="Enter subtask description or notes..."
                              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSubtaskDescId(null);
                                  setEditingSubtaskDescText('');
                                }}
                                className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveSubtaskDescription(subtask.id)}
                                className="px-3 py-1 text-[11px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : subtask.description ? (
                          <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                            {subtask.description}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">
                            No description added for this subtask. Use the edit button above to add one.
                          </p>
                        )}
                      </div>

                      {/* Subtask Comments List */}
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Comments ({subtaskComments.length})
                        </span>
                        {subtaskComments.length > 0 ? (
                          subtaskComments.map((comm) => (
                            <div
                              key={comm.id}
                              className="group/comm p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-[9px] font-bold text-white flex items-center justify-center">
                                    {(comm.author || 'U').charAt(0)}
                                  </div>
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                    {comm.author}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    {comm.createdAt
                                      ? new Date(comm.createdAt).toLocaleTimeString([], {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })
                                      : 'Just now'}
                                  </span>
                                  {comm.updatedAt && (
                                    <span className="text-[9px] text-slate-400 italic">(edited)</span>
                                  )}
                                </div>
                                {editingSubtaskCommentId !== comm.id && (
                                  <div className="flex items-center gap-1 opacity-0 group-hover/comm:opacity-100 focus-within:opacity-100 transition">
                                    {onUpdateSubtaskComment && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSubtaskCommentId(comm.id);
                                          setEditingSubtaskCommentText(comm.text);
                                        }}
                                        className="p-1 text-slate-300 hover:text-indigo-500 transition rounded"
                                        title="Edit comment"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>
                                    )}
                                    {onDeleteSubtaskComment && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onDeleteSubtaskComment(task.id, subtask.id, comm.id)
                                        }
                                        className="p-1 text-slate-300 hover:text-rose-500 transition rounded"
                                        title="Delete comment"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              {editingSubtaskCommentId === comm.id ? (
                                <form
                                  onSubmit={(e) => handleUpdateSubtaskComment(e, subtask.id, comm.id)}
                                  className="space-y-2 pt-1"
                                >
                                  <textarea
                                    rows={2}
                                    value={editingSubtaskCommentText}
                                    onChange={(e) => setEditingSubtaskCommentText(e.target.value)}
                                    className="w-full resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                    aria-label="Edit subtask comment"
                                  />
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={handleCancelSubtaskCommentEdit}
                                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={!editingSubtaskCommentText.trim()}
                                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </form>
                              ) : (
                                <p className="text-xs text-slate-600 dark:text-slate-300 pl-6 break-words">
                                  {comm.text}
                                </p>
                              )}
                            </div>
                          ))
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">
                            No comments yet on this subtask.
                          </p>
                        )}

                        {/* Add Subtask Comment Form */}
                        <form
                          onSubmit={(e) => handleAddSubtaskComment(e, subtask.id)}
                          className="flex items-center gap-2 pt-1"
                        >
                          <input
                            type="text"
                            value={subtaskCommentInputs[subtask.id] || ''}
                            onChange={(e) =>
                              setSubtaskCommentInputs((prev) => ({
                                ...prev,
                                [subtask.id]: e.target.value,
                              }))
                            }
                            placeholder="Add a comment to this subtask..."
                            className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                          <button
                            type="submit"
                            disabled={!(subtaskCommentInputs[subtask.id] || '').trim()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition"
                          >
                            <Send className="w-3 h-3" />
                            Send
                          </button>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

          </div>

          {/* Add Subtask Form */}
          <form
            onSubmit={handleAddSubtaskSubmit}
            className="p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 space-y-2.5"
          >
            {/* Primary Row: Title, Member Assignee, Toggle More & Add Button */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                placeholder="Subtask title (e.g. Design header mockup)..."
                className="flex-1 px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <select
                value={subtaskAssignee}
                onChange={(e) => setSubtaskAssignee(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="">👤 Unassigned</option>
                {(teamMembers || []).map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name === 'You' ? 'You' : m.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowAdvancedSubtask(!showAdvancedSubtask)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                  showAdvancedSubtask
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                {showAdvancedSubtask ? 'Less Options' : '+ More Options'}
              </button>
              <button
                type="submit"
                disabled={!newSubtaskTitle.trim()}
                className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Subtask
              </button>
            </div>

            {/* Quick Description Input (Always visible so description is never missed!) */}
            <input
              type="text"
              value={subtaskDescription}
              onChange={(e) => setSubtaskDescription(e.target.value)}
              placeholder="Subtask description / notes (optional)..."
              className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />

            {/* Optional Details Row: Status, Priority, Category */}
            {showAdvancedSubtask && (
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Status
                    </label>
                    <SubtaskDropdown
                      value={subtaskStatus}
                      onChange={setSubtaskStatus}
                      ariaLabel="Subtask status"
                      options={[
                        { value: '', label: 'All Statuses' },
                        { value: 'todo', label: 'To Do' },
                        { value: 'in_progress', label: 'In Progress' },
                        { value: 'done', label: 'Done' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Priority
                    </label>
                    <SubtaskDropdown
                      value={subtaskPriority}
                      onChange={setSubtaskPriority}
                      ariaLabel="Subtask priority"
                      options={[
                        { value: '', label: 'All Priorities' },
                        { value: 'low', label: 'Low Priority' },
                        { value: 'medium', label: 'Medium Priority' },
                        { value: 'high', label: 'High Priority' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Category
                    </label>
                    <SubtaskDropdown
                      value={subtaskCategory}
                      onChange={setSubtaskCategory}
                      ariaLabel="Subtask category"
                      options={[
                        { value: '', label: 'All Categories' },
                        ...TASK_CATEGORIES.map((category) => ({
                          value: category.id,
                          label: category.label,
                        })),
                      ]}
                    />
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Comments / Discussion Section */}
        <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Activity & Comments ({(task.comments || []).length})
            </h3>
          </div>

          {/* Add Comment Input */}
          <form onSubmit={handleAddCommentSubmit} className="space-y-2">
            <textarea
              rows={2}
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="Write a comment or note about this task..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none transition"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!newCommentText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition"
              >
                <Send className="w-3 h-3" />
                Post Comment
              </button>
            </div>
          </form>

          {/* Comments List */}
          <div className="space-y-3 pt-2">
            {(task.comments || []).length > 0 ? (
              (task.comments || []).map((comment) => (
                <div
                  key={comment.id}
                  className="group p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-[10px] font-bold text-white flex items-center justify-center">
                        {(comment.author || 'U').charAt(0)}
                      </div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {comment.author}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {comment.createdAt
                          ? new Date(comment.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Just now'}
                      </span>
                    </div>
                    {editingCommentId !== comment.id && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
                        {onUpdateComment && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCommentId(comment.id);
                              setEditingCommentText(comment.text);
                            }}
                            className="p-1 text-slate-300 hover:text-indigo-500 transition"
                            title="Edit comment"
                            aria-label="Edit comment"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteComment && (
                          <button
                            type="button"
                            onClick={() => onDeleteComment(task.id, comment.id)}
                            className="p-1 text-slate-300 hover:text-rose-500 transition"
                            title="Delete comment"
                            aria-label="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {editingCommentId === comment.id ? (
                    <form
                      onSubmit={(e) => handleUpdateCommentSubmit(e, comment.id)}
                      className="space-y-2 pl-8"
                    >
                      <textarea
                        rows={2}
                        value={editingCommentText}
                        onChange={(e) => setEditingCommentText(e.target.value)}
                        className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        aria-label="Edit comment text"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleCancelCommentEdit}
                          className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!editingCommentText.trim()}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="pl-8 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {comment.text}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-3">
                No comments yet. Start a discussion or leave a note above!
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <TaskForm
        isOpen={isEditModalOpen}
        onClose={handleCloseEdit}
        onSubmit={handleUpdate}
        initialData={task}
        teamMembers={teamMembers}
      />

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
