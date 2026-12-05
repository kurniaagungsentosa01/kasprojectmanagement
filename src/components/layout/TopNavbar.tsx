import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';

export const TopNavbar: React.FC<{
  onOpenMobileMenu: () => void;
}> = ({ onOpenMobileMenu }) => {
  const {
    globalSearchQuery,
    setGlobalSearchQuery,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    userProfile,
    projects,
    tasks,
    documents,
    navigate,
    logout,
    isDemoMode,
  } = useAppStore();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return { projects: [], tasks: [], documents: [] };
    return {
      projects: projects.filter((p) => p.name.toLowerCase().includes(q) || p.location.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)).slice(0, 4),
      tasks: tasks.filter((t) => t.title.toLowerCase().includes(q) || t.assignee.toLowerCase().includes(q)).slice(0, 4),
      documents: documents.filter((d) => d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)).slice(0, 3),
    };
  }, [documents, globalSearchQuery, projects, tasks]);

  const hasResults =
    searchResults.projects.length > 0 || searchResults.tasks.length > 0 || searchResults.documents.length > 0;

  return (
    <header className="sticky top-0 z-20 bg-[#051629]/95 backdrop-blur-xs border-b border-sky-400/12 no-print">
      <div className="h-[58px] px-4 lg:px-6 flex items-center justify-between gap-4">
        {/* Left: Mobile Menu + Search */}
        <div className="flex items-center gap-3 flex-1 max-w-md" ref={searchRef}>
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden p-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:text-white"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={globalSearchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setGlobalSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              aria-label="Cari proyek, dokumen, atau fitur"
              placeholder="Cari proyek, dokumen, atau fitur..."
              className="w-full pl-9 pr-3 py-1.5 text-[12.5px] bg-[#081C30] border border-sky-400/20 rounded-[7px] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400/50"
            />

            {searchOpen && globalSearchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-[#071A2D] border border-sky-400/25 rounded-[8px] shadow-2xl p-2 z-40 max-h-80 overflow-y-auto">
                {!hasResults ? (
                  <div className="px-3 py-4 text-[12px] text-slate-400 text-center">
                    Tidak ada hasil untuk &ldquo;{globalSearchQuery}&rdquo;
                  </div>
                ) : (
                  <div className="space-y-2">
                    {searchResults.projects.length > 0 && (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Proyek
                        </div>
                        {searchResults.projects.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              navigate('project-detail', p.id);
                              setSearchOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-white/5 flex items-center justify-between text-[12px]"
                          >
                            <span className="text-white font-medium truncate">{p.name}</span>
                            <span className="text-[11px] text-sky-400 shrink-0 ml-2">{p.code}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.tasks.length > 0 && (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Tasks
                        </div>
                        {searchResults.tasks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              navigate('tasks-all');
                              setSearchOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-white/5 flex items-center justify-between text-[12px]"
                          >
                            <span className="text-slate-200 truncate">{t.title}</span>
                            <span className="text-[11px] text-amber-400 shrink-0 ml-2">{t.status}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.documents.length > 0 && (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Dokumen
                        </div>
                        {searchResults.documents.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              navigate('documents');
                              setSearchOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-white/5 flex items-center justify-between text-[12px]"
                          >
                            <span className="text-slate-200 truncate">{d.name}</span>
                            <span className="text-[11px] text-slate-400 shrink-0 ml-2">{d.category}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Notification Bell & User Dropdown */}
        <div className="flex items-center gap-3 shrink-0">
          {isDemoMode && (
            <span className="hidden sm:inline-block text-[11px] text-amber-400 font-medium px-2 py-0.5 rounded-[5px] bg-amber-500/10 border border-amber-500/20">
              Mode Demo
            </span>
          )}

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
              className="relative p-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-300 hover:text-white hover:border-sky-400/40 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#EA7818] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#071A2D] border border-sky-400/25 rounded-[8px] shadow-2xl z-40 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-sky-400/15 flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-white">Notifikasi Sistem</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Tandai semua dibaca
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-sky-400/10">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-[12px] text-slate-400 text-center">Tidak ada notifikasi.</div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-white/5 transition-colors ${
                          n.read ? 'opacity-65' : 'bg-sky-500/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-white">{n.title}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">{n.createdAt}</span>
                        </div>
                        <p className="text-[11.5px] text-slate-300 mt-0.5">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-label="Menu profil pengguna"
              className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-[7px] hover:bg-[#081C30] border border-transparent hover:border-sky-400/20 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-[#0E2B47] border border-sky-400/30 overflow-hidden shrink-0">
                {userProfile.avatarUrl && (
                  <img
                    src={userProfile.avatarUrl}
                    alt={userProfile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-[12px] font-semibold text-white leading-tight">{userProfile.displayName}</div>
                <div className="text-[10.5px] text-slate-400 leading-tight">{userProfile.role}</div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-[#071A2D] border border-sky-400/25 rounded-[8px] shadow-2xl z-40 overflow-hidden">
                <div className="px-4 py-3 border-b border-sky-400/15">
                  <div className="text-[12.5px] font-semibold text-white truncate">{userProfile.displayName}</div>
                  <div className="text-[11px] text-slate-400 truncate">{userProfile.email}</div>
                  <div className="text-[11px] text-amber-400 font-medium mt-0.5">Role Aktif: {userProfile.role}</div>
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('settings');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-slate-200 hover:bg-white/5 rounded-[6px]"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-sky-400" />
                    Profil Pengguna
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('settings');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-slate-200 hover:bg-white/5 rounded-[6px]"
                  >
                    <Settings className="w-3.5 h-3.5 text-sky-400" />
                    Pengaturan & Otorisasi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-rose-400 hover:bg-rose-500/10 rounded-[6px]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Keluar (Logout)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Corporate Tagline Strip matching mockup */}
      <div className="px-4 lg:px-6 py-1.5 border-t border-sky-400/10 bg-[#041425] flex items-center gap-2 text-[11px]">
        <span className="font-bold text-amber-400 tracking-wide whitespace-nowrap">CV KURNIA AGUNG SENTOSA</span>
        <span className="text-slate-500">—</span>
        <span className="text-slate-400 italic truncate">&ldquo;Kelola Proyek, Optimalkan Sumber Daya, Raih Hasil Terbaik&rdquo;</span>
      </div>
    </header>
  );
};
