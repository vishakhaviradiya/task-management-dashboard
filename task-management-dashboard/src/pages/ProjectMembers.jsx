import { useMemo, useState } from 'react';
import { ChevronDown, Plus, Trash2, Users } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';

export default function ProjectMembers({
  project = null,
  registeredUsers = [],
  teamMembers = [],
  projectMemberIds = [],
  tasks = [],
  isAdmin = false,
  onAddMember,
  onRemoveMember,
}) {
  const [selectedUserEmail, setSelectedUserEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);

  const memberIdSet = useMemo(() => new Set(projectMemberIds), [projectMemberIds]);

  const currentMembers = useMemo(
    () => (teamMembers || []).filter((m) => memberIdSet.has(m.id)),
    [teamMembers, memberIdSet]
  );

  const addedEmailSet = useMemo(() => {
    const set = new Set();
    currentMembers.forEach((m) => {
      if (m.email) set.add(String(m.email).trim().toLowerCase());
    });
    return set;
  }, [currentMembers]);

  const availableCount = useMemo(
    () =>
      (registeredUsers || []).filter(
        (u) => u?.email && !addedEmailSet.has(u.email.toLowerCase())
      ).length,
    [registeredUsers, addedEmailSet]
  );

  const handleAdd = async (event) => {
    event.preventDefault();
    if (!project?.id) return;
    const cleanEmail = selectedUserEmail.trim().toLowerCase();
    const targetUser = (registeredUsers || []).find(
      (u) => u?.email && u.email.toLowerCase() === cleanEmail
    );
    if (!targetUser) {
      setFormError('Please select a registered user from the dropdown.');
      return;
    }
    if (addedEmailSet.has(cleanEmail)) {
      setFormError('This user is already in this project.');
      return;
    }

    setFormError('');
    setIsAdding(true);
    try {
      const ok = await onAddMember?.({
        projectId: project.id,
        user: targetUser,
      });
      if (ok) {
        setSelectedUserEmail('');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const getMemberTaskCount = (memberName) =>
    (tasks || []).filter(
      (t) => Array.isArray(t.assignees) && t.assignees.includes(memberName)
    ).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C86D3B] dark:text-amber-400">
            {project?.name || 'Project'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Project Members
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Registered users assigned to work inside this project.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-1.5 text-xs font-semibold text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
          <Users className="h-3.5 w-3.5 text-[#C86D3B]" />
          {currentMembers.length} {currentMembers.length === 1 ? 'member' : 'members'}
        </span>
      </header>

      <section className="rounded-2xl border border-[#E7E5E0] bg-[#FFFDF9] p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        {isAdmin && (
          <form
            onSubmit={handleAdd}
            className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <div className="relative min-w-0">
              <select
                value={selectedUserEmail}
                onChange={(e) => {
                  setSelectedUserEmail(e.target.value);
                  if (formError) setFormError('');
                }}
                aria-label="Select registered user to add to project"
                className="w-full appearance-none rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3 py-2.5 pr-9 text-sm text-stone-900 outline-none transition focus:border-[#C86D3B] focus:ring-2 focus:ring-[#C86D3B]/15 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
              >
                <option value="">
                  {registeredUsers.length === 0
                    ? 'No registered users found'
                    : `Select user (${availableCount} pending)`}
                </option>
                {registeredUsers.map((u) => {
                  const isAdded = addedEmailSet.has(u.email.toLowerCase());
                  return (
                    <option
                      key={u.id}
                      value={u.email}
                      disabled={isAdded}
                      className={
                        isAdded
                          ? 'text-stone-400 dark:text-stone-500'
                          : 'text-stone-900 dark:text-stone-100'
                      }
                    >
                      {u.name} ({u.email}){isAdded ? ' — Added' : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>

            <button
              type="submit"
              disabled={isAdding}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C86D3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B45D2E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {isAdding ? 'Adding…' : 'Add to Project'}
            </button>
          </form>
        )}

        {formError && (
          <p role="alert" className="mb-4 text-xs font-medium text-rose-600 dark:text-rose-400">
            {formError}
          </p>
        )}

        {currentMembers.length === 0 ? (
          <div className="py-10 text-center">
            <Users className="mx-auto mb-2.5 h-8 w-8 text-stone-300 dark:text-stone-600" />
            <p className="text-sm font-semibold text-stone-700 dark:text-stone-200">
              No members in this project yet
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {isAdmin
                ? 'Select a registered user above to add them to this project.'
                : 'Your Admin hasn’t added members to this project yet.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {currentMembers.map((member) => {
              const taskCount = getMemberTaskCount(member.name);
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-xs font-bold text-[#9E4F24] ring-1 ring-indigo-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-indigo-800">
                      {member.avatarUrl ? (
                        <img src={member.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        member.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {member.name}
                      </p>
                      <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                        {member.email ? `${member.email} · ` : ''}
                        {member.role} · {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
                      </p>
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setMemberToRemove(member)}
                      aria-label={`Remove ${member.name} from project`}
                      className="rounded-lg p-2 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        isOpen={Boolean(memberToRemove)}
        title="Remove member from project?"
        message={`"${memberToRemove?.name}" will be removed from ${project?.name || 'this project'}.`}
        confirmText="Remove"
        cancelText="Cancel"
        onConfirm={() => {
          if (memberToRemove && project?.id) {
            onRemoveMember?.({
              projectId: project.id,
              memberId: memberToRemove.id,
              memberName: memberToRemove.name,
            });
            setMemberToRemove(null);
          }
        }}
        onCancel={() => setMemberToRemove(null)}
      />
    </div>
  );
}
