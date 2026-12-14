import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import TaskForm from './components/TaskForm';
import ConfirmModal from './components/ConfirmModal';
import Toast from './components/Toast';
import ActivityDrawer from './components/ActivityDrawer';
import Dashboard from './pages/Dashboard';
import TaskDetails from './pages/TaskDetails';
import SubtaskDetails from './pages/SubtaskDetails';
import AddSubtask from './pages/AddSubtask';
import CalendarView from './pages/CalendarView';
import Analytics from './pages/Analytics';
import TeamMembers from './pages/TeamMembers';
import RecycleBin from './pages/RecycleBin';
import NotFound from './pages/NotFound';
import Home from './pages/Home';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import PendingAccess from './pages/PendingAccess';
import Projects from './pages/Projects';
import ProjectMembers from './pages/ProjectMembers';
import useTasks from './hooks/useTasks';
import useTeamMembers from './hooks/useTeamMembers';
import useProjects from './hooks/useProjects';
import useNotifications from './hooks/useNotifications';
import { getCurrentSession, subscribeToAuthChanges, signIn, signOut, updateUserPreference } from './utils/auth';
import { CURRENT_USER_NAME } from './utils/taskHelpers';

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
    clearNotifications: handleClearNotifications,
    markAllRead: handleMarkAllRead,
    removeNotification: handleRemoveNotification,
  } = useNotifications(authSession?.user?.id);

  // Tasks Management custom hook (synced with Supabase public.tasks)
  const {
    tasks,
    deletedTasks,
    isLoading: isTasksLoading,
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
    recordActivity,
  } = useTasks(showNotification, activeUserName, authSession?.user?.id);

  useEffect(() => {
    if (!authSession?.user?.id || isTasksLoading || !areNotificationsLoaded) return;

    tasks.forEach((task) => {
      if (task.status === 'done') return;
      const reminder = getTaskReminder(task.dueDate);
      if (!reminder) return;

      const reminderId = `reminder-${authSession.user.id}-${task.id}-${task.dueDate}-${reminder.key}`;
      showNotification(
        reminder.key === 'overdue' ? 'error' : 'info',
        reminder.title,
        `“${task.title}” ${reminder.message}`,
        reminderId
      );
    });
  }, [authSession?.user?.id, tasks, isTasksLoading, areNotificationsLoaded, showNotification]);

  const {
    teamMembers,
    registeredUsers,
    isTeamMembersLoading,
    addMember: handleAddTeamMember,
    removeMember: handleRemoveTeamMember,
    updateMember: handleUpdateTeamMember,
  } = useTeamMembers({
    userId: authSession?.user?.id,
    onNotify: showNotification,
    recordActivity,
    unassignTasksFromMember,
  });

  const {
    projects,
    projectMembers,
    isProjectsLoading,
    addProject,
    deleteProject,
    addMemberToProject,
    removeMemberFromProject,
  } = useProjects({
    userId: authSession?.user?.id,
    onNotify: showNotification,
    recordActivity,
  });

  const isAdmin = String(authSession?.user?.role || '').toLowerCase() === 'admin';
  const currentUserEmail = (authSession?.user?.email || '').trim().toLowerCase();
  const isTeamMember =
    isAdmin ||
    Boolean(
      currentUserEmail &&
        teamMembers.some(
          (m) => m.email && m.email.trim().toLowerCase() === currentUserEmail
        )
    );

  const activeProjectMatch = location.pathname.match(/^\/project\/([^/]+)/);
  const activeProjectId = activeProjectMatch ? decodeURIComponent(activeProjectMatch[1]) : null;
  const activeProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId) || null
    : null;
  const visibleTasks = activeProjectId
    ? tasks.filter((t) => t.project_id === activeProjectId)
    : tasks;
  const visibleDeletedTasks = activeProjectId
    ? deletedTasks.filter((t) => t.project_id === activeProjectId)
    : deletedTasks;
  const activeProjectMemberIds = activeProjectId
    ? projectMembers
        .filter((pm) => pm.projectId === activeProjectId)
        .map((pm) => pm.memberId)
    : [];

  // Global search & category filter lifted up to App/Navbar
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');    
const [priorityFilter, setPriorityFilter] = useState('all');

  // Mobile sidebar toggle state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // Activity Drawer state
  const [isActivityOpen, setIsActivityOpen] = useState(false);

  // Modal dialog states
  const [createModal, setCreateModal] = useState({ isOpen: false, defaultStatus: 'todo' });
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  // Handler to open create task modal
  const handleOpenCreateModal = useCallback((status = 'todo') => {
    setCreateModal({ isOpen: true, defaultStatus: status });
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

  // ⌨️ Keyboard Shortcuts — Escape (close modals) & N (new task)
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

  if (isTeamMembersLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] text-sm font-semibold text-stone-600 dark:bg-stone-950 dark:text-stone-300">
        Checking team access…
      </div>
    );
  }

  if (!isTeamMember) {
    return <PendingAccess user={authSession.user} onLogout={handleLogout} />;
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
          navigate(activeProjectId ? `/project/${activeProjectId}` : '/projects');
        }}
        statusFilter={statusFilter}      
        onStatusChange={setStatusFilter}
        priorityFilter={priorityFilter}       
        onPriorityChange={setPriorityFilter}
        deletedTaskCount={visibleDeletedTasks.length}
        teamMemberCount={activeProjectId ? activeProjectMemberIds.length : teamMembers.length}
        activeProject={activeProject}
        isAdmin={isAdmin}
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
          onOpenActivity={() => setIsActivityOpen(true)}
          notifications={notifications || []}
          onClearNotifications={handleClearNotifications}
          onMarkAllNotificationsRead={handleMarkAllRead}
          onRemoveNotification={handleRemoveNotification}
          user={authSession.user}
          onLogout={handleLogout}
        />

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          {isTasksLoading || isProjectsLoading ? (
            <div className="flex min-h-[50vh] items-center justify-center text-sm font-semibold text-stone-500 dark:text-stone-400">
              Loading workspace from Supabase…
            </div>
          ) : (
          <Routes>
                <Route path="/" element={<Navigate to="/projects" replace />} />
                <Route path="/login" element={<Navigate to="/projects" replace />} />
                <Route
                  path="/projects"
                  element={
                    <Projects
                      projects={projects}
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
                    <Dashboard
                      tasks={visibleTasks}
                      onUpdateTask={updateTask}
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
                  }
                />
                <Route
                  path="/project/:projectId/calendar"
                  element={<CalendarView tasks={visibleTasks} onUpdateTask={updateTask} />}
                />
                <Route
                  path="/project/:projectId/analytics"
                  element={<Analytics tasks={visibleTasks} />}
                />
                <Route
                  path="/project/:projectId/recycle-bin"
                  element={
                    <RecycleBin
                      deletedTasks={visibleDeletedTasks}
                      onRestoreTask={restoreTask}
                      onPermanentlyDeleteTask={permanentlyDeleteTask}
                      onEmptyRecycleBin={emptyRecycleBin}
                    />
                  }
                />
                <Route
                  path="/project/:projectId/members"
                  element={
                    <ProjectMembers
                      project={activeProject}
                      teamMembers={teamMembers}
                      projectMemberIds={activeProjectMemberIds}
                      tasks={visibleTasks}
                      isAdmin={isAdmin}
                      onAddMember={addMemberToProject}
                      onRemoveMember={removeMemberFromProject}
                    />
                  }
                />
                <Route path="/dashboard" element={<Navigate to="/projects" replace />} />
            <Route
              path="/task/:id"
              element={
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
                  teamMembers={teamMembers}
                  currentUserName={activeUserName}
                />
              }
            />
            <Route
              path="/task/:taskId/subtask/new"
              element={
                <AddSubtask
                  tasks={tasks}
                  onAddSubtask={addSubtask}
                  teamMembers={teamMembers}
                  currentUserName={activeUserName}
                />
              }
            />
            <Route
              path="/task/:taskId/subtask/:subtaskId"
              element={
                <SubtaskDetails
                  tasks={tasks}
                  onUpdateSubtask={updateSubtask}
                  onToggleSubtask={toggleSubtask}
                  onDeleteSubtask={deleteSubtask}
                  onAddSubtaskComment={addSubtaskComment}
                  onUpdateSubtaskComment={updateSubtaskComment}
                  onDeleteSubtaskComment={deleteSubtaskComment}
                  teamMembers={teamMembers}
                  currentUserName={activeUserName}
                />
              }
            />
            <Route
              path="/recycle-bin"
              element={
                <RecycleBin
                  deletedTasks={deletedTasks}
                  onRestoreTask={restoreTask}
                  onPermanentlyDeleteTask={permanentlyDeleteTask}
                  onEmptyRecycleBin={emptyRecycleBin}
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
                  teamMembers={teamMembers}
                  currentUserName={activeUserName}
                  autoEdit={true}
                />
              }
            />
            <Route
              path="/team"
              element={
                isAdmin ? (
                  <TeamMembers
                    teamMembers={teamMembers}
                    registeredUsers={registeredUsers}
                    tasks={tasks}
                    onAddMember={handleAddTeamMember}
                    onRemoveMember={handleRemoveTeamMember}
                    onUpdateMember={handleUpdateTeamMember}
                    onUpdateTask={updateTask}
                    currentUserName={activeUserName}
                  />
                ) : (
                  <Navigate to="/projects" replace />
                )
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
          )}
        </main>
      </div>

      {/* Create Task Modal */}
      <TaskForm
        isOpen={createModal.isOpen}
        onClose={() => setCreateModal({ isOpen: false, defaultStatus: 'todo' })}
        onSubmit={handleCreateTaskSubmit}
        initialData={{ status: createModal.defaultStatus }}
        teamMembers={teamMembers}
        currentUserName={activeUserName}
      />

      {/* Edit Task Modal */}
      <TaskForm
        isOpen={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        onSubmit={handleEditTaskSubmit}
        initialData={editingTask}
        teamMembers={teamMembers}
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

      {/* Slide-over Activity History Drawer */}
      <ActivityDrawer
        isOpen={isActivityOpen}
        onClose={() => setIsActivityOpen(false)}
        activityLogs={activityLogs}
      />
    </div>
  );
}
