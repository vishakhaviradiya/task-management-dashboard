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
import useLocalStorage from './hooks/useLocalStorage';
import { getCurrentSession, subscribeToAuthChanges, signIn, signOut } from './utils/auth';
import { CURRENT_USER_NAME } from './utils/taskHelpers';

// Initial notification welcoming the user
const INITIAL_NOTIFICATIONS = [
  {
    id: 1,
    type: 'info',
    title: 'Welcome to Organix!',
    message: 'Sprint 3 has started with 8 tasks on your board.',
    time: 'Today',
    read: false,
  },
];

const INITIAL_TEAM_MEMBERS = [
  { id: 'member-you', name: 'You', role: 'Admin' },
];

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

  // Dark/Light Theme State with LocalStorage persistence
  const [theme, setTheme] = useLocalStorage('mini_trello_theme', 'light');
  const isDarkMode = theme === 'dark';

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, [setTheme]);

  // Notifications State (persisted in LocalStorage)
  const [notifications, setNotifications] = useLocalStorage(
    'mini_trello_notifications',
    INITIAL_NOTIFICATIONS
  );
  const [teamMembers, setTeamMembers] = useLocalStorage(
    'mini_trello_team_members',
    INITIAL_TEAM_MEMBERS
  );
  const [teamInvites, setTeamInvites] = useLocalStorage('mini_trello_team_invites', []);

  // Floating Toast Notification state
  const [toast, setToast] = useState(null);

  // Show Toast AND save to Notification Center History
  const showNotification = useCallback(
    (type, title, message) => {
      // 1. Show floating toast
      setToast({ type, title, message });

      // 2. Add to notification dropdown list
      const newItem = {
        id: Date.now() + Math.random(),
        type,
        title,
        message,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };
      setNotifications((prev) => [newItem, ...(prev || [])]);
    },
    [setNotifications]
  );

  // Auto-dismiss floating toast after 4 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Clear all notifications
  const handleClearNotifications = useCallback(() => {
    setNotifications([]);
  }, [setNotifications]);

  // Mark all notifications as read
  const handleMarkAllRead = useCallback(() => {
    setNotifications((prev) => (prev || []).map((n) => ({ ...n, read: true })));
  }, [setNotifications]);

  // Remove single notification
  const handleRemoveNotification = useCallback(
    (id) => {
      setNotifications((prev) => (prev || []).filter((n) => n.id !== id));
    },
    [setNotifications]
  );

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

  const handleAddTeamMember = useCallback((member) => {
    if (teamMembers.some((item) => item.name.toLowerCase() === member.name.toLowerCase())) {
      showNotification('error', 'Member Already Exists', `${member.name} is already in your team.`);
      return false;
    }
    setTeamMembers((previous) => [...previous, member]);
    recordActivity('member_added', member.name, `added to the team as ${member.role}`);
    showNotification('success', 'Team Member Added', `${member.name} was added to your team.`);
    return true;
  }, [teamMembers, setTeamMembers, showNotification, recordActivity]);

  const handleRemoveTeamMember = useCallback((memberId) => {
    const member = teamMembers.find((item) => item.id === memberId);
    if (!member) return;
    const unassignedCount = unassignTasksFromMember(member.name);
    setTeamMembers((previous) => previous.filter((item) => item.id !== memberId));
    recordActivity('member_removed', member.name, 'removed from the team');
    const assignmentMessage = unassignedCount
      ? ` and unassigned from ${unassignedCount} task${unassignedCount === 1 ? '' : 's'}`
      : '';
    showNotification('info', 'Team Member Removed', `${member.name} was removed from your team${assignmentMessage}.`);
  }, [teamMembers, setTeamMembers, showNotification, unassignTasksFromMember, recordActivity]);

  const handleUpdateTeamMember = useCallback((memberId, updates) => {
    const member = teamMembers.find((item) => item.id === memberId);
    if (!member) return;
    const changedKeys = Object.keys(updates).filter((key) => member[key] !== updates[key]);
    if (changedKeys.length === 0) return;
    setTeamMembers((previous) =>
      previous.map((member) => (
        member.id === memberId ? { ...member, ...updates } : member
      ))
    );
    const description = changedKeys.includes('role')
      ? `role changed from ${member.role} to ${updates.role}`
      : 'profile photo updated';
    recordActivity('member_updated', member.name, description);
  }, [teamMembers, setTeamMembers, recordActivity]);

  const handleInviteTeamMember = useCallback((invite) => {
    const alreadyInvited = (teamInvites || []).some(
      (item) => item.email.toLowerCase() === invite.email.toLowerCase()
    );
    if (alreadyInvited) {
      showNotification('error', 'Invite Already Exists', `${invite.email} already has a pending invite.`);
      return false;
    }
    setTeamInvites((previous) => [invite, ...(previous || [])]);
    recordActivity('invite_saved', invite.email, `invited as ${invite.role}`);
    showNotification('info', 'Invite Saved', `An invite for ${invite.email} was saved locally. No email was sent.`);
    return true;
  }, [teamInvites, setTeamInvites, showNotification, recordActivity]);

  const handleCancelTeamInvite = useCallback((inviteId) => {
    const invite = (teamInvites || []).find((item) => item.id === inviteId);
    if (!invite) return;
    setTeamInvites((previous) => previous.filter((invite) => invite.id !== inviteId));
    recordActivity('invite_cancelled', invite.email, 'pending invite cancelled');
  }, [teamInvites, setTeamInvites, recordActivity]);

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
                  onOpenCreateModal={handleOpenCreateModal}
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
      />

      {/* Edit Task Modal */}
      <TaskForm
        isOpen={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        onSubmit={handleEditTaskSubmit}
        initialData={editingTask}
        teamMembers={teamMembers}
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
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* Slide-over Activity History Drawer */}
      <ActivityDrawer
        isOpen={isActivityOpen}
        onClose={() => setIsActivityOpen(false)}
        activityLogs={activityLogs}
      />
    </div>
  );
}
