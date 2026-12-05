import React from 'react';
import { CalendarClock } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatTanggal } from '../../utils/calculations';

export const DeadlineList: React.FC = () => {
  const { tasks, projects, navigate } = useAppStore();

  const upcoming = tasks
    .filter((t) => t.status !== 'Completed')
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);

  const getCountdownLabel = (idx: number, priority: string) => {
    const days = idx === 0 ? 2 : idx === 1 ? 4 : 7;
    const cls =
      days <= 2 || priority === 'Urgent'
        ? 'text-rose-400 bg-rose-500/10 border-rose-500/25'
        : days <= 5 || priority === 'High'
        ? 'text-amber-400 bg-amber-500/10 border-amber-500/25'
        : 'text-sky-400 bg-sky-500/10 border-sky-500/25';
    return { label: `${days} hari lagi`, cls };
  };

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-[13.5px] font-semibold text-white whitespace-nowrap">Deadline Mendatang</h3>
        <button
          type="button"
          onClick={() => navigate('tasks-all')}
          className="text-[11.5px] font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
        >
          Lihat Semua
        </button>
      </div>

      <div className="space-y-2">
        {upcoming.map((t, idx) => {
          const proj = projects.find((p) => p.id === t.projectId);
          const badge = getCountdownLabel(idx, t.priority);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate('tasks-all')}
              className="w-full text-left p-2.5 rounded-[7px] bg-[#061627] border border-sky-400/10 hover:border-sky-400/30 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                  <CalendarClock className="w-3 h-3 text-amber-400 shrink-0" />
                  {formatTanggal(t.dueDate)}
                </span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-[4px] border whitespace-nowrap shrink-0 ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>
              <div className="mt-1 text-[12px] font-medium text-white truncate">{t.title}</div>
              <div className="mt-0.5 text-[10.5px] text-slate-400 truncate">{proj?.name || 'Proyek Umum'}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
