import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Edit3, Trash2, MoreHorizontal, ArrowRight, CheckCircle2, CheckSquare, Users, Lock } from 'lucide-react';
import { formatDate, formatTaskId, getAssigneeLabel, CURRENT_USER_NAME, TASK_PRIORITIES, TASK_CATEGORIES } from '../utils/taskHelpers';
import CustomSelect from './CustomSelect';
/**
 * TaskCard Component.
 * Visual representation of an individual task card.
 * 
 * Demonstrates:
 * - Props: receives `task`, `onEdit`, `onDelete`, `onMoveStatus` as props.
 * - Event Handling: stopPropagation prevents accidental navigation when clicking action buttons.
 * - HTML5 Drag & Drop: onDragStart passes taskId to dataTransfer.
 * - Conditional Rendering: priority badges, category tags, avatar colors.
 */
export default function TaskCard({
  task,
  onEdit,
  onDelete,
  onMoveStatus,
  onUpdatePriority,
  onUpdateAssignee,
  teamMembers = [],
  isSelected = false,
  onToggleSelect,
  hasAnySelection = false, // 👈 Yeh naya prop add hota hai
  selectedTasks = [],
  onDragSelectionChange,
  currentUserName = CURRENT_USER_NAME,
}) {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);
  const cardRef = useRef(null); // ← DOM ref, React re-render nahi hoga drag mein

  // Find priority styling
  const isLocked = task.status === 'done';
  const priorityConfig = TASK_PRIORITIES.find((p) => p.id === task.priority) || TASK_PRIORITIES[1];
  const categoryConfig = TASK_CATEGORIES.find((c) => c.id === task.category) || {
    label: task.category,
    dotColor: 'bg-[#EFECE6]0',
  };
  const assignees = Array.isArray(task.assignees) ? task.assignees : [];
  const primaryAssigneeName = assignees[0] || '';
  const primaryAssigneeMember = primaryAssigneeName
    ? teamMembers.find(
        (m) => m.name?.trim().toLowerCase() === primaryAssigneeName.trim().toLowerCase()
      )
    : null;

  const handleCardClick = () => {
    navigate(`/task/${task.id}`);
  };

  const handleDragStart = (e) => {
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
    const dragTasks = isSelected && selectedTasks.length > 1 ? selectedTasks : [task];
    const dragCount = dragTasks.length;

    if (dragCount > 1 && cardRef.current) {
      const cardWidth = cardRef.current.offsetWidth;
      const cardHeight = cardRef.current.offsetHeight;
      const previewScale = 0.85;
      const previewGap = 8;
      const visibleTasks = dragTasks.slice(0, 2);
      const cardNodes = Array.from(document.querySelectorAll('[data-task-id]'));
      const dragPreview = document.createElement('div');
      dragPreview.style.cssText = `position:fixed;top:-1000px;left:-1000px;width:${visibleTasks.length * cardWidth * previewScale + (visibleTasks.length - 1) * previewGap}px;height:${cardHeight * previewScale + 28}px;`;

      visibleTasks.forEach((selectedTask, index) => {
        const sourceCard = cardNodes.find(
          (node) => node.dataset.taskId === String(selectedTask.id)
        );
        const previewCard = sourceCard
          ? sourceCard.cloneNode(true)
          : document.createElement('div');

        if (!sourceCard) {
          previewCard.textContent = selectedTask.title;
          previewCard.className =
            'rounded-2xl border border-[#E7E5E0] bg-[#FFFDF9] p-5 text-sm font-semibold text-stone-900 shadow-sm';
        }

        previewCard.removeAttribute('draggable');
        previewCard.style.position = 'absolute';
        previewCard.style.top = '20px';
        previewCard.style.left = `${index * (cardWidth * previewScale + previewGap)}px`;
        previewCard.style.width = `${cardWidth}px`;
        previewCard.style.height = `${cardHeight}px`;
        previewCard.style.opacity = '1';
        previewCard.style.filter = 'brightness(0.9)';
        previewCard.style.transform = `scale(${previewScale})`;
        previewCard.style.transformOrigin = 'top left';
        previewCard.style.zIndex = String(index + 1);
        dragPreview.appendChild(previewCard);
      });

      const countBadge = document.createElement('span');
      countBadge.textContent = `${dragCount} tasks`;
      countBadge.style.cssText =
        'position:absolute;top:0;right:0;z-index:10;padding:4px 8px;border-radius:9999px;background:#4f46e5;color:#fff;font:600 12px sans-serif;white-space:nowrap;box-shadow:0 2px 6px #0003;';
      dragPreview.appendChild(countBadge);

      document.body.appendChild(dragPreview);
      e.dataTransfer.setDragImage(dragPreview, 20, 20);
      window.setTimeout(() => dragPreview.remove(), 0);
    }

    if (onDragSelectionChange) {
      onDragSelectionChange(dragCount > 1 ? dragCount : 0);
    }

    // useRef se directly DOM style — React re-render nahi, drag nahi tutega
    requestAnimationFrame(() => {
      if (cardRef.current) {
        cardRef.current.style.opacity = '0.45';
        cardRef.current.style.transform = 'scale(0.97)';
      }
    });
  };

  const handleDragEnd = () => {
    if (cardRef.current) {
      cardRef.current.style.opacity = '';
      cardRef.current.style.transform = '';
    }
    if (onDragSelectionChange) {
      onDragSelectionChange(0);
    }
  };

  return (
    <div
      ref={cardRef}
      data-task-id={task.id}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onClick={handleCardClick}
      className={`group relative bg-[#FFFDF9] dark:bg-stone-900/95 rounded-2xl p-3.5 border shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer select-none flex flex-col justify-between h-[205px] ${isSelected
        ? 'border-[#C86D3B] ring-2 ring-[#C86D3B]/20 bg-amber-50/30 dark:bg-amber-950/20'
        : 'border-[#E7E5E0] dark:border-stone-800 hover:border-[#C86D3B]/50 dark:hover:border-amber-600/50'
        }`}
    >
      {/* Top row: Checkbox, Category tag & 3-dot action menu */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center">
          {/* Dynamic Width Checkbox Wrapper (0px on normal, 24px on hover) */}
          {onToggleSelect && (
            <div
              className={`overflow-hidden transition-all duration-200 ease-in-out flex items-center ${isSelected || hasAnySelection
                ? 'w-6 opacity-100'
                : 'w-0 opacity-0 pointer-events-none'
                }`}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onClick={(e) => e.stopPropagation()}
                onChange={() => onToggleSelect(task.id)}
                className="w-4 h-4 rounded text-[#C86D3B] focus:ring-[#C86D3B] border-stone-300 dark:border-stone-700 dark:bg-stone-800 cursor-pointer accent-indigo-600 transition"
                aria-label={`Select ${task.title}`}
              />
            </div>
          )}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#EFECE6] dark:bg-stone-800 text-stone-600 dark:text-stone-400 border border-[#E7E5E0] dark:border-stone-700">
              {formatTaskId(task.id)}
            </span>
            <span className={`w-2 h-2 rounded-full ${categoryConfig.dotColor}`} />
            <span className="text-[11px] font-bold tracking-wider uppercase text-stone-500 dark:text-stone-400">
              {categoryConfig.label}
            </span>
            {isLocked && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80">
                <Lock className="w-2.5 h-2.5" />
                Locked
              </span>
            )}
          </div>
        </div>

        {/* Action Menu */}
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setShowMenu((prev) => !prev)}
            className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
            aria-label="Task options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setShowMenu(false)}
              />
              <div className="absolute right-0 top-7 z-20 w-36 bg-[#FFFDF9] dark:bg-stone-800 rounded-xl shadow-xl border border-[#E7E5E0] dark:border-stone-700 py-1.5 animate-scale-up">
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onEdit(task);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-[#EFECE6] dark:hover:bg-stone-700/50 transition"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#C86D3B]" />
                  Edit Task
                </button>
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onDelete(task);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Task Title */}
      <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 group-hover:text-[#C86D3B] dark:group-hover:text-amber-400 transition line-clamp-2 shrink-0">
        {task.title}
      </h3>

      {/* Priority & Due Date Badges (Only for active tasks: todo & in_progress) */}
      {!isLocked && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          {/* Priority Badge */}
          <CustomSelect
            value={task.priority}
            onChange={(val) => onUpdatePriority && onUpdatePriority(val)}
            options={TASK_PRIORITIES.map((p) => ({ value: p.id, label: p.label }))}
            ariaLabel="Task priority"
            stopPropagation
            className="inline-flex"
            buttonClassName={`pl-2 pr-6 py-0.5 rounded-lg text-[11px] font-semibold border ${priorityConfig.badgeClass}`}
            menuClassName="left-0 w-32"
            chevronClassName="right-2 h-3 w-3 opacity-60"
          />

          {/* Simple Due Date */}
          {task.dueDate && (
            <div className="flex shrink-0 items-center text-[11px] text-stone-400">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                <Calendar className="w-3.5 h-3.5" />
                <span>Due: {formatDate(task.dueDate)}</span>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Assigned team members + (Due Date for done task) + Subtask indicator */}
      <div className={`${isLocked ? 'mt-3' : 'mt-2'} flex items-center justify-between gap-2`}>
        <div className="flex min-w-0 items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            {primaryAssigneeMember?.avatarUrl ? (
              <img
                src={primaryAssigneeMember.avatarUrl}
                alt={primaryAssigneeMember.name}
                className="h-4 w-4 shrink-0 rounded-full object-cover border border-[#E7E5E0] dark:border-stone-700"
              />
            ) : primaryAssigneeName ? (
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 rounded-full bg-gradient-to-tr from-[#C86D3B] to-[#E08E55] flex items-center justify-center text-[9px] font-bold text-white"
              >
                {primaryAssigneeName.trim().charAt(0).toUpperCase()}
              </span>
            ) : (
              <Users className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
            )}
            {!isLocked && onUpdateAssignee && teamMembers.length > 0 ? (
              <CustomSelect
                value={assignees[0] || ''}
                onChange={(val) => onUpdateAssignee(val)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...(assignees[0] && !teamMembers.some((m) => m.name === assignees[0])
                    ? [{ value: assignees[0], label: getAssigneeLabel(assignees[0], currentUserName) }]
                    : []),
                  ...teamMembers.map((member) => ({
                    value: member.name,
                    label: getAssigneeLabel(member.name, currentUserName),
                  })),
                ]}
                ariaLabel="Task assignee"
                stopPropagation
                className="max-w-[125px]"
                buttonClassName="rounded-full bg-[#EFECE6] pl-2 pr-5 py-0.5 text-[10px] font-semibold text-stone-700 border border-[#E7E5E0] focus:ring-1 focus:ring-[#C86D3B]/40 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700"
                menuClassName="left-0 w-44"
                chevronClassName="right-1.5 h-3 w-3 text-stone-500 dark:text-stone-400"
              />
            ) : assignees.length > 0 ? (
              <div className="flex min-w-0 flex-wrap items-center gap-1">
                {assignees.slice(0, 1).map((assignee) => (
                  <span
                    key={assignee}
                    className="max-w-full truncate rounded-full bg-[#EFECE6] px-2 py-0.5 text-[10px] font-semibold text-stone-700 border border-[#E7E5E0] dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700"
                    title={getAssigneeLabel(assignee, currentUserName)}
                  >
                    {getAssigneeLabel(assignee, currentUserName)}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-[10px] font-medium text-stone-400 dark:text-stone-500">
                Unassigned
              </span>
            )}
          </div>

          {/* In completed tasks, show Due Date right next to assignees */}
          {isLocked && task.dueDate && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
              <Calendar className="w-3.5 h-3.5" />
              <span>Due: {formatDate(task.dueDate)}</span>
            </span>
          )}
        </div>

        {/* Subtask Indicator */}
        {task.subtasks && task.subtasks.length > 0 && (
          <div className="flex shrink-0 items-center text-[11px] text-stone-400">
            <span
              className={`inline-flex items-center gap-1 font-medium ${task.subtasks.filter((s) => s.completed || s.status === 'done').length === task.subtasks.length
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-stone-500 dark:text-stone-400'
                }`}
              title="Checklist progress"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {task.subtasks.filter((s) => s.completed || s.status === 'done').length}/{task.subtasks.length}
            </span>
          </div>
        )}
      </div>

      {/* Footer: Remaining Hours badge (Azure DevOps style) + Quick Status transition */}
      {(() => {
        const estimated = Number(task.estimated_hours) || 0;
        const completed = Number(task.completed_hours) || 0;
        const remaining = Math.max(0, Math.round((estimated - completed) * 100) / 100);
        const overBy =
          estimated > 0 && completed > estimated
            ? Math.round((completed - estimated) * 100) / 100
            : 0;

        const isStartEarly = !isLocked && remaining >= 5;
        const isPlanNext = !isLocked && remaining > 2 && remaining < 5;
        const isQuickTask = !isLocked && remaining > 0 && remaining <= 2;

        if (!onMoveStatus && estimated <= 0) return null;

        return (
          <div className="mt-2.5 pt-2 border-t border-[#E7E5E0] dark:border-stone-800/80 flex items-center justify-between gap-2">
            {estimated > 0 && (
              <span
                title={`Estimated: ${estimated}h · Completed: ${completed}h · Remaining: ${remaining}h`}
                className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                  overBy > 0 || isStartEarly
                    ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300'
                    : remaining === 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : isQuickTask
                    ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-amber-200 bg-amber-50 text-[#9E4F24] dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300'
                }`}
              >
                <Clock className="h-3 w-3" />
                {overBy > 0
                  ? `Over ${overBy}h`
                  : isStartEarly
                    ? `${remaining}h · Start Early`
                    : isPlanNext
                      ? `${remaining}h · Plan Next`
                      : isQuickTask
                        ? `${remaining}h · Quick`
                        : `${remaining}h left`}
              </span>
            )}

            {/* Quick status stepper or locked banner */}
            {onMoveStatus && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`flex flex-1 min-w-0 items-center gap-1 ${
                  task.status === 'done' ? 'justify-center' : 'justify-end'
                }`}
              >
            {/* → Forward button for todo */}
            {task.status === 'todo' && (
              <div className="relative group/tooltip">
                <button
                  onClick={() => onMoveStatus(task.id, 'in_progress')}
                  className="inline-flex w-28 h-7 items-center justify-center gap-1.5 px-2 rounded-lg text-[11px] font-semibold text-stone-700 dark:text-stone-200 bg-[#EFECE6] dark:bg-stone-800 border border-[#E7E5E0] dark:border-stone-700 hover:bg-[#E5E0D8] dark:hover:bg-stone-700 transition shadow-xs"
                >
                  To Do <ArrowRight className="w-3 h-3" />
                </button>
                <div className="absolute bottom-full right-0 mb-2 hidden group-hover/tooltip:flex flex-col items-center pointer-events-none z-50">
                  <div className="bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-[10px] font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
                    Click to move to In Progress ➔
                  </div>
                  <div className="w-2 h-2 bg-stone-900 dark:bg-stone-100 rotate-45 -mt-1"></div>
                </div>
              </div>
            )}

            {/* → Forward button for in_progress */}
            {task.status === 'in_progress' && (
              <div className="relative group/tooltip">
                <button
                  onClick={() => onMoveStatus(task.id, 'done')}
                  className="inline-flex w-28 h-7 items-center justify-center gap-1.5 px-2 rounded-lg text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 hover:bg-amber-200/70 dark:hover:bg-amber-900/60 transition shadow-xs"
                >
                  In Progress <CheckCircle2 className="w-3 h-3" />
                </button>
                <div className="absolute bottom-full right-0 mb-2 hidden group-hover/tooltip:flex flex-col items-center pointer-events-none z-50">
                  <div className="bg-stone-900 dark:bg-[#EFECE6] text-white dark:text-stone-900 text-[10px] font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
                    Click to mark as Completed ✓
                  </div>
                  <div className="w-2 h-2 bg-stone-900 dark:bg-[#EFECE6] rotate-45 -mt-1"></div>
                </div>
              </div>
            )}

            {/* Locked banner in footer for completed task (exact h-7 height) */}
            {task.status === 'done' && (
              <div
                className="w-full h-7 flex items-center justify-center gap-1.5 px-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 dark:border-emerald-800/50 dark:bg-emerald-950/30 text-[10.5px] font-medium text-emerald-800 dark:text-emerald-300"
                title="This task is completed. Title and description can be edited; other fields are locked."
              >
                <Lock className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate">Completed • Title & Description editable</span>
              </div>
            )}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
