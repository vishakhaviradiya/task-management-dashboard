import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../utils/supabaseClient';

const normalizeProjectFromDb = (row) => ({
  id: row.id,
  name: row.name || 'Untitled Project',
  description: row.description || '',
  createdBy: row.created_by || null,
  createdAt: row.created_at || new Date().toISOString(),
});

const normalizeProjectMemberFromDb = (row) => ({
  id: row.id,
  projectId: row.project_id,
  memberId: row.member_id,
  createdAt: row.created_at || new Date().toISOString(),
});

/**
 * Custom hook for Projects & per-project members backed by Supabase.
 */
export function useProjects({ userId = null, onNotify, recordActivity }) {
  const [projects, setProjects] = useState([]);
  const [projectMembers, setProjectMembers] = useState([]);
  const [isProjectsLoading, setIsProjectsLoading] = useState(Boolean(userId));

  const fetchProjects = useCallback(async () => {
    if (!userId) {
      setProjects([]);
      setIsProjectsLoading(false);
      return;
    }

    setIsProjectsLoading(true);
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('Supabase fetch projects skipped:', error.message);
        setProjects([]);
        return;
      }

      setProjects((data || []).map(normalizeProjectFromDb));
    } catch (err) {
      console.warn('Unexpected error loading projects:', err);
    } finally {
      setIsProjectsLoading(false);
    }
  }, [userId]);

  const fetchProjectMembers = useCallback(async () => {
    if (!userId) {
      setProjectMembers([]);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('project_members')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('Supabase fetch project_members skipped:', error.message);
        setProjectMembers([]);
        return;
      }

      setProjectMembers((data || []).map(normalizeProjectMemberFromDb));
    } catch (err) {
      console.warn('Unexpected error loading project members:', err);
    }
  }, [userId]);

  useEffect(() => {
    fetchProjects();
    fetchProjectMembers();
  }, [fetchProjects, fetchProjectMembers]);

  useEffect(() => {
    if (!userId) return undefined;

    const channel = supabase
      .channel(`projects-realtime-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'projects' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const removedId = payload.old?.id;
            if (!removedId) return;
            setProjects((prev) => (prev || []).filter((p) => p.id !== removedId));
            return;
          }
          if (!payload.new) return;
          const incoming = normalizeProjectFromDb(payload.new);
          setProjects((prev) => {
            const exists = (prev || []).some((p) => p.id === incoming.id);
            return exists
              ? prev.map((p) => (p.id === incoming.id ? incoming : p))
              : [...(prev || []), incoming];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const addProject = useCallback(
    async ({ name, description = '' }) => {
      const cleanName = (name || '').trim();
      if (!cleanName) {
        onNotify?.('error', 'Project Name Required', 'Please enter a project name.');
        return false;
      }
      if (projects.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
        onNotify?.('error', 'Project Exists', `"${cleanName}" already exists.`);
        return false;
      }

      const newProject = {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        description: description.trim(),
        created_by: userId,
      };

      setProjects((prev) => [...prev, normalizeProjectFromDb(newProject)]);

      if (userId) {
        const { error } = await supabase.from('projects').insert([newProject]);
        if (error) {
          console.error('Supabase create project error:', error.message);
          onNotify?.('error', 'Failed to Create Project', error.message);
          fetchProjects();
          return false;
        }
      }

      recordActivity?.('project_created', cleanName, 'created this project');
      onNotify?.('success', 'Project Created', `"${cleanName}" is ready for tasks.`);
      return true;
    },
    [projects, userId, onNotify, recordActivity, fetchProjects]
  );

  const deleteProject = useCallback(
    async (projectId) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;

      setProjects((prev) => prev.filter((p) => p.id !== projectId));

      if (userId) {
        const { error } = await supabase.from('projects').delete().eq('id', projectId);
        if (error) {
          console.error('Supabase delete project error:', error.message);
          onNotify?.('error', 'Failed to Delete Project', error.message);
          fetchProjects();
          return;
        }
      }

      recordActivity?.('project_deleted', target.name, 'deleted this project');
      onNotify?.('info', 'Project Deleted', `"${target.name}" was removed.`);
    },
    [projects, userId, onNotify, recordActivity, fetchProjects]
  );

  const addMemberToProject = useCallback(
    async ({ projectId, memberId, memberName }) => {
      if (!projectId || !memberId) return false;
      if (
        projectMembers.some(
          (pm) => pm.projectId === projectId && pm.memberId === memberId
        )
      ) {
        onNotify?.('info', 'Already Added', `${memberName || 'Member'} is already in this project.`);
        return false;
      }

      const newRow = {
        id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        project_id: projectId,
        member_id: memberId,
      };

      setProjectMembers((prev) => [...prev, normalizeProjectMemberFromDb(newRow)]);

      if (userId) {
        const { error } = await supabase.from('project_members').insert([newRow]);
        if (error) {
          console.error('Supabase add project member error:', error.message);
          onNotify?.('error', 'Failed to Add Project Member', error.message);
          fetchProjectMembers();
          return false;
        }
      }

      const projectName = projects.find((p) => p.id === projectId)?.name || 'project';
      recordActivity?.('project_member_added', memberName || 'Member', `added to ${projectName}`);
      onNotify?.('success', 'Member Added', `${memberName || 'Member'} added to ${projectName}.`);
      return true;
    },
    [projectMembers, projects, userId, onNotify, recordActivity, fetchProjectMembers]
  );

  const removeMemberFromProject = useCallback(
    async ({ projectId, memberId, memberName }) => {
      const target = projectMembers.find(
        (pm) => pm.projectId === projectId && pm.memberId === memberId
      );
      if (!target) return;

      setProjectMembers((prev) => prev.filter((pm) => pm.id !== target.id));

      if (userId) {
        const { error } = await supabase
          .from('project_members')
          .delete()
          .eq('id', target.id);
        if (error) {
          console.error('Supabase remove project member error:', error.message);
          onNotify?.('error', 'Failed to Remove Project Member', error.message);
          fetchProjectMembers();
          return;
        }
      }

      const projectName = projects.find((p) => p.id === projectId)?.name || 'project';
      recordActivity?.('project_member_removed', memberName || 'Member', `removed from ${projectName}`);
      onNotify?.('info', 'Member Removed', `${memberName || 'Member'} removed from ${projectName}.`);
    },
    [projectMembers, projects, userId, onNotify, recordActivity, fetchProjectMembers]
  );

  return {
    projects,
    projectMembers,
    isProjectsLoading,
    addProject,
    deleteProject,
    addMemberToProject,
    removeMemberFromProject,
  };
}

export default useProjects;
