import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  FileText,
  MapPin,
  Package,
  TrendingUp,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggal } from '../utils/calculations';
import { buildAutoProgressSCurve, normalizeScheduleWeights } from '../utils/scheduleProgress';
import { EmptyState, ProgressBar, StatusBadge } from '../components/ui/CommonUI';

type DetailTab = 'Overview' | 'RAB' | 'Schedule' | 'Progress' | 'Documents' | 'Manpower' | 'Materials' | 'Finance';

export const ProjectDetailPage: React.FC = () => {
  const {
    projects,
    selectedProjectId,
    navigate,
    canAccess,
    rabItems,
    schedules,
    progressUpdates,
    documents,
    workers,
    materials,
    financeTransactions,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<DetailTab>('Overview');

  const project = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0],
    [projects, selectedProjectId]
  );

  const projectRabs = useMemo(() => rabItems.filter((r) => r.projectId === project?.id), [rabItems, project]);
  const projectSchedules = useMemo(() => schedules.filter((s) => s.projectId === project?.id), [schedules, project]);
  const projectScheduleWeights = useMemo(() => normalizeScheduleWeights(projectSchedules), [projectSchedules]);
  const projectSCurve = useMemo(
    () =>
      buildAutoProgressSCurve(
        schedules,
        progressUpdates,
        'Monthly',
        project?.id || 'all',
        project?.startDate,
        project?.endDate
      ),
    [progressUpdates, project, schedules]
  );
  const projectDocs = useMemo(() => documents.filter((d) => d.projectId === project?.id), [documents, project]);
  const projectWorkers = useMemo(() => workers.filter((w) => w.projectId === project?.id), [workers, project]);
  const projectMaterials = useMemo(() => materials.filter((m) => m.projectId === project?.id), [materials, project]);
  const projectFinance = useMemo(
    () => financeTransactions.filter((f) => f.projectId === project?.id),
    [financeTransactions, project]
  );

  if (!project) {
    return (
      <EmptyState
        title="Proyek Tidak Ditemukan"
        description="Pilih proyek dari daftar proyek untuk melihat detail lengkapnya."
        actionLabel="Kembali ke Daftar Proyek"
        onAction={() => navigate('projects')}
      />
    );
  }

  const allTabs: Array<{ label: DetailTab; moduleKey?: string }> = [
    { label: 'Overview' },
    { label: 'RAB', moduleKey: 'rab' },
    { label: 'Schedule', moduleKey: 'schedule' },
    { label: 'Progress', moduleKey: 'progress' },
    { label: 'Documents', moduleKey: 'documents' },
    { label: 'Manpower', moduleKey: 'manpower' },
    { label: 'Materials', moduleKey: 'materials' },
    { label: 'Finance', moduleKey: 'finance' },
  ];
  const tabs: DetailTab[] = allTabs
    .filter((t) => !t.moduleKey || canAccess(t.moduleKey))
    .map((t) => t.label);
  const currentTab: DetailTab = tabs.includes(activeTab) ? activeTab : 'Overview';

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => navigate('projects')}
        className="inline-flex items-center gap-1.5 text-[12px] text-sky-400 hover:text-sky-300 font-medium"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Daftar Proyek
      </button>

      {/* Header Banner */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[10px] overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-4 h-44 md:h-auto bg-[#051220] relative">
            {project.imageUrl && (
              <img
                src={project.imageUrl}
                alt={project.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#041526]/90 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 font-mono text-[11px] bg-[#041526]/85 border border-sky-400/30 px-2 py-0.5 rounded text-sky-300">
              {project.code}
            </div>
          </div>

          <div className="md:col-span-8 p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-[20px] sm:text-[22px] font-bold text-white">{project.name}</h1>
                <div className="flex flex-wrap items-center gap-4 mt-1.5 text-[12px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    {project.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-sky-400" />
                    PM: {project.projectManager}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    {formatTanggal(project.startDate)} – {formatTanggal(project.endDate)}
                  </span>
                </div>
              </div>
              <StatusBadge status={project.status} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-sky-400/12">
              <div>
                <div className="text-[10.5px] text-slate-400">Nilai Kontrak</div>
                <div className="text-[13.5px] font-bold text-white font-mono tabular-nums mt-0.5">
                  {formatRupiah(project.contractValue)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-slate-400">Biaya Aktual</div>
                <div className="text-[13.5px] font-bold text-amber-400 font-mono tabular-nums mt-0.5">
                  {formatRupiah(project.actualCost)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-slate-400">Sisa Anggaran</div>
                <div className="text-[13.5px] font-bold text-emerald-400 font-mono tabular-nums mt-0.5">
                  {formatRupiah(project.contractValue - project.actualCost)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-slate-400 mb-1">Progress Fisik</div>
                <ProgressBar value={project.progress} color="green" showLabel />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-3.5 py-2 rounded-[7px] text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
              currentTab === tab
                ? 'bg-[#EA7818] text-white border-[#EA7818] font-semibold'
                : 'bg-[#081C30] text-slate-300 border-sky-400/15 hover:border-sky-400/35'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {currentTab === 'Overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 bg-[#081C30] border border-sky-400/15 rounded-[8px] p-5 space-y-4">
            <h3 className="text-[14px] font-semibold text-white">Informasi & Lingkup Proyek</h3>
            <p className="text-[13px] text-slate-300 leading-relaxed">
              {project.description || 'Proyek konstruksi terpadu di bawah manajemen CV Kurnia Agung Sentosa.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-sky-400/12 text-[12.5px]">
              <div>
                <div className="text-[11px] text-slate-400">Klien / Pemberi Tugas</div>
                <div className="text-white font-medium mt-0.5">{project.client}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Project Manager</div>
                <div className="text-white font-medium mt-0.5">{project.projectManager}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Kode Proyek</div>
                <div className="text-sky-400 font-mono mt-0.5">{project.code}</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#081C30] border border-sky-400/15 rounded-[8px] p-5 space-y-3">
            <h3 className="text-[14px] font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400" /> Tim Lapangan ({projectWorkers.length} Personel)
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {projectWorkers.slice(0, 6).map((w) => (
                <div key={w.id} className="flex items-center justify-between p-2 rounded-[6px] bg-[#061627] border border-sky-400/10 text-[12px]">
                  <div>
                    <div className="text-white font-medium">{w.name}</div>
                    <div className="text-[11px] text-slate-400">{w.position}</div>
                  </div>
                  <span className="text-[11px] text-sky-400 font-mono">{w.workerCode}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {currentTab === 'RAB' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[14px] font-semibold text-white">Anggaran RAB Proyek</h3>
            <button type="button" onClick={() => navigate('rab')} className="text-[12px] text-sky-400 hover:text-sky-300">
              Buka Modul RAB Lengkap →
            </button>
          </div>
          {projectRabs.length === 0 ? (
            <p className="text-[12.5px] text-slate-400">Belum ada item RAB untuk proyek ini.</p>
          ) : (
            <table className="w-full text-left border-collapse min-w-[650px] text-[12px]">
              <thead>
                <tr className="border-b border-sky-400/15 text-slate-400">
                  <th className="py-2">Kode</th>
                  <th className="py-2">Kategori</th>
                  <th className="py-2">Uraian Pekerjaan</th>
                  <th className="py-2 text-right">Volume</th>
                  <th className="py-2 text-right">Harga Satuan</th>
                  <th className="py-2 text-right">Total RAB</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {projectRabs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 font-mono text-sky-400">{r.code}</td>
                    <td className="py-2.5 text-slate-300">{r.category}</td>
                    <td className="py-2.5 text-white">{r.description}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{r.volume} {r.unit}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{formatRupiah(r.unitPrice)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-amber-400 font-semibold">{formatRupiah(r.totalPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {currentTab === 'Schedule' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-white">Timeline Schedule Proyek</h3>
            <button type="button" onClick={() => navigate('schedule-master')} className="text-[12px] text-sky-400">
              Buka Gantt Chart →
            </button>
          </div>
          {projectSchedules.length === 0 ? (
            <p className="text-[12.5px] text-slate-400">Belum ada jadwal untuk proyek ini.</p>
          ) : (
            <div className="space-y-2.5">
              {projectSchedules.map((s, idx) => (
                <div key={s.id} className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-white">{s.task}</span>
                      <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/20">
                        Bobot {(projectScheduleWeights[idx] || 0).toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {formatTanggal(s.startDate)} – {formatTanggal(s.endDate)} · PIC: {s.pic}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-64">
                    <ProgressBar value={s.progress} color={s.status === 'Delayed' ? 'red' : 'blue'} showLabel />
                    <StatusBadge status={s.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {currentTab === 'Progress' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[14px] font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" /> Kurva-S (S-Curve) Planned vs Actual
            </h3>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={projectSCurve}>
                <CartesianGrid stroke="rgba(56,189,248,0.1)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#051526', border: '1px solid rgba(56,189,248,0.25)', borderRadius: '8px' }} />
                <Line type="monotone" dataKey="planned" name="Planned (%)" stroke="#3B82F6" strokeWidth={2} isAnimationActive={false} />
                <Line type="monotone" dataKey="actual" name="Actual (%)" stroke="#F59E0B" strokeWidth={2.5} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {currentTab === 'Documents' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 space-y-2.5">
          <h3 className="text-[14px] font-semibold text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-400" /> Dokumen Proyek
          </h3>
          {projectDocs.length === 0 ? (
            <p className="text-[12.5px] text-slate-400">Belum ada dokumen diunggah.</p>
          ) : (
            projectDocs.map((d) => (
              <div key={d.id} className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12 flex items-center justify-between text-[12px]">
                <div>
                  <div className="text-white font-medium">{d.name}</div>
                  <div className="text-[11px] text-slate-400">{d.category} · {d.fileSize} · {d.version} · {formatTanggal(d.uploadDate)}</div>
                </div>
                <span className="text-sky-400 font-medium">{d.uploadedBy}</span>
              </div>
            ))
          )}
        </div>
      )}

      {currentTab === 'Manpower' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {projectWorkers.map((w) => (
            <div key={w.id} className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12 flex items-center justify-between text-[12px]">
              <div>
                <div className="font-semibold text-white">{w.name}</div>
                <div className="text-[11px] text-slate-400">{w.position} · {formatRupiah(w.dailyWage)}/hari</div>
              </div>
              <StatusBadge status={w.status} />
            </div>
          ))}
        </div>
      )}

      {currentTab === 'Materials' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 space-y-2.5">
          <h3 className="text-[14px] font-semibold text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-amber-400" /> Material di Lokasi
          </h3>
          {projectMaterials.length === 0 ? (
            <p className="text-[12.5px] text-slate-400">Belum ada alokasi material khusus.</p>
          ) : (
            projectMaterials.map((m) => (
              <div key={m.id} className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12 flex items-center justify-between text-[12px]">
                <div>
                  <div className="text-white font-medium">{m.name}</div>
                  <div className="text-[11px] text-slate-400">{m.code} · Supplier: {m.supplier}</div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className={m.stock < m.minStock ? 'text-rose-400 font-bold' : 'text-emerald-400 font-semibold'}>
                    Stok: {m.stock} {m.unit}
                  </div>
                  <div className="text-[10.5px] text-slate-400">Min: {m.minStock} {m.unit}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {currentTab === 'Finance' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 space-y-3">
          <h3 className="text-[14px] font-semibold text-white flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" /> Anggaran vs Realisasi Keuangan
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
            <div className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12">
              <div className="text-slate-400 text-[11px]">Nilai Kontrak</div>
              <div className="text-white font-bold font-mono tabular-nums mt-1">{formatRupiah(project.contractValue)}</div>
            </div>
            <div className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12">
              <div className="text-slate-400 text-[11px]">Biaya Aktual</div>
              <div className="text-amber-400 font-bold font-mono tabular-nums mt-1">{formatRupiah(project.actualCost)}</div>
            </div>
            <div className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12">
              <div className="text-slate-400 text-[11px]">Sisa Anggaran</div>
              <div className="text-emerald-400 font-bold font-mono tabular-nums mt-1">
                {formatRupiah(project.contractValue - project.actualCost)}
              </div>
            </div>
          </div>
          {projectFinance.map((f) => (
            <div key={f.id} className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12 flex items-center justify-between text-[12px]">
              <div>
                <div className="text-white font-medium">{f.description}</div>
                <div className="text-[11px] text-slate-400">{f.referenceNo} · {f.type} · {formatTanggal(f.date)}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums text-white font-semibold">{formatRupiah(f.amount)}</span>
                <StatusBadge status={f.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
