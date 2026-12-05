import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../../context/AppStoreContext';
import { buildAutoProgressSCurve } from '../../utils/scheduleProgress';

export const ProjectProgressChart: React.FC = () => {
  const { projects, schedules, progressUpdates } = useAppStore();
  const [selectedProject, setSelectedProject] = useState<string>('all');

  const activeProj = useMemo(
    () => (selectedProject === 'all' ? undefined : projects.find((p) => p.id === selectedProject)),
    [projects, selectedProject]
  );

  const data = useMemo(
    () =>
      buildAutoProgressSCurve(
        schedules,
        progressUpdates,
        'Monthly',
        selectedProject,
        activeProj?.startDate,
        activeProj?.endDate
      ),
    [activeProj, progressUpdates, schedules, selectedProject]
  );

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-[14px] font-semibold text-white">Progress Proyek</h3>
          <div className="flex items-center gap-4 mt-1 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-1 rounded-full bg-[#3B82F6]" />
              Planned
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-1 rounded-full bg-[#F59E0B]" />
              Actual
            </span>
          </div>
        </div>

        <select
          aria-label="Filter proyek pada grafik progress"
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
          <LineChart data={data} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="rgba(56, 189, 248, 0.1)" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              axisLine={{ stroke: 'rgba(56, 189, 248, 0.15)' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#051526',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#E2ECF5',
              }}
              formatter={(value, name) => [`${Number(value ?? 0)}%`, name === 'planned' ? 'Planned' : 'Actual']}
            />
            <Line
              type="monotone"
              dataKey="planned"
              stroke="#3B82F6"
              strokeWidth={2}
              dot={{ r: 3, fill: '#3B82F6', strokeWidth: 0 }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#F59E0B"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: '#F59E0B', strokeWidth: 0 }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
