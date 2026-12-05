import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Layers,
  Plus,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatCompactRupiah, formatTanggal } from '../utils/calculations';
import {
  buildSchedulesFromRab,
  buildWeeklyTimeGrid,
  computeProgressFromVolume,
  computeScheduleSummary,
  computeVolumeFromProgress,
  deriveScheduleStatus,
  diffDaysInclusive,
  isScheduleInLookAhead,
  normalizeScheduleWeights,
  shiftScheduleWeekRange,
  todayIsoDate,
} from '../utils/scheduleProgress';
import { EmptyState, Modal, ProgressBar, StatusBadge } from '../components/ui/CommonUI';
import type { ScheduleItem, ScheduleStatus } from '../types/erp';

export const SchedulePage: React.FC = () => {
  const {
    activeRoute,
    navigate,
    schedules,
    projects,
    rabItems,
    userProfile,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    syncSchedulesFromRab,
  } = useAppStore();

  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [lookAheadFilter, setLookAheadFilter] = useState<'All' | 'Overdue' | 'Berlangsung' | 'Segera Dimulai'>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ScheduleItem | null>(null);
  const [rabModalOpen, setRabModalOpen] = useState(false);
  const [rabMode, setRabMode] = useState<'category' | 'item'>('category');
  const [rabProjectId, setRabProjectId] = useState<string>(projects[0]?.id || '');
  const [rabStartDate, setRabStartDate] = useState<string>(projects[0]?.startDate || todayIsoDate());
  const [rabEndDate, setRabEndDate] = useState<string>(projects[0]?.endDate || todayIsoDate());
  const [rabPic, setRabPic] = useState<string>(projects[0]?.projectManager || userProfile.displayName || 'Fajar Ardianto');
  const [selectedRabKeys, setSelectedRabKeys] = useState<string[]>([]);
  const [syncingRab, setSyncingRab] = useState(false);

  const todayStr = todayIsoDate();

  const [form, setForm] = useState({
    projectId: projects[0]?.id || '',
    task: '',
    category: '',
    startDate: todayStr,
    endDate: todayStr,
    weightPct: '',
    targetVolume: '',
    completedVolume: '0',
    unit: '',
    progress: '0',
    dependency: '-',
    pic: userProfile.displayName || 'Fajar Ardianto',
    status: 'Not Started' as ScheduleStatus,
    notes: '',
  });

  useEffect(() => {
    if (!rabProjectId && projects[0]?.id) {
      setRabProjectId(projects[0].id);
      setRabStartDate(projects[0].startDate || todayStr);
      setRabEndDate(projects[0].endDate || todayStr);
      setRabPic(projects[0].projectManager || userProfile.displayName || 'Fajar Ardianto');
    }
  }, [projects, rabProjectId, todayStr, userProfile.displayName]);

  const filtered = useMemo(() => {
    return schedules
      .filter((s) => projectFilter === 'all' || s.projectId === projectFilter)
      .slice()
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [projectFilter, schedules]);

  const normalizedWeights = useMemo(() => normalizeScheduleWeights(filtered), [filtered]);
  const summary = useMemo(() => computeScheduleSummary(filtered, todayStr), [filtered, todayStr]);

  const selectedProjectObj = useMemo(
    () => (projectFilter === 'all' ? projects[0] : projects.find((p) => p.id === projectFilter)),
    [projectFilter, projects]
  );

  const weeklyGrid = useMemo(
    () => buildWeeklyTimeGrid(filtered, selectedProjectObj?.startDate, selectedProjectObj?.endDate, todayStr),
    [filtered, selectedProjectObj, todayStr]
  );

  const lookAheadItems = useMemo(() => {
    return filtered
      .map((item, idx) => ({
        item,
        normWeight: Math.round((normalizedWeights[idx] || 0) * 100) / 100,
        match: isScheduleInLookAhead(item, todayStr, 14),
      }))
      .filter((x) => x.match.inLookAhead)
      .filter((x) => lookAheadFilter === 'All' || x.match.reason === lookAheadFilter)
      .sort((a, b) => {
        const order = { Overdue: 0, Berlangsung: 1, 'Segera Dimulai': 2 };
        const diff =
          (order[a.match.reason || 'Segera Dimulai'] ?? 2) -
          (order[b.match.reason || 'Segera Dimulai'] ?? 2);
        return diff !== 0 ? diff : a.item.endDate.localeCompare(b.item.endDate);
      });
  }, [filtered, lookAheadFilter, normalizedWeights, todayStr]);

  // Gantt range for Master view
  const { minTime, spanTime } = useMemo(() => {
    if (filtered.length === 0) return { minTime: Date.now(), spanTime: 1000 * 60 * 60 * 24 * 60 };
    const starts = filtered.map((s) => new Date(s.startDate).getTime());
    const ends = filtered.map((s) => new Date(s.endDate).getTime());
    const minT = Math.min(...starts);
    const maxT = Math.max(...ends);
    return { minTime: minT, spanTime: Math.max(maxT - minT, 1000 * 60 * 60 * 24 * 7) };
  }, [filtered]);

  // Preview candidates for Tarik dari RAB modal
  const rabCandidates = useMemo(() => {
    if (!rabProjectId) return [];
    return buildSchedulesFromRab(rabItems, schedules, {
      projectId: rabProjectId,
      mode: rabMode,
      projectStartDate: rabStartDate || todayStr,
      projectEndDate: rabEndDate || rabStartDate || todayStr,
      defaultPic: rabPic || 'Fajar Ardianto',
    });
  }, [rabEndDate, rabItems, rabMode, rabPic, rabProjectId, rabStartDate, schedules, todayStr]);

  useEffect(() => {
    setSelectedRabKeys(
      rabCandidates.map((c) => (rabMode === 'category' ? c.category || c.task : c.rabItemId || c.task))
    );
  }, [rabCandidates, rabMode]);

  const openRabSyncModal = () => {
    const targetId = projectFilter !== 'all' ? projectFilter : projects[0]?.id || '';
    const targetProj = projects.find((p) => p.id === targetId);
    setRabProjectId(targetId);
    setRabStartDate(targetProj?.startDate || todayStr);
    setRabEndDate(targetProj?.endDate || targetProj?.startDate || todayStr);
    setRabPic(targetProj?.projectManager || userProfile.displayName || 'Fajar Ardianto');
    setRabModalOpen(true);
  };

  const openAddModal = () => {
    const targetId = projectFilter !== 'all' ? projectFilter : projects[0]?.id || '';
    const targetProj = projects.find((p) => p.id === targetId);
    setEditingItem(null);
    setForm({
      projectId: targetId,
      task: '',
      category: '',
      startDate: targetProj?.startDate || todayStr,
      endDate: targetProj?.endDate || todayStr,
      weightPct: '',
      targetVolume: '',
      completedVolume: '0',
      unit: '',
      progress: '0',
      dependency: '-',
      pic: targetProj?.projectManager || userProfile.displayName || 'Fajar Ardianto',
      status: 'Not Started',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (item: ScheduleItem) => {
    setEditingItem(item);
    setForm({
      projectId: item.projectId,
      task: item.task,
      category: item.category || '',
      startDate: item.startDate,
      endDate: item.endDate,
      weightPct: item.weightPct !== undefined ? String(item.weightPct) : '',
      targetVolume: item.targetVolume !== undefined ? String(item.targetVolume) : '',
      completedVolume: item.completedVolume !== undefined ? String(item.completedVolume) : '0',
      unit: item.unit || '',
      progress: String(item.progress),
      dependency: item.dependency || '-',
      pic: item.pic,
      status: item.status,
      notes: item.notes || '',
    });
    setModalOpen(true);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.task.trim()) return;
    const duration = diffDaysInclusive(form.startDate, form.endDate);
    const targetVol = form.targetVolume.trim() !== '' ? Math.max(0, Number(form.targetVolume) || 0) : undefined;
    const completedVol =
      form.completedVolume.trim() !== '' ? Math.max(0, Number(form.completedVolume) || 0) : undefined;
    const progress =
      targetVol && targetVol > 0 && completedVol !== undefined
        ? computeProgressFromVolume(completedVol, targetVol)
        : Math.min(100, Math.max(0, Number(form.progress) || 0));

    const payload: Omit<ScheduleItem, 'id' | 'ownerId'> = {
      projectId: form.projectId || projects[0]?.id || '',
      task: form.task.trim(),
      category: form.category.trim() || undefined,
      startDate: form.startDate,
      endDate: form.endDate,
      duration,
      progress,
      weightPct: form.weightPct.trim() !== '' ? Math.min(100, Math.max(0, Number(form.weightPct) || 0)) : undefined,
      targetVolume: targetVol,
      completedVolume: completedVol,
      unit: form.unit.trim() || undefined,
      dependency: form.dependency.trim() || '-',
      pic: form.pic.trim() || 'Fajar Ardianto',
      status: form.status,
      scheduleType: 'Master',
      notes: form.notes.trim() || undefined,
    };

    if (editingItem) {
      await updateSchedule(editingItem.id, payload);
    } else {
      await addSchedule(payload);
    }
    setModalOpen(false);
    setEditingItem(null);
  };

  const handleConfirmRabSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rabProjectId) return;
    setSyncingRab(true);
    try {
      await syncSchedulesFromRab(rabProjectId, rabMode, {
        startDate: rabStartDate,
        endDate: rabEndDate,
        pic: rabPic,
        selectedKeys: selectedRabKeys,
      });
      setRabModalOpen(false);
    } finally {
      setSyncingRab(false);
    }
  };

  const handleInlineProgressChange = async (item: ScheduleItem, nextProgressRaw: number) => {
    const nextProgress = Math.min(100, Math.max(0, Math.round(nextProgressRaw * 10) / 10));
    const nextStatus = deriveScheduleStatus(nextProgress, item.endDate, todayStr, item.status);
    const patch: Partial<ScheduleItem> = {
      progress: nextProgress,
      status: nextStatus,
    };
    if (item.targetVolume && item.targetVolume > 0) {
      patch.completedVolume = computeVolumeFromProgress(nextProgress, item.targetVolume);
    }
    await updateSchedule(item.id, patch);
  };

  const handleInlineVolumeChange = async (item: ScheduleItem, nextVolumeRaw: number) => {
    const target = Math.max(0, Number(item.targetVolume) || 0);
    const nextCompleted = Math.max(0, Number(nextVolumeRaw) || 0);
    const nextProgress = target > 0 ? computeProgressFromVolume(nextCompleted, target) : item.progress;
    const nextStatus = deriveScheduleStatus(nextProgress, item.endDate, todayStr, item.status);
    await updateSchedule(item.id, {
      completedVolume: nextCompleted,
      progress: nextProgress,
      status: nextStatus,
    });
  };

  const toggleRabKey = (key: string) => {
    setSelectedRabKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">
            {activeRoute === 'schedule-weekly'
              ? 'Time Schedule Mingguan (Grid M1..Mn)'
              : activeRoute === 'schedule-lookahead'
              ? 'Look-Ahead Schedule (14 Hari)'
              : 'Master Schedule & Gantt Chart'}
          </h1>
          <p className="text-[12.5px] text-slate-400">
            Terintegrasi langsung dengan RAB (bobot otomatis), matriks minggu kontraktor, dan filter kerja lapangan 2 minggu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter proyek schedule"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="bg-[#081C30] border border-sky-400/20 rounded-[7px] px-3 py-2 text-[12px] text-white"
          >
            <option value="all">Semua Proyek</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openRabSyncModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#0B253E] hover:bg-[#103252] border border-sky-400/35 text-sky-300 text-[12px] font-semibold whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            Tarik dari RAB
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Jadwal
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Master Schedule', route: 'schedule-master' as const, icon: Calendar },
            { label: 'Grid Mingguan (M1..Mn)', route: 'schedule-weekly' as const, icon: Table2 },
            { label: `Look-Ahead 2 Minggu (${summary.lookAheadCount})`, route: 'schedule-lookahead' as const, icon: Clock },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.route}
                type="button"
                onClick={() => navigate(t.route)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium border transition-colors ${
                  activeRoute === t.route
                    ? 'bg-[#EA7818] text-white border-[#EA7818] font-semibold'
                    : 'bg-[#081C30] text-slate-300 border-sky-400/15 hover:border-sky-400/35'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => navigate('progress-weekly')}
          className="text-[12px] text-sky-400 hover:text-sky-300 font-medium"
        >
          Lihat Kurva-S Otomatis →
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Aktivitas & Total Bobot</div>
          <div className="text-[18px] font-bold text-white font-mono tabular-nums mt-0.5">
            {summary.taskCount} <span className="text-[12px] font-normal text-slate-400">Item</span>
          </div>
          <div className="text-[11px] text-sky-400 font-mono tabular-nums mt-0.5">
            Bobot Tersimpan: {summary.rawWeightPct}% (Dinormalisasi 100%)
          </div>
        </div>

        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Target Rencana (Planned)</div>
          <div className="text-[18px] font-bold text-sky-400 font-mono tabular-nums mt-0.5">
            {summary.plannedPct}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Akumulasi bobot per hari ini</div>
        </div>

        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Realisasi Berbobot (Actual)</div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-[18px] font-bold text-amber-400 font-mono tabular-nums">
              {summary.actualPct}%
            </span>
            <span
              className={`text-[11px] font-mono tabular-nums font-semibold ${
                summary.deviationPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              ({summary.deviationPct >= 0 ? `+${summary.deviationPct}%` : `${summary.deviationPct}%`})
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {summary.completedCount}/{summary.taskCount} selesai
          </div>
        </div>

        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Fokus Lapangan (Look-Ahead)</div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-[18px] font-bold text-white font-mono tabular-nums">
              {summary.lookAheadCount}
            </span>
            {summary.delayedCount > 0 && (
              <span className="text-[11px] text-rose-400 font-semibold">
                {summary.delayedCount} Terlambat
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Aktif 14 hari + overdue</div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-8">
          <EmptyState
            title="Belum Ada Jadwal Pekerjaan"
            description="Tarik item atau kategori pekerjaan langsung dari RAB agar bobot (%), volume target, dan Kurva-S terbentuk otomatis."
            actionLabel="Tarik dari RAB Sekarang"
            onAction={openRabSyncModal}
          />
        </div>
      ) : activeRoute === 'schedule-weekly' ? (
        /* GRID MINGGUAN M1..Mn */
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-hidden">
          <div className="px-4 py-3 border-b border-sky-400/15 flex flex-wrap items-center justify-between gap-2 bg-[#061627]">
            <div>
              <h3 className="text-[13.5px] font-semibold text-white flex items-center gap-2">
                <Table2 className="w-4 h-4 text-amber-400" />
                Time Schedule Mingguan (Matriks Bobot Rencana vs Realisasi)
              </h3>
              <p className="text-[11px] text-slate-400">
                Klik sel minggu (M1..M{weeklyGrid.weeks.length}) untuk menggeser atau memendekkan durasi jadwal pekerjaan secara langsung.
              </p>
            </div>
            <span className="text-[11px] font-mono text-sky-400 bg-sky-500/10 border border-sky-400/20 px-2.5 py-1 rounded-[5px]">
              Total {weeklyGrid.weeks.length} Minggu
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-[#061627] border-b border-sky-400/20 text-slate-300">
                  <th className="sticky left-0 z-20 bg-[#061627] py-2.5 px-3 min-w-[220px] border-r border-sky-400/15">
                    Uraian Pekerjaan
                  </th>
                  <th className="py-2.5 px-2.5 text-right min-w-[68px] border-r border-sky-400/10">Bobot</th>
                  <th className="py-2.5 px-2.5 text-right min-w-[64px] border-r border-sky-400/15">Prog</th>
                  {weeklyGrid.weeks.map((w) => {
                    const isCurrent = w.startDate <= todayStr && todayStr <= w.endDate;
                    return (
                      <th
                        key={w.label}
                        className={`py-2 px-1.5 text-center min-w-[66px] border-r border-sky-400/10 ${
                          isCurrent ? 'bg-amber-500/15 text-amber-300' : ''
                        }`}
                      >
                        <div className="font-mono font-bold">{w.label}</div>
                        <div className="text-[9.5px] font-normal text-slate-400 whitespace-nowrap">
                          {w.shortRange}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {weeklyGrid.rows.map((row) => (
                  <tr key={row.item.id} className="hover:bg-[#0C2540]/50">
                    <td className="sticky left-0 z-10 bg-[#081C30] py-2 px-3 border-r border-sky-400/15">
                      <div className="font-medium text-white truncate max-w-[210px]" title={row.item.task}>
                        {row.item.task}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate max-w-[210px]">
                        {row.item.category || row.item.pic}
                      </div>
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums text-sky-300 border-r border-sky-400/10">
                      {row.normalizedWeight.toFixed(1)}%
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums text-amber-300 border-r border-sky-400/15">
                      {row.item.progress}%
                    </td>
                    {weeklyGrid.weeks.map((w) => {
                      const val = row.weeklyPlanned[w.weekIndex] || 0;
                      const isActive = w.weekIndex >= row.startWeekIndex && w.weekIndex <= row.endWeekIndex;
                      return (
                        <td
                          key={w.label}
                          className="p-1 text-center border-r border-sky-400/10 align-middle"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const next = shiftScheduleWeekRange(row, w, weeklyGrid.weeks, todayStr);
                              void updateSchedule(row.item.id, next);
                            }}
                            title={
                              isActive
                                ? `${w.label}: ${val.toFixed(2)}% (Klik untuk ubah rentang)`
                                : `Klik untuk perluas ke ${w.label}`
                            }
                            className={`w-full h-7 rounded-[4px] font-mono tabular-nums text-[10.5px] transition-colors ${
                              isActive
                                ? row.item.progress >= 100
                                  ? 'bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-semibold'
                                  : row.item.status === 'Delayed'
                                  ? 'bg-rose-500/25 border border-rose-400/45 text-rose-200 font-semibold'
                                  : 'bg-sky-500/25 border border-sky-400/45 text-sky-200 font-semibold'
                                : 'hover:bg-sky-400/10 text-slate-600'
                            }`}
                          >
                            {isActive ? (val > 0 ? val.toFixed(1) : '•') : ''}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#061627] border-t border-sky-400/25 text-slate-200 font-semibold">
                  <td colSpan={3} className="sticky left-0 z-10 bg-[#061627] py-2 px-3 border-r border-sky-400/15">
                    Rencana Mingguan (%)
                  </td>
                  {weeklyGrid.weeklyPlannedTotals.map((val, idx) => (
                    <td
                      key={weeklyGrid.weeks[idx].label}
                      className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-300 border-r border-sky-400/10"
                    >
                      {val.toFixed(1)}%
                    </td>
                  ))}
                </tr>
                <tr className="bg-[#051424] border-t border-sky-400/15 text-sky-400 font-semibold">
                  <td colSpan={3} className="sticky left-0 z-10 bg-[#051424] py-2 px-3 border-r border-sky-400/15">
                    Kumulatif Rencana (%)
                  </td>
                  {weeklyGrid.cumulativePlanned.map((val, idx) => (
                    <td
                      key={weeklyGrid.weeks[idx].label}
                      className="py-2 px-1.5 text-center font-mono tabular-nums border-r border-sky-400/10"
                    >
                      {val.toFixed(1)}%
                    </td>
                  ))}
                </tr>
                <tr className="bg-[#04111E] border-t border-sky-400/15 text-amber-400 font-semibold">
                  <td colSpan={3} className="sticky left-0 z-10 bg-[#04111E] py-2 px-3 border-r border-sky-400/15">
                    Kumulatif Realisasi (%)
                  </td>
                  {weeklyGrid.cumulativeActual.map((val, idx) => (
                    <td
                      key={weeklyGrid.weeks[idx].label}
                      className="py-2 px-1.5 text-center font-mono tabular-nums border-r border-sky-400/10"
                    >
                      {val === null ? '—' : `${val.toFixed(1)}%`}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : activeRoute === 'schedule-lookahead' ? (
        /* LOOK-AHEAD 2 MINGGU */
        <div className="space-y-3">
          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12.5px] text-slate-300">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>
                Menampilkan pekerjaan aktif hingga <strong>14 hari ke depan</strong> beserta pekerjaan yang melewati batas waktu.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Overdue', 'Berlangsung', 'Segera Dimulai'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setLookAheadFilter(statusKey)}
                  className={`px-2.5 py-1 rounded-[5px] text-[11px] font-medium border ${
                    lookAheadFilter === statusKey
                      ? 'bg-[#EA7818] text-white border-[#EA7818]'
                      : 'bg-[#041526] text-slate-300 border-sky-400/20'
                  }`}
                >
                  {statusKey === 'All' ? 'Semua' : statusKey}
                </button>
              ))}
            </div>
          </div>

          {lookAheadItems.length === 0 ? (
            <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-8 text-center text-[13px] text-slate-400">
              Tidak ada pekerjaan aktif dalam jendela 14 hari ke depan untuk filter ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {lookAheadItems.map(({ item, normWeight, match }) => {
                const proj = projects.find((p) => p.id === item.projectId);
                const hasVolume = Boolean(item.targetVolume && item.targetVolume > 0);
                return (
                  <div
                    key={item.id}
                    className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-semibold inline-flex items-center gap-1 ${
                              match.reason === 'Overdue'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                                : match.reason === 'Berlangsung'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                            }`}
                          >
                            {match.reason === 'Overdue' ? (
                              <AlertTriangle className="w-3 h-3" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" />
                            )}
                            {match.reason}
                          </span>
                          {item.category && (
                            <span className="text-[10.5px] text-slate-300 bg-[#041526] border border-sky-400/20 px-2 py-0.5 rounded-[4px]">
                              {item.category}
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-amber-400">
                            Bobot {normWeight.toFixed(1)}%
                          </span>
                        </div>
                        <h4 className="text-[14px] font-semibold text-white mt-1.5">{item.task}</h4>
                        <div className="text-[11.5px] text-slate-400 mt-0.5">
                          {proj?.name} · {formatTanggal(item.startDate)} – {formatTanggal(item.endDate)} · PIC: {item.pic}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <StatusBadge status={item.status} />
                        <select
                          aria-label={`Ubah status ${item.task}`}
                          value={item.status}
                          onChange={(e) =>
                            void updateSchedule(item.id, { status: e.target.value as ScheduleStatus })
                          }
                          className="bg-[#041526] border border-sky-400/20 rounded-[5px] px-2.5 py-1 text-[11px] text-white"
                        >
                          <option value="Not Started">Not Started</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Delayed">Delayed</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-2 border-t border-sky-400/10">
                      {hasVolume && (
                        <div className="md:col-span-4">
                          <label className="block text-[10.5px] text-slate-400 mb-1">
                            Volume Terpasang ({item.unit || 'unit'})
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              aria-label={`Volume terpasang ${item.task}`}
                              value={item.completedVolume ?? 0}
                              onChange={(e) =>
                                void handleInlineVolumeChange(item, Number(e.target.value) || 0)
                              }
                              className="w-28 bg-[#041526] border border-sky-400/25 rounded-[5px] px-2.5 py-1.5 text-[12px] text-white font-mono tabular-nums"
                            />
                            <span className="text-[11.5px] text-slate-400 font-mono tabular-nums">
                              / {item.targetVolume} {item.unit || ''}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className={hasVolume ? 'md:col-span-4' : 'md:col-span-6'}>
                        <div className="flex items-center justify-between text-[10.5px] text-slate-400 mb-1">
                          <span>Progress Pekerjaan</span>
                          <span className="font-mono text-amber-400 font-semibold">{item.progress}%</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            aria-label={`Slider progress ${item.task}`}
                            value={item.progress}
                            onChange={(e) => void handleInlineProgressChange(item, Number(e.target.value))}
                            className="w-full accent-[#EA7818]"
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.5}
                            aria-label={`Input progress ${item.task}`}
                            value={item.progress}
                            onChange={(e) => void handleInlineProgressChange(item, Number(e.target.value))}
                            className="w-16 bg-[#041526] border border-sky-400/25 rounded-[5px] px-2 py-1 text-[12px] text-white font-mono tabular-nums"
                          />
                        </div>
                      </div>

                      <div className={hasVolume ? 'md:col-span-4' : 'md:col-span-6'}>
                        <label className="block text-[10.5px] text-slate-400 mb-1">Catatan Lapangan</label>
                        <input
                          type="text"
                          defaultValue={item.notes || ''}
                          placeholder="Catat kendala / progres hari ini..."
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (val !== (item.notes || '')) {
                              void updateSchedule(item.id, { notes: val });
                            }
                          }}
                          className="w-full bg-[#041526] border border-sky-400/20 rounded-[5px] px-2.5 py-1.5 text-[11.5px] text-slate-200"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* MASTER SCHEDULE & GANTT */
        <>
          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[13.5px] font-semibold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-400" />
                Gantt Timeline Pekerjaan
              </h3>
              <span className="text-[11px] text-slate-400">
                Menampilkan {filtered.length} aktivitas terjadwal
              </span>
            </div>

            <div className="space-y-2.5">
              {filtered.map((s, idx) => {
                const start = new Date(s.startDate).getTime();
                const end = new Date(s.endDate).getTime();
                const leftPct = Math.max(0, Math.min(92, ((start - minTime) / spanTime) * 100));
                const widthPct = Math.max(8, Math.min(100 - leftPct, ((end - start) / spanTime) * 100));
                const barCls =
                  s.status === 'Completed'
                    ? 'bg-emerald-500'
                    : s.status === 'Delayed'
                    ? 'bg-rose-500'
                    : 'bg-sky-500';
                const proj = projects.find((p) => p.id === s.projectId);
                const weightLabel = (normalizedWeights[idx] || 0).toFixed(1);

                return (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-[7px] bg-[#061627] border border-sky-400/10 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                  >
                    <div className="md:col-span-4 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[12.5px] font-semibold text-white truncate">{s.task}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/20 shrink-0">
                          {weightLabel}%
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {proj?.name} {s.category ? `· ${s.category}` : ''} · PIC: {s.pic}
                      </div>
                    </div>

                    <div className="md:col-span-6">
                      <div className="h-6 w-full bg-[#041526] rounded-[5px] border border-sky-400/10 relative overflow-hidden">
                        <div
                          className={`absolute top-1 bottom-1 rounded-[4px] ${barCls}/35 border border-white/20 flex items-center px-1.5`}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        >
                          <div className={`h-1.5 rounded-full ${barCls}`} style={{ width: `${s.progress}%` }} />
                        </div>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400 mt-1 tabular-nums">
                        <span>{formatTanggal(s.startDate)}</span>
                        <span>
                          {s.duration} hari ({s.progress}%)
                        </span>
                        <span>{formatTanggal(s.endDate)}</span>
                      </div>
                    </div>

                    <div className="md:col-span-2 flex items-center justify-end gap-2">
                      <StatusBadge status={s.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px] text-[12px]">
              <thead>
                <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <th className="py-3 px-4">Pekerjaan</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3 text-right">Bobot</th>
                  <th className="py-3 px-3">Volume Terpasang</th>
                  <th className="py-3 px-3 w-36">Progress</th>
                  <th className="py-3 px-3">Durasi</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {filtered.map((s, idx) => {
                  const hasVol = Boolean(s.targetVolume && s.targetVolume > 0);
                  return (
                    <tr key={s.id} className="hover:bg-[#0C2540]/50">
                      <td className="py-2.5 px-4">
                        <div className="text-white font-medium">{s.task}</div>
                        <div className="text-[10.5px] text-slate-400">PIC: {s.pic}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{s.category || '-'}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-300 font-semibold">
                        {(normalizedWeights[idx] || 0).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3">
                        {hasVol ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              aria-label={`Volume ${s.task}`}
                              value={s.completedVolume ?? 0}
                              onChange={(e) => void handleInlineVolumeChange(s, Number(e.target.value) || 0)}
                              className="w-20 bg-[#041526] border border-sky-400/20 rounded px-2 py-1 text-[11px] text-white font-mono tabular-nums"
                            />
                            <span className="text-[11px] text-slate-400 font-mono tabular-nums whitespace-nowrap">
                              / {s.targetVolume} {s.unit}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-[11px]">Berbasis %</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <ProgressBar
                              value={s.progress}
                              color={s.status === 'Delayed' ? 'red' : 'blue'}
                              showLabel
                            />
                          </div>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            aria-label={`Progress ${s.task}`}
                            value={s.progress}
                            onChange={(e) => void handleInlineProgressChange(s, Number(e.target.value) || 0)}
                            className="w-14 bg-[#041526] border border-sky-400/20 rounded px-1.5 py-0.5 text-[11px] text-white font-mono tabular-nums"
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-300">{s.duration} hr</td>
                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`Ubah status ${s.task}`}
                          value={s.status}
                          onChange={(e) =>
                            void updateSchedule(s.id, { status: e.target.value as ScheduleStatus })
                          }
                          className="bg-[#041526] border border-sky-400/20 rounded px-2 py-1 text-[11px] text-white"
                        >
                          <option value="Not Started">Not Started</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Delayed">Delayed</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          aria-label={`Edit ${s.task}`}
                          className="p-1.5 rounded-[5px] text-sky-400 hover:bg-sky-500/15 mr-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteSchedule(s.id)}
                          aria-label={`Hapus ${s.task}`}
                          className="p-1.5 rounded-[5px] text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modal Tambah / Edit Jadwal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        title={editingItem ? 'Edit Jadwal Pekerjaan' : 'Tambah Jadwal Pekerjaan'}
      >
        <form onSubmit={(e) => void handleSaveSchedule(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kategori Pekerjaan</label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="mis: Struktur / Arsitektur"
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Nama Pekerjaan *</label>
            <input
              required
              value={form.task}
              onChange={(e) => setForm({ ...form, task: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tanggal Selesai</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Bobot RAB (%)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={form.weightPct}
                onChange={(e) => setForm({ ...form, weightPct: e.target.value })}
                placeholder="Otomatis jika kosong"
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Progress (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={form.progress}
                onChange={(e) => setForm({ ...form, progress: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Target Volume (opsional)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={form.targetVolume}
                onChange={(e) => setForm({ ...form, targetVolume: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Satuan (mis: m2, m3)</label>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">PIC</label>
              <input
                value={form.pic}
                onChange={(e) => setForm({ ...form, pic: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ScheduleStatus })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Delayed">Delayed</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setEditingItem(null);
              }}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              {editingItem ? 'Simpan Perubahan' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tarik dari RAB */}
      <Modal open={rabModalOpen} onClose={() => setRabModalOpen(false)} title="Tarik Jadwal & Bobot dari RAB">
        <form onSubmit={(e) => void handleConfirmRabSync(e)} className="space-y-3.5 text-[12.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Pilih Proyek RAB</label>
              <select
                aria-label="Pilih proyek RAB"
                value={rabProjectId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const p = projects.find((x) => x.id === nextId);
                  setRabProjectId(nextId);
                  if (p) {
                    setRabStartDate(p.startDate || todayStr);
                    setRabEndDate(p.endDate || p.startDate || todayStr);
                    setRabPic(p.projectManager || userProfile.displayName || 'Fajar Ardianto');
                  }
                }}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">PIC Penanggung Jawab</label>
              <input
                value={rabPic}
                onChange={(e) => setRabPic(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRabMode('category')}
              className={`p-3 rounded-[7px] text-left border transition-colors ${
                rabMode === 'category'
                  ? 'bg-sky-500/15 border-sky-400 text-white'
                  : 'bg-[#041526] border-sky-400/20 text-slate-300'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" /> Per Kategori RAB
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Ringkas untuk Time Schedule Mingguan & Kurva-S eksekutif.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setRabMode('item')}
              className={`p-3 rounded-[7px] text-left border transition-colors ${
                rabMode === 'item'
                  ? 'bg-sky-500/15 border-sky-400 text-white'
                  : 'bg-[#041526] border-sky-400/20 text-slate-300'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" /> Per Item RAB
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Detail dengan target volume lapangan (m2/m3/kg) per baris.
              </div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Mulai Proyek</label>
              <input
                type="date"
                value={rabStartDate}
                onChange={(e) => setRabStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Selesai Proyek</label>
              <input
                type="date"
                value={rabEndDate}
                onChange={(e) => setRabEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
          </div>

          <div className="border border-sky-400/15 rounded-[7px] bg-[#041526] p-3 max-h-56 overflow-y-auto space-y-1.5">
            {rabCandidates.length === 0 ? (
              <div className="text-[12px] text-slate-400 text-center py-4">
                Belum ada item RAB baru yang bisa ditarik untuk proyek & mode ini (pastikan proyek sudah memiliki item RAB).
              </div>
            ) : (
              rabCandidates.map((cand) => {
                const key = rabMode === 'category' ? cand.category || cand.task : cand.rabItemId || cand.task;
                const checked = selectedRabKeys.includes(key);
                return (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 p-2 rounded-[5px] hover:bg-[#081C30] cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRabKey(key)}
                        className="accent-[#EA7818]"
                      />
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">{cand.task}</div>
                        <div className="text-[10.5px] text-slate-400">
                          {cand.startDate} – {cand.endDate}
                          {rabMode === 'item' && cand.targetVolume ? ` · ${cand.targetVolume} ${cand.unit}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-sky-300 font-semibold">{cand.weightPct ?? 0}%</div>
                      {cand.budgetAmount ? (
                        <div className="text-[10px] text-slate-400">{formatCompactRupiah(cand.budgetAmount)}</div>
                      ) : null}
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRabModalOpen(false)}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={syncingRab || selectedRabKeys.length === 0}
              className="px-4 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] disabled:opacity-50 text-white font-semibold"
            >
              {syncingRab ? 'Menyinkronkan...' : `Sinkronkan ${selectedRabKeys.length} Pekerjaan`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
