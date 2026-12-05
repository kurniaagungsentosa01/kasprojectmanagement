import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, User } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggal } from '../utils/calculations';
import { ConfirmDialog, Modal, StatusBadge } from '../components/ui/CommonUI';
import type { Worker } from '../types/erp';

export const ManpowerPage: React.FC = () => {
  const { workers, projects, addWorker, updateWorker, deleteWorker } = useAppStore();
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Worker | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Worker | null>(null);

  const [form, setForm] = useState({
    workerCode: '',
    name: '',
    position: 'Tukang Batu',
    phone: '',
    dailyWage: '165000',
    joinDate: '2025-05-01',
    projectId: projects[0]?.id || '',
    status: 'Active' as Worker['status'],
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      const matchProj = projectFilter === 'all' || w.projectId === projectFilter;
      const matchQ = !q || w.name.toLowerCase().includes(q) || w.workerCode.toLowerCase().includes(q) || w.position.toLowerCase().includes(q);
      return matchProj && matchQ;
    });
  }, [projectFilter, search, workers]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openAdd = () => {
    setEditing(null);
    setForm({
      workerCode: `KAS-W${String(workers.length + 1).padStart(3, '0')}`,
      name: '',
      position: 'Tukang Besi',
      phone: '0812-',
      dailyWage: '165000',
      joinDate: '2025-05-26',
      projectId: projects[0]?.id || '',
      status: 'Active',
    });
    setModalOpen(true);
  };

  const openEdit = (w: Worker) => {
    setEditing(w);
    setForm({
      workerCode: w.workerCode,
      name: w.name,
      position: w.position,
      phone: w.phone,
      dailyWage: String(w.dailyWage),
      joinDate: w.joinDate,
      projectId: w.projectId,
      status: w.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      workerCode: form.workerCode.trim() || 'W-NEW',
      name: form.name.trim(),
      position: form.position.trim(),
      phone: form.phone.trim(),
      dailyWage: Math.max(0, Number(form.dailyWage) || 0),
      joinDate: form.joinDate,
      projectId: form.projectId || projects[0]?.id || '',
      status: form.status,
    };
    if (editing) await updateWorker(editing.id, payload);
    else await addWorker(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Manpower & Database Pekerja</h1>
          <p className="text-[12.5px] text-slate-400">
            Total {workers.length} personel konstruksi aktif beserta upah harian dan penugasan proyek.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold self-start"
        >
          <Plus className="w-4 h-4" /> Tambah Pekerja
        </button>
      </div>

      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari ID, nama pekerja, jabatan..."
            className="w-full pl-9 pr-3 py-1.5 text-[12.5px] bg-[#041526] border border-sky-400/20 rounded-[6px] text-white"
          />
        </div>
        <select
          aria-label="Filter proyek manpower"
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setPage(1);
          }}
          className="bg-[#041526] border border-sky-400/20 rounded-[6px] px-3 py-1.5 text-[12px] text-white"
        >
          <option value="all">Semua Proyek</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px] text-[12px]">
            <thead>
              <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                <th className="py-3 px-4">ID Pekerja</th>
                <th className="py-3 px-3">Nama</th>
                <th className="py-3 px-3">Jabatan</th>
                <th className="py-3 px-3">No. Telepon</th>
                <th className="py-3 px-3 text-right">Upah Harian</th>
                <th className="py-3 px-3">Proyek</th>
                <th className="py-3 px-3">Tgl Masuk</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-400/10">
              {paginated.map((w) => {
                const proj = projects.find((p) => p.id === w.projectId);
                return (
                  <tr key={w.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-2.5 px-4 font-mono text-sky-400">{w.workerCode}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#061627] border border-sky-400/20 flex items-center justify-center text-sky-400 shrink-0">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-white">{w.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{w.position}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">{w.phone}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-400">{formatRupiah(w.dailyWage)}</td>
                    <td className="py-2.5 px-3 text-slate-300 max-w-[160px] truncate">{proj?.name}</td>
                    <td className="py-2.5 px-3 tabular-nums text-slate-400">{formatTanggal(w.joinDate)}</td>
                    <td className="py-2.5 px-3"><StatusBadge status={w.status} /></td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(w)} aria-label={`Edit ${w.name}`} className="p-1.5 text-amber-400 hover:bg-amber-500/15 rounded">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(w)} aria-label={`Hapus ${w.name}`} className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-sky-400/15 flex items-center justify-between text-[12px] text-slate-400">
          <span>Menampilkan {paginated.length} dari {filtered.length} pekerja</span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-2.5 py-1 rounded border border-sky-400/20 disabled:opacity-40 text-white">Prev</button>
            <span className="px-2 tabular-nums text-white">{page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-2.5 py-1 rounded border border-sky-400/20 disabled:opacity-40 text-white">Next</button>
          </div>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Pekerja' : 'Tambah Pekerja Baru'}>
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">ID Pekerja</label>
              <input value={form.workerCode} onChange={(e) => setForm({ ...form, workerCode: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nama Lengkap *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Jabatan / Keahlian</label>
              <input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">No. Telepon</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Upah Harian (Rp)</label>
              <input type="number" value={form.dailyWage} onChange={(e) => setForm({ ...form, dailyWage: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek Penugasan</label>
              <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">Simpan</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) void deleteWorker(confirmDelete.id);
          setConfirmDelete(null);
        }}
        title="Hapus Data Pekerja"
        message={`Hapus "${confirmDelete?.name}" dari daftar manpower?`}
      />
    </div>
  );
};
