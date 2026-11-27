import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Edit3, Trash2, MoreHorizontal, ArrowRight, CheckCircle2, CheckSquare, MessageSquare, Users, ChevronDown  } from 'lucide-react';
import { formatDate, formatTaskId, getAssigneeLabel, TASK_PRIORITIES, TASK_CATEGORIES } from '../utils/taskHelpers';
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
  isSelected = false,
  onToggleSelect,
  hasAnySelection = false, // 👈 Yeh naya prop add hota hai
  selectedTasks = [],
  onDragSelectionChange,
}) {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const cardRef = useRef(null); // ← DOM ref, React re-render nahi hoga drag mein

  // Find priority styling
  const priorityConfig = TASK_PRIORITIES.find((p) => p.id === task.priority) || TASK_PRIORITIES[1];
  const categoryConfig = TASK_CATEGORIES.find((c) => c.id === task.category) || {
    label: task.category,
    dotColor: 'bg-indigo-500',
  };
  const assignees = Array.isArray(task.assignees) ? task.assignees : [];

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
            'rounded-2xl border border-slate-200 bg-white p-5 text-sm font-semibold text-slate-900 shadow-sm';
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
      className={`group relative bg-white dark:bg-slate-900/90 rounded-2xl p-5 border shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer select-none ${
  isExpanded ? 'min-h-[270px] h-auto' : 'h-[270px]'
} flex flex-col justify-between ${isSelected
        ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/20 dark:bg-indigo-950/20'
        : 'border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-600/50'
        }`}
    >
      {/* Top row: Checkbox, Category tag & 3-dot action menu */}
      <div className="flex items-center justify-between gap-2 mb-3">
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
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 dark:border-slate-700 dark:bg-slate-800 cursor-pointer accent-indigo-600 transition"
                aria-label={`Select ${task.title}`}
              />
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              {formatTaskId(task.id)}
            </span>
            <span className={`w-2 h-2 rounded-full ${categoryConfig.dotColor}`} />
            <span className="text-[11px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
              {categoryConfig.label}
            </span>
          </div>
        </div>

        {/* Action Menu */}
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setShowMenu((prev) => !prev)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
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
              <div className="absolute right-0 top-7 z-20 w-36 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 animate-scale-up">
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onEdit(task);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition"
                >
                  <Edit3 className="w-3.5 h-3.5 text-indigo-500" />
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
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition line-clamp-2 h-10">
        {task.title}
      </h3>

      {/* Description preview */}
    {/* Description preview with Inline Expand & Collapse */}
<div className={`mt-1 flex flex-col justify-start transition-all ${isExpanded ? 'min-h-[2.5rem] h-auto' : 'h-10'}`}>
  {task.description ? (
    <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
      {task.description.length > 60 ? (
        <>
          {/* Agar expand hai to poora text dikhao, warna sirf 60 letters */}
          <span>{isExpanded ? task.description : `${task.description.slice(0, 60)}...`}</span>
          
          {/* Read more / Show less Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation(); // 👈 Isse naya page open nahi hoga, wahi par expand hoga
              setIsExpanded((prev) => !prev);
            }}
            className="text-indigo-600 dark:text-indigo-400 font-semibold ml-1 hover:underline cursor-pointer inline-flex items-center"
          >
            {isExpanded ? 'Show less ▲' : 'Read more ▼'}
          </button>
        </>
      ) : (
        task.description
      )}
    </div>
  ) : (
    <div className="h-full" />
  )}
</div>
      {/* Priority & Due Date Badges */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* Priority Badge */}
        {/* Quick Change Priority Dropdown */}
        <div
          className="relative inline-flex items-center"
          onClick={(e) => e.stopPropagation()} // 👈 Isse task details page open nahi hoga
        >
          <select
            value={task.priority}
            onChange={(e) => onUpdatePriority && onUpdatePriority(e.target.value)}
            className={`appearance-none cursor-pointer pl-2 pr-6 py-0.5 rounded-lg text-[11px] font-semibold border outline-none transition ${priorityConfig.badgeClass}`}
            title="Click to change priority"
          >
            {TASK_PRIORITIES.map((p) => (
              <option
                key={p.id}
                value={p.id}
                className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-medium"
              >
                {p.label}
              </option>
            ))}
          </select>
          {/* Chhota Arrow Icon */}
          <ChevronDown className="w-3 h-3 absolute right-2.5 pointer-events-none opacity-60" />
        </div>

        {/* Simple Due Date */}
        {task.dueDate && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Calendar className="w-3 h-3" />
            <span>Due: {formatDate(task.dueDate)}</span>
          </span>
        )}
      </div>

      {/* Assigned team members */}
      <div className="mt-3 flex min-h-6 items-center gap-1.5">
        <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        {assignees.length > 0 ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {assignees.slice(0, 1).map((assignee) => (
              <span
                key={assignee}
                className="max-w-full truncate rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                title={getAssigneeLabel(assignee)}
              >
                {getAssigneeLabel(assignee)}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
            Unassigned
          </span>
        )}
      </div>

      {/* Footer: Quick Status transition */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
        {/* Subtask & Comment Indicators */}
        <div className="flex items-center gap-2.5 text-[11px] text-slate-400">
          {task.subtasks && task.subtasks.length > 0 && (
            <span
              className={`inline-flex items-center gap-1 font-medium ${task.subtasks.filter((s) => s.completed).length === task.subtasks.length
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
                }`}
              title="Checklist progress"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length}
            </span>
          )}

          {task.comments && task.comments.length > 0 && (
            <span
              className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400"
              title="Comments"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {task.comments.length}
            </span>
          )}
        </div>

        {/* Quick status stepper — forward navigation */}
        {onMoveStatus && (
          <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1">
            {/* → Forward button */}
            {task.status === 'todo' && (
              <div className="relative group/tooltip">
                <button
                  onClick={() => onMoveStatus(task.id, 'in_progress')}
                  className="inline-flex w-28 h-7 items-center justify-center gap-1.5 px-2 rounded-lg text-[11px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/60 transition shadow-xs"
                >
                  To Do <ArrowRight className="w-3 h-3" />
                </button>
                <div className="absolute bottom-full right-0 mb-2 hidden group-hover/tooltip:flex flex-col items-center pointer-events-none z-50">
                  <div className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
                    Click to move to In Progress ➔
                  </div>
                  <div className="w-2 h-2 bg-slate-900 dark:bg-slate-100 rotate-45 -mt-1"></div>
                </div>
              </div>
            )}

            {task.status === 'in_progress' && (
              <div className="relative group/tooltip">
                <button
                  onClick={() => onMoveStatus(task.id, 'done')}
                  className="inline-flex w-28 h-7 items-center justify-center gap-1.5 px-2 rounded-lg text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition shadow-xs"
                >
                  In Progress <CheckCircle2 className="w-3 h-3" />
                </button>
                <div className="absolute bottom-full right-0 mb-2 hidden group-hover/tooltip:flex flex-col items-center pointer-events-none z-50">
                  <div className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
                    Click to mark as Completed ✓
                  </div>
                  <div className="w-2 h-2 bg-slate-900 dark:bg-slate-100 rotate-45 -mt-1"></div>
                </div>
              </div>
            )}

            {task.status === 'done' && (
              <div className="relative group/tooltip">
                <span className="inline-flex w-28 h-7 items-center justify-center gap-1.5 px-2 rounded-lg text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Completed
                </span>
                <div className="absolute bottom-full right-0 mb-2 hidden group-hover/tooltip:flex flex-col items-center pointer-events-none z-50">
                  <div className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
                    This task is completed ✓
                  </div>
                  <div className="w-2 h-2 bg-slate-900 dark:bg-slate-100 rotate-45 -mt-1"></div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
