import React from 'react';
import { Bell, Briefcase, CheckSquare, LayoutDashboard, User } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';

export const MobileBottomNav: React.FC<{
  onOpenNotifications: () => void;
}> = ({ onOpenNotifications }) => {
  const { activeRoute, navigate, notifications } = useAppStore();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const items = [
    { label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" />, active: activeRoute === 'dashboard', onClick: () => navigate('dashboard') },
    { label: 'Proyek', icon: <Briefcase className="w-4 h-4" />, active: activeRoute === 'projects' || activeRoute === 'project-detail', onClick: () => navigate('projects') },
    { label: 'Tasks', icon: <CheckSquare className="w-4 h-4" />, active: activeRoute === 'tasks-all' || activeRoute === 'tasks-my', onClick: () => navigate('tasks-all') },
    {
      label: 'Notifikasi',
      icon: (
        <div className="relative">
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-[#EA7818] text-white text-[9px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </div>
      ),
      active: false,
      onClick: onOpenNotifications,
    },
    { label: 'Profil', icon: <User className="w-4 h-4" />, active: activeRoute === 'settings', onClick: () => navigate('settings') },
  ];

  return (
    <nav
      aria-label="Navigasi Mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#051220]/95 backdrop-blur-xs border-t border-sky-400/20 flex items-center justify-around px-1 no-print"
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={item.onClick}
          className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-[6px] text-[10px] font-medium transition-colors ${
            item.active ? 'text-[#EA7818]' : 'text-slate-400 hover:text-white'
          }`}
        >
          {item.icon}
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
};
