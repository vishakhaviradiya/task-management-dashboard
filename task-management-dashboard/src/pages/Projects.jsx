import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FolderKanban, Plus, Trash2, X } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';

export default function Projects({
  projects = [],
  projectMembers = [],
  tasks = [],
  isAdmin = false,
  onAddProject,
  onDeleteProject,
  currentUserName = '',
}) {
  const navigate = useNavigate();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [projectToDelete, setProjectToDelete] = useState(null);

  const handleCreate = async (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter a project name.');
      return;
    }

    const ok = await onAddProject?.({ name: trimmedName, description });
    if (ok) {
      setName('');
      setDescription('');
      setFormError('');
      setIsCreateOpen(false);
    }
  };

  const getProjectStats = (projectId) => {
    const projectTasks = tasks.filter((task) => task.project_id === projectId);
    const myTasks = projectTasks.filter(
      (task) =>
        Array.isArray(task.assignees) &&
        currentUserName &&
        task.assignees.some(
          (a) => String(a || '').trim().toLowerCase() === currentUserName.trim().toLowerCase()
        )
    );
    return {
      total: projectTasks.length,
      done: projectTasks.filter((task) => task.status === 'done').length,
      inProgress: projectTasks.filter((task) => task.status === 'in_progress').length,
      mine: myTasks.length,
      members: projectMembers.filter((pm) => pm.projectId === projectId).length,
    };
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C86D3B] dark:text-amber-400">
            Workspace
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Projects
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Choose a project to view its board and work on assigned tasks.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setIsCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C86D3B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B45D2E]"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        )}
      </header>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-[#FFFDF9] p-12 text-center dark:border-stone-700 dark:bg-stone-900">
          <FolderKanban className="mx-auto mb-3 h-10 w-10 text-stone-300 dark:text-stone-600" />
          <h2 className="text-sm font-semibold text-stone-700 dark:text-stone-200">
            No projects yet
          </h2>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {isAdmin
              ? 'Create your first project (for example: Frontend or Backend) to start adding tasks.'
              : 'Your Admin hasn’t created any projects yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const stats = getProjectStats(project.id);
            const progress = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

            return (
              <div
                key={project.id}
                onClick={() => navigate(`/project/${project.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/project/${project.id}`);
                  }
                }}
                className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E7E5E0] bg-[#FFFDF9] p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#C86D3B]/50 hover:shadow-md dark:border-stone-800 dark:bg-stone-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100/80 text-[#C86D3B] dark:bg-amber-950/60 dark:text-amber-400">
                      <FolderKanban className="h-5 w-5" />
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectToDelete(project);
                        }}
                        aria-label={`Delete ${project.name}`}
                        className="rounded-lg p-1.5 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <h2 className="mt-4 text-lg font-bold text-stone-900 transition group-hover:text-[#C86D3B] dark:text-stone-100 dark:group-hover:text-amber-400">
                    {project.name}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-stone-500 dark:text-stone-400">
                    {project.description || 'Open this project to view and manage its tasks.'}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-[#E7E5E0] pt-3 dark:border-stone-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-stone-500 dark:text-stone-400">
                      {stats.total} {stats.total === 1 ? 'task' : 'tasks'} · {stats.members} {stats.members === 1 ? 'member' : 'members'}
                      {stats.mine > 0 ? ` · ${stats.mine} yours` : ''}
                    </span>
                    <span className="font-bold text-stone-700 dark:text-stone-200">{progress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6] dark:bg-stone-800">
                    <div
                      className="h-full rounded-full bg-[#C86D3B] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs font-semibold text-[#C86D3B]">
                    <span>Open project</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal (Admin only) */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          onClick={() => setIsCreateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E7E5E0] bg-[#FFFDF9] p-6 shadow-xl dark:border-stone-800 dark:bg-stone-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                Create new project
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-[#EFECE6] hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="project-name"
                  className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Project name
                </label>
                <input
                  id="project-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Frontend, Backend, Mobile App"
                  className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#C86D3B] focus:ring-2 focus:ring-[#C86D3B]/15 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                />
              </div>

              <div>
                <label
                  htmlFor="project-desc"
                  className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Description (optional)
                </label>
                <textarea
                  id="project-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of this project..."
                  className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#C86D3B] focus:ring-2 focus:ring-[#C86D3B]/15 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-xl border border-[#E7E5E0] px-4 py-2 text-sm font-semibold text-stone-600 hover:bg-[#EFECE6] dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#C86D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B45D2E]"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(projectToDelete)}
        title="Delete this project?"
        message={`"${projectToDelete?.name}" will be deleted. Tasks linked to it may also be removed depending on your database setup.`}
        confirmText="Delete Project"
        cancelText="Cancel"
        onConfirm={() => {
          if (projectToDelete) {
            onDeleteProject?.(projectToDelete.id);
            setProjectToDelete(null);
          }
        }}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
}
