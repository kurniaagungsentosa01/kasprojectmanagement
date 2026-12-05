import React, { useState } from 'react';
import { Building2, History, Mail, Phone, Plus, Star } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggal } from '../utils/calculations';
import { Modal, StatusBadge } from '../components/ui/CommonUI';
import type { Vendor } from '../types/erp';

export const VendorsPage: React.FC = () => {
  const { vendors, procurementOrders, addVendor } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [historyVendor, setHistoryVendor] = useState<Vendor | null>(null);

  const [form, setForm] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
    contactPerson: '',
    category: 'Material Struktur',
    rating: '4.5',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await addVendor({
      name: form.name.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      contactPerson: form.contactPerson.trim(),
      category: form.category.trim(),
      rating: Math.min(5, Math.max(0, Number(form.rating) || 4.5)),
    });
    setModalOpen(false);
  };

  const vendorOrders = historyVendor
    ? procurementOrders.filter((o) => o.vendorId === historyVendor.id)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Manajemen Vendor & Subkontraktor</h1>
          <p className="text-[12.5px] text-slate-400">
            Direktori supplier terverifikasi lengkap dengan rating performa dan riwayat transaksi PO.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold self-start"
        >
          <Plus className="w-4 h-4" /> Tambah Vendor
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {vendors.map((v) => {
          const txCount = procurementOrders.filter((o) => o.vendorId === v.id).length;
          const totalSpend = procurementOrders
            .filter((o) => o.vendorId === v.id)
            .reduce((s, o) => s + o.totalAmount, 0);

          return (
            <div key={v.id} className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-[7px] bg-sky-500/10 border border-sky-400/20 flex items-center justify-center text-sky-400">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-white">{v.name}</h3>
                      <div className="text-[11px] text-amber-400">{v.category}</div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 text-[12px] font-mono font-bold text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {v.rating.toFixed(1)}
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-[12px] text-slate-300">
                  <p className="text-slate-400 text-[11.5px]">{v.address}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <Phone className="w-3.5 h-3.5 text-sky-400" /> {v.phone} ({v.contactPerson})
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-sky-400" /> {v.email}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-sky-400/12 flex items-center justify-between text-[11.5px]">
                <div>
                  <span className="text-slate-400">Total PO: </span>
                  <span className="font-mono font-semibold text-white">{txCount} ({formatRupiah(totalSpend)})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryVendor(v)}
                  className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium"
                >
                  <History className="w-3.5 h-3.5" /> Riwayat
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Vendor Baru">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nama Vendor *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kategori</label>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Contact Person</label>
              <input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Telepon</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Rating (0 - 5)</label>
              <input type="number" step="0.1" min={0} max={5} value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Alamat</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">Simpan Vendor</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyVendor)}
        onClose={() => setHistoryVendor(null)}
        title={`Riwayat Pembelian — ${historyVendor?.name}`}
      >
        <div className="space-y-2.5 text-[12px]">
          {vendorOrders.length === 0 ? (
            <p className="text-slate-400">Belum ada riwayat pembelian tercatat untuk vendor ini.</p>
          ) : (
            vendorOrders.map((o) => (
              <div key={o.id} className="p-3 rounded-[7px] bg-[#061627] border border-sky-400/12 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-sky-400">{o.prNumber}</div>
                  <div className="text-white font-medium">{o.itemSummary}</div>
                  <div className="text-[11px] text-slate-400">{formatTanggal(o.requestDate)}</div>
                </div>
                <div className="text-right space-y-1">
                  <div className="font-mono font-bold text-amber-400">{formatRupiah(o.totalAmount)}</div>
                  <StatusBadge status={o.status} />
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};
