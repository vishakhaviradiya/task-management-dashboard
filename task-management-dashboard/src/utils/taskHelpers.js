/**
 * Utility functions and initial seed data for the Task Management Dashboard.
 * Demonstrates clean separation of concerns and reusable helper logic.
 */

export const TASK_STATUSES = [
  { id: 'todo', label: 'To - Do', color: 'bg-stone-200/70 text-stone-700 dark:bg-stone-800 dark:text-stone-300 border-stone-300/80 dark:border-stone-700' },
  { id: 'in_progress', label: 'In Progress', color: 'bg-amber-100/80 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200/80 dark:border-amber-800' },
  { id: 'done', label: 'Done', color: 'bg-emerald-100/75 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800' },
];

export const TASK_PRIORITIES = [
  { id: 'low', label: 'Low', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800' },
  { id: 'medium', label: 'Medium', badgeClass: 'bg-amber-100/70 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
  { id: 'high', label: 'High', badgeClass: 'bg-orange-100/80 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800' },
];

export const TASK_CATEGORIES = [
  { id: 'design', label: 'Design', dotColor: 'bg-amber-500' },
  { id: 'development', label: 'Development', dotColor: 'bg-indigo-500' },
  { id: 'marketing', label: 'Marketing', dotColor: 'bg-cyan-500' },
  { id: 'modeling', label: '3D Modeling', dotColor: 'bg-pink-500' },
  { id: 'research', label: 'Research', dotColor: 'bg-emerald-500' },
];

export const TEAM_ROLES = ['Admin', 'Developer', 'Designer', 'Tester'];
export const CURRENT_USER_NAME = 'Vishakha Viradiya';

export const getAssigneeLabel = (name) =>
  name === 'You' ? `You (${CURRENT_USER_NAME})` : name;

export const INITIAL_TASKS = [
  {
    id: 'task-1',
    title: 'Design Dashboard UI Mockup',
    description: 'Create wireframes and high-fidelity mockups for the main dashboard. Include all components like sidebar, navbar, kanban board and table view.',
    category: 'design',
    priority: 'high',
    status: 'todo',
    dueDate: '2026-11-24',
    createdAt: '2026-11-19',
    tags: ['UI', 'Figma'],
    subtasks: [
      { id: 'sub-1', title: 'Design component library in Figma', completed: true },
      { id: 'sub-2', title: 'Create light and dark theme palette', completed: true },
      { id: 'sub-3', title: 'Export design tokens and mockups', completed: false },
    ],
    comments: [
      {
        id: 'comm-1',
        author: 'Vishakha',
        text: 'Initial wireframes are ready. Reviewing dark mode contrast.',
        createdAt: '2026-11-19T10:15:00.000Z',
      },
    ],
  },
  {
    id: 'task-2',
    title: 'Build Login & Auth System',
    description: 'Implement user authentication with login, signup and protected routes. Add form validation and error handling.',
    category: 'development',
    priority: 'high',
    status: 'in_progress',
    dueDate: '2026-11-19',
    createdAt: '2026-11-17',
    tags: ['React', 'Auth'],
    assignees: ['You', 'priya'],
    subtasks: [
      { id: 'sub-4', title: 'Design login form UI', completed: true, assignee: 'You' },
      { id: 'sub-5', title: 'Add form validation logic', completed: false, assignee: 'priya' },
    ],
    comments: [],
  },
  {
    id: 'task-3',
    title: 'Create Social Media Campaign',
    description: 'Plan and execute a social media campaign for the product launch. Create content for Instagram, Twitter and LinkedIn.',
    category: 'marketing',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-11-26',
    assignees: ['You'],
    createdAt: '2026-11-19',
    tags: ['Marketing', 'Social'],
  },
  {
    id: 'task-4',
    title: 'Research Competitor Apps',
    description: 'Analyze top 5 competitor task management apps. Document their features, pricing, strengths and weaknesses.',
    category: 'research',
    priority: 'low',
    status: 'done',
    dueDate: '2026-11-10',
    assignees: ['You'],
    createdAt: '2026-11-05',
    tags: ['Research', 'Analysis'],
  },
  {
    id: 'task-5',
    title: '3D Product Model — Chair',
    description: 'Create a detailed 3D model of the ergonomic office chair. Include textures, materials and render final output.',
    category: 'modeling',
    priority: 'medium',
    status: 'in_progress',
    dueDate: '2026-11-22',
    assignees: ['You'],
    createdAt: '2026-11-18',
    tags: ['3D', 'Blender'],
  },
];

/**
 * Format raw task id (e.g. 'task-1' or '1') into clean display format 'Task-1'
 */
export const formatTaskId = (id) => {
  if (!id) return '';
  const match = String(id).match(/(\d+)/);
  return match ? match[1] : String(id);
};
export const formatDate = (dateString) => {
  if (!dateString) return 'No due date';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateString;
  }
};

/**
 * Validate task input fields
 */
export const validateTask = (task) => {
  const errors = {};
  if (!task.title || !task.title.trim()) {
    errors.title = 'Task title is required.';
  } else if (task.title.trim().length < 3) {
    errors.title = 'Title must be at least 3 characters long.';
  }

  if (!task.category) {
    errors.category = 'Please select a category.';
  }

  if (!task.priority) {
    errors.priority = 'Please choose a priority level.';
  }

  if (!task.status) {
    errors.status = 'Please select a status.';
  }

  if (!task.dueDate) {
    errors.dueDate = 'Due date is required.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

/**
 * Calculates due date urgency status and returns badge styling + smart label
 */
export const getDueDateStatus = (dueDateString, taskStatus) => {
  if (!dueDateString) {
    return { type: 'none', label: 'No due date', badgeClass: 'text-slate-400' };
  }

  // 1. Agar task pehle se 'done' hai toh alert mat dikhao
  if (taskStatus === 'done') {
    return {
      type: 'completed',
      label: `${formatDate(dueDateString)} ✓`,  // Date ke aage checkmark ✓
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800',
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0); // Midnight par set karein accurate comparison ke liye

  const dueDate = new Date(dueDateString);
  dueDate.setHours(0, 0, 0, 0);

  const diffTime = dueDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  // Case 1: Overdue (Deadline chhoot gayi)
  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays);
    return {
      type: 'overdue',
      label: daysAgo === 1 ? 'Overdue by 1 day' : `Overdue by ${daysAgo} days`,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-900 animate-pulse',
      isUrgent: true,
    };
  }

  // Case 2: Due Today (Aaj hi deadline hai)
  if (diffDays === 0) {
    return {
      type: 'today',
      label: 'Due Today!',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900',
      isUrgent: true,
    };
  }

  // Case 3: Due Tomorrow
  if (diffDays === 1) {
    return {
      type: 'tomorrow',
      label: 'Due Tomorrow',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-900',
    };
  }

  // Case 4: Normal Future Date
  return {
    type: 'normal',
    label: formatDate(dueDateString),
    badgeClass: 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800/50 dark:text-slate-400 dark:border-slate-700',
  };
};

/**
 * Find a task by full id ('task-1') or short index ('1').
 */
export const findTaskById = (tasks, id) => {
  if (!Array.isArray(tasks) || !id) return undefined;
  const queryId = String(id).toLowerCase();
  return tasks.find((t) => {
    if (!t?.id) return false;
    const currentId = String(t.id).toLowerCase();
    return (
      currentId === queryId ||
      currentId === `task-${queryId}` ||
      (queryId.startsWith('task-') && currentId === queryId.replace('task-', ''))
    );
  });
};
