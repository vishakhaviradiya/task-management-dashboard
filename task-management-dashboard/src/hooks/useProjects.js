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
  userId: row.user_id,
  memberEmail: row.member_email || '',
  createdAt: row.created_at || new Date().toISOString(),
});

const normalizeUserFromDb = (u) => ({
  id: u.id,
  name: u.name || String(u.email || '').split('@')[0] || 'User',
  email: u.email ? String(u.email).trim().toLowerCase() : '',
  role: u.role || 'Member',
  avatarUrl: u.avatar_url || null,
});

/**
 * Custom hook for Projects, per-project members (`project_members.user_id -> profiles.id`),
 * and registered users backed by Supabase.
 */
export function useProjects({ userId = null, onNotify, recordActivity }) {
  const [projects, setProjects] = useState([]);
  const [projectMembers, setProjectMembers] = useState([]);
  const [registeredUsers, setRegisteredUsers] = useState([]);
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

  const fetchRegisteredUsers = useCallback(async () => {
    if (!userId) {
      setRegisteredUsers([]);
      return;
    }

    try {
      // 1. Prefer SECURITY DEFINER RPC `get_registered_users()` (returns all auth.users for Admins)
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_registered_users');
      if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
        let avatarMap = {};
        const { data: avatarRows, error: avatarErr } = await supabase
          .from('profiles')
          .select('id, avatar_url');
        if (!avatarErr && Array.isArray(avatarRows)) {
          avatarMap = Object.fromEntries(avatarRows.map((row) => [row.id, row.avatar_url || null]));
        }
        setRegisteredUsers(
          rpcData
            .filter((u) => u?.id && u?.email)
            .map((u) => normalizeUserFromDb({ ...u, avatar_url: u.avatar_url || avatarMap[u.id] || null }))
        );
        return;
      }

      // 2. Fallback to public.profiles (needed for non-Admin members or when RPC returns empty)
      let { data, error } = await supabase
        .from('profiles')
        .select('id, name, email, role, avatar_url')
        .order('name', { ascending: true });

      if (error) {
        const retry = await supabase
          .from('profiles')
          .select('id, name, email, role')
          .order('name', { ascending: true });
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        console.warn('Supabase fetch profiles skipped:', error.message);
        return;
      }

      setRegisteredUsers((data || []).filter((u) => u?.id && u?.email).map(normalizeUserFromDb));
    } catch (err) {
      console.warn('Unexpected error loading registered users:', err);
    }
  }, [userId]);

  useEffect(() => {
    fetchProjects();
    fetchProjectMembers();
    fetchRegisteredUsers();
  }, [fetchProjects, fetchProjectMembers, fetchRegisteredUsers]);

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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_members' },
        () => {
          fetchProjects();
          fetchProjectMembers();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          fetchRegisteredUsers();
        }
      )
      .subscribe();

    const syncAll = () => {
      fetchProjects();
      fetchProjectMembers();
      fetchRegisteredUsers();
    };
    const handleWindowFocus = () => {
      syncAll();
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        syncAll();
      }
    };
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [userId, fetchProjects, fetchProjectMembers, fetchRegisteredUsers]);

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
    async ({ projectId, user, assignedBy = 'Admin' }) => {
      if (!projectId || !user?.id) return false;
      if (
        projectMembers.some(
          (pm) => pm.projectId === projectId && pm.userId === user.id
        )
      ) {
        onNotify?.('info', 'Already Added', `${user.name || 'User'} is already in this project.`);
        return false;
      }

      const memberName = user.name || String(user.email || '').split('@')[0] || 'Member';
      const memberEmail = user.email ? String(user.email).trim().toLowerCase() : '';

      const newRow = {
        id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        project_id: projectId,
        user_id: user.id,
        member_email: memberEmail || null,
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
      recordActivity?.('project_member_added', memberName, `added to ${projectName}`);
      onNotify?.('success', 'Member Added', `${memberName} added to ${projectName}.`);

      // Send server-side email via Supabase Edge Function
      if (userId && memberEmail) {
        supabase.functions
          .invoke('bright-worker', {
            body: {
              to: memberEmail,
              memberName,
              projectName,
              assignedBy,
              appUrl: `${window.location.origin}/project/${projectId}`,
            },
          })
          .then(({ error }) => {
            if (error) {
              console.error('Project email error:', error);
              onNotify?.('error', 'Email Not Sent', error.message || 'Could not send project email.');
            }
          })
          .catch((err) => {
            console.error('Project email exception:', err);
          });
      }

      return true;
    },
    [projectMembers, projects, userId, onNotify, recordActivity, fetchProjectMembers]
  );

  const removeMemberFromProject = useCallback(
    async ({ projectId, memberUserId, memberName }) => {
      const target = projectMembers.find(
        (pm) => pm.projectId === projectId && pm.userId === memberUserId
      );
      if (!target) return false;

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
          return false;
        }
      }

      const projectName = projects.find((p) => p.id === projectId)?.name || 'project';
      recordActivity?.('project_member_removed', memberName || 'Member', `removed from ${projectName}`);
      onNotify?.('info', 'Member Removed', `${memberName || 'Member'} removed from ${projectName}.`);
      return true;
    },
    [projectMembers, projects, userId, onNotify, recordActivity, fetchProjectMembers]
  );

  const updateRegisteredUserAvatar = useCallback((targetUserId, avatarUrl) => {
    if (!targetUserId) return;
    setRegisteredUsers((prev) =>
      prev.map((u) => (u.id === targetUserId ? { ...u, avatarUrl: avatarUrl || null } : u))
    );
  }, []);

  return {
    projects,
    projectMembers,
    registeredUsers,
    isProjectsLoading,
    addProject,
    deleteProject,
    addMemberToProject,
    removeMemberFromProject,
    updateRegisteredUserAvatar,
    refreshRegisteredUsers: fetchRegisteredUsers,
  };
}

export default useProjects;
