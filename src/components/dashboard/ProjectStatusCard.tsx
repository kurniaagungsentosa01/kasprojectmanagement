import React, { useMemo } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { calculateProjectStatusBreakdown } from '../../utils/calculations';

export const ProjectStatusCard: React.FC = () => {
  const { projects, setProjectStatusFilter, navigate } = useAppStore();
  const breakdown = useMemo(() => calculateProjectStatusBreakdown(projects), [projects]);

  const handleFilterClick = (status: string) => {
    setProjectStatusFilter(status);
    navigate('projects');
  };

  const rows = [
    {
      label: 'On Track',
      statusKey: 'On Track',
      count: breakdown.onTrack.count,
      pct: breakdown.onTrack.pct,
      textCls: 'text-emerald-400',
      iconWrap: 'bg-emerald-500/15 text-emerald-400',
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
    {
      label: 'Warning',
      statusKey: 'Warning',
      count: breakdown.warning.count,
      pct: breakdown.warning.pct,
      textCls: 'text-amber-400',
      iconWrap: 'bg-amber-500/15 text-amber-400',
      icon: <AlertTriangle className="w-4 h-4" />,
    },
    {
      label: 'Critical',
      statusKey: 'Critical',
      count: breakdown.critical.count,
      pct: breakdown.critical.pct,
      textCls: 'text-rose-400',
      iconWrap: 'bg-rose-500/15 text-rose-400',
      icon: <AlertCircle className="w-4 h-4" />,
    },
  ];

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[14px] font-semibold text-white">Status Proyek</h3>
        <button
          type="button"
          onClick={() => handleFilterClick('All')}
          className="text-[11.5px] font-medium text-sky-400 hover:text-sky-300"
        >
          Lihat Semua
        </button>
      </div>

      <div className="space-y-2.5 flex-1 flex flex-col justify-center">
        {rows.map((r) => (
          <button
            key={r.label}
            type="button"
            onClick={() => handleFilterClick(r.statusKey)}
            className="w-full flex items-center justify-between px-3.5 py-3 rounded-[7px] bg-[#061627] border border-sky-400/12 hover:border-sky-400/35 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-[6px] flex items-center justify-center shrink-0 ${r.iconWrap}`}>
                {r.icon}
              </div>
              <div>
                <div className={`text-[12.5px] font-semibold ${r.textCls}`}>{r.label}</div>
                <div className="text-[11px] text-slate-400 tabular-nums">{r.count} Proyek</div>
              </div>
            </div>
            <div className="text-[15px] font-bold text-white font-mono tabular-nums">
              {r.pct.toFixed(1).replace('.', ',')}%
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
