import React from 'react';
import { Activity, FileText, Package, TrendingUp, Users } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';

export const ActivityFeed: React.FC = () => {
  const { activityLogs, projects } = useAppStore();
  const latest = activityLogs.slice(0, 3);

  const getIcon = (category: string) => {
    switch (category) {
      case 'Progress':
        return <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />;
      case 'Material':
        return <Package className="w-3.5 h-3.5 text-amber-400" />;
      case 'Attendance':
        return <Users className="w-3.5 h-3.5 text-sky-400" />;
      case 'Document':
        return <FileText className="w-3.5 h-3.5 text-indigo-400" />;
      default:
        return <Activity className="w-3.5 h-3.5 text-sky-400" />;
    }
  };

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col flex-1">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-[13.5px] font-semibold text-white">Aktivitas Terbaru di Lapangan</h3>
      </div>

      <div className="space-y-2.5 flex-1">
        {latest.map((log) => {
          const proj = projects.find((p) => p.id === log.projectId);
          return (
            <div key={log.id} className="flex items-start gap-2.5 pb-2.5 border-b border-sky-400/10 last:border-b-0 last:pb-0">
              <div className="w-7 h-7 rounded-[6px] bg-[#061627] border border-sky-400/15 flex items-center justify-center shrink-0 mt-0.5">
                {getIcon(log.category)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] text-slate-200 leading-snug">{log.action}</p>
                <div className="flex items-center justify-between gap-2 mt-1 text-[10.5px] text-slate-400">
                  <span className="truncate">{proj?.name || log.actorName}</span>
                  <span className="shrink-0">{log.timestamp}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
