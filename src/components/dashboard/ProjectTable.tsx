import React from 'react';
import { Building2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { formatMonthYear, formatRupiah } from '../../utils/calculations';
import { ProgressBar, StatusBadge } from '../ui/CommonUI';

export const ProjectTable: React.FC = () => {
  const { projects, navigate, setProjectStatusFilter } = useAppStore();
  const topProjects = projects.slice(0, 5);

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[14px] font-semibold text-white">Proyek Terbaru</h3>
        <button
          type="button"
          onClick={() => {
            setProjectStatusFilter('All');
            navigate('projects');
          }}
          className="text-[11.5px] font-medium text-sky-400 hover:text-sky-300"
        >
          Lihat Semua
        </button>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-sky-400/15 text-[11px] text-slate-400 font-medium">
              <th className="py-2 pr-2 w-7">No.</th>
              <th className="py-2 px-2">Nama Proyek</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">Nilai Kontrak</th>
              <th className="py-2 px-2 w-24">Progress</th>
              <th className="py-2 px-2 hidden 2xl:table-cell whitespace-nowrap">Periode</th>
              <th className="py-2 pl-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-400/10 text-[12px]">
            {topProjects.map((project, idx) => {
              const barColor =
                project.status === 'Critical'
                  ? 'red'
                  : project.status === 'Warning'
                  ? 'orange'
                  : 'green';
              return (
                <tr
                  key={project.id}
                  onClick={() => navigate('project-detail', project.id)}
                  className="hover:bg-[#0C2640]/70 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 pr-2 text-slate-400 tabular-nums">{idx + 1}</td>
                  <td className="py-2.5 px-2 max-w-[200px]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('project-detail', project.id);
                      }}
                      className="flex items-center gap-2.5 text-left group w-full"
                    >
                      <div className="w-9 h-7 rounded-[5px] bg-[#0B253E] border border-sky-400/20 overflow-hidden shrink-0 flex items-center justify-center">
                        {project.imageUrl ? (
                          <img
                            src={project.imageUrl}
                            alt={project.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Building2 className="w-3.5 h-3.5 text-sky-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-white group-hover:text-amber-400 transition-colors truncate">
                          {project.name}
                        </div>
                        <div className="text-[10.5px] text-slate-400 truncate">
                          {project.location}
                        </div>
                      </div>
                    </button>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-[11.5px] tabular-nums text-slate-200 whitespace-nowrap">
                    {formatRupiah(project.contractValue)}
                  </td>
                  <td className="py-2.5 px-2">
                    <ProgressBar value={project.progress} color={barColor} showLabel />
                  </td>
                  <td className="py-2.5 px-2 hidden 2xl:table-cell text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                    {formatMonthYear(project.startDate)} - {formatMonthYear(project.endDate)}
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <StatusBadge status={project.status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
