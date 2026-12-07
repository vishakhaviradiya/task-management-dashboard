import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../utils/supabaseClient';

const normalizeMemberFromDb = (row) => ({
  id: row.id,
  name: row.name,
  role: row.role || 'Developer',
  avatarUrl: row.avatar_url || row.avatarUrl || null,
});

const toDbMemberUpdates = (updates) => {
  const payload = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.avatarUrl !== undefined) payload.avatar_url = updates.avatarUrl;
  return payload;
};

const normalizeInviteFromDb = (row) => ({
  id: row.id,
  email: row.email,
  role: row.role || 'Developer',
  invitedAt: row.invited_at || row.invitedAt || null,
});

/**
 * Custom hook for Team Members roster, roles, avatars, and invites backed by Supabase.
 */
export function useTeamMembers({
  userId = null,
  currentUserName = '',
  currentUserEmail = '',
  onNotify,
  recordActivity,
  unassignTasksFromMember,
}) {
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamInvites, setTeamInvites] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);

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
      return;
    }

    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('Supabase fetch team_members skipped:', error.message);
        return;
      }

      if (!data || data.length === 0) {
        const defaultMember = {
          id: 'member-you',
          user_id: userId,
          name: 'You',
          role: 'Admin',
          avatar_url: null,
        };
        const { data: seeded, error: seedError } = await supabase
          .from('team_members')
          .upsert([defaultMember], { onConflict: 'id' })
          .select('*');

        if (seedError) {
          console.warn('Supabase seed team_members skipped:', seedError.message);
          setTeamMembers([normalizeMemberFromDb(defaultMember)]);
          return;
        }
        setTeamMembers((seeded || [defaultMember]).map(normalizeMemberFromDb));
        return;
      }

      setTeamMembers(data.map(normalizeMemberFromDb));
    } catch (err) {
      console.warn('Unexpected error loading team members:', err);
    }
  }, [userId]);

  const fetchTeamInvites = useCallback(async () => {
    if (!userId) {
      setTeamInvites([]);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('team_invites')
        .select('*')
        .order('invited_at', { ascending: false });

      if (error) {
        console.warn('Supabase fetch team_invites skipped:', error.message);
        return;
      }

      setTeamInvites((data || []).map(normalizeInviteFromDb));
    } catch (err) {
      console.warn('Unexpected error loading team invites:', err);
    }
  }, [userId]);

  useEffect(() => {
    fetchTeamMembers();
    fetchTeamInvites();
  }, [fetchTeamMembers, fetchTeamInvites]);

  // Live Realtime Sync for team_members & team_invites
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
        { event: '*', schema: 'public', table: 'team_invites' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const removedId = payload.old?.id;
            if (!removedId) return;
            setTeamInvites((prev) => (prev || []).filter((inv) => inv.id !== removedId));
            return;
          }
          if (!payload.new) return;
          const incoming = normalizeInviteFromDb(payload.new);
          setTeamInvites((prev) => {
            const exists = (prev || []).some((inv) => inv.id === incoming.id);
            return exists
              ? prev.map((inv) => (inv.id === incoming.id ? incoming : inv))
              : [incoming, ...(prev || [])];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  // Live Online Presence tracking for active team members
  useEffect(() => {
    if (!userId) {
      setOnlineUsers([]);
      return undefined;
    }

    const presenceChannel = supabase.channel('workspace-presence', {
      config: { presence: { key: userId } },
    });

    const syncPresence = () => {
      const state = presenceChannel.presenceState();
      const byUserId = new Map();
      Object.values(state).forEach((entries) => {
        (entries || []).forEach((entry) => {
          if (entry?.userId) {
            byUserId.set(entry.userId, entry);
          }
        });
      });
      setOnlineUsers(Array.from(byUserId.values()));
    };

    presenceChannel
      .on('presence', { event: 'sync' }, syncPresence)
      .on('presence', { event: 'join' }, syncPresence)
      .on('presence', { event: 'leave' }, syncPresence)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            userId,
            name: currentUserName || '',
            email: currentUserEmail || '',
            onlineAt: new Date().toISOString(),
          });
        }
      });

    return () => {
      presenceChannel.untrack();
      supabase.removeChannel(presenceChannel);
    };
  }, [userId, currentUserName, currentUserEmail]);

  const addMember = useCallback((member) => {
    if (teamMembers.some((item) => item.name.toLowerCase() === member.name.toLowerCase())) {
      onNotify?.('error', 'Member Already Exists', `${member.name} is already in your team.`);
      return false;
    }

    const normalized = normalizeMemberFromDb(member);
    setTeamMembers((previous) => [...previous, normalized]);

    if (userId) {
      supabase
        .from('team_members')
        .insert([
          {
            id: normalized.id,
            user_id: userId,
            name: normalized.name,
            role: normalized.role,
            avatar_url: normalized.avatarUrl,
          },
        ])
        .then(({ error }) => {
          if (error) {
            console.error('Supabase add team member error:', error.message);
            onNotify?.('error', 'Failed to Save Member', error.message);
            fetchTeamMembers();
          }
        });
    }

    recordActivity?.('member_added', member.name, `added to the team as ${member.role}`);
    onNotify?.('success', 'Team Member Added', `${member.name} was added to your team.`);
    return true;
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

  const inviteMember = useCallback((invite) => {
    const alreadyInvited = teamInvites.some(
      (item) => item.email.toLowerCase() === invite.email.toLowerCase()
    );
    if (alreadyInvited) {
      onNotify?.('error', 'Invite Already Exists', `${invite.email} already has a pending invite.`);
      return false;
    }

    const normalized = normalizeInviteFromDb(invite);
    setTeamInvites((previous) => [normalized, ...previous]);

    if (userId) {
      supabase
        .from('team_invites')
        .insert([
          {
            id: normalized.id,
            user_id: userId,
            email: normalized.email,
            role: normalized.role,
            invited_at: normalized.invitedAt || new Date().toISOString(),
          },
        ])
        .then(({ error }) => {
          if (error) {
            console.error('Supabase save team invite error:', error.message);
            onNotify?.('error', 'Failed to Save Invite', error.message);
            fetchTeamInvites();
          }
        });
    }

    recordActivity?.('invite_saved', normalized.email, `invited as ${normalized.role}`);
    onNotify?.('info', 'Invite Saved', `Invite for ${normalized.email} was saved to the workspace.`);
    return true;
  }, [teamInvites, userId, onNotify, recordActivity, fetchTeamInvites]);

  const cancelInvite = useCallback((inviteId) => {
    const invite = teamInvites.find((item) => item.id === inviteId);
    if (!invite) return;

    setTeamInvites((previous) => previous.filter((item) => item.id !== inviteId));

    if (userId) {
      supabase
        .from('team_invites')
        .delete()
        .eq('id', inviteId)
        .then(({ error }) => {
          if (error) {
            console.error('Supabase cancel team invite error:', error.message);
            onNotify?.('error', 'Failed to Cancel Invite', error.message);
            fetchTeamInvites();
          }
        });
    }

    recordActivity?.('invite_cancelled', invite.email, 'pending invite cancelled');
  }, [teamInvites, userId, onNotify, recordActivity, fetchTeamInvites]);

  return {
    teamMembers,
    teamInvites,
    onlineUsers,
    addMember,
    removeMember,
    updateMember,
    inviteMember,
    cancelInvite,
  };
}

export default useTeamMembers;
