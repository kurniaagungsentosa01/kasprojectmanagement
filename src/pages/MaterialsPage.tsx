import React, { useState } from 'react';
import { AlertTriangle, ArrowDownUp, Edit3, Package, Plus, Trash2 } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggal } from '../utils/calculations';
import { ConfirmDialog, EmptyState, Modal, StatusBadge } from '../components/ui/CommonUI';
import type { Material, MaterialTransaction } from '../types/erp';

export const MaterialsPage: React.FC = () => {
  const {
    activeRoute,
    navigate,
    materials,
    materialTransactions,
    projects,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    recordMaterialTx,
    updateMaterialTx,
    deleteMaterialTx,
  } = useAppStore();

  const [matModal, setMatModal] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [confirmDeleteMaterial, setConfirmDeleteMaterial] = useState<Material | null>(null);
  const [txModal, setTxModal] = useState(false);
  const [editingTx, setEditingTx] = useState<MaterialTransaction | null>(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<MaterialTransaction | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const isRequestTab = activeRoute === 'materials-request';
  const isUsageTab = activeRoute === 'materials-usage';

  const [matForm, setMatForm] = useState({
    code: '',
    name: '',
    unit: 'Sak',
    stock: '100',
    minStock: '50',
    price: '70000',
    supplier: '',
    projectId: projects[0]?.id || '',
  });

  const [txForm, setTxForm] = useState({
    materialId: materials[0]?.id || '',
    projectId: projects[0]?.id || 'general',
    type: 'In' as 'In' | 'Out' | 'Request',
    quantity: '50',
    date: todayStr,
    status: 'Completed' as 'Pending' | 'Approved' | 'Completed',
    notes: '',
  });

  const openAddMaterial = () => {
    setEditingMaterial(null);
    setMatForm({
      code: `MAT-${String(materials.length + 1).padStart(3, '0')}`,
      name: '',
      unit: 'Sak',
      stock: '100',
      minStock: '50',
      price: '70000',
      supplier: '',
      projectId: projects[0]?.id || '',
    });
    setMatModal(true);
  };

  const openEditMaterial = (item: Material) => {
    setEditingMaterial(item);
    setMatForm({
      code: item.code,
      name: item.name,
      unit: item.unit,
      stock: String(item.stock),
      minStock: String(item.minStock),
      price: String(item.price),
      supplier: item.supplier || '',
      projectId: item.projectId || projects[0]?.id || '',
    });
    setMatModal(true);
  };

  const openTxModal = () => {
    setEditingTx(null);
    const defaultType = isRequestTab ? 'Request' : 'In';
    setTxForm({
      materialId: materials[0]?.id || '',
      projectId: projects[0]?.id || 'general',
      type: defaultType,
      quantity: '50',
      date: todayStr,
      status: defaultType === 'Request' ? 'Pending' : 'Completed',
      notes: '',
    });
    setTxModal(true);
  };

  const openEditTx = (tx: MaterialTransaction) => {
    setEditingTx(tx);
    setTxForm({
      materialId: tx.materialId || materials[0]?.id || '',
      projectId: tx.projectId || projects[0]?.id || 'general',
      type: tx.type,
      quantity: String(tx.quantity),
      date: tx.date || todayStr,
      status: tx.status || (tx.type === 'Request' ? 'Pending' : 'Completed'),
      notes: tx.notes || '',
    });
    setTxModal(true);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.name.trim()) return;
    const payload = {
      code: matForm.code.trim() || `MAT-${materials.length + 1}`,
      name: matForm.name.trim(),
      unit: matForm.unit.trim() || 'Unit',
      stock: Math.max(0, Number(matForm.stock) || 0),
      minStock: Math.max(0, Number(matForm.minStock) || 0),
      price: Math.max(0, Number(matForm.price) || 0),
      supplier: matForm.supplier.trim() || '-',
      projectId: matForm.projectId || projects[0]?.id || 'general',
    };

    if (editingMaterial) {
      await updateMaterial(editingMaterial.id, payload);
    } else {
      await addMaterial(payload);
    }
    setMatModal(false);
    setEditingMaterial(null);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteMaterial) return;
    await deleteMaterial(confirmDeleteMaterial.id);
    setConfirmDeleteMaterial(null);
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      materialId: txForm.materialId || materials[0]?.id || '',
      projectId: txForm.projectId || projects[0]?.id || 'general',
      type: txForm.type,
      quantity: Math.max(1, Number(txForm.quantity) || 1),
      date: txForm.date || todayStr,
      status: txForm.status,
      notes: txForm.notes.trim(),
    };
    if (!payload.materialId) return;

    if (editingTx) {
      await updateMaterialTx(editingTx.id, payload);
    } else {
      await recordMaterialTx(payload);
    }
    setTxModal(false);
    setEditingTx(null);
  };

  const handleConfirmDeleteTx = async () => {
    if (!confirmDeleteTx) return;
    await deleteMaterialTx(confirmDeleteTx.id);
    setConfirmDeleteTx(null);
  };

  const lowStockCount = materials.filter((m) => m.stock < m.minStock).length;
  const filteredTransactions = materialTransactions.filter((tx) =>
    isRequestTab ? tx.type === 'Request' : tx.type !== 'Request'
  );
  const editingTxMaterialMissing =
    Boolean(editingTx?.materialId) && !materials.some((m) => m.id === editingTx?.materialId);
  const editingTxProjectMissing =
    Boolean(editingTx?.projectId) && !projects.some((p) => p.id === editingTx?.projectId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Manajemen Material & Stok</h1>
          <p className="text-[12.5px] text-slate-400">
            Kontrol persediaan material proyek, batas stok minimum, Material In/Out, dan Material Request.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openTxModal}
            disabled={materials.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/25 disabled:opacity-50 text-white text-[12px] font-medium"
          >
            <ArrowDownUp className="w-3.5 h-3.5 text-sky-400" /> Catat In / Out / Request
          </button>
          <button
            type="button"
            onClick={openAddMaterial}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
          >
            <Plus className="w-4 h-4" /> Tambah Material
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5">
        {[
          { label: 'Material List', route: 'materials-list' as const },
          { label: 'Material Request', route: 'materials-request' as const },
          { label: 'Material Usage', route: 'materials-usage' as const },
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

      {lowStockCount > 0 && (
        <div className="p-3 rounded-[8px] bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-[12.5px] text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>Terdapat <strong>{lowStockCount} item material</strong> dengan stok di bawah batas minimum. Segera buat Purchase Request.</span>
        </div>
      )}

      {!isRequestTab && !isUsageTab ? (
        materials.length === 0 ? (
          <EmptyState
            title="Belum Ada Data Material"
            description="Tambahkan material konstruksi untuk memantau persediaan stok proyek dan batas minimum."
            actionLabel="Tambah Material"
            onAction={openAddMaterial}
            icon={<Package className="w-5 h-5" />}
          />
        ) : (
          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px] text-[12px]">
              <thead>
                <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-3">Nama Material</th>
                  <th className="py-3 px-3">Proyek</th>
                  <th className="py-3 px-3 text-right">Stok Saat Ini</th>
                  <th className="py-3 px-3 text-right">Min. Stok</th>
                  <th className="py-3 px-3 text-right">Harga Satuan</th>
                  <th className="py-3 px-3">Supplier</th>
                  <th className="py-3 px-3 text-right">Status Stok</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {materials.map((m) => {
                  const proj = projects.find((p) => p.id === m.projectId);
                  const isLow = m.stock < m.minStock;
                  return (
                    <tr key={m.id} className="hover:bg-[#0C2540]/50">
                      <td className="py-2.5 px-4 font-mono text-sky-400">{m.code}</td>
                      <td className="py-2.5 px-3 font-semibold text-white">{m.name}</td>
                      <td className="py-2.5 px-3 text-slate-300">{proj?.name || '-'}</td>
                      <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${isLow ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {m.stock} {m.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">{m.minStock} {m.unit}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">{formatRupiah(m.price)}</td>
                      <td className="py-2.5 px-3 text-slate-300">{m.supplier}</td>
                      <td className="py-2.5 px-3 text-right">
                        <StatusBadge status={isLow ? 'Warning' : 'On Track'} />
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditMaterial(m)}
                          aria-label={`Edit ${m.name}`}
                          title="Edit Material"
                          className="p-1.5 rounded-[5px] text-sky-400 hover:bg-sky-500/15 mr-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMaterial(m)}
                          aria-label={`Hapus ${m.name}`}
                          title="Hapus Material"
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
        )
      ) : filteredTransactions.length === 0 ? (
        <EmptyState
          title={isRequestTab ? 'Belum Ada Material Request' : 'Belum Ada Riwayat Material Usage'}
          description={
            isRequestTab
              ? 'Catat permintaan pengadaan material baru untuk proyek yang membutuhkan pasokan.'
              : 'Catat transaksi Material In atau Material Out untuk memantau pergerakan stok gudang.'
          }
          actionLabel={materials.length > 0 ? 'Catat Transaksi' : undefined}
          onAction={materials.length > 0 ? openTxModal : undefined}
          icon={<ArrowDownUp className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px] text-[12px]">
            <thead>
              <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-3">Material</th>
                <th className="py-3 px-3">Proyek</th>
                <th className="py-3 px-3">Tipe</th>
                <th className="py-3 px-3 text-right">Jumlah</th>
                <th className="py-3 px-3">Catatan</th>
                <th className="py-3 px-3 text-right">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-400/10">
              {filteredTransactions.map((tx) => {
                const mat = materials.find((m) => m.id === tx.materialId);
                const proj = projects.find((p) => p.id === tx.projectId);
                const matLabel = mat?.name || tx.materialId;
                return (
                  <tr key={tx.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-2.5 px-4 tabular-nums text-slate-300">{formatTanggal(tx.date)}</td>
                    <td className="py-2.5 px-3 text-white font-medium">{matLabel}</td>
                    <td className="py-2.5 px-3 text-slate-300">{proj?.name || (tx.projectId === 'general' ? 'Gudang Umum' : '-')}</td>
                    <td className="py-2.5 px-3 font-semibold text-amber-400">{tx.type}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">{tx.quantity} {mat?.unit}</td>
                    <td className="py-2.5 px-3 text-slate-400">{tx.notes || '-'}</td>
                    <td className="py-2.5 px-3 text-right"><StatusBadge status={tx.status} /></td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditTx(tx)}
                        aria-label={`Edit transaksi ${tx.type} ${matLabel}`}
                        title="Edit Transaksi"
                        className="p-1.5 rounded-[5px] text-sky-400 hover:bg-sky-500/15 mr-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTx(tx)}
                        aria-label={`Hapus transaksi ${tx.type} ${matLabel}`}
                        title="Hapus Transaksi"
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
        open={matModal}
        onClose={() => {
          setMatModal(false);
          setEditingMaterial(null);
        }}
        title={editingMaterial ? 'Edit Material' : 'Tambah Material Baru'}
      >
        <form onSubmit={(e) => void handleSaveMaterial(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kode Material</label>
              <input
                value={matForm.code}
                onChange={(e) => setMatForm({ ...matForm, code: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
                placeholder="MAT-007"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nama Material *</label>
              <input
                required
                value={matForm.name}
                onChange={(e) => setMatForm({ ...matForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="Semen Tiga Roda 50kg"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
              <select
                aria-label="Pilih proyek material"
                value={matForm.projectId}
                onChange={(e) => setMatForm({ ...matForm, projectId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {projects.length === 0 && <option value="general">Gudang Umum</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Supplier</label>
              <input
                value={matForm.supplier}
                onChange={(e) => setMatForm({ ...matForm, supplier: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="PT Bangunan Jaya"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                {editingMaterial ? 'Stok Saat Ini' : 'Stok Awal'}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={matForm.stock}
                onChange={(e) => setMatForm({ ...matForm, stock: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Minimum Stok</label>
              <input
                type="number"
                min={0}
                step="any"
                value={matForm.minStock}
                onChange={(e) => setMatForm({ ...matForm, minStock: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Satuan</label>
              <input
                value={matForm.unit}
                onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="Sak / Batang / m3"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Harga Satuan (Rp)</label>
              <input
                type="number"
                min={0}
                value={matForm.price}
                onChange={(e) => setMatForm({ ...matForm, price: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setMatModal(false);
                setEditingMaterial(null);
              }}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              {editingMaterial ? 'Simpan Perubahan' : 'Simpan Material'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={txModal}
        onClose={() => {
          setTxModal(false);
          setEditingTx(null);
        }}
        title={editingTx ? 'Edit Transaksi Material' : 'Catat Transaksi Material (In / Out / Request)'}
      >
        <form onSubmit={(e) => void handleSaveTx(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Material</label>
              <select
                aria-label="Material transaksi"
                value={txForm.materialId}
                onChange={(e) => setTxForm({ ...txForm, materialId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {editingTxMaterialMissing && editingTx && (
                  <option value={editingTx.materialId}>
                    Material Dihapus ({editingTx.materialId})
                  </option>
                )}
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} - {m.name} (Stok: {m.stock})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
              <select
                aria-label="Proyek transaksi"
                value={txForm.projectId}
                onChange={(e) => setTxForm({ ...txForm, projectId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {editingTxProjectMissing && editingTx && (
                  <option value={editingTx.projectId}>
                    {editingTx.projectId === 'general' ? 'Gudang Umum' : `Proyek (${editingTx.projectId})`}
                  </option>
                )}
                {projects.length === 0 && !editingTxProjectMissing && (
                  <option value="general">Gudang Umum</option>
                )}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tipe Transaksi</label>
              <select
                aria-label="Tipe transaksi"
                value={txForm.type}
                onChange={(e) => {
                  const nextType = e.target.value as 'In' | 'Out' | 'Request';
                  setTxForm((prev) => ({
                    ...prev,
                    type: nextType,
                    status: !editingTx ? (nextType === 'Request' ? 'Pending' : 'Completed') : prev.status,
                  }));
                }}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="In">Material In (Masuk)</option>
                <option value="Out">Material Out (Keluar)</option>
                <option value="Request">Material Request</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Jumlah</label>
              <input
                aria-label="Jumlah transaksi"
                type="number"
                min={1}
                step="any"
                value={txForm.quantity}
                onChange={(e) => setTxForm({ ...txForm, quantity: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tanggal</label>
              <input
                aria-label="Tanggal transaksi"
                type="date"
                value={txForm.date}
                onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Status</label>
              <select
                aria-label="Status transaksi"
                value={txForm.status}
                onChange={(e) =>
                  setTxForm({
                    ...txForm,
                    status: e.target.value as 'Pending' | 'Approved' | 'Completed',
                  })
                }
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Catatan</label>
            <input
              aria-label="Catatan transaksi"
              value={txForm.notes}
              onChange={(e) => setTxForm({ ...txForm, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              placeholder="Contoh: Pengiriman tahap 1 ke site"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setTxModal(false);
                setEditingTx(null);
              }}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              {editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteMaterial)}
        onCancel={() => setConfirmDeleteMaterial(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Hapus Material"
        message={
          confirmDeleteMaterial
            ? `Apakah Anda yakin ingin menghapus material "${confirmDeleteMaterial.code} - ${confirmDeleteMaterial.name}"?`
            : ''
        }
        confirmLabel="Hapus Material"
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteTx)}
        onCancel={() => setConfirmDeleteTx(null)}
        onConfirm={() => void handleConfirmDeleteTx()}
        title="Hapus Transaksi Material"
        message={
          confirmDeleteTx
            ? `Apakah Anda yakin ingin menghapus transaksi ${confirmDeleteTx.type} (${confirmDeleteTx.quantity} unit) pada ${formatTanggal(confirmDeleteTx.date)}? Stok material terkait akan disesuaikan otomatis.`
            : ''
        }
        confirmLabel="Hapus Transaksi"
      />
    </div>
  );
};
