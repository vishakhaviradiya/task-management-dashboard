import { useCallback, useEffect } from 'react';
import useLocalStorage from './useLocalStorage';
import { supabase } from '../utils/supabaseClient';
import { CURRENT_USER_NAME, INITIAL_TASKS, TASK_PRIORITIES, TASK_STATUSES } from '../utils/taskHelpers';

/**
 * Custom hook for Task Management operations.
 * Encapsulates CRUD state operations, ensuring all state transitions
 * are immutable, predictable, and persisted automatically.
 * 
 * Demonstrates:
 * - Custom hook composition with useLocalStorage
 * - useCallback for memoized action handlers passed down to child components
 * - Immutable array manipulation (spread, filter, map)
 */

export function useTasks(onNotify, currentUserName = CURRENT_USER_NAME) {
  const actorName = currentUserName || CURRENT_USER_NAME;
  const [tasks, setTasks] = useLocalStorage('mini_trello_tasks', INITIAL_TASKS);
  const [deletedTasks, setDeletedTasks] = useLocalStorage('mini_trello_deleted_tasks', []);
  const [activityLogs, setActivityLogs] = useLocalStorage('mini_trello_activity_logs', [
    {
      id: 'log-init-1',
      type: 'create',
      taskTitle: 'Design Dashboard UI Mockup',
      message: 'created this task',
      time: new Date(Date.now() - 3600000).toISOString(),
      user: actorName,
    },
    {
      id: 'log-init-2',
      type: 'status',
      taskTitle: 'Build Login & Auth System',
      message: 'moved to In Progress',
      time: new Date(Date.now() - 1800000).toISOString(),
      user: actorName,
    },
  ]);

  // Helper function to append activity log
  const logActivity = useCallback((type, taskTitle, message) => {
    const newLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type, // 'create', 'update', 'status', 'delete'
      taskTitle: taskTitle || 'Task',
      message,
      time: new Date().toISOString(),
      user: actorName,
    };
    setActivityLogs((prev) => [newLog, ...(prev || [])]);
  }, [setActivityLogs, actorName]);

  // Automatically migrate any legacy timestamp/random IDs (e.g. task-1795002160225-oe8f) to clean sequential IDs
  useEffect(() => {
    if (!tasks || !Array.isArray(tasks)) return;

    let needsUpdate = false;
    let nextAvailable = 1;

    // Collect all valid simple sequential numbers already in use
    const usedNumbers = new Set();
    tasks.forEach((t) => {
      const match = String(t?.id || '').match(/^task-(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num < 1000000) {
          usedNumbers.add(num);
        }
      }
    });

    const updatedTasks = tasks.map((t) => {
      const idStr = String(t?.id || '');
      // If ID has 10+ digits timestamp or random hash suffix
      const isLegacyId = /\d{10,}/.test(idStr) || !/^task-\d+$/i.test(idStr);

      if (isLegacyId) {
        needsUpdate = true;
        while (usedNumbers.has(nextAvailable)) {
          nextAvailable++;
        }
        usedNumbers.add(nextAvailable);
        return { ...t, id: `task-${nextAvailable}` };
      }
      return t;
    });

    if (needsUpdate) {
      setTasks(updatedTasks);
    }
  }, [tasks, setTasks]);

  // Add Task handler memoized with useCallback
  const addTask = useCallback((newTaskData) => {
    // Generate clean sequential ID: task-1, task-2, task-3...
    const currentList = [...(tasks || []), ...(deletedTasks || [])];
    let maxNum = 0;
    currentList.forEach((t) => {
      const match = String(t?.id || '').match(/^task-(\d+)$/i) || String(t?.id || '').match(/(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        // Exclude large timestamps (> 1000000)
        if (!isNaN(num) && num < 1000000 && num > maxNum) {
          maxNum = num;
        }
      }
    });
    const newId = `task-${maxNum + 1}`;

    const newTask = {
      ...newTaskData,
      id: newId,
      createdAt: new Date().toISOString().split('T')[0],
      assignees: newTaskData.assignees || ['You'],
      tags: newTaskData.tags || ['Project'],
    };

    setTasks((prevTasks) => [newTask, ...(prevTasks || [])]);
    supabase
  .from('tasks')
  .insert([newTask])
  .then(({ error }) => {
    if (error) console.error('Supabase error:', error.message);
  });
    logActivity('create', newTask.title, 'created this task');
    if (Array.isArray(newTask.assignees) && newTask.assignees.length > 0) {
      logActivity('assign', newTask.title, `assigned to ${newTask.assignees.join(', ')}`);
    }
    if (onNotify) {
      onNotify('success', 'Task Created', `"${newTask.title}" has been successfully added.`);
    }
    return newTask;
  }, [tasks, deletedTasks, setTasks, onNotify, logActivity]);

  // Update Task handler memoized with useCallback
  const updateTask = useCallback((id, updatedData) => {
    const target = (tasks || []).find((task) => task.id === id || String(task.id) === String(id));
    if (!target) return;

    const sameValue = (previous, next, key) => {
      if (key === 'assignees') {
        const previousAssignees = Array.isArray(previous) ? previous : [];
        const nextAssignees = Array.isArray(next) ? next : [];
        return previousAssignees.length === nextAssignees.length
          && previousAssignees.every((name) => nextAssignees.includes(name));
      }
      if (Array.isArray(previous) && Array.isArray(next)) {
        return previous.length === next.length && previous.every((item) => next.includes(item));
      }
      return Object.is(previous, next);
    };
    const changedKeys = Object.keys(updatedData).filter(
      (key) => !sameValue(target[key], updatedData[key], key)
    );
    if (changedKeys.length === 0) return;

    const updatedTitle = updatedData.title || target.title;
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === id || String(task.id) === String(id) ? { ...task, ...updatedData, updatedAt: new Date().toISOString() } : task
      )
    );

    if (changedKeys.includes('status')) {
      const oldStatus = TASK_STATUSES.find((status) => status.id === target.status)?.label || target.status;
      const newStatus = TASK_STATUSES.find((status) => status.id === updatedData.status)?.label || updatedData.status;
      logActivity('status', updatedTitle, `changed status from ${oldStatus} to ${newStatus}`);
    }

    if (changedKeys.includes('priority')) {
      const oldPriority = TASK_PRIORITIES.find((priority) => priority.id === target.priority)?.label || target.priority;
      const newPriority = TASK_PRIORITIES.find((priority) => priority.id === updatedData.priority)?.label || updatedData.priority;
      logActivity('priority', updatedTitle, `changed priority from ${oldPriority} to ${newPriority}`);
    }

    if (changedKeys.includes('assignees')) {
      const oldAssignees = Array.isArray(target.assignees) ? target.assignees : [];
      const newAssignees = Array.isArray(updatedData.assignees) ? updatedData.assignees : [];
      const addedAssignees = newAssignees.filter((name) => !oldAssignees.includes(name));
      const removedAssignees = oldAssignees.filter((name) => !newAssignees.includes(name));
      const assignmentChanges = [
        addedAssignees.length > 0 && `assigned to ${addedAssignees.join(', ')}`,
        removedAssignees.length > 0 && `unassigned ${removedAssignees.join(', ')}`,
      ].filter(Boolean);
      if (assignmentChanges.length > 0) {
        logActivity('assign', updatedTitle, assignmentChanges.join('; '));
      }
    }

    const detailChanges = changedKeys.filter(
      (key) => !['status', 'priority', 'assignees'].includes(key)
    );
    if (detailChanges.length > 0) {
      logActivity('update', updatedTitle, 'updated task details');
    }

    if (onNotify) {
      onNotify('info', 'Task Updated', `"${updatedTitle}" details have been saved.`);
    }
  }, [tasks, setTasks, onNotify, logActivity]);

  // Delete Task handler memoized with useCallback
  const deleteTask = useCallback((id) => {
    const target = (tasks || []).find((task) => task.id === id);
    if (!target) return;

    const deletedAt = new Date().toISOString();
    setTasks((prevTasks) => (prevTasks || []).filter((task) => task.id !== id));
    setDeletedTasks((prevTasks) => [
      { ...target, deletedAt },
      ...(prevTasks || []).filter((task) => task.id !== id),
    ]);

    if (onNotify) {
      onNotify('info', 'Task moved to Recycle Bin', `"${target.title}" can be restored from the Recycle Bin.`);
    }
    logActivity('delete', target.title, 'moved to Recycle Bin');
  }, [tasks, setTasks, setDeletedTasks, onNotify, logActivity]);

  // Bulk Delete multiple tasks at once
  const deleteMultipleTasks = useCallback((ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const tasksToDelete = (tasks || []).filter((task) => ids.includes(task.id));
    if (tasksToDelete.length === 0) return;

    const deletedAt = new Date().toISOString();
    setTasks((prevTasks) => (prevTasks || []).filter((task) => !ids.includes(task.id)));
    setDeletedTasks((prevTasks) => [
      ...tasksToDelete.map((task) => ({ ...task, deletedAt })),
      ...(prevTasks || []).filter((task) => !ids.includes(task.id)),
    ]);

    if (onNotify) {
      onNotify(
        'info',
        'Tasks moved to Recycle Bin',
        `${tasksToDelete.length} task${tasksToDelete.length > 1 ? 's were' : ' was'} moved to the Recycle Bin.`
      );
    }
    logActivity('delete', `${tasksToDelete.length} tasks`, 'moved to Recycle Bin');
  }, [tasks, setTasks, setDeletedTasks, onNotify, logActivity]);

  const restoreTask = useCallback((id) => {
    const target = (deletedTasks || []).find((task) => task.id === id);
    if (!target) return;

    if ((tasks || []).some((task) => task.id === id)) {
      if (onNotify) {
        onNotify('error', 'Task Not Restored', `"${target.title}" already exists on the dashboard.`);
      }
      return;
    }

    const restoredTask = { ...target };
    delete restoredTask.deletedAt;
    setTasks((prevTasks) => [restoredTask, ...(prevTasks || [])]);
    setDeletedTasks((prevTasks) => (prevTasks || []).filter((task) => task.id !== id));

    if (onNotify) {
      onNotify('success', 'Task Restored', `"${target.title}" was restored to the dashboard.`);
    }
    logActivity('restore', target.title, 'restored from Recycle Bin');
  }, [deletedTasks, tasks, setTasks, setDeletedTasks, onNotify, logActivity]);

  // Permanently delete a single task from Recycle Bin
  const permanentlyDeleteTask = useCallback((id) => {
    const target = (deletedTasks || []).find((task) => task.id === id);
    if (!target) return;

    setDeletedTasks((prevTasks) => (prevTasks || []).filter((task) => task.id !== id));
    if (onNotify) {
      onNotify('info', 'Task Permanently Deleted', `"${target.title}" was permanently removed.`);
    }
    logActivity('delete', target.title, 'permanently deleted from Recycle Bin');
  }, [deletedTasks, setDeletedTasks, onNotify, logActivity]);

  // Empty all tasks in Recycle Bin permanently
  const emptyRecycleBin = useCallback(() => {
    const count = (deletedTasks || []).length;
    if (count === 0) return;

    setDeletedTasks([]);
    if (onNotify) {
      onNotify('info', 'Recycle Bin Emptied', `All ${count} tasks were permanently deleted.`);
    }
    logActivity('delete', `${count} tasks`, 'permanently deleted (Recycle Bin emptied)');
  }, [deletedTasks, setDeletedTasks, onNotify, logActivity]);

  // Move Status handler (for Drag & Drop and quick transitions)
  const moveTaskStatus = useCallback((id, newStatus) => {
    const target = (tasks || []).find((task) => task.id === id);
    if (!target || target.status === newStatus) return;

    const movedTaskTitle = target.title;
    setTasks((prevTasks) => {
      return (prevTasks || []).map((task) =>
        task.id === id ? { ...task, status: newStatus } : task
      );
    });

    if (onNotify) {
      const statusLabels = { todo: 'To - Do', in_progress: 'In Progress', done: 'Done' };
      onNotify(
        'success',
        'Status Changed',
        `"${movedTaskTitle}" moved to ${statusLabels[newStatus] || newStatus}`
      );
    }
    logActivity('status', movedTaskTitle, `moved to ${newStatus === 'in_progress' ? 'In Progress' : newStatus === 'done' ? 'Done' : 'To Do'}`);
  }, [tasks, setTasks, onNotify, logActivity]);

  // Bulk Move Status for multiple tasks at once
  const moveMultipleTasksStatus = useCallback((ids, newStatus) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const tasksToMove = (tasks || []).filter(
      (task) => ids.includes(task.id) && task.status !== newStatus
    );
    if (tasksToMove.length === 0) return;

    const taskIdsToMove = new Set(tasksToMove.map((task) => task.id));
    const count = tasksToMove.length;
    const statusLabels = { todo: 'To - Do', in_progress: 'In Progress', done: 'Done' };

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        taskIdsToMove.has(task.id) ? { ...task, status: newStatus } : task
      )
    );

    if (onNotify) {
      onNotify(
        'success',
        'Status Updated',
        `${count} task${count > 1 ? 's were' : ' was'} moved to ${statusLabels[newStatus] || newStatus}.`
      );
    }
    logActivity('status', `${count} tasks`, `bulk moved to ${statusLabels[newStatus] || newStatus}`);
  }, [tasks, setTasks, onNotify, logActivity]);

  // Subtasks & Checklist handlers
  const addSubtask = useCallback((taskId, subtaskData, assignee = '') => {
    const isObject = typeof subtaskData === 'object' && subtaskData !== null;
    const title = isObject ? subtaskData.title : subtaskData;
    if (!title || !title.trim()) return;

    const target = (tasks || []).find((task) => task.id === taskId);
    if (!target) return;

    const status = isObject ? (subtaskData.status || 'todo') : 'todo';
    const newSubtask = {
      id: `sub-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      title: title.trim(),
      description: isObject ? (subtaskData.description || '').trim() : '',
      assignee: isObject ? (subtaskData.assignee || '') : (assignee || ''),
      status: status,
      priority: isObject ? (subtaskData.priority || 'medium') : 'medium',
      category: isObject ? (subtaskData.category || target.category || 'development') : (target.category || 'development'),
      completed: status === 'done',
      comments: [],
    };

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === taskId
          ? { ...task, subtasks: [...(task.subtasks || []), newSubtask] }
          : task
      )
    );
    logActivity('update', target.title, `added subtask "${newSubtask.title}"`);
  }, [tasks, setTasks, logActivity]);

  const updateSubtask = useCallback((taskId, subtaskId, updates) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        if (task.id !== taskId) return task;
        const updatedSubtasks = (task.subtasks || []).map((st) => {
          if (st.id !== subtaskId) return st;
          const merged = { ...st, ...updates };
          // Keep status and completed in sync
          if (updates.status !== undefined) {
            merged.completed = updates.status === 'done';
          } else if (updates.completed !== undefined) {
            merged.status = updates.completed ? 'done' : (st.status === 'done' ? 'todo' : st.status || 'todo');
          }
          return merged;
        });
        return { ...task, subtasks: updatedSubtasks };
      })
    );
    logActivity('update', target.title, `updated subtask "${subtask.title}"`);
  }, [tasks, setTasks, logActivity]);

  const toggleSubtask = useCallback((taskId, subtaskId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;
    const nextCompleted = !subtask.completed;
    const nextStatus = nextCompleted ? 'done' : 'todo';

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        if (task.id !== taskId) return task;
        const updatedSubtasks = (task.subtasks || []).map((st) =>
          st.id === subtaskId ? { ...st, completed: nextCompleted, status: nextStatus } : st
        );
        return { ...task, subtasks: updatedSubtasks };
      })
    );
    logActivity(
      'update',
      target.title,
      `${nextCompleted ? 'completed' : 'reopened'} subtask "${subtask.title}"`
    );
  }, [tasks, setTasks, logActivity]);

  const deleteSubtask = useCallback((taskId, subtaskId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          subtasks: (task.subtasks || []).filter((st) => st.id !== subtaskId),
        };
      })
    );
    logActivity('update', target.title, `removed subtask "${subtask.title}"`);
  }, [tasks, setTasks, logActivity]);

  const addSubtaskComment = useCallback((taskId, subtaskId, text, author = actorName) => {
    if (!text || !text.trim()) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;
    const newComment = {
      id: `subcomm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      author,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        if (task.id !== taskId) return task;
        const updatedSubtasks = (task.subtasks || []).map((st) =>
          st.id === subtaskId
            ? { ...st, comments: [...(st.comments || []), newComment] }
            : st
        );
        return { ...task, subtasks: updatedSubtasks };
      })
    );
    logActivity('comment', target.title, `commented on subtask "${subtask.title}"`);
  }, [tasks, setTasks, logActivity]);

  const deleteSubtaskComment = useCallback((taskId, subtaskId, commentId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        if (task.id !== taskId) return task;
        const updatedSubtasks = (task.subtasks || []).map((st) =>
          st.id === subtaskId
            ? { ...st, comments: (st.comments || []).filter((c) => c.id !== commentId) }
            : st
        );
        return { ...task, subtasks: updatedSubtasks };
      })
    );
    logActivity('comment', target.title, `deleted comment from subtask "${subtask.title}"`);
  }, [tasks, setTasks, logActivity]);

  const updateSubtaskComment = useCallback((taskId, subtaskId, commentId, text) => {
    if (!text || !text.trim()) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        if (task.id !== taskId) return task;
        const updatedSubtasks = (task.subtasks || []).map((st) => {
          if (st.id !== subtaskId) return st;
          const updatedComments = (st.comments || []).map((comm) =>
            comm.id === commentId
              ? { ...comm, text: text.trim(), updatedAt: new Date().toISOString() }
              : comm
          );
          return { ...st, comments: updatedComments };
        });
        return { ...task, subtasks: updatedSubtasks };
      })
    );
    logActivity('comment', target.title, `updated comment on subtask "${subtask.title}"`);
  }, [tasks, setTasks, logActivity]);

  // Comments handlers
  const addComment = useCallback((taskId, text, author = actorName) => {
    if (!text || !text.trim()) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    if (!target) return;
    const newComment = {
      id: `comm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      author,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === taskId
          ? { ...task, comments: [newComment, ...(task.comments || [])] }
          : task
      )
    );
    logActivity('update', target.title, 'added a comment');
  }, [tasks, setTasks, logActivity]);

  const deleteComment = useCallback((taskId, commentId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const comment = target?.comments?.find((item) => item.id === commentId);
    if (!target || !comment) return;
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          comments: (task.comments || []).filter((c) => c.id !== commentId),
        };
      })
    );
    logActivity('update', target.title, 'deleted a comment');
  }, [tasks, setTasks, logActivity]);

  const updateComment = useCallback((taskId, commentId, text) => {
    const updatedText = text.trim();
    if (!updatedText) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    const comment = target?.comments?.find((item) => item.id === commentId);
    if (!target || !comment || comment.text === updatedText) return;

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === taskId
          ? {
              ...task,
              comments: (task.comments || []).map((comment) =>
                comment.id === commentId
                  ? { ...comment, text: updatedText, updatedAt: new Date().toISOString() }
                  : comment
              ),
            }
          : task
      )
    );
    logActivity('update', target.title, 'edited a comment');
  }, [tasks, setTasks, logActivity]);

  const unassignTasksFromMember = useCallback((memberName) => {
    const assignedCount = tasks.filter(
      (task) => Array.isArray(task.assignees) && task.assignees.includes(memberName)
    ).length;
    if (!assignedCount) return 0;

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => (
        Array.isArray(task.assignees) && task.assignees.includes(memberName)
          ? {
              ...task,
              assignees: task.assignees.filter((assignee) => assignee !== memberName),
            }
          : task
      ))
    );
    logActivity(
      'assign',
      memberName,
      `unassigned from ${assignedCount} task${assignedCount === 1 ? '' : 's'}`
    );
    return assignedCount;
  }, [tasks, setTasks, logActivity]);

  return {
    tasks,
    deletedTasks,
    activityLogs,
    addTask,
    updateTask,
    deleteTask,
    deleteMultipleTasks,
    restoreTask,
    permanentlyDeleteTask,
    emptyRecycleBin,
    moveMultipleTasksStatus,
    moveTaskStatus,
    addSubtask,
    updateSubtask,
    toggleSubtask,
    deleteSubtask,
    addSubtaskComment,
    updateSubtaskComment,
    deleteSubtaskComment,
    addComment,
    deleteComment,
    updateComment,
    unassignTasksFromMember,
    recordActivity: logActivity,
  };
}

export default useTasks;
