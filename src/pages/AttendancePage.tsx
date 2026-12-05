import React, { useMemo, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { calculateAttendanceSnapshot } from '../utils/calculations';
import { StatusBadge } from '../components/ui/CommonUI';
import type { AttendanceStatus } from '../types/erp';

export const AttendancePage: React.FC = () => {
  const { workers, attendance, projects, upsertAttendance } = useAppStore();
  const [selectedDate, setSelectedDate] = useState('2025-05-26');
  const [projectFilter, setProjectFilter] = useState('all');

  const snapshot = useMemo(
    () => calculateAttendanceSnapshot(workers, attendance, selectedDate),
    [attendance, selectedDate, workers]
  );

  const filteredWorkers = useMemo(
    () => workers.filter((w) => projectFilter === 'all' || w.projectId === projectFilter).slice(0, 20),
    [projectFilter, workers]
  );

  const handleStatusChange = (workerId: string, projectId: string, status: AttendanceStatus) => {
    void upsertAttendance({
      date: selectedDate,
      workerId,
      projectId,
      status,
      checkIn: status === 'Hadir' ? '08:00' : '-',
      checkOut: status === 'Hadir' ? '17:00' : '-',
      overtimeHours: 0,
      notes: `Diperbarui pada ${selectedDate}`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Absensi Lapangan (Attendance)</h1>
          <p className="text-[12.5px] text-slate-400">
            Terhubung langsung dengan database Manpower dan kalkulasi Payroll periode berjalan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Tanggal Absensi"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-[#081C30] border border-sky-400/20 rounded-[7px] px-3 py-2 text-[12px] text-white"
          />
          <select
            aria-label="Filter Proyek Absensi"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="bg-[#081C30] border border-sky-400/20 rounded-[7px] px-3 py-2 text-[12px] text-white"
          >
            <option value="all">Semua Proyek</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Total Manpower</div>
          <div className="text-[20px] font-bold text-white font-mono tabular-nums mt-0.5">{snapshot.total}</div>
        </div>
        <div className="bg-[#081C30] border border-emerald-500/25 rounded-[8px] p-3.5">
          <div className="text-[11px] text-emerald-400">Hadir</div>
          <div className="text-[20px] font-bold text-emerald-400 font-mono tabular-nums mt-0.5">{snapshot.hadir}</div>
        </div>
        <div className="bg-[#081C30] border border-amber-500/25 rounded-[8px] p-3.5">
          <div className="text-[11px] text-amber-400">Izin / Sakit</div>
          <div className="text-[20px] font-bold text-amber-400 font-mono tabular-nums mt-0.5">{snapshot.izin}</div>
        </div>
        <div className="bg-[#081C30] border border-rose-500/25 rounded-[8px] p-3.5">
          <div className="text-[11px] text-rose-400">Alpha</div>
          <div className="text-[20px] font-bold text-rose-400 font-mono tabular-nums mt-0.5">{snapshot.alpha}</div>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px] text-[12px]">
          <thead>
            <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
              <th className="py-3 px-4">Pekerja</th>
              <th className="py-3 px-3">Jabatan</th>
              <th className="py-3 px-3">Proyek</th>
              <th className="py-3 px-3">Check In</th>
              <th className="py-3 px-3">Check Out</th>
              <th className="py-3 px-3 text-right">Lembur (Jam)</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Ubah Kehadiran</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-400/10">
            {filteredWorkers.map((w) => {
              const rec = attendance.find((a) => a.workerId === w.id && a.date === selectedDate);
              const proj = projects.find((p) => p.id === w.projectId);
              const currentStatus = rec?.status || 'Hadir';
              return (
                <tr key={w.id} className="hover:bg-[#0C2540]/50">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-white">{w.name}</div>
                    <div className="text-[10.5px] font-mono text-sky-400">{w.workerCode}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{w.position}</td>
                  <td className="py-2.5 px-3 text-slate-300 max-w-[160px] truncate">{proj?.name}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-300">{rec?.checkIn || '08:00'}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-300">{rec?.checkOut || '17:00'}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-400">
                    {rec?.overtimeHours || 0} jam
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={currentStatus} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {(['Hadir', 'Izin', 'Sakit', 'Alpha'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(w.id, w.projectId, st)}
                          className={`px-2 py-1 rounded text-[10.5px] font-medium border transition-colors ${
                            currentStatus === st
                              ? 'bg-[#EA7818] text-white border-[#EA7818]'
                              : 'bg-[#041526] text-slate-300 border-sky-400/20 hover:border-sky-400/40'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
        <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
        Menampilkan 20 pekerja teratas untuk entri cepat harian (total {workers.length} personel aktif).
      </div>
    </div>
  );
};
