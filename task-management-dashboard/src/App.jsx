import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import TaskForm from './components/TaskForm';
import ConfirmModal from './components/ConfirmModal';
import Toast from './components/Toast';
import Dashboard from './pages/Dashboard';
import NotFound from './pages/NotFound';
import Home from './pages/Home';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import Projects from './pages/Projects';
import useTasks from './hooks/useTasks';
import useProjects from './hooks/useProjects';
import useNotifications from './hooks/useNotifications';
import { getCurrentSession, subscribeToAuthChanges, signIn, signOut, updateUserPreference } from './utils/auth';
import { CURRENT_USER_NAME } from './utils/taskHelpers';

const TaskDetails = lazy(() => import('./pages/TaskDetails'));
const SubtaskDetails = lazy(() => import('./pages/SubtaskDetails'));
const AddSubtask = lazy(() => import('./pages/AddSubtask'));
const CalendarView = lazy(() => import('./pages/CalendarView'));
const Analytics = lazy(() => import('./pages/Analytics'));
const RecycleBin = lazy(() => import('./pages/RecycleBin'));
const ProjectMembers = lazy(() => import('./pages/ProjectMembers'));

const getTaskReminder = (dueDate) => {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
  const [year, month, day] = dueDate.split('-').map(Number);
  const due = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysUntilDue = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (daysUntilDue < 0) return { key: 'overdue', title: 'Task overdue', message: 'is overdue and still needs attention.' };
  if (daysUntilDue === 0) return { key: 'today', title: 'Task due today', message: 'is due today.' };
  if (daysUntilDue === 1) return { key: 'tomorrow', title: 'Task due tomorrow', message: 'is due tomorrow.' };
  return null;
};

/**
 * Main App Component.
 * Orchestrates global state, theme management, routes, notifications, and modal overlays.
 * 
 * Demonstrates:
 * - Lifting State Up: Sharing tasks, search, theme, and notifications across pages.
 * - useEffect: Synchronizing dark mode class to document root.
 * - Custom hooks: useTasks and useLocalStorage.
 * - React Router integration.
 */
