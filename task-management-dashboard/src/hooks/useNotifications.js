import { useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '../utils/supabaseClient';

const normalizeNotificationFromDb = (row) => ({
  id: row.id,
  type: row.type || 'info',
  title: row.title || '',
  message: row.message || '',
  time: row.time || 'Just now',
  read: Boolean(row.read),
});

/**
 * Custom hook for Notification Center list & floating Toast backed by Supabase `public.notifications`.
 */
export function useNotifications(userId = null) {
  const [notifications, setNotifications] = useState([]);
  const [toast, setToast] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const knownNotificationIds = useRef(new Set());

  // Clear legacy localStorage notifications key on startup
  useEffect(() => {
    try {
      window.localStorage.removeItem('mini_trello_notifications');
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  // Auto-dismiss floating toast after 4 seconds
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      setToast(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchNotifications = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      knownNotificationIds.current = new Set();
      setIsLoaded(true);
      return;
    }

    setIsLoaded(false);

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.warn('Supabase fetch notifications skipped:', error.message);
        setIsLoaded(true);
        return;
      }

      const normalized = (data || []).map(normalizeNotificationFromDb);
      knownNotificationIds.current = new Set(normalized.map((item) => item.id));
      setNotifications(normalized);
      setIsLoaded(true);
    } catch (err) {
      console.warn('Unexpected error loading notifications:', err);
      setIsLoaded(true);
    }
  }, [userId]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Listen for realtime incoming notifications (e.g. @mentions from other members)
  useEffect(() => {
    if (!userId) return undefined;
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload?.new;
          if (!row?.id || knownNotificationIds.current.has(row.id)) return;
          const incoming = normalizeNotificationFromDb(row);
          knownNotificationIds.current.add(incoming.id);
          setNotifications((prev) => [incoming, ...(prev || [])]);
          setToast({
            type: incoming.type,
            title: incoming.title,
            message: incoming.message,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const showNotification = useCallback(
    (type, title, message, idOverride = null) => {
      if (idOverride && knownNotificationIds.current.has(idOverride)) return;
      setToast({ type, title, message });

      const newItem = {
        id: idOverride || `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        title,
        message,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };
      knownNotificationIds.current.add(newItem.id);
      setNotifications((prev) => [newItem, ...(prev || [])]);

      if (userId) {
        supabase
          .from('notifications')
          .insert([
            {
              id: newItem.id,
              user_id: userId,
              type: newItem.type,
              title: newItem.title,
              message: newItem.message,
              time: newItem.time,
              read: false,
            },
          ])
          .then(({ error }) => {
            if (error) {
              console.warn('Supabase insert notification skipped:', error.message);
            }
          });
      }
    },
    [userId]
  );

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    if (userId) {
      supabase
        .from('notifications')
        .delete()
        .eq('user_id', userId)
        .then(({ error }) => {
          if (error) {
            console.warn('Supabase clear notifications skipped:', error.message);
            fetchNotifications();
          }
        });
    }
  }, [userId, fetchNotifications]);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => (prev || []).map((n) => ({ ...n, read: true })));
    if (userId) {
      supabase
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .eq('read', false)
        .then(({ error }) => {
          if (error) {
            console.warn('Supabase mark notifications read skipped:', error.message);
          }
        });
    }
  }, [userId]);

  const removeNotification = useCallback(
    (id) => {
      setNotifications((prev) => (prev || []).filter((n) => n.id !== id));
      if (userId) {
        supabase
          .from('notifications')
          .delete()
          .eq('id', id)
          .eq('user_id', userId)
          .then(({ error }) => {
            if (error) {
              console.warn('Supabase delete notification skipped:', error.message);
              fetchNotifications();
            }
          });
      }
    },
    [userId, fetchNotifications]
  );

  const sendNotificationToUser = useCallback(
    async (targetUserId, type, title, message) => {
      if (!targetUserId) return;
      if (targetUserId === userId) {
        showNotification(type, title, message);
        return;
      }

      const newItem = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: targetUserId,
        type: type || 'info',
        title: title || 'Notification',
        message: message || '',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };

      const { error } = await supabase.from('notifications').insert([newItem]);
      if (error) {
        console.warn('Supabase send notification skipped:', error.message);
      }
    },
    [userId, showNotification]
  );

  const removeNotificationsByIds = useCallback(
    (ids = []) => {
      if (!Array.isArray(ids) || ids.length === 0) return;
      const idSet = new Set(ids);
      setNotifications((prev) => (prev || []).filter((n) => !idSet.has(n.id)));
      ids.forEach((id) => knownNotificationIds.current.delete(id));
      if (userId) {
        supabase
          .from('notifications')
          .delete()
          .eq('user_id', userId)
          .in('id', ids)
          .then(({ error }) => {
            if (error) {
              console.warn('Supabase bulk delete notifications skipped:', error.message);
            }
          });
      }
    },
    [userId]
  );

  return {
    notifications,
    isLoaded,
    toast,
    dismissToast: () => setToast(null),
    showNotification,
    sendNotificationToUser,
    clearNotifications,
    markAllRead,
    removeNotification,
    removeNotificationsByIds,
  };
}

export default useNotifications;
