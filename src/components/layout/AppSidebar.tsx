import React, { useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardHat,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import type { AppRoute } from '../../types/erp';

interface SubMenuItem {
  label: string;
  route: AppRoute;
}

interface MenuItem {
  key: string;
  label: string;
  moduleKey: string;
  icon: React.ReactNode;
  route?: AppRoute;
  children?: SubMenuItem[];
}

const MENU_ITEMS: MenuItem[] = [
  { key: 'dashboard', label: 'Dashboard', moduleKey: 'dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" />, route: 'dashboard' },
  { key: 'projects', label: 'Proyek', moduleKey: 'projects', icon: <Briefcase className="w-4 h-4 shrink-0" />, route: 'projects' },
  {
    key: 'rab-group',
    label: 'RAB / BOQ',
    moduleKey: 'rab',
    icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
    children: [
      { label: 'RAB', route: 'rab' },
      { label: 'BOQ', route: 'boq' },
      { label: 'Analisa Harga', route: 'analisa-harga' },
      { label: 'Backup Volume', route: 'backup-volume' },
    ],
  },
  {
    key: 'schedule-group',
    label: 'Schedule',
    moduleKey: 'schedule',
    icon: <Calendar className="w-4 h-4 shrink-0" />,
    children: [
      { label: 'Master Schedule', route: 'schedule-master' },
      { label: 'Weekly Schedule', route: 'schedule-weekly' },
      { label: 'Look Ahead Schedule', route: 'schedule-lookahead' },
    ],
  },
  {
    key: 'tasks-group',
    label: 'Tasks',
    moduleKey: 'tasks',
    icon: <CheckSquare className="w-4 h-4 shrink-0" />,
    children: [
      { label: 'All Tasks', route: 'tasks-all' },
      { label: 'My Tasks', route: 'tasks-my' },
    ],
  },
  {
    key: 'progress-group',
    label: 'Progress',
    moduleKey: 'progress',
    icon: <TrendingUp className="w-4 h-4 shrink-0" />,
    children: [
      { label: 'Project Progress', route: 'progress-project' },
      { label: 'Weekly Progress', route: 'progress-weekly' },
    ],
  },
  { key: 'manpower', label: 'Manpower', moduleKey: 'manpower', icon: <Users className="w-4 h-4 shrink-0" />, route: 'manpower' },
  { key: 'attendance', label: 'Attendance', moduleKey: 'attendance', icon: <ClipboardList className="w-4 h-4 shrink-0" />, route: 'attendance' },
  { key: 'payroll', label: 'Payroll', moduleKey: 'payroll', icon: <Wallet className="w-4 h-4 shrink-0" />, route: 'payroll' },
  {
    key: 'materials-group',
    label: 'Materials',
    moduleKey: 'materials',
    icon: <Package className="w-4 h-4 shrink-0" />,
    children: [
      { label: 'Material List', route: 'materials-list' },
      { label: 'Material Request', route: 'materials-request' },
      { label: 'Material Usage', route: 'materials-usage' },
    ],
  },
  {
    key: 'equipment-group',
    label: 'Equipment',
    moduleKey: 'equipment',
    icon: <Truck className="w-4 h-4 shrink-0" />,
    children: [
      { label: 'Equipment List', route: 'equipment-list' },
      { label: 'Usage', route: 'equipment-usage' },
      { label: 'Maintenance', route: 'equipment-maintenance' },
    ],
  },
  { key: 'procurement', label: 'Procurement', moduleKey: 'procurement', icon: <ShoppingCart className="w-4 h-4 shrink-0" />, route: 'procurement' },
  { key: 'vendors', label: 'Vendors', moduleKey: 'vendors', icon: <Building2 className="w-4 h-4 shrink-0" />, route: 'vendors' },
  {
    key: 'finance-group',
    label: 'Finance',
    moduleKey: 'finance',
    icon: <CreditCard className="w-4 h-4 shrink-0" />,
    children: [
      { label: 'Cashflow', route: 'finance-cashflow' },
      { label: 'Expense', route: 'finance-expense' },
      { label: 'Invoice', route: 'finance-invoice' },
      { label: 'Payment', route: 'finance-payment' },
    ],
  },
  { key: 'documents', label: 'Documents', moduleKey: 'documents', icon: <FolderOpen className="w-4 h-4 shrink-0" />, route: 'documents' },
  { key: 'reports', label: 'Reports', moduleKey: 'reports', icon: <BarChart3 className="w-4 h-4 shrink-0" />, route: 'reports' },
  { key: 'settings', label: 'Settings', moduleKey: 'settings', icon: <Settings className="w-4 h-4 shrink-0" />, route: 'settings' },
];

export const AppSidebar: React.FC<{
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}> = ({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) => {
  const { activeRoute, navigate, userProfile, canAccess } = useAppStore();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'rab-group': true,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isRouteActive = (item: MenuItem): boolean => {
    if (item.route === activeRoute) return true;
    if (item.route === 'projects' && activeRoute === 'project-detail') return true;
    if (item.children) {
      return item.children.some((c) => c.route === activeRoute);
    }
    return false;
  };

  const handleSelectRoute = (route: AppRoute) => {
    navigate(route, null);
    onCloseMobile();
  };

  const initials = userProfile.displayName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const sidebarContent = (
    <aside
      aria-label="Navigasi Utama"
      className={`h-full flex flex-col bg-[#051220] border-r border-sky-400/15 select-none transition-all duration-200 ${
        collapsed ? 'w-[72px]' : 'w-[244px]'
      }`}
    >
      {/* Brand Header */}
      <div className="h-[58px] px-3.5 flex items-center justify-between border-b border-sky-400/12 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectRoute('dashboard')}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <div className="w-8 h-8 rounded-[7px] bg-gradient-to-br from-[#EA7818] to-[#b85609] flex items-center justify-center shrink-0 shadow-sm">
            <HardHat className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[11.5px] font-extrabold tracking-wide text-white leading-tight truncate">
                CV KURNIA
              </div>
              <div className="text-[10.5px] font-bold tracking-wide text-slate-300 leading-tight truncate">
                AGUNG SENTOSA
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className="hidden lg:flex p-1.5 rounded-[6px] text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden p-1.5 rounded-[6px] text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Menu Tree */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {MENU_ITEMS.filter((item) => canAccess(item.moduleKey) || item.key === 'settings').map((item) => {
          const active = isRouteActive(item);
          const hasChildren = Boolean(item.children?.length);
          const isOpen = openGroups[item.key] || active;

          return (
            <div key={item.key}>
              <button
                type="button"
                onClick={() => {
                  if (hasChildren) {
                    if (collapsed) {
                      onToggleCollapse();
                      setOpenGroups((p) => ({ ...p, [item.key]: true }));
                    } else {
                      toggleGroup(item.key);
                    }
                  } else if (item.route) {
                    handleSelectRoute(item.route);
                  }
                }}
                aria-expanded={hasChildren ? isOpen : undefined}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-[7px] text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                  active && !hasChildren
                    ? 'bg-[#EA7818] text-white font-semibold shadow-sm'
                    : active && hasChildren
                    ? 'bg-[#0C2540] text-[#F59E0B] font-semibold'
                    : 'text-slate-300 hover:bg-[#0A2036] hover:text-white'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && hasChildren && (
                  <span className="text-slate-400">
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </span>
                )}
              </button>

              {!collapsed && hasChildren && isOpen && (
                <div className="mt-0.5 ml-4 pl-3 border-l border-sky-400/15 space-y-0.5">
                  {item.children!.map((sub) => {
                    const subActive = activeRoute === sub.route;
                    return (
                      <button
                        key={sub.route}
                        type="button"
                        onClick={() => handleSelectRoute(sub.route)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-[6px] text-[12px] transition-colors flex items-center gap-2 ${
                          subActive
                            ? 'bg-[#EA7818] text-white font-semibold'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <FileText className="w-3 h-3 shrink-0 opacity-70" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom User Strip */}
      <div className="p-2.5 border-t border-sky-400/12 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectRoute('settings')}
          className="w-full flex items-center gap-2.5 p-2 rounded-[8px] bg-[#081C30] border border-sky-400/15 hover:border-sky-400/30 transition-colors text-left"
        >
          <div className="w-8 h-8 rounded-full bg-[#0E2B47] border border-sky-400/30 flex items-center justify-center text-[11px] font-bold text-white shrink-0 overflow-hidden">
            {userProfile.avatarUrl ? (
              <img
                src={userProfile.avatarUrl}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold text-white truncate">{userProfile.displayName}</div>
              <div className="text-[10.5px] font-medium text-sky-400 truncate">{userProfile.role}</div>
            </div>
          )}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <div className="hidden lg:block shrink-0 h-screen sticky top-0 z-30">{sidebarContent}</div>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/65" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
