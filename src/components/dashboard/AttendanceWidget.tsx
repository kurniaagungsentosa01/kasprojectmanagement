import React, { useMemo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useAppStore } from '../../context/AppStoreContext';
import { calculateAttendanceSnapshot, formatRupiah } from '../../utils/calculations';
import { ProgressBar } from '../ui/CommonUI';

export const AttendanceWidget: React.FC = () => {
  const { workers, attendance, payrolls, navigate } = useAppStore();

  const snapshot = useMemo(() => calculateAttendanceSnapshot(workers, attendance), [workers, attendance]);
  const totalPayroll = useMemo(
    () => payrolls.reduce((sum, p) => sum + (p.netSalary || 0), 0),
    [payrolls]
  );

  const chartData = [
    { name: 'Hadir', value: snapshot.hadir || 0, color: '#10B981' },
    { name: 'Izin', value: snapshot.izin || 0, color: '#F59E0B' },
    { name: 'Alpha', value: snapshot.alpha || 0, color: '#EF4444' },
  ];

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[14px] font-semibold text-white">Snapshot Manpower & Attendance</h3>
      </div>

      <div className="flex items-center gap-3 my-1">
        <div className="relative w-[108px] h-[108px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                innerRadius={32}
                outerRadius={46}
                strokeWidth={0}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#051526',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  borderRadius: '6px',
                  fontSize: '11px',
                  color: '#fff',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[9.5px] text-slate-400">Personel</span>
            <span className="text-[16px] font-bold text-white font-mono tabular-nums leading-none">
              {snapshot.total}
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-2 text-[12px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Hadir
            </span>
            <span className="font-mono tabular-nums font-semibold text-white">{snapshot.hadir}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Izin
            </span>
            <span className="font-mono tabular-nums font-semibold text-white">{snapshot.izin}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              Alpha
            </span>
            <span className="font-mono tabular-nums font-semibold text-white">{snapshot.alpha}</span>
          </div>
        </div>
      </div>

      <div className="mt-2 pt-2.5 border-t border-sky-400/10 space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-[11.5px] mb-1">
            <span className="text-slate-400">Kehadiran Hari Ini</span>
            <span className="font-mono tabular-nums font-semibold text-white">
              {snapshot.hadir} / {snapshot.total}
            </span>
          </div>
          <ProgressBar value={snapshot.pct} color="green" />
        </div>

        <button
          type="button"
          onClick={() => navigate('payroll')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-[6px] bg-[#061627] border border-sky-400/12 hover:border-sky-400/30 transition-colors text-left"
        >
          <div>
            <div className="text-[10.5px] text-slate-400">Rekap Payroll (Mei 2025)</div>
            <div className="text-[12.5px] font-bold text-amber-400 font-mono tabular-nums">
              {formatRupiah(totalPayroll)}
            </div>
          </div>
          <span className="text-[11px] text-sky-400 font-medium">Detail →</span>
        </button>
      </div>
    </div>
  );
};
