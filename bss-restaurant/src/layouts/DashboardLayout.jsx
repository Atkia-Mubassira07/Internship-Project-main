import { useState, useEffect, useCallback } from 'react';
import {
  LogOut,
  UserRound,
  Bell,
  CheckCheck,
} from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';
import AdminProfileModal from '../components/AdminProfileModal';
import { THEMES } from '../data/loginConfig';
import { NAVIGATION_ITEMS } from '../data/navigation';
import { ROLE_DISPLAY_LABELS, useAuth } from '../context/useAuth';
import { api } from '../api/client';

export default function DashboardLayout({
  activeTab,
  onSelectTab,
  onLogout,
  currentTheme,
  onSelectTheme,
  children,
}) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { user, settings, updateUser, hasPermission } = useAuth();

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const visibleNavItems = NAVIGATION_ITEMS.filter((item) =>
    hasPermission(...item.perms)
  );

  const fetchNotifications = useCallback(async () => {
    if (!hasPermission('notifications:view')) return;
    try {
      const res = await api.get('/admin/notifications');
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // ignore transient poll failures
    }
  }, [hasPermission]);

  useEffect(() => {
    const init = setTimeout(fetchNotifications, 0);
    const timer = setInterval(fetchNotifications, 60000);
    return () => {
      clearTimeout(init);
      clearInterval(timer);
    };
  }, [fetchNotifications, activeTab]);

  const handleSaveProfile = async (profile) => {
    try {
      const res = await api.put('/auth/profile', profile);
      updateUser(res.user);
      return true;
    } catch {
      return false;
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post('/admin/notifications/read-all');
      fetchNotifications();
    } catch {
      // ignore
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.post(`/admin/notifications/${id}/read`);
      fetchNotifications();
    } catch {
      // ignore
    }
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isDark ? 'bg-[#171C2E] text-slate-100' : 'bg-[#F8F9FA] text-stone-900'
      }`}
    >
      {/* Top Navbar */}
      <header
        className={`fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b px-4 shadow-2xs transition-colors duration-300 ${
          isDark
            ? 'border-[#2D3652] bg-[#21283D]'
            : 'border-stone-200/80 bg-white'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-400/50 bg-[#1B1F3B] text-white shadow-xs">
            <span className="text-[11px] font-extrabold tracking-tighter text-amber-400">
              BSS
            </span>
          </div>

          <div>
            <span
              className={`block text-[17px] font-semibold tracking-tight leading-tight ${
                isDark ? 'text-white' : 'text-stone-900'
              }`}
            >
              {settings?.restaurantName || 'BSS Restaurant'}
            </span>
            <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-stone-500'}`}>
              {ROLE_DISPLAY_LABELS[user?.role] || user?.role} • BDT (৳) • Asia/Dhaka
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Notifications Bell */}
          {hasPermission('notifications:view') && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="Open notifications"
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                  isDark
                    ? 'border-[#333C56] bg-[#293046] text-slate-200 hover:bg-[#333C56]'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                }`}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span
                    className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: '#DC2626' }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border shadow-2xl z-50 overflow-hidden ${
                    isDark
                      ? 'border-[#333C56] bg-[#21283D] text-slate-100'
                      : 'border-stone-200 bg-white text-stone-800'
                  }`}
                >
                  <div className={`flex items-center justify-between border-b px-4 py-3 ${isDark ? 'border-[#333C56]' : 'border-stone-100'}`}>
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Operational Alerts ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                      style={{ color: theme.primary }}
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-700">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs opacity-60">
                        All systems normal — no active alerts.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => handleMarkRead(n._id)}
                          className={`px-4 py-3 text-xs cursor-pointer transition-colors ${
                            !n.isRead
                              ? isDark
                                ? 'bg-[#293046]'
                                : 'bg-orange-50/50'
                              : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{n.title}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                n.severity === 'critical'
                                  ? 'bg-red-100 text-red-700'
                                  : n.severity === 'warning'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-sky-100 text-sky-700'
                              }`}
                            >
                              {n.module}
                            </span>
                          </div>
                          <p className="mt-1 opacity-80">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <ThemeSelector currentTheme={currentTheme} onSelectTheme={onSelectTheme} />
        </div>
      </header>

      {/* Left Hover-Expandable Sidebar */}
      <aside
        className={`group fixed bottom-0 left-0 top-16 z-20 flex w-[64px] flex-col justify-between overflow-x-hidden border-r py-3 transition-all duration-300 ease-out hover:w-[230px] hover:shadow-xl ${
          isDark
            ? 'border-[#2D3652] bg-[#21283D]'
            : 'border-stone-200/80 bg-white'
        }`}
      >
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden pr-0.5">
          {visibleNavItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex h-10 w-full shrink-0 items-center px-5 text-left transition-colors duration-200 cursor-pointer ${
                  isDark ? 'hover:bg-[#293046]' : 'hover:bg-stone-100/80'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute bottom-1 left-0 top-1 w-[4px] rounded-r-full transition-colors duration-300"
                    style={{ backgroundColor: theme.primary }}
                  />
                )}

                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center transition-colors duration-200"
                  style={{
                    color: isActive
                      ? theme.primary
                      : isDark
                        ? '#E2E8F0'
                        : '#292524',
                  }}
                >
                  <IconComponent className="h-[19px] w-[19px]" />
                </span>

                <span
                  className="ml-4 whitespace-nowrap text-[13px] font-medium opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                  style={{
                    color: isActive
                      ? theme.primary
                      : isDark
                        ? '#E2E8F0'
                        : '#292524',
                  }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div
          className={`border-t pt-2 ${
            isDark ? 'border-[#2D3652]' : 'border-stone-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsProfileModalOpen(true)}
            aria-label={`Edit profile for ${user?.name || 'User'}`}
            className="mx-2 mb-1 flex h-12 w-full items-center gap-0 overflow-hidden p-1.5 transition-all duration-300 group-hover:gap-2.5 cursor-pointer"
            title="Edit profile"
          >
            {user?.image ? (
              <img
                src={user.image}
                alt=""
                className="h-8 w-8 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: theme.primary,
                  color: theme.buttonText,
                }}
              >
                <UserRound className="h-4 w-4" />
              </span>
            )}
            <div className="invisible flex min-w-0 flex-1 flex-col justify-center text-left opacity-0 transition-opacity duration-200 group-hover:visible group-hover:opacity-100">
              <p
                className={`truncate text-sm font-semibold leading-tight ${
                  isDark ? 'text-slate-100' : 'text-stone-800'
                }`}
              >
                {user?.name || 'User'}
              </p>
              <p
                className="truncate text-[11px] font-medium leading-tight"
                style={{ color: theme.primary }}
              >
                {ROLE_DISPLAY_LABELS[user?.role] || user?.role}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className={`flex h-10 w-full items-center px-5 text-left transition-colors cursor-pointer ${
              isDark
                ? 'text-slate-200 hover:bg-red-500/15 hover:text-red-400'
                : 'text-stone-700 hover:bg-red-50 hover:text-red-600'
            }`}
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center">
              <LogOut className="h-[19px] w-[19px]" />
            </span>
            <span className="ml-4 whitespace-nowrap text-[13px] font-medium opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              Logout
            </span>
          </button>
        </div>
      </aside>

      {isProfileModalOpen && user && (
        <AdminProfileModal
          profile={{
            name: user.name || '',
            email: user.email || '',
            phone: user.phone || '',
            image: user.image || '',
          }}
          theme={theme}
          onClose={() => setIsProfileModalOpen(false)}
          onSave={handleSaveProfile}
        />
      )}

      {/* Main Content Area */}
      <main className="pl-[64px] pt-16">
        <div className="px-4 py-6 sm:px-7">{children}</div>
      </main>
    </div>
  );
}
