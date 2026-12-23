import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Trash2,
  CheckCircle2,
  FolderOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Plus,
  Save,
  FileText,
  MessageSquare,
  History,
  Clock,
  Lock,
  X,
  ArrowRightLeft,
  Flag,
  UserPlus,
  RotateCcw,
  Pencil,
  Paperclip,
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
import AttachmentsSection from '../components/AttachmentsSection';
import CustomSelect from '../components/CustomSelect';

/**
 * Categorize an activity timestamp into Azure-style date buckets.
 */
const getHistoryBucket = (timeValue) => {
  if (!timeValue) return 'Older';
  const date = new Date(timeValue);
  if (Number.isNaN(date.getTime())) return 'Older';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const entryStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((todayStart.getTime() - entryStart.getTime()) / 86400000);

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays <= 7) return 'Last Week';
  return 'Older';
};

/**
 * Return action-specific icon and badge colors for a history entry.
 */
const getHistoryActionMeta = (entry) => {
  const type = String(entry?.type || '').toLowerCase();
  const msg = String(entry?.message || '').toLowerCase();

  if (type === 'delete' || msg.includes('deleted') || msg.includes('removed') || msg.includes('recycle bin')) {
    return {
      Icon: Trash2,
      badgeClass: 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    };
  }
  if (type === 'restore' || msg.includes('restored')) {
    return {
      Icon: RotateCcw,
      badgeClass: 'bg-teal-100 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400',
    };
  }
  if (type === 'create' || msg.includes('created')) {
    return {
      Icon: Plus,
      badgeClass: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    };
  }
  if (type === 'status' || msg.includes('status') || msg.includes('moved to')) {
    return {
      Icon: ArrowRightLeft,
      badgeClass: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    };
  }
  if (type === 'priority' || msg.includes('priority')) {
    return {
      Icon: Flag,
      badgeClass: 'bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400',
    };
  }
  if (type === 'assign' || msg.includes('assigned')) {
    return {
      Icon: UserPlus,
      badgeClass: 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
    };
  }
  if (type === 'comment' || msg.includes('comment')) {
    return {
      Icon: MessageSquare,
      badgeClass: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    };
  }
  if (msg.includes('hour') || msg.includes('logged')) {
    return {
      Icon: Clock,
      badgeClass: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
    };
  }
  if (msg.includes('subtask')) {
    return {
      Icon: CheckSquare,
      badgeClass: 'bg-orange-100 text-[#C86D3B] dark:bg-amber-950/60 dark:text-amber-300',
    };
  }
  return {
    Icon: Pencil,
    badgeClass: 'bg-[#EFECE6] text-stone-600 dark:bg-stone-800 dark:text-stone-300',
  };
};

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
  onUpdateSubtask,
  onAddComment,
  onDeleteComment,
  onUpdateComment,
  onAddAttachment,
  onDeleteAttachment,
  onLogHours,
  onNotifyUser,
  teamMembers = [],
  activityLogs = [],
  currentUserName = 'Vishakha',
}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Find task flexibly by full id ('task-1') or short index ('1')
  const task = findTaskById(tasks, id);
  const backToProjectPath = task?.project_id ? `/project/${task.project_id}` : '/projects';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isSavedNotice, setIsSavedNotice] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [collapsedHistoryGroups, setCollapsedHistoryGroups] = useState({});
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [logHoursInput, setLogHoursInput] = useState('');
  const [draggedSubtaskId, setDraggedSubtaskId] = useState(null);
  const [dragOverSubtaskColumn, setDragOverSubtaskColumn] = useState(null);
  const [activeHighlight, setActiveHighlight] = useState(null);
  const datePickerRef = useRef(null);

  useEffect(() => {
    const section = location.state?.highlightSection;
    const notice = location.state?.highlightNotice;
    if (!section) return undefined;

    if (section === 'comments') {
      setActiveTab('comments');
    } else {
      setActiveTab('details');
    }
    setActiveHighlight({ section, notice });
    const timer = setTimeout(() => setActiveHighlight(null), 8000);
    return () => clearTimeout(timer);
  }, [location.state?.highlightSection, location.state?.highlightNotice, location.state?.highlightAt]);

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setDueDate(task.dueDate || '');
      setTagsInput(Array.isArray(task.tags) ? task.tags.join(', ') : '');
      if (task.dueDate) {
        const parsed = new Date(`${task.dueDate}T00:00:00`);
        if (!Number.isNaN(parsed.getTime())) {
          setCalendarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
        }
      }
    }
  }, [task]);

  useEffect(() => {
    if (!isDatePickerOpen) return;
    const handleClickOutside = (e) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target)) {
        setIsDatePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isDatePickerOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isDatePickerOpen) {
        setIsDatePickerOpen(false);
        return;
      }
      if (isDeleteModalOpen) {
        setIsDeleteModalOpen(false);
        return;
      }
      navigate(backToProjectPath);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDatePickerOpen, isDeleteModalOpen, navigate, backToProjectPath]);

  // If task not found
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
          The task you are looking for may have been deleted or moved.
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

  const isTaskLocked = task.status === 'done';
  const priorityConfig = TASK_PRIORITIES.find((p) => p.id === task.priority) || TASK_PRIORITIES[1];
  const categoryConfig = TASK_CATEGORIES.find((c) => c.id === task.category) || {
    label: task.category,
    dotColor: 'bg-[#EFECE6]0',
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
      dueDate: isTaskLocked ? task.dueDate : dueDate,
      tags: isTaskLocked ? (Array.isArray(task.tags) ? task.tags : []) : parsedTags,
    });
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2000);
  };

  const handleDeleteConfirm = () => {
    onDeleteTask(task.id);
    navigate(backToProjectPath);
  };

  return (
    <div className={`max-w-7xl mx-auto space-y-3 ${isDatePickerOpen ? 'pb-72' : 'pb-2'}`}>
      {/* Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backToProjectPath}
          className="group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-300 shadow-xs hover:bg-[#EFECE6] hover:text-[#C86D3B] hover:border-indigo-200 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400 dark:hover:border-indigo-800 transition-all duration-200"
        >
          <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {isSavedNotice && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Saved!
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsHistoryDrawerOpen(true)}
            title="Task History"
            aria-label="Task History"
            className="p-2 rounded-xl border border-[#E7E5E0] dark:border-stone-700 bg-[#FFFDF9] dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:border-[#C86D3B]/50 hover:text-[#C86D3B] dark:hover:text-amber-400 transition"
          >
            <History className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSaveTask}
            disabled={!title.trim() || !hasUnsavedChanges}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] disabled:opacity-50 disabled:cursor-not-allowed transition"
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

      {/* Notification Highlight Banner */}
      {activeHighlight?.notice && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#C86D3B]/40 bg-amber-50/90 px-4 py-2.5 text-xs font-semibold text-[#9E4F24] shadow-xs dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
          <span>{activeHighlight.notice}</span>
          <button
            type="button"
            onClick={() => setActiveHighlight(null)}
            aria-label="Dismiss highlight"
            className="rounded-lg p-1 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Task Card */}
      <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/80 rounded-3xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-4">
        {/* Meta selectors & status */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-stone-200/50 dark:border-stone-800/70 rounded-xl transition-all ${
            activeHighlight?.section === 'status'
              ? 'ring-2 ring-[#C86D3B] bg-amber-50/40 px-2.5 pt-2 dark:bg-amber-950/20'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Task ID */}
            <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-[#EFECE6]/80 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200/60 dark:border-stone-700/70">
              {formatTaskId(task.id)}
            </span>

            {/* Category Selector */}
            <CustomSelect
              value={task.category}
              disabled={isTaskLocked}
              onChange={(val) => onUpdateTask(task.id, { category: val })}
              options={TASK_CATEGORIES.map((c) => ({
                value: c.id,
                label: c.label,
                dotColor: c.dotColor,
              }))}
              leadingDotColor={categoryConfig.dotColor}
              ariaLabel="Task category"
              className="inline-flex"
              buttonClassName="pl-3 pr-8 py-1 rounded-xl text-xs font-bold bg-[#EFECE6] dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-transparent focus:ring-2 focus:ring-[#C86D3B]/20"
              menuClassName="left-0 w-44"
              chevronClassName="right-2.5 h-3 w-3 text-stone-400"
            />

            {/* Priority Selector */}
            <CustomSelect
              value={task.priority}
              disabled={isTaskLocked}
              onChange={(val) => onUpdateTask(task.id, { priority: val })}
              options={TASK_PRIORITIES.map((p) => ({
                value: p.id,
                label: `${p.label} Priority`,
              }))}
              ariaLabel="Task priority"
              className="inline-flex"
              buttonClassName={`pl-3 pr-8 py-1 rounded-xl text-xs font-bold border focus:ring-2 focus:ring-[#C86D3B]/20 ${priorityConfig.badgeClass}`}
              menuClassName="left-0 w-40"
              chevronClassName="right-2.5 h-3 w-3 opacity-60"
            />
          </div>

          {/* Quick assignee & status selectors */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-stone-500 dark:text-stone-400">Assignee:</span>
              {(() => {
                const currentAssigneeName = (Array.isArray(task.assignees) && task.assignees[0]) || '';
                const currentAssigneeMember = currentAssigneeName
                  ? teamMembers.find(
                      (m) => m.name?.trim().toLowerCase() === currentAssigneeName.trim().toLowerCase()
                    )
                  : null;
                return currentAssigneeMember?.avatarUrl ? (
                  <img
                    src={currentAssigneeMember.avatarUrl}
                    alt={currentAssigneeMember.name}
                    className="h-6 w-6 rounded-full object-cover border border-[#E7E5E0] dark:border-stone-700"
                  />
                ) : null;
              })()}
              <CustomSelect
                value={(Array.isArray(task.assignees) && task.assignees[0]) || ''}
                disabled={isTaskLocked}
                onChange={(val) =>
                  onUpdateTask(task.id, {
                    assignees: val ? [val] : [],
                  })
                }
                options={[
                  { value: '', label: 'Unassigned' },
                  ...(Array.isArray(task.assignees) &&
                  task.assignees[0] &&
                  !teamMembers.some((m) => m.name === task.assignees[0])
                    ? [{ value: task.assignees[0], label: task.assignees[0] }]
                    : []),
                  ...teamMembers.map((member) => ({ value: member.name, label: member.name })),
                ]}
                ariaLabel="Task assignee"
                className="inline-flex min-w-[120px]"
                buttonClassName="pl-3 pr-8 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-xs font-bold bg-[#FFFDF9] dark:bg-stone-800 text-stone-800 dark:text-stone-200 focus:ring-2 focus:ring-[#C86D3B]/20"
                menuClassName="right-0 w-44"
                chevronClassName="right-2.5 h-3.5 w-3.5 text-stone-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-stone-500 dark:text-stone-400">Status:</span>
              <CustomSelect
                value={task.status}
                onChange={(val) => onUpdateTask(task.id, { status: val })}
                options={TASK_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
                ariaLabel="Task status"
                className="inline-flex min-w-[115px]"
                buttonClassName="pl-3 pr-9 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-xs font-bold bg-[#FFFDF9] dark:bg-stone-800 text-stone-800 dark:text-stone-200 focus:ring-2 focus:ring-[#C86D3B]/20"
                menuClassName="right-0 w-36"
                chevronClassName="right-3 h-3.5 w-3.5 text-stone-400"
              />
            </div>
          </div>
        </div>

        {/* Read-only notice when Done */}
        {isTaskLocked && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              This task is completed. Title and Description are editable; other fields are locked (read-only).
            </span>
          </div>
        )}

        {/* Editable Task Fields */}
        <form onSubmit={handleSaveTask} className="space-y-3.5">
          {/* Task Title (always visible) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="task-title-input"
                className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500"
              >
                Task Title
              </label>
              <span className="text-[11px] text-stone-400 dark:text-stone-500">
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
              className={`w-full px-3.5 py-2 text-lg sm:text-xl font-extrabold rounded-2xl border text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B] transition-all ${
                activeHighlight?.section === 'title'
                  ? 'bg-amber-100/80 border-[#C86D3B] ring-2 ring-[#C86D3B] animate-pulse dark:bg-amber-950/50 dark:border-amber-500'
                  : 'bg-slate-50/50 dark:bg-stone-800/30 border-stone-200/60 dark:border-stone-700/70'
              }`}
            />
          </div>

          {/* Section Tabs: Details | Subtasks | Comments */}
          <div
            role="tablist"
            aria-label="Task sections"
            className="flex flex-wrap items-center gap-2 border-b border-[#E7E5E0] dark:border-stone-800 pb-2.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'details'}
              onClick={() => setActiveTab('details')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'details'
                  ? 'bg-[#C86D3B] text-white shadow-xs'
                  : 'bg-[#EFECE6] dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-stone-700'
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
                  ? 'bg-[#C86D3B] text-white shadow-xs'
                  : 'bg-[#EFECE6] dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-stone-700'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Subtasks</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'subtasks'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#FFFDF9] dark:bg-stone-700 text-stone-600 dark:text-stone-300'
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
                  ? 'bg-[#C86D3B] text-white shadow-xs'
                  : 'bg-[#EFECE6] dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-stone-700'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Comments</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'comments'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#FFFDF9] dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                }`}
              >
                {task.comments ? task.comments.length : 0}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'attachments'}
              onClick={() => setActiveTab('attachments')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'attachments'
                  ? 'bg-[#C86D3B] text-white shadow-xs'
                  : 'bg-[#EFECE6] dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-slate-200/70 dark:hover:bg-stone-700'
              }`}
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>Attachments</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'attachments'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#FFFDF9] dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                }`}
              >
                {task.attachments ? task.attachments.length : 0}
              </span>
            </button>
          </div>

          {activeTab === 'details' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column: Description + Due Date & Tags */}
              <div className="lg:col-span-7 space-y-3">
                {/* Description Section */}
                <div>
                  <label
                    htmlFor="task-description-input"
                    className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 block mb-1"
                  >
                    Description
                  </label>
                  <textarea
                    id="task-description-input"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write detailed description or notes for this task..."
                    className={`w-full px-3.5 py-2 text-sm rounded-2xl border text-stone-700 dark:text-stone-200 leading-relaxed placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B] resize-none transition-all ${
                      activeHighlight?.section === 'description'
                        ? 'bg-amber-100/80 border-[#C86D3B] ring-2 ring-[#C86D3B] animate-pulse dark:bg-amber-950/50 dark:border-amber-500'
                        : 'bg-slate-50/50 dark:bg-stone-800/30 border-stone-200/60 dark:border-stone-700/70'
                    }`}
                  />
                </div>

                {/* Attributes Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-200/50 dark:border-stone-800/70">
                {/* Due Date (opens directly below button) */}
                <div
                  className={`p-3 rounded-2xl bg-[#FAF8F4]/80 dark:bg-stone-800/30 border border-stone-200/60 dark:border-stone-800/60 transition-all ${
                    activeHighlight?.section === 'duedate'
                      ? 'ring-2 ring-rose-500 animate-pulse bg-rose-50/50 dark:bg-rose-950/30'
                      : ''
                  }`}
                >
                  <label
                    htmlFor="task-duedate-input"
                    className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 block"
                  >
                    Due Date
                  </label>
                  <div ref={datePickerRef} className="relative mt-1.5">
                    <button
                      id="task-duedate-input"
                      type="button"
                      disabled={isTaskLocked}
                      onClick={() => {
                        if (isTaskLocked) return;
                        if (!isDatePickerOpen && dueDate) {
                          const parsed = new Date(`${dueDate}T00:00:00`);
                          if (!Number.isNaN(parsed.getTime())) {
                            setCalendarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
                          }
                        }
                        setIsDatePickerOpen((prev) => !prev);
                      }}
                      aria-expanded={isDatePickerOpen}
                      aria-label="Select due date"
                      className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#FFFDF9] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      <span className={dueDate ? '' : 'text-stone-400 font-normal'}>
                        {dueDate ? formatDate(dueDate) : 'Select due date'}
                      </span>
                      <Calendar className="w-4 h-4 text-[#C86D3B] dark:text-amber-400 shrink-0" />
                    </button>

                    {isDatePickerOpen && (() => {
                      const year = calendarMonth.getFullYear();
                      const month = calendarMonth.getMonth();
                      const firstDay = new Date(year, month, 1).getDay();
                      const daysInMonth = new Date(year, month + 1, 0).getDate();
                      const monthLabel = calendarMonth.toLocaleDateString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      });
                      const todayStr = new Date().toISOString().slice(0, 10);
                      const cells = [
                        ...Array.from({ length: firstDay }, () => null),
                        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
                      ];

                      return (
                        <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#FFFDF9] dark:bg-stone-900 border border-[#E7E5E0] dark:border-stone-700 shadow-xl p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-[#EFECE6] dark:text-stone-400 dark:hover:text-stone-100 dark:hover:bg-stone-800 transition"
                            aria-label="Previous month"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-bold text-stone-800 dark:text-stone-100">
                            {monthLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-[#EFECE6] dark:text-stone-400 dark:hover:text-stone-100 dark:hover:bg-stone-800 transition"
                            aria-label="Next month"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                            <span
                              key={day}
                              className="text-[10px] font-bold text-stone-400 dark:text-stone-500 py-1"
                            >
                              {day}
                            </span>
                          ))}
                          {cells.map((day, idx) => {
                            if (!day) return <span key={`empty-${idx}`} />;
                            const mm = String(month + 1).padStart(2, '0');
                            const dd = String(day).padStart(2, '0');
                            const dateStr = `${year}-${mm}-${dd}`;
                            const isSelected = dueDate === dateStr;
                            const isToday = todayStr === dateStr;

                            return (
                              <button
                                key={dateStr}
                                type="button"
                                onClick={() => {
                                  setDueDate(dateStr);
                                  setIsDatePickerOpen(false);
                                }}
                                className={`h-8 w-8 mx-auto rounded-lg text-xs font-semibold transition ${
                                  isSelected
                                    ? 'bg-[#C86D3B] text-white shadow-xs'
                                    : isToday
                                    ? 'bg-[#EFECE6] text-[#C86D3B] dark:bg-stone-800 dark:text-amber-400'
                                    : 'text-stone-700 dark:text-stone-200 hover:bg-[#EFECE6] dark:hover:bg-stone-800'
                                }`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#E7E5E0] dark:border-stone-800">
                          <button
                            type="button"
                            onClick={() => {
                              setDueDate('');
                              setIsDatePickerOpen(false);
                            }}
                            className="text-[11px] font-semibold text-stone-500 hover:text-rose-600 dark:text-stone-400 px-2 py-1 rounded-lg hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const now = new Date();
                              setDueDate(now.toISOString().slice(0, 10));
                              setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                              setIsDatePickerOpen(false);
                            }}
                            className="text-[11px] font-semibold text-[#C86D3B] dark:text-amber-400 px-2 py-1 rounded-lg hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
                          >
                            Today
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                  </div>
                </div>

                {/* Tags */}
                <div
                  className={`p-3 rounded-2xl bg-slate-50/40 dark:bg-stone-800/30 border border-stone-200/60 dark:border-stone-800/60 transition-all ${
                    activeHighlight?.section === 'tags'
                      ? 'ring-2 ring-[#C86D3B] animate-pulse bg-amber-50/50 dark:bg-amber-950/30'
                      : ''
                  }`}
                >
                  <label
                    htmlFor="task-tags-input"
                    className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 block"
                  >
                    Tags (comma separated)
                  </label>
                  <input
                    id="task-tags-input"
                    type="text"
                    disabled={isTaskLocked}
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="e.g. UI, Figma, Sprint"
                    className="mt-1.5 w-full px-3 py-1.5 text-xs font-medium rounded-xl bg-[#FFFDF9] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 disabled:opacity-70 disabled:cursor-not-allowed"
                  />
                  {parsedTags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {parsedTags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#FFFDF9] dark:bg-stone-700 border border-[#E7E5E0] dark:border-stone-600 text-stone-600 dark:text-stone-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              </div>

              {/* Right Column: Effort / Time Tracking (Azure DevOps style) */}
              <div className="lg:col-span-5 lg:mt-[21px]">
              {(() => {
                const estimated = Number(task.estimated_hours) || 0;
                const completed = Number(task.completed_hours) || 0;
                const remaining = Math.max(0, Math.round((estimated - completed) * 100) / 100);
                const overBy =
                  estimated > 0 && completed > estimated
                    ? Math.round((completed - estimated) * 100) / 100
                    : 0;
                const pct =
                  estimated > 0 ? Math.min(100, Math.round((completed / estimated) * 100)) : 0;

                const handleLogWork = () => {
                  const val = Number(logHoursInput);
                  if (!Number.isFinite(val) || val <= 0 || !onLogHours) return;
                  const ok = onLogHours(task.id, val);
                  if (ok) setLogHoursInput('');
                };

                return (
                  <div
                    className={`rounded-2xl border border-stone-200/60 bg-[#FAF8F4]/80 p-4 space-y-3 dark:border-stone-800/70 dark:bg-stone-950/60 transition-all ${
                      activeHighlight?.section === 'hours'
                        ? 'ring-2 ring-[#C86D3B] animate-pulse'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#C86D3B]" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                          Time Tracking (Hours)
                        </span>
                      </div>
                      {overBy > 0 && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          Over by {overBy}h
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-stone-200/60 bg-[#FFFDF9] px-3 py-2 dark:border-stone-800/70 dark:bg-stone-900">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                          Estimated
                        </p>
                        <p className="mt-0.5 text-base font-extrabold text-stone-900 dark:text-stone-100">
                          {estimated}h
                        </p>
                      </div>
                      <div className="rounded-xl border border-stone-200/60 bg-[#FFFDF9] px-3 py-2 dark:border-stone-800/70 dark:bg-stone-900">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600/80 dark:text-emerald-400">
                          Completed
                        </p>
                        <p className="mt-0.5 text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                          {completed}h
                        </p>
                      </div>
                      <div className="rounded-xl border border-stone-200/60 bg-[#FFFDF9] px-3 py-2 dark:border-stone-800/70 dark:bg-stone-900">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#C86D3B]/80 dark:text-amber-400">
                          Remaining
                        </p>
                        <p className="mt-0.5 text-base font-extrabold text-[#C86D3B] dark:text-amber-300">
                          {remaining}h
                        </p>
                      </div>
                    </div>

                    {estimated > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6] dark:bg-stone-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            overBy > 0 ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}

                    {!isTaskLocked && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="number"
                          min="0.25"
                          step="0.25"
                          value={logHoursInput}
                          onChange={(e) => setLogHoursInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleLogWork();
                            }
                          }}
                          placeholder="Add hours (e.g. 1 or 1.5)"
                          aria-label="Hours worked to log"
                          className="min-w-0 flex-1 rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-2 text-xs font-medium text-stone-900 outline-none focus:border-[#C86D3B] focus:ring-2 focus:ring-[#C86D3B]/15 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                        />
                        <button
                          type="button"
                          onClick={handleLogWork}
                          disabled={!logHoursInput || Number(logHoursInput) <= 0}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#C86D3B] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Log Work
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
              </div>
            </div>
          )}
        </form>

        {/* Subtasks / Checklist Tab */}
        {activeTab === 'subtasks' && (
          <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-[#C86D3B] dark:text-amber-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                Subtasks ({task.subtasks ? task.subtasks.length : 0})
              </h3>
              {task.subtasks && task.subtasks.length > 0 && (
                <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                  · {task.subtasks.filter((s) => s.completed || s.status === 'done').length} of {task.subtasks.length} completed
                </span>
              )}
            </div>
            {!isTaskLocked && (
              <Link
                to={`/task/${task.id}/subtask/new`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Subtask
              </Link>
            )}
          </div>

          {/* Subtasks Kanban Board (3 columns matching Dashboard) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {TASK_STATUSES.map((column) => {
              const columnSubtasks = (task.subtasks || []).filter(
                (st) => (st.status || (st.completed ? 'done' : 'todo')) === column.id
              );
              const isDropTarget = dragOverSubtaskColumn === column.id;

              return (
                <div
                  key={column.id}
                  onDragOver={(e) => {
                    if (isTaskLocked || !onUpdateSubtask) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverSubtaskColumn !== column.id) {
                      setDragOverSubtaskColumn(column.id);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setDragOverSubtaskColumn(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverSubtaskColumn(null);
                    const droppedId = e.dataTransfer.getData('text/plain') || draggedSubtaskId;
                    setDraggedSubtaskId(null);
                    if (isTaskLocked || !onUpdateSubtask || !droppedId) return;
                    const droppedSubtask = (task.subtasks || []).find((st) => st.id === droppedId);
                    if (!droppedSubtask) return;
                    const currentStatus =
                      droppedSubtask.status || (droppedSubtask.completed ? 'done' : 'todo');
                    if (currentStatus !== column.id) {
                      onUpdateSubtask(task.id, droppedId, { status: column.id });
                    }
                  }}
                  className={`rounded-2xl p-2.5 flex flex-col gap-2 border transition-all min-h-[140px] ${
                    isDropTarget
                      ? 'border-[#C86D3B] bg-amber-50/50 dark:bg-amber-950/25 ring-2 ring-[#C86D3B]/20'
                      : 'bg-slate-50/80 dark:bg-stone-800/40 border-stone-200/70 dark:border-stone-700/60'
                  }`}
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between px-1 py-0.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${column.color}`}
                    >
                      {column.label}
                    </span>
                    <span className="text-[11px] font-bold text-stone-400 dark:text-stone-500">
                      {columnSubtasks.length}
                    </span>
                  </div>

                  {/* Column Cards (internal scroll if many items so page stays fixed) */}
                  <div className="space-y-2 max-h-[calc(100vh-25rem)] overflow-y-auto pr-0.5">
                    {columnSubtasks.length > 0 ? (
                      columnSubtasks.map((subtask) => {
                        const canDrag = !isTaskLocked && Boolean(onUpdateSubtask);
                        const isDragging = draggedSubtaskId === subtask.id;

                        return (
                          <div
                            key={subtask.id}
                            draggable={canDrag}
                            onDragStart={(e) => {
                              if (!canDrag) return;
                              e.dataTransfer.setData('text/plain', subtask.id);
                              e.dataTransfer.effectAllowed = 'move';
                              setDraggedSubtaskId(subtask.id);
                            }}
                            onDragEnd={() => {
                              setDraggedSubtaskId(null);
                              setDragOverSubtaskColumn(null);
                            }}
                            onClick={() => navigate(`/task/${task.id}/subtask/${subtask.id}`)}
                            className={`group/card rounded-xl bg-[#FFFDF9] dark:bg-stone-900/90 border border-[#E7E5E0] dark:border-stone-700/60 p-2.5 shadow-xs hover:border-[#C86D3B]/50 dark:hover:border-amber-600/50 transition space-y-2 ${
                              canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                            } ${isDragging ? 'opacity-50 scale-[0.98]' : ''}`}
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-semibold block text-stone-800 dark:text-stone-200 group-hover/card:text-[#C86D3B] dark:group-hover/card:text-amber-400 transition">
                                {subtask.title}
                              </span>
                              {subtask.description && (
                                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                                  {subtask.description}
                                </p>
                              )}
                            </div>

                            {/* Compact Assignee Dropdown & Status Stepper */}
                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              {(() => {
                                const subtaskMember = subtask.assignee
                                  ? teamMembers.find(
                                      (m) =>
                                        m.name?.trim().toLowerCase() ===
                                        String(subtask.assignee).trim().toLowerCase()
                                    )
                                  : null;

                                return onUpdateSubtask && !isTaskLocked && teamMembers.length > 0 ? (
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    {subtaskMember?.avatarUrl && (
                                      <img
                                        src={subtaskMember.avatarUrl}
                                        alt={subtaskMember.name}
                                        className="h-5 w-5 shrink-0 rounded-full object-cover border border-[#E7E5E0] dark:border-stone-700"
                                      />
                                    )}
                                    <CustomSelect
                                      value={subtask.assignee || ''}
                                      onChange={(val) =>
                                        onUpdateSubtask(task.id, subtask.id, { assignee: val })
                                      }
                                      options={[
                                        { value: '', label: 'Unassigned' },
                                        ...(subtask.assignee &&
                                        !teamMembers.some((m) => m.name === subtask.assignee)
                                          ? [{ value: subtask.assignee, label: subtask.assignee }]
                                          : []),
                                        ...teamMembers.map((member) => ({
                                          value: member.name,
                                          label: member.name,
                                        })),
                                      ]}
                                      ariaLabel="Subtask assignee"
                                      stopPropagation
                                      className="max-w-[115px]"
                                      buttonClassName="h-6 pl-2 pr-5 text-[10px] font-semibold rounded-full bg-[#EFECE6] text-[#9E4F24] dark:bg-amber-950/60 dark:text-amber-300 border border-[#E7E5E0] dark:border-amber-800 focus:ring-1 focus:ring-[#C86D3B]/40"
                                      menuClassName="left-0 w-40"
                                      chevronClassName="right-1.5 h-2.5 w-2.5 text-[#9E4F24] dark:text-amber-300"
                                    />
                                  </div>
                                ) : (
                                  <span
                                    className="inline-flex items-center gap-1.5 max-w-[115px] h-6 px-2 text-[10px] font-semibold rounded-full bg-[#EFECE6] text-[#9E4F24] dark:bg-amber-950/60 dark:text-amber-300 border border-[#E7E5E0] dark:border-amber-800 whitespace-nowrap truncate"
                                    title={subtask.assignee || 'Unassigned'}
                                  >
                                    {subtaskMember?.avatarUrl ? (
                                      <img
                                        src={subtaskMember.avatarUrl}
                                        alt={subtaskMember.name}
                                        className="h-4 w-4 shrink-0 rounded-full object-cover"
                                      />
                                    ) : (
                                      <span>👤</span>
                                    )}
                                    <span className="truncate">
                                      {subtask.assignee ? subtask.assignee : 'Unassigned'}
                                    </span>
                                  </span>
                                );
                              })()}

                              {onUpdateSubtask && !isTaskLocked && (
                                <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                                  {column.id === 'todo' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateSubtask(task.id, subtask.id, { status: 'in_progress' })
                                      }
                                      title="Move to In Progress"
                                      className="inline-flex h-6 items-center justify-center gap-1 px-2 rounded-lg text-[10px] font-semibold text-stone-700 dark:text-stone-200 bg-[#EFECE6] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 hover:bg-[#E5E0D8] dark:hover:bg-stone-700 transition shadow-xs"
                                    >
                                      To Do <ArrowRight className="w-3 h-3" />
                                    </button>
                                  )}

                                  {column.id === 'in_progress' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateSubtask(task.id, subtask.id, { status: 'done' })
                                      }
                                      title="Mark as Completed"
                                      className="inline-flex h-6 items-center justify-center gap-1 px-2 rounded-lg text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 hover:bg-amber-200/70 dark:hover:bg-amber-900/60 transition shadow-xs"
                                    >
                                      In Progress <CheckCircle2 className="w-3 h-3" />
                                    </button>
                                  )}

                                  {column.id === 'done' && (
                                    <span className="inline-flex h-6 items-center justify-center gap-1 px-2 rounded-lg text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                      Done
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-[11px] text-stone-400 dark:text-stone-500 text-center py-4">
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
          <div
            className={`rounded-2xl transition-all ${
              activeHighlight?.section === 'comments'
                ? 'ring-2 ring-[#C86D3B] p-2 bg-amber-50/30 dark:bg-amber-950/20'
                : ''
            }`}
          >
            <CommentsSection
            comments={task.comments || []}
            teamMembers={teamMembers}
            currentUserName={currentUserName}
            taskId={task.id}
            onAddComment={(text, attachments) =>
              onAddComment && onAddComment(task.id, text, currentUserName, attachments)
            }
            onMentionUsers={(mentionedMembers) => {
              if (!onNotifyUser) return;
              mentionedMembers.forEach((member) => {
                if (member?.id) {
                  onNotifyUser(
                    member.id,
                    'info',
                    'Mentioned in Comment',
                    `${currentUserName} mentioned you on "${task.title}"`
                  );
                }
              });
            }}
            onUpdateComment={(commentId, text) =>
              onUpdateComment && onUpdateComment(task.id, commentId, text)
            }
            onDeleteComment={(commentId) => onDeleteComment && onDeleteComment(task.id, commentId)}
            title="Activity & Comments"
            placeholder="Write a comment or note about this task..."
            emptyMessage="No comments yet. Start a discussion or leave a note above!"
          />
          </div>
        )}

        {/* Attachments Tab */}
        {activeTab === 'attachments' && (
          <AttachmentsSection
            attachments={task.attachments || []}
            taskId={task.id}
            currentUserName={currentUserName}
            isLocked={isTaskLocked}
            onAddAttachment={(att) => onAddAttachment && onAddAttachment(task.id, att)}
            onDeleteAttachment={(attId) => onDeleteAttachment && onDeleteAttachment(task.id, attId)}
          />
        )}
      </div>

      {/* Slide-over Task History Sidebar Drawer */}
      {isHistoryDrawerOpen && (() => {
        const taskHistory = (activityLogs || []).filter(
          (log) =>
            log.taskId === task.id ||
            (!log.taskId &&
              String(log.taskTitle || '').trim().toLowerCase() ===
                String(task.title || '').trim().toLowerCase())
        );

        return (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-stone-950/40 backdrop-blur-xs"
              onClick={() => setIsHistoryDrawerOpen(false)}
            />
            <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E7E5E0] bg-[#FFFDF9] shadow-2xl dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between border-b border-[#E7E5E0] px-5 py-4 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100/80 text-[#C86D3B] dark:bg-amber-950/60 dark:text-amber-400">
                    <History className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      Task History
                    </h2>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {taskHistory.length} {taskHistory.length === 1 ? 'update' : 'updates'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHistoryDrawerOpen(false)}
                  aria-label="Close history"
                  className="rounded-lg p-1.5 text-stone-400 transition hover:bg-[#EFECE6] hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                {taskHistory.length === 0 ? (
                  <div className="py-12 text-center">
                    <History className="mx-auto mb-2.5 h-8 w-8 text-stone-300 dark:text-stone-600" />
                    <p className="text-sm font-semibold text-stone-700 dark:text-stone-200">
                      No history yet
                    </p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      Changes to this task will appear here chronologically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {['Today', 'Yesterday', 'Last Week', 'Older'].map((groupName) => {
                      const groupEntries = taskHistory.filter(
                        (entry) => getHistoryBucket(entry.time) === groupName
                      );
                      if (groupEntries.length === 0) return null;
                      const isCollapsed = Boolean(collapsedHistoryGroups[groupName]);

                      return (
                        <div key={groupName} className="space-y-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedHistoryGroups((prev) => ({
                                ...prev,
                                [groupName]: !prev[groupName],
                              }))
                            }
                            className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition hover:bg-[#EFECE6]/70 dark:hover:bg-stone-800/70"
                          >
                            <div className="flex items-center gap-1.5">
                              {isCollapsed ? (
                                <ChevronRight className="h-4 w-4 text-stone-400" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-stone-500" />
                              )}
                              <span className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-200">
                                {groupName}
                              </span>
                            </div>
                            <span className="rounded-full bg-[#EFECE6] px-2 py-0.5 text-[10px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                              {groupEntries.length}
                            </span>
                          </button>

                          {!isCollapsed && (
                            <div className="space-y-2 pl-1">
                              {groupEntries.map((entry) => {
                                const actor = entry.user || 'User';
                                const actorMember = teamMembers.find(
                                  (m) =>
                                    m.name?.trim().toLowerCase() ===
                                    String(actor).trim().toLowerCase()
                                );
                                const { Icon: ActionIcon, badgeClass } = getHistoryActionMeta(entry);
                                const timeObj = entry.time ? new Date(entry.time) : null;
                                const isValidTime = timeObj && !Number.isNaN(timeObj.getTime());
                                const timeOnly = isValidTime
                                  ? timeObj.toLocaleTimeString(undefined, {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '--:--';
                                const dateOnly = isValidTime
                                  ? timeObj.toLocaleDateString(undefined, {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric',
                                    })
                                  : 'Unknown date';

                                return (
                                  <div
                                    key={entry.id}
                                    className="flex items-start justify-between gap-3 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 dark:border-stone-800 dark:bg-stone-950/60"
                                  >
                                    {/* Left: Action icon + user & detail */}
                                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                      <div
                                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${badgeClass}`}
                                        title={entry.type || 'update'}
                                      >
                                        <ActionIcon className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-200">
                                          {actorMember?.avatarUrl && (
                                            <img
                                              src={actorMember.avatarUrl}
                                              alt={actor}
                                              className="mr-1.5 inline-block h-4 w-4 rounded-full object-cover align-text-bottom border border-[#E7E5E0] dark:border-stone-700"
                                            />
                                          )}
                                          <span className="font-bold text-stone-900 dark:text-stone-100">
                                            {actor}
                                          </span>{' '}
                                          <span>{entry.message}</span>
                                        </p>
                                      </div>
                                    </div>

                                    {/* Right: Time & Date */}
                                    <div className="shrink-0 text-right">
                                      <p className="text-[11px] font-semibold text-stone-700 dark:text-stone-300">
                                        {timeOnly}
                                      </p>
                                      <p className="text-[10px] text-stone-400 dark:text-stone-500">
                                        {dateOnly}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </aside>
          </div>
        );
      })()}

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
