import React, { useMemo, useState } from 'react';
import { Columns3, MessageSquare, Paperclip, Plus, Table2, Trash2 } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatTanggal } from '../utils/calculations';
import { Modal, StatusBadge } from '../components/ui/CommonUI';
import type { TaskPriority, TaskStatus } from '../types/erp';

const COLUMNS: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed'];

export const TasksPage: React.FC = () => {
  const { activeRoute, tasks, projects, userProfile, addTask, updateTask, deleteTask } = useAppStore();
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    projectId: projects[0]?.id || '',
    title: '',
    status: 'To Do' as TaskStatus,
    priority: 'Medium' as TaskPriority,
    dueDate: '2025-06-10',
    assignee: userProfile.displayName,
  });

  const filtered = useMemo(() => {
    if (activeRoute === 'tasks-my') {
      return tasks.filter((t) => t.assignee.toLowerCase().includes(userProfile.displayName.toLowerCase()));
    }
    return tasks;
  }, [activeRoute, tasks, userProfile.displayName]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    await addTask({
      projectId: form.projectId || projects[0]?.id || '',
      title: form.title.trim(),
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate,
      assignee: form.assignee.trim() || userProfile.displayName,
      attachmentCount: 0,
      commentCount: 0,
    });
    setModalOpen(false);
    setForm((f) => ({ ...f, title: '' }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">
            {activeRoute === 'tasks-my' ? 'Tugas Saya (My Tasks)' : 'Manajemen Tugas (All Tasks)'}
          </h1>
          <p className="text-[12.5px] text-slate-400">
            Kelola tugas lapangan dan engineering menggunakan papan Kanban atau tampilan Tabel.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[7px] bg-[#081C30] border border-sky-400/20 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-[12px] font-medium ${
                viewMode === 'kanban' ? 'bg-[#EA7818] text-white' : 'text-slate-300'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" /> Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-[12px] font-medium ${
                viewMode === 'table' ? 'bg-[#EA7818] text-white' : 'text-slate-300'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Tabel
            </button>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
          >
            <Plus className="w-4 h-4" /> Tambah Task
          </button>
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col);
            return (
              <div key={col} className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-sky-400/12">
                  <span className="text-[12.5px] font-semibold text-white">{col}</span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#041526] text-sky-400">{colTasks.length}</span>
                </div>

                <div className="space-y-2.5 min-h-[160px]">
                  {colTasks.map((t) => {
                    const proj = projects.find((p) => p.id === t.projectId);
                    return (
                      <div key={t.id} className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <StatusBadge status={t.priority} />
                          <button
                            type="button"
                            onClick={() => void deleteTask(t.id)}
                            aria-label={`Hapus ${t.title}`}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-[12.5px] font-semibold text-white leading-snug">{t.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">{proj?.name}</div>

                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-sky-400/10">
                          <span>{t.assignee}</span>
                          <span className="tabular-nums">{formatTanggal(t.dueDate)}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-2 text-[10.5px] text-slate-400">
                            <span className="inline-flex items-center gap-1"><Paperclip className="w-3 h-3" /> {t.attachmentCount || 0}</span>
                            <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {t.commentCount || 0}</span>
                          </div>
                          <select
                            aria-label={`Pindah status ${t.title}`}
                            value={t.status}
                            onChange={(e) => void updateTask(t.id, { status: e.target.value as TaskStatus })}
                            className="bg-[#041526] border border-sky-400/20 rounded px-1.5 py-0.5 text-[10.5px] text-slate-200"
                          >
                            {COLUMNS.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px] text-[12px]">
            <thead>
              <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                <th className="py-3 px-4">Judul Task</th>
                <th className="py-3 px-3">Proyek</th>
                <th className="py-3 px-3">Assignee</th>
                <th className="py-3 px-3">Due Date</th>
                <th className="py-3 px-3">Prioritas</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-400/10">
              {filtered.map((t) => {
                const proj = projects.find((p) => p.id === t.projectId);
                return (
                  <tr key={t.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-2.5 px-4 text-white font-medium">{t.title}</td>
                    <td className="py-2.5 px-3 text-slate-300">{proj?.name}</td>
                    <td className="py-2.5 px-3 text-slate-300">{t.assignee}</td>
                    <td className="py-2.5 px-3 tabular-nums text-slate-300">{formatTanggal(t.dueDate)}</td>
                    <td className="py-2.5 px-3"><StatusBadge status={t.priority} /></td>
                    <td className="py-2.5 px-3">
                      <select
                        value={t.status}
                        onChange={(e) => void updateTask(t.id, { status: e.target.value as TaskStatus })}
                        className="bg-[#041526] border border-sky-400/20 rounded px-2 py-1 text-[11px] text-white"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button type="button" onClick={() => void deleteTask(t.id)} className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Buat Task Baru">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-[12.5px]">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
            <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Judul Task *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Prioritas</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Due Date</label>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Assignee</label>
            <input value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">Simpan Task</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
