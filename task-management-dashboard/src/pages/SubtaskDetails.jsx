import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Trash2,
  FolderOpen,
  ChevronDown,
  User,
  Save,
  FileText,
  MessageSquare,
  Paperclip,
} from 'lucide-react';
import {
  TASK_STATUSES,
  TASK_PRIORITIES,
  TASK_CATEGORIES,
  formatTaskId,
  getAssigneeLabel,
  findTaskById,
} from '../utils/taskHelpers';
import CommentsSection from '../components/CommentsSection';
import AttachmentsSection from '../components/AttachmentsSection';
import ConfirmModal from '../components/ConfirmModal';

/**
 * SubtaskDetails Page.
 * Dedicated route (`/task/:taskId/subtask/:subtaskId`) where all subtask fields are directly editable.
 */
export default function SubtaskDetails({
  tasks,
  onUpdateSubtask,
  onDeleteSubtask,
  onAddSubtaskComment,
  onUpdateSubtaskComment,
  onDeleteSubtaskComment,
  onAddSubtaskAttachment,
  onDeleteSubtaskAttachment,
  onNotifyUser,
  teamMembers = [],
  currentUserName = 'Vishakha',
}) {
  const { taskId, subtaskId } = useParams();
  const navigate = useNavigate();

  const task = findTaskById(tasks, taskId);
  const subtask = task?.subtasks?.find(
    (st) => String(st.id).toLowerCase() === String(subtaskId).toLowerCase()
  );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSavedNotice, setIsSavedNotice] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('details');

  useEffect(() => {
    if (subtask) {
      setTitle(subtask.title || '');
      setDescription(subtask.description || '');
    }
  }, [subtask]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isDeleteModalOpen) {
        setIsDeleteModalOpen(false);
        return;
      }
      navigate(task ? `/task/${task.id}` : '/');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleteModalOpen, navigate, task]);

  if (!task || !subtask) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#EFECE6] dark:bg-stone-800 text-stone-400 mx-auto flex items-center justify-center mb-4">
          <FolderOpen className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          Subtask Not Found
        </h2>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-2">
          The subtask you are looking for may have been deleted or moved.
        </p>
        <Link
          to={task ? `/task/${task.id}` : '/'}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          {task ? 'Back to Task' : 'Back to Dashboard'}
        </Link>
      </div>
    );
  }

  const currentStatus = subtask.status || (subtask.completed ? 'done' : 'todo');
  const currentPriority = subtask.priority || 'medium';
  const currentCategory = subtask.category || task.category || 'development';

  const priorityConfig =
    TASK_PRIORITIES.find((p) => p.id === currentPriority) || TASK_PRIORITIES[1];
  const categoryConfig = TASK_CATEGORIES.find((c) => c.id === currentCategory) || {
    label: currentCategory,
    dotColor: 'bg-[#EFECE6]0',
  };

  const hasUnsavedChanges =
    title.trim() !== (subtask.title || '').trim() ||
    description.trim() !== (subtask.description || '').trim();

  const handleSaveSubtask = (e) => {
    if (e) e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || !onUpdateSubtask) return;
    onUpdateSubtask(task.id, subtask.id, {
      title: trimmedTitle,
      description: description.trim(),
    });
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2000);
  };

  const handleDeleteConfirm = () => {
    if (onDeleteSubtask) {
      onDeleteSubtask(task.id, subtask.id);
    }
    navigate(`/task/${task.id}`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-3">
      {/* Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/task/${task.id}`}
          className="group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDF9] dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-300 shadow-xs hover:bg-[#EFECE6] hover:text-[#C86D3B] hover:border-indigo-200 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400 dark:hover:border-indigo-800 transition-all duration-200"
        >
          <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
          <span>Back to {task.title}</span>
        </Link>

        <div className="flex items-center gap-2">
          {isSavedNotice && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Saved!
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveSubtask}
            disabled={!title.trim() || !hasUnsavedChanges}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] disabled:opacity-50 transition"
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

      {/* Main Subtask Card */}
      <div className="bg-[#FFFDF9] dark:bg-stone-900 border border-[#E7E5E0] dark:border-stone-800 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
        {/* Meta selectors & status */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E7E5E0] dark:border-stone-800">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Parent Task ID + Subtask tag */}
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-[#EFECE6] dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-[#E7E5E0] dark:border-stone-700">
              {formatTaskId(task.id)} / Subtask
            </span>

            {/* Category selector */}
            <div className="relative inline-flex items-center">
              <span
                className={`w-2 h-2 rounded-full ${categoryConfig.dotColor} absolute left-3 pointer-events-none`}
              />
              <select
                value={currentCategory}
                onChange={(e) =>
                  onUpdateSubtask &&
                  onUpdateSubtask(task.id, subtask.id, { category: e.target.value })
                }
                aria-label="Subtask category"
                className="appearance-none pl-7 pr-8 py-1 rounded-xl text-xs font-bold bg-[#EFECE6] dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-transparent focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
              >
                {TASK_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-stone-400 absolute right-3 pointer-events-none" />
            </div>

            {/* Priority selector */}
            <div className="relative inline-flex items-center">
              <select
                value={currentPriority}
                onChange={(e) =>
                  onUpdateSubtask &&
                  onUpdateSubtask(task.id, subtask.id, { priority: e.target.value })
                }
                aria-label="Subtask priority"
                className={`appearance-none pl-3 pr-8 py-1 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer ${priorityConfig.badgeClass}`}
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
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Status:
            </span>
            <div className="relative inline-flex items-center">
              <select
                value={currentStatus}
                onChange={(e) =>
                  onUpdateSubtask &&
                  onUpdateSubtask(task.id, subtask.id, { status: e.target.value })
                }
                aria-label="Subtask status"
                className="appearance-none pl-3 pr-9 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-xs font-bold bg-[#FFFDF9] dark:bg-stone-800 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 cursor-pointer"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3.5 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Directly Editable Subtask Fields */}
        <form onSubmit={handleSaveSubtask} className="space-y-3.5">
          <div>
            <label
              htmlFor="subtask-title-input"
              className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 block mb-1"
            >
              Subtask Title
            </label>
            <input
              id="subtask-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter subtask title..."
              className="w-full px-3.5 py-2 text-lg sm:text-xl font-extrabold rounded-2xl bg-slate-50/70 dark:bg-stone-800/40 border border-[#E7E5E0] dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B]"
            />
          </div>

          {/* Section Tabs: Details | Comments */}
          <div
            role="tablist"
            aria-label="Subtask sections"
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
                {subtask.comments ? subtask.comments.length : 0}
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
                {subtask.attachments ? subtask.attachments.length : 0}
              </span>
            </button>
          </div>

          {activeTab === 'details' && (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="subtask-description-input"
                  className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 block mb-1"
                >
                  Description
                </label>
                <textarea
                  id="subtask-description-input"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter detailed notes or description for this subtask..."
                  className="w-full px-3.5 py-2 text-sm rounded-2xl bg-slate-50/70 dark:bg-stone-800/40 border border-[#E7E5E0] dark:border-stone-700 text-stone-700 dark:text-stone-200 leading-relaxed placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B] resize-none"
                />
              </div>

              {/* Assignee */}
              <div className="p-3 rounded-2xl bg-slate-50/60 dark:bg-stone-800/30 border border-[#E7E5E0] dark:border-stone-800/60">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  Assignee
                </span>
                <div className="mt-1.5 flex items-center gap-2">
                  <User className="w-4 h-4 text-indigo-500 shrink-0" />
                  <div className="relative flex-1">
                    <select
                      value={subtask.assignee || ''}
                      onChange={(e) =>
                        onUpdateSubtask &&
                        onUpdateSubtask(task.id, subtask.id, { assignee: e.target.value })
                      }
                      aria-label="Subtask assignee"
                      className="w-full appearance-none pl-3 pr-9 py-1.5 rounded-xl border border-[#E7E5E0] dark:border-stone-700 text-xs font-semibold bg-[#FFFDF9] dark:bg-stone-800 text-stone-800 dark:text-stone-200 outline-none cursor-pointer"
                    >
                      <option value="">Unassigned</option>
                      {(teamMembers || []).map((m) => (
                        <option key={m.id} value={m.name}>
                          {getAssigneeLabel(m.name, currentUserName)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Reusable Comments Section */}
        {activeTab === 'comments' && (
          <CommentsSection
            comments={subtask.comments || []}
            teamMembers={teamMembers}
            currentUserName={currentUserName}
            taskId={task.id}
            subtaskId={subtask.id}
            onAddComment={(text, attachments) =>
              onAddSubtaskComment &&
              onAddSubtaskComment(task.id, subtask.id, text, currentUserName, attachments)
            }
            onMentionUsers={(mentionedMembers) => {
              if (!onNotifyUser) return;
              mentionedMembers.forEach((member) => {
                if (member?.id) {
                  onNotifyUser(
                    member.id,
                    'info',
                    'Mentioned in Subtask Comment',
                    `${currentUserName} mentioned you on "${task.title} / ${subtask.title}"`
                  );
                }
              });
            }}
            onUpdateComment={(commentId, text) =>
              onUpdateSubtaskComment &&
              onUpdateSubtaskComment(task.id, subtask.id, commentId, text)
            }
            onDeleteComment={(commentId) =>
              onDeleteSubtaskComment && onDeleteSubtaskComment(task.id, subtask.id, commentId)
            }
            title="Subtask Comments"
            placeholder="Add a comment or note about this subtask..."
            emptyMessage="No comments yet on this subtask."
          />
        )}

        {/* Attachments Section */}
        {activeTab === 'attachments' && (
          <AttachmentsSection
            attachments={subtask.attachments || []}
            taskId={task.id}
            subtaskId={subtask.id}
            currentUserName={currentUserName}
            isLocked={task.status === 'done'}
            onAddAttachment={(att) =>
              onAddSubtaskAttachment && onAddSubtaskAttachment(task.id, subtask.id, att)
            }
            onDeleteAttachment={(attId) =>
              onDeleteSubtaskAttachment && onDeleteSubtaskAttachment(task.id, subtask.id, attId)
            }
          />
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete this subtask?"
        message={`Are you sure you want to delete "${subtask.title}"? This action cannot be undone.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
}
