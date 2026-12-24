import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../utils/supabaseClient';
import { CURRENT_USER_NAME, TASK_PRIORITIES, TASK_STATUSES } from '../utils/taskHelpers';

const DB_TASK_COLUMNS = [
  'id',
  'user_id',
  'project_id',
  'title',
  'description',
  'category',
  'priority',
  'status',
  'dueDate',
  'createdAt',
  'updatedAt',
  'deleted_at',
  'deleted_by',
  'assignees',
  'tags',
  'subtasks',
  'comments',
  'attachments',
  'estimated_hours',
  'completed_hours',
];

const normalizeTaskFromDb = (row) => ({
  ...row,
  assignees: Array.isArray(row?.assignees) ? row.assignees : [],
  tags: Array.isArray(row?.tags) ? row.tags : [],
  subtasks: Array.isArray(row?.subtasks) ? row.subtasks : [],
  comments: Array.isArray(row?.comments) ? row.comments : [],
  attachments: Array.isArray(row?.attachments) ? row.attachments : [],
  estimated_hours: Number(row?.estimated_hours) || 0,
  completed_hours: Number(row?.completed_hours) || 0,
  deletedAt: row?.deleted_at || row?.deletedAt || null,
  deletedBy: row?.deleted_by || row?.deletedBy || null,
});

const toDbPayload = (data) => {
  const payload = {};
  DB_TASK_COLUMNS.forEach((col) => {
    if (data[col] !== undefined) {
      if (col === 'estimated_hours' || col === 'completed_hours') {
        const parsed = Number(data[col]);
        payload[col] = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
      } else {
        payload[col] = data[col];
      }
    }
  });
  return payload;
};

const normalizeLogFromDb = (row) => ({
  id: row.id,
  type: row.type,
  taskId: row.task_id || row.taskId || null,
  taskTitle: row.task_title || row.taskTitle || 'Task',
  message: row.message,
  time: row.created_at || row.time || new Date().toISOString(),
  user: row.actor_name || row.user || CURRENT_USER_NAME,
});

const getIncompleteSubtaskCount = (task) =>
  Array.isArray(task?.subtasks)
    ? task.subtasks.filter((st) => (st.status || (st.completed ? 'done' : 'todo')) !== 'done').length
    : 0;

/**
 * Custom hook for Task Management operations backed by Supabase `public.tasks` and `public.activity_logs`.
 */
