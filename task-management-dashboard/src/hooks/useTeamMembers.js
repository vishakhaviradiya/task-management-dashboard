import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../utils/supabaseClient';
import { lookupRegisteredEmail } from '../utils/auth';

const normalizeMemberFromDb = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email ? String(row.email).trim().toLowerCase() : '',
  role: row.role || 'Developer',
  avatarUrl: row.avatar_url || row.avatarUrl || null,
});

const toDbMemberUpdates = (updates) => {
  const payload = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.email !== undefined) payload.email = updates.email ? String(updates.email).trim().toLowerCase() : null;
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.avatarUrl !== undefined) payload.avatar_url = updates.avatarUrl;
  return payload;
};

/**
 * Custom hook for Team Members roster, roles, and avatars backed by Supabase.
 */
export function useTeamMembers({
  userId = null,
  onNotify,
  recordActivity,
  unassignTasksFromMember,
}) {
  const [teamMembers, setTeamMembers] = useState([]);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [isTeamMembersLoading, setIsTeamMembersLoading] = useState(Boolean(userId));

  // Clear legacy localStorage keys on startup
  useEffect(() => {
    try {
      window.localStorage.removeItem('mini_trello_team_members');
      window.localStorage.removeItem('mini_trello_team_invites');
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  const fetchTeamMembers = useCallback(async () => {
    if (!userId) {
      setTeamMembers([]);
      setIsTeamMembersLoading(false);
      return;
    }

    setIsTeamMembersLoading(true);
    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('Supabase fetch team_members skipped:', error.message);
        return;
      }

      setTeamMembers((data || []).map(normalizeMemberFromDb));
    } catch (err) {
      console.warn('Unexpected error loading team members:', err);
    } finally {
      setIsTeamMembersLoading(false);
    }
  }, [userId]);

  const fetchRegisteredUsers = useCallback(async () => {
    if (!userId) {
      setRegisteredUsers([]);
      return;
    }

    try {
      // 1. Prefer SECURITY DEFINER RPC `get_registered_users()` (reads all auth.users cleanly)
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_registered_users');
      if (!rpcError && Array.isArray(rpcData)) {
        setRegisteredUsers(
          rpcData
            .filter((u) => u?.email)
            .map((u) => ({
              id: u.id,
              name: u.name || String(u.email).split('@')[0],
              email: String(u.email).trim().toLowerCase(),
              role: u.role || 'Member',
            }))
        );
        return;
      }

      // 2. Fallback to public.profiles
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name, email, role')
        .order('name', { ascending: true });

      if (error) {
        console.warn('Supabase fetch registered users skipped:', error.message);
        return;
      }

      setRegisteredUsers(
        (data || [])
          .filter((u) => u?.email)
          .map((u) => ({
            id: u.id,
            name: u.name || String(u.email).split('@')[0],
            email: String(u.email).trim().toLowerCase(),
            role: u.role || 'Member',
          }))
      );
    } catch (err) {
      console.warn('Unexpected error loading registered users:', err);
    }
  }, [userId]);

  useEffect(() => {
    fetchTeamMembers();
    fetchRegisteredUsers();
  }, [fetchTeamMembers, fetchRegisteredUsers]);

  // Live Realtime Sync for team_members & profiles
  useEffect(() => {
    if (!userId) return undefined;

    const channel = supabase
      .channel(`team-realtime-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_members' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const removedId = payload.old?.id;
            if (!removedId) return;
            setTeamMembers((prev) => (prev || []).filter((m) => m.id !== removedId));
            return;
          }
          if (!payload.new) return;
          const incoming = normalizeMemberFromDb(payload.new);
          setTeamMembers((prev) => {
            const exists = (prev || []).some((m) => m.id === incoming.id);
            return exists
              ? prev.map((m) => (m.id === incoming.id ? incoming : m))
              : [...(prev || []), incoming];
          });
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

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchRegisteredUsers]);

  const addMember = useCallback(async (member) => {
    const cleanEmail = member.email ? String(member.email).trim().toLowerCase() : '';
    if (!cleanEmail) {
      onNotify?.('error', 'Email Required', 'Please enter the registered email address of the user.');
      return { ok: false, error: 'Please enter a valid registered email address.' };
    }
    if (teamMembers.some((item) => item.name.toLowerCase() === member.name.toLowerCase())) {
      onNotify?.('error', 'Member Already Exists', `${member.name} is already in your team.`);
      return { ok: false, error: 'A team member with this name already exists.' };
    }
    if (teamMembers.some((item) => item.email && item.email.toLowerCase() === cleanEmail)) {
      onNotify?.('error', 'Email Already Exists', `${cleanEmail} is already in your team.`);
      return { ok: false, error: 'A team member with this email already exists.' };
    }

    const emailExists = await lookupRegisteredEmail(cleanEmail);
    if (emailExists !== true) {
      const msg =
        emailExists === false
          ? 'This user has not signed up yet. Only registered users can be added as team members.'
          : 'Could not verify if this user is registered. Make sure check_email_exists RPC is set up in Supabase.';
      onNotify?.('error', 'User Not Registered', msg);
      return { ok: false, error: msg };
    }

    const normalized = normalizeMemberFromDb({ ...member, email: cleanEmail });
    setTeamMembers((previous) => [...previous, normalized]);

    if (userId) {
      const { error } = await supabase
        .from('team_members')
        .insert([
          {
            id: normalized.id,
            user_id: userId,
            name: normalized.name,
            email: normalized.email,
            role: normalized.role,
            avatar_url: normalized.avatarUrl,
          },
        ]);
      if (error) {
        console.error('Supabase add team member error:', error.message);
        onNotify?.('error', 'Failed to Save Member', error.message);
        fetchTeamMembers();
        return { ok: false, error: error.message };
      }
    }

    recordActivity?.('member_added', member.name, `added to the team as ${member.role}`);
    onNotify?.('success', 'Team Member Added', `${member.name} was added to your team.`);
    return { ok: true };
  }, [teamMembers, userId, onNotify, recordActivity, fetchTeamMembers]);

  const removeMember = useCallback((memberId) => {
    const member = teamMembers.find((item) => item.id === memberId);
    if (!member) return;

    const unassignedCount = unassignTasksFromMember ? unassignTasksFromMember(member.name) : 0;
    setTeamMembers((previous) => previous.filter((item) => item.id !== memberId));

    if (userId) {
      supabase
        .from('team_members')
        .delete()
        .eq('id', memberId)
        .then(({ error }) => {
          if (error) {
            console.error('Supabase remove team member error:', error.message);
            onNotify?.('error', 'Failed to Remove Member', error.message);
            fetchTeamMembers();
          }
        });
    }

    recordActivity?.('member_removed', member.name, 'removed from the team');
    const assignmentMessage = unassignedCount
      ? ` and unassigned from ${unassignedCount} task${unassignedCount === 1 ? '' : 's'}`
      : '';
    onNotify?.('info', 'Team Member Removed', `${member.name} was removed from your team${assignmentMessage}.`);
  }, [teamMembers, userId, unassignTasksFromMember, onNotify, recordActivity, fetchTeamMembers]);

  const updateMember = useCallback((memberId, updates) => {
    const member = teamMembers.find((item) => item.id === memberId);
    if (!member) return;
    const changedKeys = Object.keys(updates).filter((key) => member[key] !== updates[key]);
    if (changedKeys.length === 0) return;

    setTeamMembers((previous) =>
      previous.map((item) => (item.id === memberId ? { ...item, ...updates } : item))
    );

    if (userId) {
      const dbUpdates = toDbMemberUpdates(updates);
      if (Object.keys(dbUpdates).length > 0) {
        supabase
          .from('team_members')
          .update(dbUpdates)
          .eq('id', memberId)
          .then(({ error }) => {
            if (error) {
              console.error('Supabase update team member error:', error.message);
              onNotify?.('error', 'Failed to Update Member', error.message);
              fetchTeamMembers();
            }
          });
      }
    }

    const description = changedKeys.includes('role')
      ? `role changed from ${member.role} to ${updates.role}`
      : 'profile photo updated';
    recordActivity?.('member_updated', member.name, description);
  }, [teamMembers, userId, onNotify, recordActivity, fetchTeamMembers]);

  return {
    teamMembers,
    registeredUsers,
    isTeamMembersLoading,
    addMember,
    removeMember,
    updateMember,
  };
}

export default useTeamMembers;
