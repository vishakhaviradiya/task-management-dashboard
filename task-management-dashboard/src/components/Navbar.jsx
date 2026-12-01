import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Sun,
  Moon,
  Bell,
  CheckCircle2,
  AlertCircle,
  Info,
  Trash2,
  CheckCheck,
  X,
  History,
  LogOut,
} from 'lucide-react';
import SearchBar from './SearchBar';
import { CURRENT_USER_NAME } from '../utils/taskHelpers';

/**
 * Navbar Component.
 * Contains global search, quick action (+ Add Task), Dark/Light theme toggle,
 * and an interactive Notification Center dropdown.
 * 
 * Demonstrates:
 * - Functional component with props
 * - State management for notification dropdown visibility
 * - Click-outside detection to close dropdown
 * - Conditional rendering for unread badge and notification types
 */
export default function Navbar({
  showSearch = true,
  searchTerm,
  onSearchChange,
  isDarkMode,
  onToggleTheme,
  onToggleSidebar,
  onOpenActivity,
  notifications = [],
  onClearNotifications,
  onMarkAllNotificationsRead,
  onRemoveNotification,
  user,
  onLogout,
}) {
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);

  // Unread notifications count
  const unreadCount = notifications.filter((n) => !n.read).length;
  const displayName = user?.name || user?.email || CURRENT_USER_NAME;
  const userInitial = displayName.trim().charAt(0).toUpperCase() || 'U';

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notificationRef.current && !notificationRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  const toggleDropdown = () => {
    setShowNotifications((prev) => !prev);
    if (!showNotifications && unreadCount > 0 && onMarkAllNotificationsRead) {
      onMarkAllNotificationsRead();
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />;
      default:
        return <Info className="w-4 h-4 text-[#C86D3B] shrink-0 mt-0.5" />;
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#FAF9F5]/85 dark:bg-stone-900/85 backdrop-blur-md border-b border-[#E7E5E0] dark:border-stone-800 transition-colors">
      <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
        {/* Left: Mobile Menu Toggle + SearchBar */}
        <div className="flex items-center gap-3 flex-1">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-xl text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* SearchBar */}
          {showSearch && (
            <div className="w-full max-w-md">
              <SearchBar
                searchTerm={searchTerm}
                onSearchChange={onSearchChange}
                placeholder="Search tasks (Press '/' or Ctrl+K)"
              />
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5">
          {/* Activity Drawer Toggle Button */}
          {onOpenActivity && (
            <button
              onClick={onOpenActivity}
              className="p-2 rounded-xl text-stone-600 hover:text-[#C86D3B] dark:text-stone-400 dark:hover:text-amber-400 hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
              title="View Activity History"
              aria-label="Activity history"
            >
              <History className="w-4 h-4" />
            </button>
          )}

          {/* Dark / Light Theme Toggle */}
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-xl text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
            title={isDarkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-stone-600" />}
          </button>

          {/* Interactive Notification Bell with Dropdown */}
          <div className="relative" ref={notificationRef}>
            <button
              onClick={toggleDropdown}
              className={`relative p-2 rounded-xl text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 transition ${showNotifications ? 'bg-[#EFECE6] dark:bg-stone-800 text-[#C86D3B] dark:text-amber-400' : 'hover:bg-[#EFECE6] dark:hover:bg-stone-800'
                }`}
              aria-label="Notifications"
              title="View notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 ring-2 ring-[#FAF9F5] dark:ring-stone-900" />
                </span>
              )}
            </button>

            {/* Notification Dropdown Panel */}
            {showNotifications && (
              <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 bg-[#FFFDF9] dark:bg-stone-900 rounded-2xl shadow-2xl border border-[#E7E5E0] dark:border-stone-800 overflow-hidden animate-scale-up">
                {/* Header */}
                <div className="p-4 border-b border-[#E7E5E0] dark:border-stone-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      Notifications
                    </h3>
                    {unreadCount > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C86D3B]/15 text-[#C86D3B] dark:bg-amber-950 dark:text-amber-400">
                        {unreadCount} new
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFECE6] text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                        All read
                      </span>
                    )}
                  </div>

                  {notifications.length > 0 && (
                    <div className="flex items-center gap-1">
                      {unreadCount > 0 && (
                        <button
                          onClick={onMarkAllNotificationsRead}
                          className="p-1 rounded-lg text-stone-400 hover:text-[#C86D3B] dark:hover:text-indigo-400 hover:bg-[#EFECE6] dark:hover:bg-stone-800 transition"
                          title="Mark all as read"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Notifications List */}
                <div className="max-h-80 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/60">
                  {notifications.length > 0 ? (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`p-3.5 flex items-start gap-3 transition hover:bg-slate-50/70 dark:hover:bg-stone-800/40 ${!item.read ? 'bg-[#EFECE6]/30 dark:bg-amber-950/20' : ''
                          }`}
                      >
                        {getIcon(item.type)}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <h4 className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {item.title}
                            </h4>
                            <span className="text-[10px] text-stone-400 shrink-0">
                              {item.time || 'Just now'}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-600 dark:text-stone-400 mt-0.5 leading-relaxed">
                            {item.message}
                          </p>
                        </div>
                        {onRemoveNotification && (
                          <button
                            onClick={() => onRemoveNotification(item.id)}
                            className="text-stone-300 hover:text-stone-500 dark:hover:text-stone-300 p-0.5 rounded transition"
                            title="Dismiss"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center text-stone-400">
                      <Bell className="w-8 h-8 mx-auto mb-2 text-stone-300 dark:text-stone-600 stroke-1" />
                      <p className="text-xs font-semibold">No notifications yet</p>
                      <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-1">
                        Actions like adding or moving tasks will show up here.
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer */}
                {notifications.length > 0 && (
                  <div className="p-2.5 bg-[#FAF8F4] dark:bg-stone-800/50 border-t border-[#E7E5E0] dark:border-stone-800 text-center">
                    <button
                      onClick={onClearNotifications}
                      className="text-[11px] font-semibold text-stone-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400 transition"
                    >
                      Clear all notifications
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* User profile and logout */}
          <div className="flex items-center gap-2.5 pl-1">
            <div className="flex items-center gap-2.5 pr-1">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#C86D3B] to-[#E08E55] flex items-center justify-center text-xs font-bold text-white shadow-xs">
                {userInitial}
              </div>
              <span className="hidden md:inline text-xs font-semibold text-stone-700 dark:text-stone-300">
                {displayName}
              </span>
            </div>
            {onLogout && (
              <button
                onClick={onLogout}
                className="flex items-center gap-2 rounded-xl p-2 text-stone-500 transition hover:bg-[#EFECE6] hover:text-rose-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-rose-400"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden lg:inline text-xs font-semibold">Log out</span>
              </button>
            )}
          </div>

        </div>
      </div>
    </header>
  );
}
