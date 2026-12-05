import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  DollarSign,
  FolderKanban,
  Sun,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { calculateDashboardKPIs, formatRupiah } from '../utils/calculations';
import { KPICard, LoadingSkeleton } from '../components/ui/CommonUI';
import { ProjectProgressChart } from '../components/dashboard/ProjectProgressChart';
import { CostControlChart } from '../components/dashboard/CostControlChart';
import { ProjectStatusCard } from '../components/dashboard/ProjectStatusCard';
import { ProjectTable } from '../components/dashboard/ProjectTable';
import { DeadlineList } from '../components/dashboard/DeadlineList';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import { AttendanceWidget } from '../components/dashboard/AttendanceWidget';

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const DashboardPage: React.FC = () => {
  const { projects, financeTransactions, userProfile, loadingData } = useAppStore();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const kpis = useMemo(
    () => calculateDashboardKPIs(projects, financeTransactions),
    [projects, financeTransactions]
  );

  const dateLabel = `${HARI_ID[now.getDay()]}, ${now.getDate()} ${BULAN_ID[now.getMonth()]} ${now.getFullYear()}`;
  const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} WIB`;

  if (loadingData) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] sm:text-[22px] font-bold text-white tracking-tight">
            Selamat Datang, {userProfile.displayName}
          </h1>
          <p className="text-[12.5px] text-slate-400 mt-0.5">
            Kelola proyek konstruksi dengan lebih mudah, cepat dan terintegrasi.
          </p>
        </div>

        {/* Date, Time & Weather Widget */}
        <div className="flex items-center gap-3 bg-[#081C30] border border-sky-400/15 rounded-[8px] px-3.5 py-2 self-start sm:self-auto shrink-0">
          <div className="text-right">
            <div className="text-[11.5px] font-medium text-slate-200">{dateLabel}</div>
            <div className="text-[12px] font-mono font-semibold text-amber-400 tabular-nums">{timeLabel}</div>
          </div>
          <div className="h-7 w-px bg-sky-400/15" />
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-amber-400" />
            <div>
              <div className="text-[12px] font-bold text-white tabular-nums">31°C</div>
              <div className="text-[10px] text-slate-400">Cerah</div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 1: 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <KPICard
          title="Proyek Aktif"
          value={String(kpis.activeProjectsCount)}
          trend="↗ 2 dari bulan lalu"
          trendType="up"
          icon={<FolderKanban className="w-4 h-4 text-amber-400" />}
          accentBg="bg-amber-500/15 border border-amber-500/25"
        />
        <KPICard
          title="Nilai Kontrak"
          value={formatRupiah(kpis.totalContractValue)}
          trend="↗ 12% dari bulan lalu"
          trendType="up"
          icon={<Briefcase className="w-4 h-4 text-emerald-400" />}
          accentBg="bg-emerald-500/15 border border-emerald-500/25"
        />
        <KPICard
          title="Progress Fisik"
          value={`${kpis.avgPhysicalProgress.toFixed(1).replace('.', ',')}%`}
          trend="↗ 5,2% dari bulan lalu"
          trendType="up"
          icon={<Activity className="w-4 h-4 text-sky-400" />}
          accentBg="bg-sky-500/15 border border-sky-500/25"
        />
        <KPICard
          title="Biaya Aktual"
          value={formatRupiah(kpis.totalActualCost)}
          trend="↗ 8% dari bulan lalu"
          trendType="warn"
          icon={<DollarSign className="w-4 h-4 text-rose-400" />}
          accentBg="bg-rose-500/15 border border-rose-500/25"
        />
        <KPICard
          title="Sisa Anggaran"
          value={formatRupiah(kpis.remainingBudget)}
          trend="↘ 6% dari bulan lalu"
          trendType="down"
          icon={<Wallet className="w-4 h-4 text-amber-400" />}
          accentBg="bg-amber-500/15 border border-amber-500/25"
        />
        <KPICard
          title="Profit / Loss"
          value={formatRupiah(kpis.profitLoss)}
          trend="↗ 3% dari bulan lalu"
          trendType="up"
          icon={<TrendingUp className="w-4 h-4 text-emerald-400" />}
          accentBg="bg-emerald-500/15 border border-emerald-500/25"
        />
      </div>

      {/* ROW 2: Progress Proyek | Kontrol Biaya | Status Proyek */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-5">
          <ProjectProgressChart />
        </div>
        <div className="lg:col-span-4">
          <CostControlChart />
        </div>
        <div className="lg:col-span-3">
          <ProjectStatusCard />
        </div>
      </div>

      {/* ROW 3: Proyek Terbaru | Deadline Mendatang + Aktivitas Terbaru | Snapshot Manpower */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-12 xl:col-span-6">
          <ProjectTable />
        </div>
        <div className="lg:col-span-6 xl:col-span-3 flex flex-col gap-3.5">
          <DeadlineList />
          <ActivityFeed />
        </div>
        <div className="lg:col-span-6 xl:col-span-3">
          <AttendanceWidget />
        </div>
      </div>
    </div>
  );
};