export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [authSession, setAuthSession] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(
    () => window.location.pathname === '/reset-password' || window.location.hash.includes('type=recovery')
  );

  useEffect(() => {
    let isMounted = true;
    try {
      window.localStorage.removeItem('organix_auth_session');
    } catch {
      // ignore storage cleanup errors
    }

    getCurrentSession()
      .then((session) => {
        if (isMounted) setAuthSession(session);
      })
      .finally(() => {
        if (isMounted) setIsAuthLoading(false);
      });

    const unsubscribe = subscribeToAuthChanges((session, event) => {
      if (isMounted) {
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        } else if (event === 'SIGNED_OUT') {
          setIsPasswordRecovery(false);
        }
        setAuthSession(session);
        setIsAuthLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const activeUserName = authSession?.user?.name || CURRENT_USER_NAME;

  // Dark/Light Theme & Dashboard View Mode synced with Supabase public.profiles
  const [theme, setTheme] = useState('light');
  const [viewMode, setViewMode] = useState('board');
  const isDarkMode = theme === 'dark';

  useEffect(() => {
    try {
      window.localStorage.removeItem('mini_trello_theme');
      window.localStorage.removeItem('dashboard_view_mode');
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  useEffect(() => {
    if (authSession?.user) {
      setTheme(authSession.user.theme === 'dark' ? 'dark' : 'light');
      setViewMode(authSession.user.viewMode === 'list' ? 'list' : 'board');
    } else {
      setTheme('light');
      setViewMode('board');
    }
  }, [authSession?.user?.id, authSession?.user?.theme, authSession?.user?.viewMode, authSession]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleTheme = useCallback(() => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (authSession?.user?.id) {
      setAuthSession((prev) =>
        prev?.user ? { ...prev, user: { ...prev.user, theme: nextTheme } } : prev
      );
      updateUserPreference(authSession.user.id, { theme: nextTheme });
    }
  }, [theme, authSession?.user?.id]);

  const handleViewModeChange = useCallback((nextMode) => {
    const normalizedMode = nextMode === 'list' ? 'list' : 'board';
    setViewMode(normalizedMode);
    if (authSession?.user?.id) {
      setAuthSession((prev) =>
        prev?.user ? { ...prev, user: { ...prev.user, viewMode: normalizedMode } } : prev
      );
      updateUserPreference(authSession.user.id, { view_mode: normalizedMode });
    }
  }, [authSession?.user?.id]);

  // Notifications & Floating Toast (synced with Supabase public.notifications)
  const {
    notifications,
    isLoaded: areNotificationsLoaded,
    toast,
    dismissToast,
    showNotification,
    sendNotificationToUser,
    clearNotifications: handleClearNotifications,
    markAllRead: handleMarkAllRead,
    removeNotification: handleRemoveNotification,
    removeNotificationsByIds,
  } = useNotifications(authSession?.user?.id);

  const registeredUsersRef = useRef([]);

  const notifyUserByName = useCallback(
    (targetName, type, title, message) => {
      const cleanName = String(targetName || '').trim().toLowerCase();
      if (!cleanName) return;
      const matchedUser = (registeredUsersRef.current || []).find(
        (u) => String(u?.name || '').trim().toLowerCase() === cleanName
      );
      if (matchedUser?.id && matchedUser.id !== authSession?.user?.id) {
        sendNotificationToUser(matchedUser.id, type, title, message);
      }
    },
    [authSession?.user?.id, sendNotificationToUser]
  );

  // Tasks Management custom hook (synced with Supabase public.tasks)
  const {
    tasks,
    deletedTasks,
    isLoading: isTasksLoading,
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
    recordActivity,
  } = useTasks(showNotification, activeUserName, authSession?.user?.id, notifyUserByName);

  useEffect(() => {
    if (!authSession?.user?.id || isTasksLoading || !areNotificationsLoaded) return;

    const validReminderIds = new Set();
    tasks.forEach((task) => {
      if (task.status === 'done') return;
      const reminder = getTaskReminder(task.dueDate);
      if (!reminder) return;

      const reminderId = `reminder-${authSession.user.id}-${task.id}-${task.dueDate}-${reminder.key}`;
      validReminderIds.add(reminderId);
      showNotification(
        reminder.key === 'overdue' ? 'error' : 'info',
        reminder.title,
        `“${task.title}” ${reminder.message}`,
        reminderId
      );
    });

    const staleReminderIds = (notifications || [])
      .filter((n) => String(n.id || '').startsWith('reminder-') && !validReminderIds.has(n.id))
      .map((n) => n.id);
    if (staleReminderIds.length > 0) {
      removeNotificationsByIds(staleReminderIds);
    }
  }, [
    authSession?.user?.id,
    tasks,
    notifications,
    isTasksLoading,
    areNotificationsLoaded,
    showNotification,
    removeNotificationsByIds,
  ]);

  const {
    projects,
    projectMembers,
    registeredUsers,
    isProjectsLoading,
    addProject,
    deleteProject,
    addMemberToProject,
    removeMemberFromProject,
    updateRegisteredUserAvatar,
    refreshRegisteredUsers,
  } = useProjects({
    userId: authSession?.user?.id,
    onNotify: showNotification,
    recordActivity,
  });

  useEffect(() => {
    registeredUsersRef.current = registeredUsers || [];
  }, [registeredUsers]);

  const handleUpdateProfileAvatar = useCallback(async (avatarUrl) => {
    const targetUserId = authSession?.user?.id;
    if (!targetUserId) return { ok: false };

    const previousAvatar = authSession?.user?.avatarUrl || null;
    setAuthSession((prev) =>
      prev?.user ? { ...prev, user: { ...prev.user, avatarUrl: avatarUrl || null } } : prev
    );

    const result = await updateUserPreference(targetUserId, { avatar_url: avatarUrl || null });
    if (result?.error) {
      setAuthSession((prev) =>
        prev?.user ? { ...prev, user: { ...prev.user, avatarUrl: previousAvatar } } : prev
      );
      showNotification(
        'error',
        'Profile Photo Error',
        result.error.message || 'Could not save profile photo to Supabase.'
      );
      return { ok: false, error: result.error.message };
    }

    updateRegisteredUserAvatar(targetUserId, avatarUrl || null);
    showNotification(
      'success',
      avatarUrl ? 'Profile Photo Updated' : 'Profile Photo Removed',
      avatarUrl ? 'Your profile picture has been saved.' : 'Your profile picture has been removed.'
    );
    return { ok: true };
  }, [authSession?.user?.id, authSession?.user?.avatarUrl, showNotification, updateRegisteredUserAvatar]);

  const isAdmin = String(authSession?.user?.role || '').toLowerCase() === 'admin';
  const currentUserId = authSession?.user?.id || null;
  const accessibleProjects = isAdmin
    ? projects
    : projects.filter((p) =>
        projectMembers.some(
          (pm) => pm.projectId === p.id && pm.userId === currentUserId
        )
      );

  const activeProjectMatch = location.pathname.match(/^\/project\/([^/]+)/);
  const activeProjectId = activeProjectMatch ? decodeURIComponent(activeProjectMatch[1]) : null;
  const activeProject = activeProjectId
    ? accessibleProjects.find((p) => p.id === activeProjectId) || null
    : null;
  const canAccessActiveProject = !activeProjectId || isAdmin || Boolean(activeProject);
  const visibleTasks = activeProjectId
    ? tasks.filter((t) => t.project_id === activeProjectId)
    : tasks;
  const visibleDeletedTasks = activeProjectId
    ? deletedTasks.filter((t) => t.project_id === activeProjectId)
    : deletedTasks;
  const activeProjectMemberUserIds = activeProjectId
    ? projectMembers
        .filter((pm) => pm.projectId === activeProjectId)
        .map((pm) => pm.userId)
    : [];
  const activeProjectTeamMembers = activeProjectId
    ? registeredUsers.filter((u) => activeProjectMemberUserIds.includes(u.id))
    : registeredUsers;

  const routeTaskMatch = location.pathname.match(/^\/task\/([^/]+)/);
  const routeTaskId = routeTaskMatch ? decodeURIComponent(routeTaskMatch[1]) : null;
  const routeTask = routeTaskId
    ? tasks.find(
        (t) =>
          String(t.id).toLowerCase() === routeTaskId.toLowerCase() ||
          String(t.id).toLowerCase() === `task-${routeTaskId.toLowerCase()}`
      ) || null
    : null;
  const routeTaskProjectId = routeTask?.project_id || null;
  const canAccessRouteTask =
    !routeTask ||
    isAdmin ||
    !routeTaskProjectId ||
    accessibleProjects.some((p) => p.id === routeTaskProjectId);
  const sidebarProjectId = activeProjectId || (canAccessRouteTask ? routeTaskProjectId : null);
  const sidebarProject = sidebarProjectId
    ? accessibleProjects.find((p) => p.id === sidebarProjectId) || null
    : null;
  const sidebarDeletedTasks = sidebarProjectId
    ? deletedTasks.filter((t) => t.project_id === sidebarProjectId)
    : deletedTasks;
  const sidebarMemberCount = sidebarProjectId
    ? projectMembers.filter((pm) => pm.projectId === sidebarProjectId).length
    : registeredUsers.length;
  const routeTaskTeamMembers = routeTaskProjectId
    ? registeredUsers.filter((u) =>
        projectMembers.some(
          (pm) => pm.projectId === routeTaskProjectId && pm.userId === u.id
        )
      )
    : registeredUsers;

  const handleAddProjectMember = useCallback(
    async ({ projectId, user }) => {
      const ok = await addMemberToProject({
        projectId,
        user,
        assignedBy: activeUserName,
      });
      if (ok && user?.id && user.id !== authSession?.user?.id) {
        const projectName = projects.find((p) => p.id === projectId)?.name || 'project';
        sendNotificationToUser(
          user.id,
          'info',
          'Added to Project',
          `${activeUserName} added you to ${projectName}.`
        );
      }
      return ok;
    },
    [addMemberToProject, activeUserName, authSession?.user?.id, projects, sendNotificationToUser]
  );

  const handleRemoveProjectMember = useCallback(
    async ({ projectId, memberUserId, memberName, reassignToName = '' }) => {
      const removed = await removeMemberFromProject({
        projectId,
        memberUserId,
        memberName,
      });
      if (removed) {
        if (memberName) {
          unassignTasksFromMember(memberName, projectId, reassignToName || null);
        }
        if (memberUserId && memberUserId !== authSession?.user?.id) {
          const projectName = projects.find((p) => p.id === projectId)?.name || 'project';
          sendNotificationToUser(
            memberUserId,
            'info',
            'Removed from Project',
            `${activeUserName} removed you from ${projectName}.`
          );
        }
      }
      return removed;
    },
    [
      removeMemberFromProject,
      unassignTasksFromMember,
      authSession?.user?.id,
      projects,
      activeUserName,
      sendNotificationToUser,
    ]
  );

  // Global search & category filter lifted up to App/Navbar
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');    
const [priorityFilter, setPriorityFilter] = useState('all');

  // Mobile sidebar toggle state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Modal dialog states
  const [createModal, setCreateModal] = useState({
    isOpen: false,
    defaultStatus: 'todo',
    defaultDueDate: '',
  });
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  // Handler to open create task modal
  const handleOpenCreateModal = useCallback((status = 'todo', dueDate = '') => {
    setCreateModal({ isOpen: true, defaultStatus: status, defaultDueDate: dueDate });
  }, []);

  // Handler to submit new task
  const handleCreateTaskSubmit = useCallback(
    (newTaskData) => {
      addTask({
        ...newTaskData,
        status: newTaskData.status || createModal.defaultStatus,
        project_id: newTaskData.project_id || activeProjectId || null,
      });
    },
    [addTask, createModal.defaultStatus, activeProjectId]
  );

  // Handler to open edit task modal
  const handleOpenEditModal = useCallback((task) => {
    setEditingTask(task);
  }, []);

  // Handler to submit edited task
  const handleEditTaskSubmit = useCallback(
    (updatedData) => {
      if (editingTask) {
        updateTask(editingTask.id, updatedData);
        setEditingTask(null);
      }
    },
    [editingTask, updateTask]
  );

  // Handler to request task deletion
  const handleDeleteRequest = useCallback((task) => {
    setDeletingTask(task);
  }, []);

  // Confirm deletion
  const handleConfirmDelete = useCallback(() => {
    if (deletingTask) {
      deleteTask(deletingTask.id);
      setDeletingTask(null);
    }
  }, [deletingTask, deleteTask]);

  const handleNotificationClick = useCallback(
    (item) => {
      if (!item) return;

      const titleLower = String(item.title || '').toLowerCase();
      const msgStr = String(item.message || '');
      const msgLower = msgStr.toLowerCase();

      const highlightSection = titleLower.includes('mention')
        ? 'comments'
        : msgLower.includes('title') || titleLower.includes('title')
          ? 'title'
          : msgLower.includes('description')
            ? 'description'
            : msgLower.includes('tags')
              ? 'tags'
              : titleLower.includes('overdue') || titleLower.includes('due') || msgLower.includes('due date')
                ? 'duedate'
                : titleLower.includes('hours') || msgLower.includes('estimated hours')
                  ? 'hours'
                  : 'status';

      const navState = {
        state: {
          highlightSection,
          highlightNotice: item.title ? `${item.title}: ${msgStr}` : msgStr,
          highlightAt: Date.now(),
        },
      };

      if (item.link) {
        navigate(item.link, navState);
        return;
      }

      const idStr = String(item.id || '');
      const reminderMatch = idStr.match(/(task-[a-zA-Z0-9-]+)/);
      if (reminderMatch) {
        const matchedTask = tasks.find((t) => t.id === reminderMatch[1]);
        if (matchedTask) {
          navigate(`/task/${matchedTask.id}`, navState);
          return;
        }
      }

      if (msgLower.includes('recycle bin') && !titleLower.includes('restored')) {
        navigate(activeProjectId ? `/project/${activeProjectId}/recycle-bin` : '/recycle-bin');
        return;
      }

      const quotedMatch = msgStr.match(/[“"]([^”"]+)[”"]/);
      if (quotedMatch) {
        const quoted = quotedMatch[1].trim();
        if (quoted.includes(' / ')) {
          const [tTitle, sTitle] = quoted.split(' / ').map((s) => s.trim().toLowerCase());
          const matchedTask = tasks.find(
            (t) => String(t.title || '').trim().toLowerCase() === tTitle
          );
          const matchedSub = matchedTask?.subtasks?.find(
            (st) => String(st.title || '').trim().toLowerCase() === sTitle
          );
          if (matchedTask && matchedSub) {
            navigate(`/task/${matchedTask.id}/subtask/${matchedSub.id}`, navState);
            return;
          }
          if (matchedTask) {
            navigate(`/task/${matchedTask.id}`, navState);
            return;
          }
        }

        const matchedTask = tasks.find(
          (t) => String(t.title || '').trim().toLowerCase() === quoted.toLowerCase()
        );
        if (matchedTask) {
          navigate(`/task/${matchedTask.id}`, navState);
          return;
        }

        const matchedProject = accessibleProjects.find(
          (p) => String(p.name || '').trim().toLowerCase() === quoted.toLowerCase()
        );
        if (matchedProject) {
          navigate(`/project/${matchedProject.id}`);
          return;
        }
      }

      if (titleLower.includes('member') && activeProjectId) {
        navigate(`/project/${activeProjectId}/members`);
        return;
      }

      navigate(activeProjectId ? `/project/${activeProjectId}` : '/projects');
    },
    [navigate, tasks, accessibleProjects, activeProjectId]
  );

  // Keyboard Shortcuts — Escape (close modals) & N (new task)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!authSession) return;

      // Escape → Koi bhi khula modal band karo
      if (e.key === 'Escape') {
        setCreateModal({ isOpen: false, defaultStatus: 'todo' });
        setEditingTask(null);
        setDeletingTask(null);
      }

      // N → New Task modal kholo (sirf tab jab input me focus na ho)
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        handleOpenCreateModal('todo');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authSession, handleOpenCreateModal]);

  const handleLogin = useCallback(async (credentials) => {
    const session = await signIn(credentials);
    setAuthSession(session);
    navigate('/dashboard', { replace: true });
  }, [navigate]);

  const handleSignUpSuccess = useCallback((session) => {
    setAuthSession(session);
    navigate('/dashboard', { replace: true });
  }, [navigate]);

  const handleLogout = useCallback(async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Supabase signOut error:', error);
    } finally {
      setAuthSession(null);
      navigate('/', { replace: true });
    }
  }, [navigate]);

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] text-sm font-semibold text-stone-600 dark:bg-stone-950 dark:text-stone-300">
        Loading your workspace…
      </div>
    );
  }

  if (isPasswordRecovery || location.pathname === '/reset-password') {
    return (
      <ResetPassword
        hasSession={Boolean(authSession)}
        onComplete={() => {
          setIsPasswordRecovery(false);
          navigate(authSession ? '/dashboard' : '/login', { replace: true });
        }}
      />
    );
  }

  if (!authSession) {
    return (
      <Routes>
        <Route path="/" element={<Home tasks={tasks} />} />
        <Route path="/login" element={<Login onLogin={handleLogin} onSignUpSuccess={handleSignUpSuccess} />} />
        <Route path="/reset-password" element={<ResetPassword hasSession={false} onComplete={() => setIsPasswordRecovery(false)} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <div className="flex h-screen bg-[#F6F5F1] dark:bg-stone-950 overflow-hidden font-sans">
      {/* Sidebar Navigation */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        selectedCategory={selectedCategory}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          navigate(sidebarProjectId ? `/project/${sidebarProjectId}` : '/projects');
        }}
        statusFilter={statusFilter}      
        onStatusChange={setStatusFilter}
        priorityFilter={priorityFilter}       
        onPriorityChange={setPriorityFilter}
        deletedTaskCount={sidebarDeletedTasks.length}
        teamMemberCount={sidebarMemberCount}
        activeProject={sidebarProject}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Navbar with full notification system */}
        <Navbar
          showSearch={location.pathname === '/dashboard' || Boolean(activeProjectId)}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          isDarkMode={isDarkMode}
          onToggleTheme={toggleTheme}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          notifications={notifications || []}
          onClearNotifications={handleClearNotifications}
          onMarkAllNotificationsRead={handleMarkAllRead}
          onRemoveNotification={handleRemoveNotification}
          onNotificationClick={handleNotificationClick}
          user={authSession.user}
          onUpdateAvatar={handleUpdateProfileAvatar}
          onLogout={handleLogout}
        />

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-4">
          {isTasksLoading || isProjectsLoading ? (
            <div className="flex min-h-[50vh] items-center justify-center text-sm font-semibold text-stone-500 dark:text-stone-400">
              Loading workspace from Supabase…
            </div>
          ) : (
          <Suspense
            fallback={
              <div className="flex min-h-[40vh] items-center justify-center text-sm font-semibold text-stone-500 dark:text-stone-400">
                Loading page…
              </div>
            }
          >
          <Routes>
                <Route path="/" element={<Navigate to="/projects" replace />} />
                <Route path="/login" element={<Navigate to="/projects" replace />} />
                <Route
                  path="/projects"
                  element={
                    <Projects
                      projects={accessibleProjects}
                      projectMembers={projectMembers}
                      tasks={tasks}
                      isAdmin={isAdmin}
                      onAddProject={addProject}
                      onDeleteProject={deleteProject}
                      currentUserName={activeUserName}
                    />
                  }
                />
                <Route
                  path="/project/:projectId"
                  element={
                    canAccessActiveProject ? (
                      <Dashboard
                        tasks={visibleTasks}
                        onUpdateTask={updateTask}
                        teamMembers={activeProjectTeamMembers}
                        onEditTask={handleOpenEditModal}
                        onDeleteRequest={handleDeleteRequest}
                        onDeleteMultipleTasks={deleteMultipleTasks}
                        onMoveMultipleTasksStatus={moveMultipleTasksStatus}
                        onMoveStatus={moveTaskStatus}
                        searchTerm={searchTerm}
                        onSearchChange={setSearchTerm}
                        selectedCategory={selectedCategory}
                        onSelectCategory={setSelectedCategory}
                        statusFilter={statusFilter}
                        onStatusChange={setStatusFilter}
                        priorityFilter={priorityFilter}
                        onPriorityChange={setPriorityFilter}
                        viewMode={viewMode}
                        onViewModeChange={handleViewModeChange}
                        onOpenCreateModal={handleOpenCreateModal}
                        currentUserName={activeUserName}
                      />
                    ) : (
                      <Navigate to="/projects" replace />
                    )
                  }
                />
                <Route
                  path="/project/:projectId/calendar"
                  element={
                    canAccessActiveProject ? (
                      <CalendarView
                        tasks={visibleTasks}
                        activityLogs={activityLogs}
                        onUpdateTask={updateTask}
                        members={activeProjectTeamMembers}
                        currentUserName={activeUserName}
                        onOpenCreateTask={(dateKey) => handleOpenCreateModal('todo', dateKey)}
                      />
                    ) : (
                      <Navigate to="/projects" replace />
                    )
                  }
                />
                <Route
                  path="/project/:projectId/analytics"
                  element={
                    canAccessActiveProject ? (
                      <Analytics tasks={visibleTasks} />
                    ) : (
                      <Navigate to="/projects" replace />
                    )
                  }
                />
                <Route
                  path="/project/:projectId/recycle-bin"
                  element={
                    canAccessActiveProject ? (
                      <RecycleBin
                        deletedTasks={visibleDeletedTasks}
                        isAdmin={isAdmin}
                        onRestoreTask={restoreTask}
                        onPermanentlyDeleteTask={isAdmin ? permanentlyDeleteTask : undefined}
                        onEmptyRecycleBin={isAdmin ? emptyRecycleBin : undefined}
                      />
                    ) : (
                      <Navigate to="/projects" replace />
                    )
                  }
                />
                <Route
                  path="/project/:projectId/members"
                  element={
                    canAccessActiveProject ? (
                      <ProjectMembers
                        project={activeProject}
                        registeredUsers={registeredUsers}
                        projectMemberUserIds={activeProjectMemberUserIds}
                        tasks={visibleTasks}
                        isAdmin={isAdmin}
                        onAddMember={handleAddProjectMember}
                        onRemoveMember={handleRemoveProjectMember}
                        onRefreshUsers={refreshRegisteredUsers}
                      />
                    ) : (
                      <Navigate to="/projects" replace />
                    )
                  }
                />
                <Route path="/dashboard" element={<Navigate to="/projects" replace />} />
            <Route
              path="/task/:id"
              element={
                canAccessRouteTask ? (
                <TaskDetails
                  tasks={tasks}
                  onUpdateTask={updateTask}
                  onDeleteTask={deleteTask}
                  onAddSubtask={addSubtask}
                  onUpdateSubtask={updateSubtask}
                  onToggleSubtask={toggleSubtask}
                  onDeleteSubtask={deleteSubtask}
                  onAddSubtaskComment={addSubtaskComment}
                  onUpdateSubtaskComment={updateSubtaskComment}
                  onDeleteSubtaskComment={deleteSubtaskComment}
                  onAddComment={addComment}
                  onDeleteComment={deleteComment}
                  onUpdateComment={updateComment}
                  onAddAttachment={addTaskAttachment}
                  onDeleteAttachment={deleteTaskAttachmentItem}
                  onLogHours={logTaskHours}
                  onNotifyUser={sendNotificationToUser}
                  teamMembers={routeTaskTeamMembers}
                  activityLogs={activityLogs}
                  currentUserName={activeUserName}
                />
                ) : (
                  <Navigate to="/projects" replace />
                )
              }
            />
            <Route
              path="/task/:taskId/subtask/new"
              element={
                canAccessRouteTask ? (
                <AddSubtask
                  tasks={tasks}
                  onAddSubtask={addSubtask}
                  teamMembers={routeTaskTeamMembers}
                  activityLogs={activityLogs}
                  currentUserName={activeUserName}
                />
                ) : (
                  <Navigate to="/projects" replace />
                )
              }
            />
            <Route
              path="/task/:taskId/subtask/:subtaskId"
              element={
                canAccessRouteTask ? (
                <SubtaskDetails
                  tasks={tasks}
                  onUpdateSubtask={updateSubtask}
                  onToggleSubtask={toggleSubtask}
                  onDeleteSubtask={deleteSubtask}
                  onAddSubtaskComment={addSubtaskComment}
                  onUpdateSubtaskComment={updateSubtaskComment}
                  onDeleteSubtaskComment={deleteSubtaskComment}
                  onAddSubtaskAttachment={addSubtaskAttachment}
                  onDeleteSubtaskAttachment={deleteSubtaskAttachmentItem}
                  onNotifyUser={sendNotificationToUser}
                  teamMembers={routeTaskTeamMembers}
                  activityLogs={activityLogs}
                  currentUserName={activeUserName}
                />
                ) : (
                  <Navigate to="/projects" replace />
                )
              }
            />
            <Route
              path="/recycle-bin"
              element={
                <RecycleBin
                  deletedTasks={deletedTasks}
                  isAdmin={isAdmin}
                  onRestoreTask={restoreTask}
                  onPermanentlyDeleteTask={isAdmin ? permanentlyDeleteTask : undefined}
                  onEmptyRecycleBin={isAdmin ? emptyRecycleBin : undefined}
                />
              }
            />
            <Route
              path="/calendar"
              element={<CalendarView tasks={tasks} onUpdateTask={updateTask} />}
            />
            <Route
              path="/analytics"
              element={<Analytics tasks={tasks} />}
            />
            <Route
              path="/task/:id/edit"
              element={
                canAccessRouteTask ? (
                <TaskDetails
                  tasks={tasks}
                  onUpdateTask={updateTask}
                  onDeleteTask={deleteTask}
                  onAddSubtask={addSubtask}
                  onUpdateSubtask={updateSubtask}
                  onToggleSubtask={toggleSubtask}
                  onDeleteSubtask={deleteSubtask}
                  onAddSubtaskComment={addSubtaskComment}
                  onUpdateSubtaskComment={updateSubtaskComment}
                  onDeleteSubtaskComment={deleteSubtaskComment}
                  onAddComment={addComment}
                  onDeleteComment={deleteComment}
                  onUpdateComment={updateComment}
                  onAddAttachment={addTaskAttachment}
                  onDeleteAttachment={deleteTaskAttachmentItem}
                  onLogHours={logTaskHours}
                  onNotifyUser={sendNotificationToUser}
                  teamMembers={routeTaskTeamMembers}
                  activityLogs={activityLogs}
                  currentUserName={activeUserName}
                  autoEdit={true}
                />
                ) : (
                  <Navigate to="/projects" replace />
                )
              }
            />
            <Route path="/team" element={<Navigate to="/projects" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          )}
        </main>
      </div>

      {/* Create Task Modal */}
      <TaskForm
        isOpen={createModal.isOpen}
        onClose={() => setCreateModal({ isOpen: false, defaultStatus: 'todo', defaultDueDate: '' })}
        onSubmit={handleCreateTaskSubmit}
        initialData={{ status: createModal.defaultStatus, dueDate: createModal.defaultDueDate }}
        teamMembers={activeProjectTeamMembers}
        currentUserName={activeUserName}
      />

      {/* Edit Task Modal */}
      <TaskForm
        isOpen={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        onSubmit={handleEditTaskSubmit}
        initialData={editingTask}
        teamMembers={activeProjectTeamMembers}
        currentUserName={activeUserName}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingTask)}
        title="Move Task to Recycle Bin?"
        message={`"${deletingTask?.title}" can be restored from the Recycle Bin.`}
        confirmText="Move to Recycle Bin"
        cancelText="Cancel"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTask(null)}
      />

      {/* Floating Toast Notification */}
      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
