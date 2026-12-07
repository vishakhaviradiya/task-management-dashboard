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
import useTasks from './hooks/useTasks';
import useTeamMembers from './hooks/useTeamMembers';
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

    const unsubscribe = subscribeToAuthChanges((session) => {
      if (isMounted) {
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
    teamInvites,
    onlineUsers,
    addMember: handleAddTeamMember,
    removeMember: handleRemoveTeamMember,
    updateMember: handleUpdateTeamMember,
    inviteMember: handleInviteTeamMember,
    cancelInvite: handleCancelTeamInvite,
  } = useTeamMembers({
    userId: authSession?.user?.id,
    currentUserName: activeUserName,
    currentUserEmail: authSession?.user?.email || '',
    onNotify: showNotification,
    recordActivity,
    unassignTasksFromMember,
  });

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
      addTask({ ...newTaskData, status: newTaskData.status || createModal.defaultStatus });
    },
    [addTask, createModal.defaultStatus]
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

  if (!authSession) {
    return (
      <Routes>
        <Route path="/" element={<Home tasks={tasks} />} />
        <Route path="/login" element={<Login onLogin={handleLogin} onSignUpSuccess={handleSignUpSuccess} />} />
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
          navigate('/dashboard');
        }}
        statusFilter={statusFilter}      
        onStatusChange={setStatusFilter}
        priorityFilter={priorityFilter}       
        onPriorityChange={setPriorityFilter}
        deletedTaskCount={deletedTasks.length}
        teamMemberCount={teamMembers.length}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Navbar with full notification system */}
        <Navbar
          showSearch={location.pathname === '/dashboard'}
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
          {isTasksLoading ? (
            <div className="flex min-h-[50vh] items-center justify-center text-sm font-semibold text-stone-500 dark:text-stone-400">
              Loading tasks from Supabase…
            </div>
          ) : (
          <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/login" element={<Navigate to="/dashboard" replace />} />
                <Route
                 path="/dashboard"
              element={
                <Dashboard
                  tasks={tasks}
                  activityLogs={activityLogs}
                  onAddTask={addTask}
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
                <TeamMembers
                  teamMembers={teamMembers}
                  teamInvites={teamInvites || []}
                  tasks={tasks}
                  onAddMember={handleAddTeamMember}
                  onRemoveMember={handleRemoveTeamMember}
                  onUpdateMember={handleUpdateTeamMember}
                  onUpdateTask={updateTask}
                  onInviteMember={handleInviteTeamMember}
                  onCancelInvite={handleCancelTeamInvite}
                  currentUserName={activeUserName}
                  onlineUsers={onlineUsers}
                  currentUserId={authSession?.user?.id || null}
                />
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
