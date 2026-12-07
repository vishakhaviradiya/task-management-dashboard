import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ClipboardList,
  Mail,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import {
  CURRENT_USER_NAME,
  getAssigneeLabel,
  TEAM_ROLES,
} from '../utils/taskHelpers';

export default function TeamMembers({
  teamMembers = [],
  teamInvites = [],
  tasks = [],
  onAddMember,
  onRemoveMember,
  onUpdateMember,
  onUpdateTask,
  onInviteMember,
  onCancelInvite,
  currentUserName = CURRENT_USER_NAME,
  onlineUsers = [],
  currentUserId = null,
}) {
  const activeUserLabel = currentUserName || CURRENT_USER_NAME;

  const isMemberOnline = useCallback(
    (isCurrentUser, displayName) => {
      if (isCurrentUser && currentUserId && onlineUsers.some((u) => u.userId === currentUserId)) {
        return true;
      }
      const normalized = (displayName || '').trim().toLowerCase();
      if (!normalized) return false;
      return onlineUsers.some((u) => (u.name || '').trim().toLowerCase() === normalized);
    },
    [onlineUsers, currentUserId]
  );

  const onlineCount = useMemo(
    () =>
      teamMembers.filter((member) => {
        const isCurrentUser = member.name === 'You';
        const displayName = isCurrentUser ? activeUserLabel : member.name;
        return isMemberOnline(isCurrentUser, displayName);
      }).length,
    [teamMembers, activeUserLabel, isMemberOnline]
  );
  const [name, setName] = useState('');
  const [role, setRole] = useState('Developer');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [selectedAssignees, setSelectedAssignees] = useState([]);
  const [isTaskPickerOpen, setIsTaskPickerOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [avatarError, setAvatarError] = useState('');
  const [isInviteFormOpen, setIsInviteFormOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Developer');
  const [inviteError, setInviteError] = useState('');
  const taskPickerRef = useRef(null);

  const memberStats = useMemo(() => {
  const stats = new Map();

  (teamMembers || []).forEach((member) => {
    const memberName = member.name;
    // Is member ke saare tasks
    const memberTasks = (tasks || []).filter((t) => (t.assignees || []).includes(memberName));
    const total = memberTasks.length;
    const completed = memberTasks.filter((t) => t.status === 'done').length;
    const inProgress = memberTasks.filter((t) => t.status === 'in_progress').length;
    const todo = memberTasks.filter((t) => t.status === 'todo').length;

    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    stats.set(memberName, {
      total,
      completed,
      inProgress,
      todo,
      percentage,
    });
  });

  return stats;
}, [teamMembers, tasks]);

 const assignmentCounts = {
    get: (name) => memberStats.get(name)?.total || 0,
  };
  const selectedTask = tasks.find((task) => task.id === selectedTaskId);
  const filteredMembers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return teamMembers;
    return teamMembers.filter((member) => (
      `${member.name} ${member.name === 'You' ? activeUserLabel : ''} ${member.role}`
        .toLowerCase()
        .includes(query)
    ));
  }, [teamMembers, searchTerm, activeUserLabel]);
  const memberToRemoveTaskCount = memberToRemove
    ? assignmentCounts.get(memberToRemove.name) || 0
    : 0;
  const assignedTaskCount = tasks.filter(
    (task) => Array.isArray(task.assignees) && task.assignees.length > 0
  ).length;

  useEffect(() => {
    if (!isTaskPickerOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!taskPickerRef.current?.contains(event.target)) {
        setIsTaskPickerOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsTaskPickerOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isTaskPickerOpen]);

  const handleAddMember = (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter a team member name.');
      return;
    }
    if (teamMembers.some((member) => member.name.toLowerCase() === trimmedName.toLowerCase())) {
      setFormError('A team member with this name already exists.');
      return;
    }

    const added = onAddMember({
      id: `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      role,
    });
    if (added) {
      setName('');
      setRole('Developer');
      setFormError('');
    }
  };

  const handleAvatarChange = (event, member) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAvatarError('Choose an image file for the profile photo.');
      return;
    }
    if (file.size > 300 * 1024) {
      setAvatarError('Profile photos must be 300 KB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setAvatarError('Could not read this image. Please try another file.');
        return;
      }
      onUpdateMember(member.id, { avatarUrl: reader.result });
      setAvatarError('');
    };
    reader.onerror = () => {
      setAvatarError('Could not read this image. Please try another file.');
    };
    reader.readAsDataURL(file);
  };

  const handleInviteSubmit = (event) => {
    event.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email) {
      setInviteError('Enter an email address to create an invite.');
      return;
    }
    if (teamInvites.some((invite) => invite.email.toLowerCase() === email)) {
      setInviteError('A pending invite already exists for this email.');
      return;
    }

    const added = onInviteMember({
      id: `invite-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email,
      role: inviteRole,
      status: 'pending',
      invitedAt: new Date().toISOString(),
    });
    if (added) {
      setInviteEmail('');
      setInviteRole('Developer');
      setInviteError('');
      setIsInviteFormOpen(false);
    }
  };

  const handleTaskSelect = (task) => {
    setSelectedTaskId(task.id);
    setSelectedAssignees(
      Array.isArray(task?.assignees) && task.assignees.length > 0 ? [task.assignees[0]] : []
    );
    setIsTaskPickerOpen(false);
  };

  const handleToggleAssignee = (memberName) => {
    setSelectedAssignees([memberName]);
  };

  const handleSaveAssignments = () => {
    if (!selectedTask) return;
    onUpdateTask(selectedTask.id, { assignees: selectedAssignees });
  };

  const handleConfirmRemoveMember = () => {
    if (!memberToRemove) return;
    onRemoveMember(memberToRemove.id);
    setSelectedAssignees((current) => current.filter((name) => name !== memberToRemove.name));
    setMemberToRemove(null);
  };

  const getMemberRole = (member) => (
    TEAM_ROLES.includes(member.role)
      ? member.role
      : member.name === 'You' ? 'Admin' : 'Developer'
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C86D3B] dark:text-amber-400">
            Workspace
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Team Members
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Manage your team and assign work to the right people.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-1.5 text-xs font-semibold text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
            {teamMembers.length} member{teamMembers.length === 1 ? '' : 's'}
            {onlineCount > 0 && (
              <span className="ml-1.5 text-emerald-600 dark:text-emerald-400">
                · {onlineCount} online
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setIsInviteFormOpen((open) => !open)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C86D3B] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#B45D2E]"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            Invite Member
          </button>
        </div>
      </header>

      {isInviteFormOpen && (
        <section className="rounded-2xl border border-indigo-100 bg-[#EFECE6]/60 p-4 dark:border-indigo-900/60 dark:bg-amber-950/20">
          <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto_auto]">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Email address
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="name@example.com"
                className="mt-1.5 w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-2.5 text-sm font-normal text-stone-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:focus:ring-indigo-950"
              />
            </label>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Role
              <select
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-2.5 text-sm font-normal text-stone-900 outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              >
                {TEAM_ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <button type="submit" className="rounded-xl bg-[#C86D3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B45D2E]">
              Save Invite
            </button>
            <button
              type="button"
              onClick={() => {
                setIsInviteFormOpen(false);
                setInviteError('');
              }}
              className="rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-4 py-2.5 text-sm font-semibold text-stone-600 transition hover:bg-[#FAF8F4] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
            >
              Cancel
            </button>
          </form>
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
            Saves a pending invite in your workspace; no email is sent automatically.
          </p>
          {inviteError && <p className="mt-2 text-xs font-medium text-rose-600">{inviteError}</p>}
        </section>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">Team members</p>
          <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            <Users className="h-5 w-5 text-indigo-500" aria-hidden="true" />
            {teamMembers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">Tasks with assignees</p>
          <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            <ClipboardList className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            {assignedTaskCount}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">Unassigned tasks</p>
          <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            <ClipboardList className="h-5 w-5 text-amber-500" aria-hidden="true" />
            {tasks.length - assignedTaskCount}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <section className="rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">Team roster</h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Removing a member also unassigns them from their tasks.
            </p>
          </div>

          <form onSubmit={handleAddMember} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_180px_auto]">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Member name"
              aria-label="Team member name"
              className="min-w-0 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:focus:ring-indigo-950"
            />
            <div className="relative min-w-0">
              <select
                value={role}
                onChange={(event) => setRole(event.target.value)}
                aria-label="Team member role"
                className="w-full appearance-none rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 pr-9 text-sm text-stone-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:focus:ring-indigo-950"
              >
                {TEAM_ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C86D3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B45D2E]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          </form>
          {formError && <p className="mt-2 text-xs font-medium text-rose-600">{formError}</p>}

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search members..."
              aria-label="Search team members"
              className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] py-2.5 pl-9 pr-3 text-sm text-stone-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:focus:ring-indigo-950"
            />
          </div>
          {avatarError && <p className="mt-2 text-xs font-medium text-rose-600">{avatarError}</p>}

          <div className="mt-2 divide-y divide-stone-100 dark:divide-stone-800">
            {teamMembers.length === 0 ? (
              <p className="py-8 text-center text-sm text-stone-500 dark:text-stone-400">
                No team members yet. Add a member to start assigning tasks.
              </p>
            ) : filteredMembers.length === 0 ? (
              <p className="py-8 text-center text-sm text-stone-500 dark:text-stone-400">
                No members match “{searchTerm}”.
              </p>
            ) : filteredMembers.map((member) => {
              const isCurrentUser = member.name === 'You';
              const displayName = isCurrentUser ? activeUserLabel : member.name;
              const isOnline = isMemberOnline(isCurrentUser, displayName);
              const stat = memberStats.get(member.name) || { total: 0, completed: 0, percentage: 0 };

              return (
                <div key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3 flex-1">
                    {/* 1. Avatar Photo */}
                    <div className="relative shrink-0">
                      <label
                        title="Upload profile photo"
                        className="group relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-xs font-bold text-[#9E4F24] ring-1 ring-indigo-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-indigo-800"
                      >
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          aria-label={`Upload profile photo for ${displayName}`}
                          onChange={(event) => handleAvatarChange(event, member)}
                        />
                        {member.avatarUrl ? (
                          <img src={member.avatarUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          displayName.slice(0, 2).toUpperCase()
                        )}
                        <span className="absolute inset-0 flex items-center justify-center bg-stone-950/45 text-white opacity-0 transition group-hover:opacity-100">
                          <Camera className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </label>
                      {isOnline && (
                        <span
                          title="Online now"
                          className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-[#FFFDF9] dark:ring-stone-900"
                        />
                      )}
                    </div>

                    {/* 2. Member Info & Performance Progress Bar */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {displayName}
                        </p>
                        {isCurrentUser && (
                          <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#9E4F24] dark:bg-amber-950 dark:text-amber-300">
                            You
                          </span>
                        )}
                        {isOnline && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                            Online
                          </span>
                        )}
                      </div>

                      {/* Performance Progress Bar */}
                      <div className="mt-1.5 w-full max-w-xs">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-stone-500 dark:text-stone-400">
                            {stat.completed} of {stat.total} tasks completed
                          </span>
                          <span className="font-bold text-[#C86D3B] dark:text-amber-400">
                            {stat.percentage}%
                          </span>
                        </div>

                        {/* Visual Progress Bar */}
                        <div className="w-full h-1.5 bg-[#EFECE6] dark:bg-stone-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                            style={{ width: `${stat.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Role Select Dropdown & Delete Button */}
                  <div className="flex shrink-0 items-center gap-1">
                    <div className="relative max-w-28 shrink-0">
                      <select
                        value={getMemberRole(member)}
                        onChange={(event) => onUpdateMember(member.id, { role: event.target.value })}
                        aria-label={`Role for ${displayName}`}
                        className="w-full appearance-none rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] py-1.5 pl-2 pr-7 text-[11px] font-semibold text-stone-600 outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                      >
                        {TEAM_ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setMemberToRemove(member)}
                      title="Remove team member"
                      aria-label={`Remove ${displayName}`}
                      className="rounded-lg p-2 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">Assign tasks</h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Select a task and choose one or more team members.
            </p>
          </div>

          <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
            Task
          </label>
          <div className="relative" ref={taskPickerRef}>
            <button
              type="button"
              onClick={() => setIsTaskPickerOpen((open) => !open)}
              disabled={tasks.length === 0}
              aria-haspopup="listbox"
              aria-expanded={isTaskPickerOpen}
              aria-label={selectedTask ? `Selected task: ${selectedTask.title}` : 'Select a task'}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 text-left text-sm text-stone-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:focus:ring-indigo-950"
            >
              <span className="truncate">
                {selectedTask?.title || (tasks.length ? 'Select a task' : 'No tasks available')}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${isTaskPickerOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {isTaskPickerOpen && (
              <div
                role="listbox"
                aria-label="Available tasks"
                className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] p-1.5 shadow-xl dark:border-stone-700 dark:bg-stone-900"
              >
                {tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    role="option"
                    aria-selected={task.id === selectedTaskId}
                    onClick={() => handleTaskSelect(task)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-stone-700 transition hover:bg-[#EFECE6] hover:text-[#9E4F24] dark:text-stone-200 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300"
                  >
                    <span className="truncate">{task.title}</span>
                    {task.id === selectedTaskId && (
                      <Check className="h-4 w-4 shrink-0 text-[#C86D3B] dark:text-amber-400" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedTask && (
            <div className="mt-4 space-y-2">
              {teamMembers.length === 0 ? (
                <p className="rounded-xl bg-[#FAF8F4] p-4 text-sm text-stone-500 dark:bg-stone-800/60 dark:text-stone-400">
                  Add a team member before assigning this task.
                </p>
              ) : teamMembers.map((member) => (
                <label
                  key={member.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E7E5E0] px-3 py-2.5 text-sm transition hover:border-indigo-200 hover:bg-[#EFECE6]/50 dark:border-stone-800 dark:hover:border-indigo-900 dark:hover:bg-indigo-950/20"
                >
                  <input
                    type="radio"
                    name="task-member-assignee"
                    checked={selectedAssignees[0] === member.name}
                    onChange={() => handleToggleAssignee(member.name)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-stone-700 dark:text-stone-200">
                    {getAssigneeLabel(member.name, activeUserLabel)}
                  </span>
                  <span className="truncate text-xs text-stone-400">{getMemberRole(member)}</span>
                </label>
              ))}
              <button
                type="button"
                onClick={handleSaveAssignments}
                disabled={!teamMembers.length}
                className="mt-2 w-full rounded-xl bg-[#C86D3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Save assignments
              </button>
            </div>
          )}
          {tasks.length === 0 && (
            <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">
              Create a task before assigning team members.
            </p>
          )}
        </section>
      </div>
      {teamInvites.length > 0 && (
        <section className="rounded-2xl border border-stone-200/80 bg-[#FFFDF9] p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">Pending invites</h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Synced with your workspace; these invitations have not been emailed.
              </p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              {teamInvites.length} pending
            </span>
          </div>
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {teamInvites.map((invite) => (
              <div key={invite.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-stone-800 dark:text-stone-200">
                    {invite.email}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {invite.role} · Pending
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCancelInvite(invite.id)}
                  aria-label={`Cancel invite for ${invite.email}`}
                  title="Cancel invite"
                  className="rounded-lg p-2 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      <ConfirmModal
        isOpen={Boolean(memberToRemove)}
        title="Remove team member?"
        message={
          memberToRemoveTaskCount
            ? `${memberToRemove?.name} will be removed from the team and unassigned from ${memberToRemoveTaskCount} task${memberToRemoveTaskCount === 1 ? '' : 's'}.`
            : `${memberToRemove?.name} will be removed from the team.`
        }
        confirmText="Remove Member"
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
      />
    </div>
  );
}
