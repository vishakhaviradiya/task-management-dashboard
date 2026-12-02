import { useState, useCallback, useEffect } from 'react';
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
      return;
    }

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.warn('Supabase fetch notifications skipped:', error.message);
        return;
      }

      setNotifications((data || []).map(normalizeNotificationFromDb));
    } catch (err) {
      console.warn('Unexpected error loading notifications:', err);
    }
  }, [userId]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const showNotification = useCallback(
    (type, title, message) => {
      setToast({ type, title, message });

      const newItem = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        title,
        message,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };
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

  return {
    notifications,
    toast,
    dismissToast: () => setToast(null),
    showNotification,
    clearNotifications,
    markAllRead,
    removeNotification,
  };
}

export default useNotifications;
