import React, { useState } from 'react';
import { CheckCheck, HardHat, ShieldAlert } from 'lucide-react';
import { AppStoreProvider, useAppStore } from './context/AppStoreContext';
import { ErrorBoundary, LoadingSkeleton, Modal, ToastContainer } from './components/ui/CommonUI';
import { AppSidebar } from './components/layout/AppSidebar';
import { TopNavbar } from './components/layout/TopNavbar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { RabPage } from './pages/RabPage';
import { SchedulePage } from './pages/SchedulePage';
import { TasksPage } from './pages/TasksPage';
import { ProgressPage } from './pages/ProgressPage';
import { ManpowerPage } from './pages/ManpowerPage';
import { AttendancePage } from './pages/AttendancePage';
import { PayrollPage } from './pages/PayrollPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { EquipmentPage } from './pages/EquipmentPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { VendorsPage } from './pages/VendorsPage';
import { FinancePage } from './pages/FinancePage';
import { DocumentsPage } from './pages/DocumentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import type { AppRoute } from './types/erp';

function getModuleKeyForRoute(route: AppRoute): string {
  switch (route) {
    case 'dashboard':
      return 'dashboard';
    case 'projects':
    case 'project-detail':
      return 'projects';
    case 'rab':
    case 'boq':
    case 'analisa-harga':
    case 'backup-volume':
      return 'rab';
    case 'schedule-master':
    case 'schedule-weekly':
    case 'schedule-lookahead':
      return 'schedule';
    case 'tasks-all':
    case 'tasks-my':
      return 'tasks';
    case 'progress-project':
    case 'progress-weekly':
      return 'progress';
    case 'manpower':
      return 'manpower';
    case 'attendance':
      return 'attendance';
    case 'payroll':
      return 'payroll';
    case 'materials-list':
    case 'materials-request':
    case 'materials-usage':
      return 'materials';
    case 'equipment-list':
    case 'equipment-usage':
    case 'equipment-maintenance':
      return 'equipment';
    case 'procurement':
      return 'procurement';
    case 'vendors':
      return 'vendors';
    case 'finance-cashflow':
    case 'finance-expense':
    case 'finance-invoice':
    case 'finance-payment':
      return 'finance';
    case 'documents':
      return 'documents';
    case 'reports':
      return 'reports';
    case 'settings':
      return 'settings';
  }
}

const AppShell: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    isDemoMode,
    loadingData,
    activeRoute,
    navigate,
    canAccess,
    userProfile,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    toasts,
    dismissToast,
  } = useAppStore();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileNotifOpen, setMobileNotifOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#041526] text-white flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 rounded-[10px] bg-gradient-to-br from-[#EA7818] to-[#b85609] flex items-center justify-center mb-4 shadow-lg">
          <HardHat className="w-6 h-6 text-white animate-pulse" />
        </div>
        <div className="text-[14px] font-bold tracking-wide">CV KURNIA AGUNG SENTOSA</div>
        <div className="text-[12px] text-slate-400 mt-1">Memuat workspace proyek konstruksi...</div>
      </div>
    );
  }

  if (!firebaseUser && !isDemoMode) {
    return (
      <>
        <LoginPage />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const moduleKey = getModuleKeyForRoute(activeRoute);
  const allowed = moduleKey === 'settings' || canAccess(moduleKey);

  const renderPage = () => {
    if (!allowed) {
      return (
        <div className="bg-[#081C30] border border-amber-500/30 rounded-[8px] p-8 text-center max-w-lg mx-auto mt-10">
          <div className="w-11 h-11 rounded-[8px] bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto mb-3">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h2 className="text-[16px] font-bold text-white">Akses Modul Dibatasi</h2>
          <p className="text-[12.5px] text-slate-400 mt-1.5">
            Role aktif <span className="text-amber-400 font-semibold">{userProfile.role}</span> tidak memiliki otorisasi untuk membuka modul ini.
          </p>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="mt-4 px-4 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
          >
            Kembali ke Dashboard
          </button>
        </div>
      );
    }

    if (loadingData) {
      return (
        <div className="space-y-4">
          <LoadingSkeleton rows={6} />
        </div>
      );
    }

    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'project-detail':
        return <ProjectDetailPage />;
      case 'rab':
      case 'boq':
      case 'analisa-harga':
      case 'backup-volume':
        return <RabPage />;
      case 'schedule-master':
      case 'schedule-weekly':
      case 'schedule-lookahead':
        return <SchedulePage />;
      case 'tasks-all':
      case 'tasks-my':
        return <TasksPage />;
      case 'progress-project':
      case 'progress-weekly':
        return <ProgressPage />;
      case 'manpower':
        return <ManpowerPage />;
      case 'attendance':
        return <AttendancePage />;
      case 'payroll':
        return <PayrollPage />;
      case 'materials-list':
      case 'materials-request':
      case 'materials-usage':
        return <MaterialsPage />;
      case 'equipment-list':
      case 'equipment-usage':
      case 'equipment-maintenance':
        return <EquipmentPage />;
      case 'procurement':
        return <ProcurementPage />;
      case 'vendors':
        return <VendorsPage />;
      case 'finance-cashflow':
      case 'finance-expense':
      case 'finance-invoice':
      case 'finance-payment':
        return <FinancePage />;
      case 'documents':
        return <DocumentsPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#041526] text-slate-100 flex">
      <AppSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopNavbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 px-4 lg:px-6 py-5 pb-20 md:pb-8 max-w-[1600px] w-full mx-auto">
          {renderPage()}
        </main>
      </div>

      <MobileBottomNav onOpenNotifications={() => setMobileNotifOpen(true)} />

      <Modal
        open={mobileNotifOpen}
        onClose={() => setMobileNotifOpen(false)}
        title="Notifikasi Sistem"
        subtitle={`${unreadCount} notifikasi belum dibaca`}
        maxWidth="max-w-md"
      >
        <div className="space-y-2">
          {unreadCount > 0 && (
            <div className="flex justify-end pb-1">
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="text-[11.5px] text-sky-400 hover:text-sky-300 flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Tandai semua dibaca
              </button>
            </div>
          )}
          {notifications.length === 0 ? (
            <p className="text-[12px] text-slate-400 text-center py-6">Tidak ada notifikasi.</p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => void markNotificationRead(n.id)}
                className={`w-full text-left p-3 rounded-[8px] border border-sky-400/15 transition-colors ${
                  n.read ? 'bg-[#081C30]/60 opacity-65' : 'bg-[#0C2640]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-white">{n.title}</span>
                  <span className="text-[10px] text-slate-400">{n.createdAt}</span>
                </div>
                <p className="text-[11.5px] text-slate-300 mt-1">{n.message}</p>
              </button>
            ))
          )}
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppStoreProvider>
        <AppShell />
      </AppStoreProvider>
    </ErrorBoundary>
  );
}
