import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../../context/AppStoreContext';
import { calculateCostControlByCategory } from '../../utils/calculations';

export const CostControlChart: React.FC = () => {
  const { projects, rabItems } = useAppStore();
  const [selectedProject, setSelectedProject] = useState<string>('all');

  const data = useMemo(
    () => calculateCostControlByCategory(rabItems, selectedProject),
    [rabItems, selectedProject]
  );

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-[14px] font-semibold text-white">Kontrol Biaya</h3>
          <div className="flex items-center gap-4 mt-1 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
              RAB
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              Realisasi
            </span>
          </div>
        </div>

        <select
          aria-label="Filter proyek pada grafik kontrol biaya"
          value={selectedProject}
          onChange={(e) => setSelectedProject(e.target.value)}
          className="bg-[#041526] border border-sky-400/20 rounded-[6px] px-2.5 py-1.5 text-[11.5px] text-slate-200 focus:outline-none focus:border-sky-400/50"
        >
          <option value="all">Semua Proyek</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={4}>
            <CartesianGrid stroke="rgba(56, 189, 248, 0.1)" vertical={false} />
            <XAxis
              dataKey="category"
              tick={{ fill: '#94A3B8', fontSize: 10.5 }}
              axisLine={{ stroke: 'rgba(56, 189, 248, 0.15)' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => `${v} M`}
              tick={{ fill: '#94A3B8', fontSize: 10.5 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(56, 189, 248, 0.06)' }}
              contentStyle={{
                backgroundColor: '#051526',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#E2ECF5',
              }}
              formatter={(value, name) => [
                `Rp ${Number(value ?? 0).toFixed(2)} Miliar`,
                name === 'rab' ? 'RAB' : 'Realisasi',
              ]}
            />
            <Bar dataKey="rab" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="realisasi" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
