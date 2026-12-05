import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Plus, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../context/AppStoreContext';
import { formatTanggal } from '../utils/calculations';
import {
  buildAutoProgressSCurve,
  computeScheduleSummary,
  computeTaskPlannedProgressAtDate,
  normalizeScheduleWeights,
  todayIsoDate,
} from '../utils/scheduleProgress';
import { Modal, ProgressBar, StatusBadge } from '../components/ui/CommonUI';

export const ProgressPage: React.FC = () => {
  const { activeRoute, navigate, canAccess, canWrite, projects, schedules, progressUpdates, addProgressUpdate } = useAppStore();
  const canModifyProgress = canWrite('progress');
  const canViewSchedule = canAccess('schedule');
  const [selectedProject, setSelectedProject] = useState<string>(projects[0]?.id || 'all');
  const [periodFilter, setPeriodFilter] = useState<'Daily' | 'Weekly' | 'Monthly'>(
    activeRoute === 'progress-weekly' ? 'Weekly' : 'Monthly'
  );
  const [modalOpen, setModalOpen] = useState(false);

  const todayStr = todayIsoDate();

  useEffect(() => {
    if (activeRoute === 'progress-weekly') setPeriodFilter('Weekly');
    else if (activeRoute === 'progress-project') setPeriodFilter('Monthly');
  }, [activeRoute]);

  const activeProjectObj = useMemo(
    () => (selectedProject === 'all' ? undefined : projects.find((p) => p.id === selectedProject)),
    [projects, selectedProject]
  );

  const projectSchedules = useMemo(
    () =>
      (selectedProject === 'all'
        ? schedules
        : schedules.filter((s) => s.projectId === selectedProject)
      )
        .slice()
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [schedules, selectedProject]
  );

  const scheduleSummary = useMemo(
    () => computeScheduleSummary(projectSchedules, todayStr),
    [projectSchedules, todayStr]
  );
  const normalizedWeights = useMemo(
    () => normalizeScheduleWeights(projectSchedules),
    [projectSchedules]
  );

  const [form, setForm] = useState({
    projectId: projects[0]?.id || '',
    periodType: 'Monthly' as 'Daily' | 'Weekly' | 'Monthly',
    periodLabel: 'M1',
    planned: '0',
    actual: '0',
    date: todayStr,
    notes: '',
  });

  const openLogModal = () => {
    const pid = selectedProject !== 'all' ? selectedProject : projects[0]?.id || '';
    const sum = computeScheduleSummary(
      schedules.filter((s) => (pid ? s.projectId === pid : true)),
      todayStr
    );
    setForm({
      projectId: pid,
      periodType: periodFilter,
      periodLabel: periodFilter === 'Weekly' ? 'M1' : 'Bulan Ini',
      planned: String(sum.plannedPct),
      actual: String(sum.actualPct),
      date: todayStr,
      notes: '',
    });
    setModalOpen(true);
  };

  const sCurveData = useMemo(() => {
    if (periodFilter === 'Daily') {
      const dailyLogs = progressUpdates.filter(
        (u) => u.periodType === 'Daily' && (selectedProject === 'all' || u.projectId === selectedProject)
      );
      return dailyLogs.map((u) => ({
        month: u.periodLabel,
        label: u.periodLabel,
        planned: u.planned,
        actual: u.actual,
      }));
    }
    return buildAutoProgressSCurve(
      schedules,
      progressUpdates,
      periodFilter,
      selectedProject,
      activeProjectObj?.startDate,
      activeProjectObj?.endDate,
      todayStr
    );
  }, [activeProjectObj, periodFilter, progressUpdates, schedules, selectedProject, todayStr]);

  const filteredLogs = useMemo(() => {
    return progressUpdates
      .filter((u) => (selectedProject === 'all' || u.projectId === selectedProject) && u.periodType === periodFilter)
      .slice()
      .reverse();
  }, [periodFilter, progressUpdates, selectedProject]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await addProgressUpdate({
      projectId: form.projectId || projects[0]?.id || '',
      periodType: form.periodType,
      periodLabel: form.periodLabel.trim() || 'M1',
      planned: Math.min(100, Math.max(0, Number(form.planned) || 0)),
      actual: Math.min(100, Math.max(0, Number(form.actual) || 0)),
      date: form.date,
      notes: form.notes.trim(),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Progress Fisik & Kurva-S (S-Curve)</h1>
          <p className="text-[12.5px] text-slate-400">
            Kurva-S dihitung otomatis dari bobot pekerjaan RAB & progres lapangan, tersinkron ke Dashboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter proyek progress"
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="bg-[#081C30] border border-sky-400/20 rounded-[7px] px-3 py-2 text-[12px] text-white"
          >
            <option value="all">Semua Proyek</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {canModifyProgress && (
            <button
              type="button"
              onClick={openLogModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
            >
              <Plus className="w-4 h-4" /> Catat Snapshot Progress
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip from weighted schedule */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Target Rencana (Planned)</div>
          <div className="text-[18px] font-bold text-sky-400 font-mono tabular-nums mt-0.5">
            {scheduleSummary.plannedPct}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Akumulasi bobot jadwal</div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Realisasi Fisik (Actual)</div>
          <div className="text-[18px] font-bold text-amber-400 font-mono tabular-nums mt-0.5">
            {scheduleSummary.actualPct}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Dari {scheduleSummary.taskCount} item jadwal</div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Deviasi Proyek</div>
          <div
            className={`text-[18px] font-bold font-mono tabular-nums mt-0.5 ${
              scheduleSummary.deviationPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {scheduleSummary.deviationPct >= 0
              ? `+${scheduleSummary.deviationPct}%`
              : `${scheduleSummary.deviationPct}%`}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {scheduleSummary.deviationPct >= 0 ? 'Lebih cepat / sesuai rencana' : 'Perlu percepatan lapangan'}
          </div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Penyelesaian Item</div>
          <div className="text-[18px] font-bold text-white font-mono tabular-nums mt-0.5">
            {scheduleSummary.completedCount} / {scheduleSummary.taskCount}
          </div>
          {canViewSchedule && (
            <button
              type="button"
              onClick={() => navigate('schedule-weekly')}
              className="text-[11px] text-sky-400 hover:text-sky-300 mt-0.5 inline-flex items-center gap-1"
            >
              <Calendar className="w-3 h-3" /> Update di Grid Mingguan →
            </button>
          )}
        </div>
      </div>

      {/* S-Curve Chart */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-[14px] font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              Kurva-S (S-Curve): Planned vs Actual
            </h3>
            <p className="text-[11px] text-slate-400">
              {projectSchedules.length > 0 && periodFilter !== 'Daily'
                ? 'Dihitung otomatis dari bobot (%) dan realisasi jadwal pekerjaan.'
                : 'Menampilkan catatan progress manual berdasarkan periode.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(['Weekly', 'Monthly', 'Daily'] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setPeriodFilter(pt)}
                className={`px-2.5 py-1 rounded-[5px] text-[11px] font-medium border ${
                  periodFilter === pt
                    ? 'bg-[#EA7818] text-white border-[#EA7818]'
                    : 'bg-[#041526] text-slate-300 border-sky-400/20'
                }`}
              >
                {pt === 'Weekly' ? 'Mingguan (M1..Mn)' : pt === 'Monthly' ? 'Bulanan' : 'Log Harian'}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[270px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sCurveData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="gradActual" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(56,189,248,0.1)" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#051526',
                  border: '1px solid rgba(56,189,248,0.25)',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(value, name) => [
                  value === null || value === undefined ? '—' : `${Number(value)}%`,
                  name === 'planned' ? 'Planned (%)' : 'Actual (%)',
                ]}
              />
              <Area
                type="monotone"
                dataKey="planned"
                name="Planned (%)"
                stroke="#3B82F6"
                fillOpacity={0}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="actual"
                name="Actual (%)"
                stroke="#F59E0B"
                fill="url(#gradActual)"
                strokeWidth={2.5}
                connectNulls={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Breakdown Progress Berbobot Schedule */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
        <div className="px-4 py-3 border-b border-sky-400/15 flex items-center justify-between bg-[#061627]">
          <h3 className="text-[13.5px] font-semibold text-white">
            Breakdown Kontribusi Progress Berbobot (RAB & Schedule)
          </h3>
          {canViewSchedule && (
            <button
              type="button"
              onClick={() => navigate('schedule-lookahead')}
              className="text-[11.5px] text-sky-400 hover:text-sky-300 font-medium"
            >
              Update Progres di Look-Ahead →
            </button>
          )}
        </div>

        {projectSchedules.length === 0 ? (
          <div className="p-6 text-center text-[12.5px] text-slate-400">
            Belum ada jadwal pekerjaan untuk proyek ini. Tarik pekerjaan dari RAB di modul Schedule untuk mengaktifkan Kurva-S berbobot otomatis.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[780px] text-[12px]">
            <thead>
              <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                <th className="py-2.5 px-4">Pekerjaan</th>
                <th className="py-2.5 px-3">Kategori</th>
                <th className="py-2.5 px-3 text-right">Bobot RAB</th>
                <th className="py-2.5 px-3 text-right">Target Planned</th>
                <th className="py-2.5 px-3 w-36">Realisasi Item</th>
                <th className="py-2.5 px-3 text-right">Kontribusi Proyek</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-400/10">
              {projectSchedules.map((s, idx) => {
                const normW = normalizedWeights[idx] || 0;
                const plannedAtToday = computeTaskPlannedProgressAtDate(s, todayStr);
                const contribution = Math.round(((normW * s.progress) / 100) * 100) / 100;
                return (
                  <tr key={s.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-2.5 px-4 text-white font-medium">{s.task}</td>
                    <td className="py-2.5 px-3 text-slate-300">{s.category || '-'}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-300">
                      {normW.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                      {plannedAtToday.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3">
                      <ProgressBar value={s.progress} color="orange" showLabel />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-400 font-semibold">
                      +{contribution.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusBadge status={s.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Snapshot Progress Logs (if any) */}
      {filteredLogs.length > 0 && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
          <div className="px-4 py-3 border-b border-sky-400/15 bg-[#061627]">
            <h3 className="text-[13px] font-semibold text-white">Riwayat Snapshot Progress Manual</h3>
          </div>
          <table className="w-full text-left border-collapse min-w-[700px] text-[12px]">
            <thead>
              <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-3">Proyek</th>
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3">Planned</th>
                <th className="py-3 px-3">Actual</th>
                <th className="py-3 px-3">Deviasi</th>
                <th className="py-3 px-4">Catatan Lapangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-400/10">
              {filteredLogs.slice(0, 12).map((u) => {
                const proj = projects.find((p) => p.id === u.projectId);
                const dev = Math.round((u.actual - u.planned) * 10) / 10;
                return (
                  <tr key={u.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-2.5 px-4 tabular-nums text-slate-300">{formatTanggal(u.date)}</td>
                    <td className="py-2.5 px-3 text-white font-medium">{proj?.name}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {u.periodLabel} ({u.periodType})
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-sky-400">{u.planned}%</td>
                    <td className="py-2.5 px-3 w-36">
                      <ProgressBar value={u.actual} color="orange" showLabel />
                    </td>
                    <td
                      className={`py-2.5 px-3 font-mono tabular-nums font-semibold ${
                        dev >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {dev >= 0 ? `+${dev}%` : `${dev}%`}
                    </td>
                    <td className="py-2.5 px-4 text-slate-400">{u.notes || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Snapshot Progress Fisik">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-[12.5px]">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tipe Periode</label>
              <select
                value={form.periodType}
                onChange={(e) =>
                  setForm({ ...form, periodType: e.target.value as 'Daily' | 'Weekly' | 'Monthly' })
                }
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Label Periode (mis: M1 / Des)</label>
              <input
                value={form.periodLabel}
                onChange={(e) => setForm({ ...form, periodLabel: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Planned (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={form.planned}
                onChange={(e) => setForm({ ...form, planned: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Actual (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={form.actual}
                onChange={(e) => setForm({ ...form, actual: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Tanggal Laporan</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Catatan</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              Simpan Progress
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