export function useTasks(onNotify, currentUserName = CURRENT_USER_NAME, userId = null, onNotifyMember = null) {
  const actorName = currentUserName || CURRENT_USER_NAME;
  const [tasks, setTasks] = useState([]);
  const [deletedTasks, setDeletedTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(userId));
  const [activityLogs, setActivityLogs] = useState([]);

  const notifyAssignees = useCallback(
    (assigneeNames = [], type, title, message) => {
      if (!onNotifyMember || !Array.isArray(assigneeNames) || assigneeNames.length === 0) return;
      const seen = new Set();
      assigneeNames.forEach((rawName) => {
        const clean = String(rawName || '').trim();
        const key = clean.toLowerCase();
        if (!clean || seen.has(key)) return;
        seen.add(key);
        onNotifyMember(clean, type, title, message);
      });
    },
    [onNotifyMember]
  );

  // Helper function to append activity log and persist to Supabase `public.activity_logs`
  const logActivity = useCallback((type, taskTitle, message, taskId = null) => {
    const newLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type,
      taskId: taskId || null,
      taskTitle: taskTitle || 'Task',
      message,
      time: new Date().toISOString(),
      user: actorName,
    };
    setActivityLogs((prev) => [newLog, ...(prev || [])]);

    if (userId) {
      const baseRow = {
        id: newLog.id,
        user_id: userId,
        type: newLog.type,
        task_title: newLog.taskTitle,
        message: newLog.message,
        actor_name: newLog.user,
        created_at: newLog.time,
      };
      supabase
        .from('activity_logs')
        .insert([{ ...baseRow, task_id: newLog.taskId }])
        .then(async ({ error }) => {
          if (error) {
            // Retry without task_id in case public.activity_logs does not have task_id column yet
            const { error: retryError } = await supabase
              .from('activity_logs')
              .insert([baseRow]);
            if (retryError) {
              console.warn('Supabase activity log insert skipped:', retryError.message);
            }
          }
        });
    }
  }, [actorName, userId]);

  // Clear legacy localStorage task and activity keys so data comes strictly from Supabase
  useEffect(() => {
    try {
      window.localStorage.removeItem('mini_trello_tasks');
      window.localStorage.removeItem('mini_trello_deleted_tasks');
      window.localStorage.removeItem('mini_trello_activity_logs');
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  // Load all shared team tasks, Recycle Bin & activity logs from Supabase when authenticated
  const fetchTasksFromDb = useCallback(async () => {
    if (!userId) {
      setTasks([]);
      setDeletedTasks([]);
      setActivityLogs([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const [tasksRes, logsRes] = await Promise.all([
        supabase.from('tasks').select('*').order('createdAt', { ascending: false }),
        supabase
          .from('activity_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200),
      ]);

      if (tasksRes.error) {
        console.error('Supabase fetch tasks error:', tasksRes.error.message);
        if (onNotify) {
          onNotify('error', 'Failed to Load Tasks', tasksRes.error.message);
        }
        return;
      }

      const normalized = (tasksRes.data || []).map(normalizeTaskFromDb);
      setTasks(normalized.filter((t) => !t.deleted_at));
      setDeletedTasks(normalized.filter((t) => Boolean(t.deleted_at)));

      if (logsRes.error) {
        console.warn('Supabase fetch activity logs skipped:', logsRes.error.message);
      } else {
        setActivityLogs((logsRes.data || []).map(normalizeLogFromDb));
      }
    } catch (err) {
      console.error('Unexpected error fetching tasks:', err);
    } finally {
      setIsLoading(false);
    }
  }, [userId, onNotify]);

  useEffect(() => {
    fetchTasksFromDb();
  }, [fetchTasksFromDb]);

  // Live Realtime Sync for tasks & activity_logs (updates all open screens without F5)
  useEffect(() => {
    if (!userId) return undefined;

    const upsertById = (list, item) => {
      const exists = (list || []).some((entry) => entry.id === item.id);
      return exists
        ? list.map((entry) => (entry.id === item.id ? item : entry))
        : [item, ...(list || [])];
    };

    const channel = supabase
      .channel(`tasks-realtime-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks' },
        (payload) => {
          console.info('Realtime task event:', payload.eventType, payload.new || payload.old);
          if (payload.eventType === 'DELETE') {
            const removedId = payload.old?.id;
            if (!removedId) return;
            setTasks((prev) => (prev || []).filter((t) => t.id !== removedId));
            setDeletedTasks((prev) => (prev || []).filter((t) => t.id !== removedId));
            return;
          }

          if (!payload.new) return;
          const incoming = normalizeTaskFromDb(payload.new);

          if (incoming.deleted_at) {
            setTasks((prev) => (prev || []).filter((t) => t.id !== incoming.id));
            setDeletedTasks((prev) => upsertById(prev, incoming));
          } else {
            setDeletedTasks((prev) => (prev || []).filter((t) => t.id !== incoming.id));
            setTasks((prev) => upsertById(prev, incoming));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activity_logs' },
        (payload) => {
          if (!payload.new) return;
          const incomingLog = normalizeLogFromDb(payload.new);
          setActivityLogs((prev) => {
            if ((prev || []).some((log) => log.id === incomingLog.id)) {
              return prev;
            }
            return [incomingLog, ...(prev || [])];
          });
        }
      )
      .subscribe((status, err) => {
        if (err) {
          console.warn('Supabase Realtime error:', err.message);
        } else if (status === 'SUBSCRIBED') {
          console.info('Supabase Realtime connected for tasks & activity_logs');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  // Shared helper to persist task updates to Supabase
  const persistTaskUpdate = useCallback(async (id, updates, errorTitle = 'Sync Failed') => {
    if (!userId) return true;
    const payload = toDbPayload(updates);
    if (Object.keys(payload).length === 0) return true;

    const { error } = await supabase
      .from('tasks')
      .update(payload)
      .eq('id', id);

    if (error) {
      console.error('Supabase update error:', error.message);
      if (onNotify) {
        onNotify('error', errorTitle, error.message);
      }
      fetchTasksFromDb();
      return false;
    }
    return true;
  }, [userId, onNotify, fetchTasksFromDb]);

  // Add Task handler
  const addTask = useCallback((newTaskData) => {
    const currentList = [...(tasks || []), ...(deletedTasks || [])];
    let maxNum = 0;
    currentList.forEach((t) => {
      const match = String(t?.id || '').match(/^task-(\d+)$/i) || String(t?.id || '').match(/(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num < 1000000 && num > maxNum) {
          maxNum = num;
        }
      }
    });
    const newId = `task-${maxNum + 1}`;

    const newTask = {
      ...newTaskData,
      id: newId,
      user_id: userId,
      project_id: newTaskData.project_id || null,
      createdAt: new Date().toISOString().split('T')[0],
      assignees: Array.isArray(newTaskData.assignees) ? newTaskData.assignees : [],
      tags: newTaskData.tags || ['Project'],
      subtasks: Array.isArray(newTaskData.subtasks) ? newTaskData.subtasks : [],
      comments: Array.isArray(newTaskData.comments) ? newTaskData.comments : [],
      estimated_hours: Number(newTaskData.estimated_hours) || 0,
      completed_hours: Number(newTaskData.completed_hours) || 0,
      deleted_at: null,
    };

    setTasks((prevTasks) => [newTask, ...(prevTasks || [])]);

    if (userId) {
      const insertRow = async (taskToInsert, allowRetry = true) => {
        const { error } = await supabase.from('tasks').insert([toDbPayload(taskToInsert)]);
        if (error) {
          // Handle primary key collision across users by generating a unique short numeric task ID
          if (error.code === '23505' && allowRetry) {
            const fallbackId = `task-${Date.now().toString().slice(-6)}`;
            const retriedTask = { ...taskToInsert, id: fallbackId };
            setTasks((prev) =>
              (prev || []).map((t) => (t.id === taskToInsert.id ? retriedTask : t))
            );
            await insertRow(retriedTask, false);
            return;
          }
          console.error('Supabase insert error:', error.message);
          if (onNotify) {
            onNotify('error', 'Failed to Save Task', error.message);
          }
          setTasks((prev) => (prev || []).filter((t) => t.id !== taskToInsert.id));
        }
      };
      insertRow(newTask);
    }

    logActivity('create', newTask.title, 'created this task', newTask.id);
    if (Array.isArray(newTask.assignees) && newTask.assignees.length > 0) {
      logActivity('assign', newTask.title, `assigned to ${newTask.assignees.join(', ')}`, newTask.id);
      notifyAssignees(
        newTask.assignees,
        'info',
        'Task Assigned',
        `${actorName} assigned "${newTask.title}" to you.`
      );
    }
    if (onNotify) {
      onNotify('success', 'Task Created', `"${newTask.title}" has been successfully added.`);
    }
    return newTask;
  }, [tasks, deletedTasks, userId, actorName, onNotify, logActivity, notifyAssignees]);

  // Update Task handler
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

    if (updatedData.status === 'done' && target.status !== 'done') {
      const pendingSubtasks = getIncompleteSubtaskCount(target);
      if (pendingSubtasks > 0) {
        onNotify?.(
          'error',
          'Subtasks Pending',
          `Complete all ${pendingSubtasks} remaining subtask${pendingSubtasks === 1 ? '' : 's'} before marking "${target.title}" as Done.`
        );
        return;
      }
    }

    const updatedTitle = updatedData.title || target.title;
    const updatedAt = new Date().toISOString();
    const nextPatch = { ...updatedData, updatedAt };

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === id || String(task.id) === String(id) ? { ...task, ...nextPatch } : task
      )
    );

    persistTaskUpdate(target.id, nextPatch, 'Failed to Update Task');

    if (changedKeys.includes('status')) {
      const oldStatus = TASK_STATUSES.find((status) => status.id === target.status)?.label || target.status;
      const newStatus = TASK_STATUSES.find((status) => status.id === updatedData.status)?.label || updatedData.status;
      logActivity('status', updatedTitle, `changed status from ${oldStatus} to ${newStatus}`, target.id);
    }

    if (changedKeys.includes('priority')) {
      const oldPriority = TASK_PRIORITIES.find((priority) => priority.id === target.priority)?.label || target.priority;
      const newPriority = TASK_PRIORITIES.find((priority) => priority.id === updatedData.priority)?.label || updatedData.priority;
      logActivity('priority', updatedTitle, `changed priority from ${oldPriority} to ${newPriority}`, target.id);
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
        logActivity('assign', updatedTitle, assignmentChanges.join('; '), target.id);
      }
    }

    const detailChanges = changedKeys.filter(
      (key) => !['status', 'priority', 'assignees', 'estimated_hours', 'completed_hours', 'dueDate'].includes(key)
    );
    if (changedKeys.includes('dueDate')) {
      const oldDue = target.dueDate || 'none';
      const newDue = updatedData.dueDate || 'none';
      logActivity('update', updatedTitle, `changed due date from ${oldDue} to ${newDue}`, target.id);
    }
    if (changedKeys.includes('estimated_hours')) {
      const oldEst = Number(target.estimated_hours) || 0;
      const newEst = Number(updatedData.estimated_hours) || 0;
      logActivity('update', updatedTitle, `changed estimated hours from ${oldEst}h to ${newEst}h`, target.id);
    }
    if (detailChanges.length > 0) {
      logActivity('update', updatedTitle, 'updated task details', target.id);
    }

    const updatedFieldLabel = changedKeys.includes('title')
      ? 'title'
      : changedKeys.includes('description')
        ? 'description'
        : changedKeys.includes('dueDate')
          ? 'due date'
          : changedKeys.includes('tags')
            ? 'tags'
            : changedKeys.includes('estimated_hours')
              ? 'estimated hours'
              : changedKeys.includes('assignees')
                ? 'assignee'
                : changedKeys.includes('priority')
                  ? 'priority'
                  : changedKeys.includes('status')
                    ? 'status'
                    : 'details';

    if (changedKeys.includes('assignees')) {
      const oldAssignees = Array.isArray(target.assignees) ? target.assignees : [];
      const newAssignees = Array.isArray(updatedData.assignees) ? updatedData.assignees : [];
      const addedAssignees = newAssignees.filter((name) => !oldAssignees.includes(name));
      const removedAssignees = oldAssignees.filter((name) => !newAssignees.includes(name));
      if (addedAssignees.length > 0) {
        notifyAssignees(
          addedAssignees,
          'info',
          'Task Assigned',
          `${actorName} assigned "${updatedTitle}" to you.`
        );
      }
      if (removedAssignees.length > 0) {
        notifyAssignees(
          removedAssignees,
          'info',
          'Task Unassigned',
          `${actorName} unassigned you from "${updatedTitle}".`
        );
      }
    }

    const hasNonAssigneeChanges = changedKeys.some((key) => key !== 'assignees');
    if (hasNonAssigneeChanges) {
      const targetAssignees = Array.isArray(updatedData.assignees)
        ? updatedData.assignees
        : Array.isArray(target.assignees)
          ? target.assignees
          : [];
      notifyAssignees(
        targetAssignees,
        'info',
        'Task Updated',
        `${actorName} updated ${updatedFieldLabel} on "${updatedTitle}".`
      );
    }

    if (onNotify) {
      onNotify('info', 'Task Updated', `"${updatedTitle}" ${updatedFieldLabel} has been saved.`);
    }
  }, [tasks, actorName, persistTaskUpdate, onNotify, logActivity, notifyAssignees]);

  // Soft Delete Task handler (moves to Recycle Bin in Supabase via deleted_at)
  const deleteTask = useCallback((id) => {
    const target = (tasks || []).find((task) => task.id === id);
    if (!target) return;

    const deletedAt = new Date().toISOString();
    setTasks((prevTasks) => (prevTasks || []).filter((task) => task.id !== id));
    setDeletedTasks((prevTasks) => [
      { ...target, deletedAt, deleted_at: deletedAt, deletedBy: actorName, deleted_by: actorName },
      ...(prevTasks || []).filter((task) => task.id !== id),
    ]);

    persistTaskUpdate(id, { deleted_at: deletedAt, deleted_by: actorName }, 'Failed to Move Task to Recycle Bin');

    if (onNotify) {
      onNotify('info', 'Task moved to Recycle Bin', `"${target.title}" can be restored from the Recycle Bin.`);
    }
    notifyAssignees(
      target.assignees,
      'info',
      'Task Deleted',
      `${actorName} moved "${target.title}" to Recycle Bin.`
    );
    logActivity('delete', target.title, 'moved to Recycle Bin', target.id);
  }, [tasks, actorName, persistTaskUpdate, onNotify, logActivity, notifyAssignees]);

  // Bulk Soft Delete multiple tasks at once
  const deleteMultipleTasks = useCallback((ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const tasksToDelete = (tasks || []).filter((task) => ids.includes(task.id));
    if (tasksToDelete.length === 0) return;

    const deletedAt = new Date().toISOString();
    setTasks((prevTasks) => (prevTasks || []).filter((task) => !ids.includes(task.id)));
    setDeletedTasks((prevTasks) => [
      ...tasksToDelete.map((task) => ({
        ...task,
        deletedAt,
        deleted_at: deletedAt,
        deletedBy: actorName,
        deleted_by: actorName,
      })),
      ...(prevTasks || []).filter((task) => !ids.includes(task.id)),
    ]);

    if (userId) {
      supabase
        .from('tasks')
        .update({ deleted_at: deletedAt, deleted_by: actorName })
        .in('id', ids)
        .then(({ error }) => {
          if (error) {
            console.error('Supabase bulk soft-delete error:', error.message);
            if (onNotify) onNotify('error', 'Failed to Delete Tasks', error.message);
            fetchTasksFromDb();
          }
        });
    }

    if (onNotify) {
      onNotify(
        'info',
        'Tasks moved to Recycle Bin',
        `${tasksToDelete.length} task${tasksToDelete.length > 1 ? 's were' : ' was'} moved to the Recycle Bin.`
      );
    }
    tasksToDelete.forEach((task) => {
      notifyAssignees(
        task.assignees,
        'info',
        'Task Deleted',
        `${actorName} moved "${task.title}" to Recycle Bin.`
      );
    });
    logActivity('delete', `${tasksToDelete.length} tasks`, 'moved to Recycle Bin');
  }, [tasks, actorName, userId, onNotify, logActivity, fetchTasksFromDb]);

  // Restore Task from Recycle Bin
  const restoreTask = useCallback((id) => {
    const target = (deletedTasks || []).find((task) => task.id === id);
    if (!target) return;

    if ((tasks || []).some((task) => task.id === id)) {
      if (onNotify) {
        onNotify('error', 'Task Not Restored', `"${target.title}" already exists on the dashboard.`);
      }
      return;
    }

    const restoredTask = { ...target, deleted_at: null, deleted_by: null };
    delete restoredTask.deletedAt;
    delete restoredTask.deletedBy;
    setTasks((prevTasks) => [restoredTask, ...(prevTasks || [])]);
    setDeletedTasks((prevTasks) => (prevTasks || []).filter((task) => task.id !== id));

    persistTaskUpdate(id, { deleted_at: null, deleted_by: null }, 'Failed to Restore Task');

    if (onNotify) {
      onNotify('success', 'Task Restored', `"${target.title}" was restored to the dashboard.`);
    }
    logActivity('restore', target.title, 'restored from Recycle Bin', target.id);
  }, [deletedTasks, tasks, persistTaskUpdate, onNotify, logActivity]);

  // Permanently delete a single task from Supabase
  const permanentlyDeleteTask = useCallback((id) => {
    const target = (deletedTasks || []).find((task) => task.id === id);
    if (!target) return;

    setDeletedTasks((prevTasks) => (prevTasks || []).filter((task) => task.id !== id));

    if (userId) {
      supabase
        .from('tasks')
        .delete()
        .eq('id', id)
        .then(({ error }) => {
          if (error) {
            console.error('Supabase permanent delete error:', error.message);
            if (onNotify) onNotify('error', 'Failed to Delete Permanently', error.message);
            fetchTasksFromDb();
          }
        });
    }

    if (onNotify) {
      onNotify('info', 'Task Permanently Deleted', `"${target.title}" was permanently removed.`);
    }
    logActivity('delete', target.title, 'permanently deleted from Recycle Bin', target.id);
  }, [deletedTasks, userId, onNotify, logActivity, fetchTasksFromDb]);

  // Empty all tasks in Recycle Bin permanently in Supabase
  const emptyRecycleBin = useCallback(() => {
    const count = (deletedTasks || []).length;
    if (count === 0) return;

    setDeletedTasks([]);

    if (userId) {
      supabase
        .from('tasks')
        .delete()
        .not('deleted_at', 'is', null)
        .then(({ error }) => {
          if (error) {
            console.error('Supabase empty recycle bin error:', error.message);
            if (onNotify) onNotify('error', 'Failed to Empty Recycle Bin', error.message);
            fetchTasksFromDb();
          }
        });
    }

    if (onNotify) {
      onNotify('info', 'Recycle Bin Emptied', `All ${count} tasks were permanently deleted.`);
    }
    logActivity('delete', `${count} tasks`, 'permanently deleted (Recycle Bin emptied)');
  }, [deletedTasks, userId, onNotify, logActivity, fetchTasksFromDb]);

  // Move Status handler (for Drag & Drop and quick transitions)
  const moveTaskStatus = useCallback((id, newStatus) => {
    const target = (tasks || []).find((task) => task.id === id);
    if (!target || target.status === newStatus) return;

    if (newStatus === 'done') {
      const pendingSubtasks = getIncompleteSubtaskCount(target);
      if (pendingSubtasks > 0) {
        onNotify?.(
          'error',
          'Subtasks Pending',
          `Complete all ${pendingSubtasks} remaining subtask${pendingSubtasks === 1 ? '' : 's'} before marking "${target.title}" as Done.`
        );
        return;
      }
    }

    const movedTaskTitle = target.title;
    const updatedAt = new Date().toISOString();
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === id ? { ...task, status: newStatus, updatedAt } : task
      )
    );

    persistTaskUpdate(id, { status: newStatus, updatedAt }, 'Failed to Move Task');

    if (onNotify) {
      const statusLabels = { todo: 'To - Do', in_progress: 'In Progress', done: 'Done' };
      onNotify(
        'success',
        'Status Changed',
        `"${movedTaskTitle}" moved to ${statusLabels[newStatus] || newStatus}`
      );
    }
    const statusLabels = { todo: 'To - Do', in_progress: 'In Progress', done: 'Done' };
    notifyAssignees(
      target.assignees,
      'info',
      'Task Updated',
      `${actorName} changed status of "${movedTaskTitle}" to ${statusLabels[newStatus] || newStatus}.`
    );
    logActivity('status', movedTaskTitle, `moved to ${newStatus === 'in_progress' ? 'In Progress' : newStatus === 'done' ? 'Done' : 'To Do'}`, id);
  }, [tasks, actorName, persistTaskUpdate, onNotify, logActivity, notifyAssignees]);

  // Bulk Move Status for multiple tasks at once
  const moveMultipleTasksStatus = useCallback((ids, newStatus) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const candidates = (tasks || []).filter(
      (task) => ids.includes(task.id) && task.status !== newStatus
    );
    if (candidates.length === 0) return;

    let tasksToMove = candidates;
    if (newStatus === 'done') {
      const blocked = candidates.filter((t) => getIncompleteSubtaskCount(t) > 0);
      tasksToMove = candidates.filter((t) => getIncompleteSubtaskCount(t) === 0);
      if (blocked.length > 0) {
        onNotify?.(
          'error',
          'Subtasks Pending',
          `${blocked.length} task${blocked.length > 1 ? 's have' : ' has'} incomplete subtasks and cannot be marked as Done yet.`
        );
      }
      if (tasksToMove.length === 0) return;
    }

    const taskIdsToMove = new Set(tasksToMove.map((task) => task.id));
    const count = tasksToMove.length;
    const statusLabels = { todo: 'To - Do', in_progress: 'In Progress', done: 'Done' };
    const updatedAt = new Date().toISOString();

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        taskIdsToMove.has(task.id) ? { ...task, status: newStatus, updatedAt } : task
      )
    );

    if (userId) {
      supabase
        .from('tasks')
        .update({ status: newStatus, updatedAt })
        .in('id', Array.from(taskIdsToMove))
        .then(({ error }) => {
          if (error) {
            console.error('Supabase bulk status update error:', error.message);
            if (onNotify) onNotify('error', 'Failed to Move Tasks', error.message);
            fetchTasksFromDb();
          }
        });
    }

    if (onNotify) {
      onNotify(
        'success',
        'Status Updated',
        `${count} task${count > 1 ? 's were' : ' was'} moved to ${statusLabels[newStatus] || newStatus}.`
      );
    }
    tasksToMove.forEach((task) => {
      notifyAssignees(
        task.assignees,
        'info',
        'Task Updated',
        `${actorName} changed status of "${task.title}" to ${statusLabels[newStatus] || newStatus}.`
      );
    });
    logActivity('status', `${count} tasks`, `bulk moved to ${statusLabels[newStatus] || newStatus}`);
  }, [tasks, userId, actorName, onNotify, logActivity, fetchTasksFromDb, notifyAssignees]);

  // Helper for updating subtasks JSONB column cleanly
  const updateTaskSubtasks = useCallback((taskId, transformSubtasks) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    if (!target) return null;
    const nextSubtasks = transformSubtasks(target.subtasks || [], target);
    const updatedAt = new Date().toISOString();
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === taskId ? { ...task, subtasks: nextSubtasks, updatedAt } : task
      )
    );
    persistTaskUpdate(taskId, { subtasks: nextSubtasks, updatedAt }, 'Failed to Update Subtasks');
    return target;
  }, [tasks, persistTaskUpdate]);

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
      status,
      priority: isObject ? (subtaskData.priority || 'medium') : 'medium',
      category: isObject ? (subtaskData.category || target.category || 'development') : (target.category || 'development'),
      completed: status === 'done',
      comments: [],
    };

    updateTaskSubtasks(taskId, (subtasks) => [...subtasks, newSubtask]);
    logActivity('update', target.title, `added subtask "${newSubtask.title}"`, target.id);
  }, [tasks, updateTaskSubtasks, logActivity]);

  const updateSubtask = useCallback((taskId, subtaskId, updates) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;

    updateTaskSubtasks(taskId, (subtasks) =>
      subtasks.map((st) => {
        if (st.id !== subtaskId) return st;
        const merged = { ...st, ...updates };
        if (updates.status !== undefined) {
          merged.completed = updates.status === 'done';
        } else if (updates.completed !== undefined) {
          merged.status = updates.completed ? 'done' : (st.status === 'done' ? 'todo' : st.status || 'todo');
        }
        return merged;
      })
    );
    logActivity('update', target.title, `updated subtask "${subtask.title}"`, target.id);
  }, [tasks, updateTaskSubtasks, logActivity]);

  const toggleSubtask = useCallback((taskId, subtaskId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;
    const nextCompleted = !subtask.completed;
    const nextStatus = nextCompleted ? 'done' : 'todo';

    updateTaskSubtasks(taskId, (subtasks) =>
      subtasks.map((st) =>
        st.id === subtaskId ? { ...st, completed: nextCompleted, status: nextStatus } : st
      )
    );
    logActivity(
      'update',
      target.title,
      `${nextCompleted ? 'completed' : 'reopened'} subtask "${subtask.title}"`,
      target.id
    );
  }, [tasks, updateTaskSubtasks, logActivity]);

  const deleteSubtask = useCallback((taskId, subtaskId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;

    updateTaskSubtasks(taskId, (subtasks) => subtasks.filter((st) => st.id !== subtaskId));
    logActivity('update', target.title, `removed subtask "${subtask.title}"`, target.id);
  }, [tasks, updateTaskSubtasks, logActivity]);

  const addSubtaskComment = useCallback((taskId, subtaskId, text, author = actorName, attachments = []) => {
    const trimmed = String(text || '').trim();
    const safeAttachments = Array.isArray(attachments) ? attachments : [];
    if (!trimmed && safeAttachments.length === 0) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    if (!target || !subtask) return;
    const newComment = {
      id: `subcomm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      author,
      text: trimmed,
      ...(safeAttachments.length > 0 ? { attachments: safeAttachments } : {}),
      createdAt: new Date().toISOString(),
    };
    updateTaskSubtasks(taskId, (subtasks) =>
      subtasks.map((st) =>
        st.id === subtaskId ? { ...st, comments: [...(st.comments || []), newComment] } : st
      )
    );
    logActivity('comment', target.title, `commented on subtask "${subtask.title}"`, target.id);
  }, [tasks, actorName, updateTaskSubtasks, logActivity]);

  const isCommentAuthor = (comment) =>
    Boolean(actorName) &&
    String(comment?.author || '').trim().toLowerCase() === String(actorName).trim().toLowerCase();

  const deleteSubtaskComment = useCallback((taskId, subtaskId, commentId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    const comment = subtask?.comments?.find((item) => item.id === commentId);
    if (!target || !subtask || !comment || !isCommentAuthor(comment)) return;

    updateTaskSubtasks(taskId, (subtasks) =>
      subtasks.map((st) =>
        st.id === subtaskId
          ? { ...st, comments: (st.comments || []).filter((c) => c.id !== commentId) }
          : st
      )
    );
    logActivity('comment', target.title, `deleted comment from subtask "${subtask.title}"`, target.id);
  }, [tasks, actorName, updateTaskSubtasks, logActivity]);

  const updateSubtaskComment = useCallback((taskId, subtaskId, commentId, text) => {
    if (!text || !text.trim()) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((item) => item.id === subtaskId);
    const comment = subtask?.comments?.find((item) => item.id === commentId);
    if (!target || !subtask || !comment || !isCommentAuthor(comment)) return;

    updateTaskSubtasks(taskId, (subtasks) =>
      subtasks.map((st) => {
        if (st.id !== subtaskId) return st;
        const updatedComments = (st.comments || []).map((comm) =>
          comm.id === commentId
            ? { ...comm, text: text.trim(), updatedAt: new Date().toISOString() }
            : comm
        );
        return { ...st, comments: updatedComments };
      })
    );
    logActivity('comment', target.title, `updated comment on subtask "${subtask.title}"`, target.id);
  }, [tasks, actorName, updateTaskSubtasks, logActivity]);

  // Helper for updating comments JSONB column cleanly
  const updateTaskComments = useCallback((taskId, transformComments) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    if (!target) return null;
    const nextComments = transformComments(target.comments || []);
    const updatedAt = new Date().toISOString();
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === taskId ? { ...task, comments: nextComments, updatedAt } : task
      )
    );
    persistTaskUpdate(taskId, { comments: nextComments, updatedAt }, 'Failed to Update Comments');
    return target;
  }, [tasks, persistTaskUpdate]);

  // Comments handlers
  const addComment = useCallback((taskId, text, author = actorName, attachments = []) => {
    const trimmed = String(text || '').trim();
    const safeAttachments = Array.isArray(attachments) ? attachments : [];
    if (!trimmed && safeAttachments.length === 0) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    if (!target) return;
    const newComment = {
      id: `comm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      author,
      text: trimmed,
      ...(safeAttachments.length > 0 ? { attachments: safeAttachments } : {}),
      createdAt: new Date().toISOString(),
    };
    updateTaskComments(taskId, (comments) => [newComment, ...comments]);
    logActivity('update', target.title, 'added a comment', target.id);
  }, [tasks, actorName, updateTaskComments, logActivity]);

  const deleteComment = useCallback((taskId, commentId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const comment = target?.comments?.find((item) => item.id === commentId);
    if (!target || !comment || !isCommentAuthor(comment)) return;
    updateTaskComments(taskId, (comments) => comments.filter((c) => c.id !== commentId));
    logActivity('update', target.title, 'deleted a comment', target.id);
  }, [tasks, actorName, updateTaskComments, logActivity]);

  const updateComment = useCallback((taskId, commentId, text) => {
    const updatedText = text.trim();
    if (!updatedText) return;
    const target = (tasks || []).find((task) => task.id === taskId);
    const comment = target?.comments?.find((item) => item.id === commentId);
    if (!target || !comment || !isCommentAuthor(comment) || comment.text === updatedText) return;

    updateTaskComments(taskId, (comments) =>
      comments.map((c) =>
        c.id === commentId
          ? { ...c, text: updatedText, updatedAt: new Date().toISOString() }
          : c
      )
    );
    logActivity('update', target.title, 'edited a comment', target.id);
  }, [tasks, actorName, updateTaskComments, logActivity]);

  const unassignTasksFromMember = useCallback((memberName, projectId = null, reassignToMemberName = null) => {
    const targetName = String(memberName || '').trim().toLowerCase();
    if (!targetName) return 0;

    const targetReassign = String(reassignToMemberName || '').trim();
    const matchesMember = (name) => String(name || '').trim().toLowerCase() === targetName;

    const replaceInList = (list) => {
      const filtered = list.filter((item) => !matchesMember(item));
      if (targetReassign && !filtered.some((item) => String(item || '').trim().toLowerCase() === targetReassign.toLowerCase())) {
        return [...filtered, targetReassign];
      }
      return filtered;
    };

    const getTaskUpdates = (task) => {
      if (task.status === 'done') return null;
      const taskProjectId = task.project_id ?? task.projectId ?? null;
      if (projectId && taskProjectId !== projectId) return null;
      const currentAssignees = Array.isArray(task.assignees) ? task.assignees : [];
      const hasTaskAssignee = currentAssignees.some(matchesMember);
      const nextAssignees = hasTaskAssignee
        ? replaceInList(currentAssignees)
        : currentAssignees;

      let hasSubtaskChange = false;
      const nextSubtasks = Array.isArray(task.subtasks)
        ? task.subtasks.map((st) => {
            const stAssignees = Array.isArray(st.assignees) ? st.assignees : null;
            const stHasArrayMatch = stAssignees ? stAssignees.some(matchesMember) : false;
            const stHasSingleMatch = st.assignee ? matchesMember(st.assignee) : false;
            if (!stHasArrayMatch && !stHasSingleMatch) return st;
            hasSubtaskChange = true;
            return {
              ...st,
              ...(stAssignees
                ? { assignees: replaceInList(stAssignees) }
                : {}),
              ...(stHasSingleMatch ? { assignee: targetReassign } : {}),
            };
          })
        : task.subtasks;

      if (!hasTaskAssignee && !hasSubtaskChange) return null;
      return {
        ...(hasTaskAssignee ? { assignees: nextAssignees } : {}),
        ...(hasSubtaskChange ? { subtasks: nextSubtasks } : {}),
      };
    };

    const affectedUpdates = (tasks || [])
      .map((task) => {
        const updates = getTaskUpdates(task);
        return updates ? { taskId: task.id, updates } : null;
      })
      .filter(Boolean);

    if (!affectedUpdates.length) return 0;

    const updatedAt = new Date().toISOString();
    const updatesById = new Map(affectedUpdates.map((item) => [item.taskId, item.updates]));

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) => {
        const updates = updatesById.get(task.id);
        return updates ? { ...task, ...updates, updatedAt } : task;
      })
    );

    affectedUpdates.forEach(({ taskId, updates }) => {
      persistTaskUpdate(taskId, { ...updates, updatedAt });
      const taskTitle = (tasks || []).find((t) => t.id === taskId)?.title || 'Task';
      if (targetReassign) {
        onNotifyMember?.(
          targetReassign,
          'info',
          'Task Assigned',
          `${actorName} handed over "${taskTitle}" to you.`
        );
      } else {
        onNotifyMember?.(
          memberName,
          'info',
          'Task Unassigned',
          `${actorName} unassigned you from "${taskTitle}".`
        );
      }
    });

    logActivity(
      'assign',
      memberName,
      targetReassign
        ? `handed over ${affectedUpdates.length} task${affectedUpdates.length === 1 ? '' : 's'} to ${targetReassign}`
        : `unassigned from ${affectedUpdates.length} task${affectedUpdates.length === 1 ? '' : 's'}`
    );
    return affectedUpdates.length;
  }, [tasks, actorName, persistTaskUpdate, logActivity, onNotifyMember]);

  // Log work hours on a task (adds to completed_hours; remaining auto-calculates)
  const logTaskHours = useCallback((taskId, hoursToAdd) => {
    const target = (tasks || []).find((task) => task.id === taskId || String(task.id) === String(taskId));
    if (!target) return false;
    const delta = Number(hoursToAdd);
    if (!Number.isFinite(delta) || delta <= 0) {
      onNotify?.('error', 'Invalid Hours', 'Please enter hours greater than 0.');
      return false;
    }

    const oldCompleted = Number(target.completed_hours) || 0;
    const estimated = Number(target.estimated_hours) || 0;
    const nextCompleted = Math.round((oldCompleted + delta) * 100) / 100;
    const remaining = Math.max(0, Math.round((estimated - nextCompleted) * 100) / 100);
    const updatedAt = new Date().toISOString();

    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === target.id ? { ...task, completed_hours: nextCompleted, updatedAt } : task
      )
    );

    persistTaskUpdate(
      target.id,
      { completed_hours: nextCompleted, updatedAt },
      'Failed to Log Hours'
    );

    const summary =
      estimated > 0
        ? `logged ${delta}h (Completed: ${nextCompleted}h / ${estimated}h, Remaining: ${remaining}h)`
        : `logged ${delta}h (Total Completed: ${nextCompleted}h)`;
    logActivity('update', target.title, summary, target.id);
    notifyAssignees(
      target.assignees,
      'info',
      'Task Updated',
      `${actorName} logged ${delta}h on "${target.title}".`
    );
    onNotify?.('success', 'Hours Logged', `Added ${delta}h to "${target.title}".`);
    return true;
  }, [tasks, persistTaskUpdate, onNotify, logActivity]);

  // Task & Subtask Attachments handlers
  const addTaskAttachment = useCallback((taskId, attachment) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    if (!target || !attachment) return;
    const nextAttachments = [attachment, ...(target.attachments || [])];
    const updatedAt = new Date().toISOString();
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === taskId ? { ...task, attachments: nextAttachments, updatedAt } : task
      )
    );
    persistTaskUpdate(taskId, { attachments: nextAttachments, updatedAt }, 'Failed to Save Attachment');
    logActivity('update', target.title, `attached "${attachment.name}"`, target.id);
  }, [tasks, persistTaskUpdate, logActivity]);

  const deleteTaskAttachmentItem = useCallback((taskId, attachmentId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const removed = target?.attachments?.find((a) => a.id === attachmentId);
    if (!target || !removed) return;
    const nextAttachments = (target.attachments || []).filter((a) => a.id !== attachmentId);
    const updatedAt = new Date().toISOString();
    setTasks((prevTasks) =>
      (prevTasks || []).map((task) =>
        task.id === taskId ? { ...task, attachments: nextAttachments, updatedAt } : task
      )
    );
    persistTaskUpdate(taskId, { attachments: nextAttachments, updatedAt }, 'Failed to Remove Attachment');
    logActivity('update', target.title, `removed attachment "${removed.name}"`, target.id);
  }, [tasks, persistTaskUpdate, logActivity]);

  const addSubtaskAttachment = useCallback((taskId, subtaskId, attachment) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((st) => st.id === subtaskId);
    if (!target || !subtask || !attachment) return;

    updateTaskSubtasks(taskId, (subtasks) =>
      subtasks.map((st) =>
        st.id === subtaskId
          ? { ...st, attachments: [attachment, ...(st.attachments || [])] }
          : st
      )
    );
    logActivity('update', target.title, `attached "${attachment.name}" to subtask "${subtask.title}"`, target.id);
  }, [tasks, updateTaskSubtasks, logActivity]);

  const deleteSubtaskAttachmentItem = useCallback((taskId, subtaskId, attachmentId) => {
    const target = (tasks || []).find((task) => task.id === taskId);
    const subtask = target?.subtasks?.find((st) => st.id === subtaskId);
    const removed = subtask?.attachments?.find((a) => a.id === attachmentId);
    if (!target || !subtask || !removed) return;

    updateTaskSubtasks(taskId, (subtasks) =>
      subtasks.map((st) =>
        st.id === subtaskId
          ? { ...st, attachments: (st.attachments || []).filter((a) => a.id !== attachmentId) }
          : st
      )
    );
    logActivity('update', target.title, `removed attachment "${removed.name}" from subtask "${subtask.title}"`, target.id);
  }, [tasks, updateTaskSubtasks, logActivity]);

  return {
    tasks,
    deletedTasks,
    isLoading,
    activityLogs,
    addTask,
    updateTask,
    logTaskHours,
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
    addTaskAttachment,
    deleteTaskAttachmentItem,
    addSubtaskAttachment,
    deleteSubtaskAttachmentItem,
    unassignTasksFromMember,
    recordActivity: logActivity,
  };
}

export default useTasks;
