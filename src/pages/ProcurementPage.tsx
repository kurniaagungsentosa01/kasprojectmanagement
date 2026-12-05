import React, { useState } from 'react';
import { ArrowRight, Plus, ShoppingCart } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggal } from '../utils/calculations';
import { Modal, StatusBadge } from '../components/ui/CommonUI';
import type { ProcurementStage, ProcurementStatus } from '../types/erp';

const STAGES: ProcurementStage[] = ['Purchase Request', 'Quotation', 'Purchase Order', 'Delivery', 'Received'];

export const ProcurementPage: React.FC = () => {
  const { procurementOrders, projects, vendors, addProcurement, updateProcurement } = useAppStore();
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    prNumber: '',
    projectId: projects[0]?.id || '',
    vendorId: vendors[0]?.id || '',
    itemSummary: '',
    totalAmount: '50000000',
    requestDate: '2025-05-26',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.itemSummary.trim()) return;
    await addProcurement({
      prNumber: form.prNumber.trim() || `PR-2025-${String(procurementOrders.length + 43).padStart(3, '0')}`,
      projectId: form.projectId || projects[0]?.id || '',
      vendorId: form.vendorId || vendors[0]?.id || '',
      itemSummary: form.itemSummary.trim(),
      totalAmount: Math.max(0, Number(form.totalAmount) || 0),
      requestDate: form.requestDate,
      stage: 'Purchase Request',
      status: 'Pending Approval',
    });
    setModalOpen(false);
    setForm((f) => ({ ...f, itemSummary: '' }));
  };

  const advanceStage = (id: string, currentStage: ProcurementStage) => {
    const idx = STAGES.indexOf(currentStage);
    const nextStage = STAGES[Math.min(STAGES.length - 1, idx + 1)];
    const nextStatus: ProcurementStatus =
      nextStage === 'Quotation'
        ? 'Approved'
        : nextStage === 'Purchase Order'
        ? 'Ordered'
        : nextStage === 'Delivery'
        ? 'Delivered'
        : 'Completed';
    void updateProcurement(id, { stage: nextStage, status: nextStatus });
  };

  const filtered = procurementOrders.filter((o) => stageFilter === 'All' || o.stage === stageFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Procurement & Purchase Order</h1>
          <p className="text-[12.5px] text-slate-400">
            Alur pengadaan terstruktur: Purchase Request → Quotation → Purchase Order → Delivery → Received.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold self-start"
        >
          <Plus className="w-4 h-4" /> Buat Purchase Request
        </button>
      </div>

      {/* Pipeline Stage Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        <button
          type="button"
          onClick={() => setStageFilter('All')}
          className={`p-2.5 rounded-[7px] border text-left transition-colors ${
            stageFilter === 'All'
              ? 'bg-[#EA7818] text-white border-[#EA7818]'
              : 'bg-[#081C30] text-slate-300 border-sky-400/15'
          }`}
        >
          <div className="text-[10.5px] opacity-80">Semua Tahap</div>
          <div className="text-[15px] font-bold font-mono tabular-nums">{procurementOrders.length}</div>
        </button>
        {STAGES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStageFilter(st)}
            className={`p-2.5 rounded-[7px] border text-left transition-colors ${
              stageFilter === st
                ? 'bg-[#EA7818] text-white border-[#EA7818]'
                : 'bg-[#081C30] text-slate-300 border-sky-400/15 hover:border-sky-400/35'
            }`}
          >
            <div className="text-[10.5px] opacity-80 truncate">{st}</div>
            <div className="text-[15px] font-bold font-mono tabular-nums">
              {procurementOrders.filter((o) => o.stage === st).length}
            </div>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[880px] text-[12px]">
          <thead>
            <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
              <th className="py-3 px-4">No. PR / PO</th>
              <th className="py-3 px-3">Proyek</th>
              <th className="py-3 px-3">Vendor</th>
              <th className="py-3 px-3">Ringkasan Item</th>
              <th className="py-3 px-3">Tanggal</th>
              <th className="py-3 px-3 text-right">Nilai Pengadaan</th>
              <th className="py-3 px-3">Tahap</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-400/10">
            {filtered.map((o) => {
              const proj = projects.find((p) => p.id === o.projectId);
              const vnd = vendors.find((v) => v.id === o.vendorId);
              const isTerminal = o.status === 'Completed' || o.status === 'Rejected';
              return (
                <tr key={o.id} className="hover:bg-[#0C2540]/50">
                  <td className="py-2.5 px-4 font-mono text-sky-400">{o.prNumber}</td>
                  <td className="py-2.5 px-3 text-slate-300">{proj?.name}</td>
                  <td className="py-2.5 px-3 text-white font-medium">{vnd?.name}</td>
                  <td className="py-2.5 px-3 text-slate-200 max-w-[220px] truncate">{o.itemSummary}</td>
                  <td className="py-2.5 px-3 tabular-nums text-slate-400">{formatTanggal(o.requestDate)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-400 font-semibold">{formatRupiah(o.totalAmount)}</td>
                  <td className="py-2.5 px-3 text-sky-300 font-medium">{o.stage}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={o.status} /></td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {!isTerminal && (
                      <button
                        type="button"
                        onClick={() => advanceStage(o.id, o.stage)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] bg-sky-500/15 border border-sky-500/30 text-sky-300 hover:bg-sky-500/25 text-[11px] font-medium"
                      >
                        Lanjut Tahap <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Buat Purchase Request (PR)">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
              <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Vendor</label>
              <select value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Uraian Barang / Jasa *</label>
            <input required value={form.itemSummary} onChange={(e) => setForm({ ...form, itemSummary: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" placeholder="Contoh: 200 Sak Semen & 50 Batang Besi D16" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Estimasi Nilai (Rp)</label>
              <input type="number" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tanggal Request</label>
              <input type="date" value={form.requestDate} onChange={(e) => setForm({ ...form, requestDate: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold flex items-center gap-1.5">
              <ShoppingCart className="w-3.5 h-3.5" /> Ajukan PR
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
