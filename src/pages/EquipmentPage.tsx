import React, { useState } from 'react';
import { Edit3, Plus, Trash2, Wrench } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatTanggal } from '../utils/calculations';
import { ConfirmDialog, EmptyState, Modal, StatusBadge } from '../components/ui/CommonUI';
import type { Equipment, EquipmentCondition, EquipmentStatus } from '../types/erp';

export const EquipmentPage: React.FC = () => {
  const {
    activeRoute,
    navigate,
    equipment,
    projects,
    addEquipment,
    updateEquipment,
    deleteEquipment,
  } = useAppStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [confirmDeleteEquipment, setConfirmDeleteEquipment] = useState<Equipment | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const nextQuarterStr = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    code: '',
    name: '',
    category: 'Lifting',
    projectId: projects[0]?.id || 'general',
    condition: 'Baik' as EquipmentCondition,
    status: 'Available' as EquipmentStatus,
    purchaseDate: todayStr,
    lastMaintenance: todayStr,
    nextMaintenance: nextQuarterStr,
  });

  const openAddEquipment = () => {
    setEditingEquipment(null);
    const defaultStatus: EquipmentStatus =
      activeRoute === 'equipment-usage'
        ? 'In Use'
        : activeRoute === 'equipment-maintenance'
        ? 'Maintenance'
        : 'Available';

    setForm({
      code: `EQ-${String(equipment.length + 1).padStart(2, '0')}`,
      name: '',
      category: 'Lifting',
      projectId: projects[0]?.id || 'general',
      condition: 'Baik',
      status: defaultStatus,
      purchaseDate: todayStr,
      lastMaintenance: todayStr,
      nextMaintenance: nextQuarterStr,
    });
    setModalOpen(true);
  };

  const openEditEquipment = (eq: Equipment) => {
    setEditingEquipment(eq);
    setForm({
      code: eq.code,
      name: eq.name,
      category: eq.category,
      projectId: eq.projectId || projects[0]?.id || 'general',
      condition: eq.condition,
      status: eq.status,
      purchaseDate: eq.purchaseDate || todayStr,
      lastMaintenance: eq.lastMaintenance || todayStr,
      nextMaintenance: eq.nextMaintenance || nextQuarterStr,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const payload = {
      code: form.code.trim() || `EQ-${String(equipment.length + 1).padStart(2, '0')}`,
      name: form.name.trim(),
      category: form.category.trim() || 'Umum',
      projectId: form.projectId || projects[0]?.id || 'general',
      condition: form.condition,
      status: form.status,
      purchaseDate: form.purchaseDate || todayStr,
      lastMaintenance: form.lastMaintenance || todayStr,
      nextMaintenance: form.nextMaintenance || nextQuarterStr,
    };

    if (editingEquipment) {
      await updateEquipment(editingEquipment.id, {
        code: payload.code,
        name: payload.name,
        category: payload.category,
        projectId: payload.projectId,
        condition: payload.condition,
        status: payload.status,
        lastMaintenance: payload.lastMaintenance,
        nextMaintenance: payload.nextMaintenance,
      });
    } else {
      await addEquipment(payload);
      if (activeRoute === 'equipment-usage' && payload.status !== 'In Use') {
        navigate('equipment-list');
      } else if (
        activeRoute === 'equipment-maintenance' &&
        !(payload.status === 'Maintenance' || payload.condition !== 'Baik')
      ) {
        navigate('equipment-list');
      }
    }
    setModalOpen(false);
    setEditingEquipment(null);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteEquipment) return;
    await deleteEquipment(confirmDeleteEquipment.id);
    setConfirmDeleteEquipment(null);
  };

  const usageCount = equipment.filter((eq) => eq.status === 'In Use').length;
  const maintenanceCount = equipment.filter(
    (eq) => eq.status === 'Maintenance' || eq.condition !== 'Baik'
  ).length;

  const filteredEquipment = equipment.filter((eq) =>
    activeRoute === 'equipment-maintenance'
      ? eq.status === 'Maintenance' || eq.condition !== 'Baik'
      : activeRoute === 'equipment-usage'
      ? eq.status === 'In Use'
      : true
  );

  const formProjectMissing =
    Boolean(form.projectId) && !projects.some((p) => p.id === form.projectId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Manajemen Peralatan & Alat Berat</h1>
          <p className="text-[12.5px] text-slate-400">
            Monitoring status utilisasi alat berat, lokasi proyek, kondisi unit, dan jadwal maintenance berkala.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddEquipment}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold self-start"
        >
          <Plus className="w-4 h-4" /> Tambah Alat
        </button>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {[
          { label: `Equipment List (${equipment.length})`, route: 'equipment-list' as const },
          { label: `Usage (${usageCount})`, route: 'equipment-usage' as const },
          { label: `Maintenance (${maintenanceCount})`, route: 'equipment-maintenance' as const },
        ].map((t) => (
          <button
            key={t.route}
            type="button"
            onClick={() => navigate(t.route)}
            className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium border ${
              activeRoute === t.route
                ? 'bg-[#EA7818] text-white border-[#EA7818]'
                : 'bg-[#081C30] text-slate-300 border-sky-400/15'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filteredEquipment.length === 0 ? (
        <EmptyState
          title={
            equipment.length === 0
              ? 'Belum Ada Data Alat Berat'
              : activeRoute === 'equipment-usage'
              ? 'Belum Ada Alat Berstatus "In Use"'
              : 'Tidak Ada Alat Dalam Jadwal Maintenance'
          }
          description={
            equipment.length === 0
              ? 'Tambahkan unit peralatan atau alat berat untuk memantau utilisasi, lokasi proyek, dan jadwal maintenance.'
              : activeRoute === 'equipment-usage'
              ? `Terdapat ${equipment.length} unit di Equipment List. Ubah status alat menjadi "In Use" atau tambahkan unit baru langsung dengan status "In Use".`
              : `Seluruh ${equipment.length} unit saat ini berstatus di luar jadwal maintenance. Anda dapat melihat daftar lengkap pada Equipment List.`
          }
          actionLabel={
            equipment.length === 0 || activeRoute === 'equipment-usage'
              ? 'Tambah Alat'
              : 'Lihat Equipment List'
          }
          onAction={
            equipment.length === 0 || activeRoute === 'equipment-usage'
              ? openAddEquipment
              : () => navigate('equipment-list')
          }
          icon={<Wrench className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[940px] text-[12px]">
            <thead>
              <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-3">Nama Alat</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Proyek Lokasi</th>
                <th className="py-3 px-3">Kondisi</th>
                <th className="py-3 px-3">Last Maintenance</th>
                <th className="py-3 px-3">Next Maintenance</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Ubah Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-400/10">
              {filteredEquipment.map((eq) => {
                const proj = projects.find((p) => p.id === eq.projectId);
                return (
                  <tr key={eq.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-2.5 px-4 font-mono text-sky-400">{eq.code}</td>
                    <td className="py-2.5 px-3 font-semibold text-white">{eq.name}</td>
                    <td className="py-2.5 px-3 text-slate-300">{eq.category}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {proj?.name || (eq.projectId === 'general' ? 'Pool Alat / Umum' : '-')}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={eq.condition} />
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-slate-400">
                      {formatTanggal(eq.lastMaintenance)}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-amber-400">
                      {formatTanggal(eq.nextMaintenance)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={eq.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <select
                        aria-label={`Ubah status ${eq.name}`}
                        value={eq.status}
                        onChange={(e) =>
                          void updateEquipment(eq.id, { status: e.target.value as EquipmentStatus })
                        }
                        className="bg-[#041526] border border-sky-400/20 rounded px-2 py-1 text-[11px] text-white"
                      >
                        <option value="Available">Available</option>
                        <option value="In Use">In Use</option>
                        <option value="Maintenance">Maintenance</option>
                        <option value="Damaged">Damaged</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditEquipment(eq)}
                        aria-label={`Edit alat ${eq.name}`}
                        title="Edit Alat"
                        className="p-1.5 rounded-[5px] text-sky-400 hover:bg-sky-500/15 mr-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEquipment(eq)}
                        aria-label={`Hapus alat ${eq.name}`}
                        title="Hapus Alat"
                        className="p-1.5 rounded-[5px] text-rose-400 hover:bg-rose-500/15"
                      >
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

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingEquipment(null);
        }}
        title={editingEquipment ? 'Edit Data Alat Berat' : 'Registrasi Alat Berat / Equipment'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kode Alat</label>
              <input
                aria-label="Kode alat"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
                placeholder="EQ-05"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nama Alat *</label>
              <input
                aria-label="Nama alat"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="Excavator Komatsu PC200"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kategori</label>
              <input
                aria-label="Kategori alat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="Lifting / Earthmoving / Concrete"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek Lokasi</label>
              <select
                aria-label="Proyek lokasi alat"
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {formProjectMissing && (
                  <option value={form.projectId}>
                    {form.projectId === 'general' ? 'Pool Alat / Umum' : `Proyek (${form.projectId})`}
                  </option>
                )}
                {projects.length === 0 && !formProjectMissing && (
                  <option value="general">Pool Alat / Umum</option>
                )}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kondisi Unit</label>
              <select
                aria-label="Kondisi unit alat"
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value as EquipmentCondition })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="Baik">Baik</option>
                <option value="Perlu Servis">Perlu Servis</option>
                <option value="Rusak Ringan">Rusak Ringan</option>
                <option value="Rusak Berat">Rusak Berat</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Status Utilisasi</label>
              <select
                aria-label="Status utilisasi alat"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as EquipmentStatus })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="Available">Available</option>
                <option value="In Use">In Use</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Damaged">Damaged</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Last Maintenance</label>
              <input
                aria-label="Tanggal maintenance terakhir"
                type="date"
                value={form.lastMaintenance}
                onChange={(e) => setForm({ ...form, lastMaintenance: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Next Maintenance</label>
              <input
                aria-label="Tanggal maintenance berikutnya"
                type="date"
                value={form.nextMaintenance}
                onChange={(e) => setForm({ ...form, nextMaintenance: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setEditingEquipment(null);
              }}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />{' '}
              {editingEquipment ? 'Simpan Perubahan' : 'Simpan Alat'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteEquipment)}
        onCancel={() => setConfirmDeleteEquipment(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Hapus Data Alat"
        message={
          confirmDeleteEquipment
            ? `Apakah Anda yakin ingin menghapus alat "${confirmDeleteEquipment.code} - ${confirmDeleteEquipment.name}"?`
            : ''
        }
        confirmLabel="Hapus Alat"
      />
    </div>
  );
};
