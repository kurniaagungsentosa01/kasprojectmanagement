import React, { useMemo, useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggal } from '../utils/calculations';
import { Modal, StatusBadge } from '../components/ui/CommonUI';
import type { FinanceTxType } from '../types/erp';

export const FinancePage: React.FC = () => {
  const { activeRoute, navigate, projects, rabItems, financeTransactions, addFinanceTx } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    projectId: projects[0]?.id || '',
    type: 'Expense' as FinanceTxType,
    category: 'Material & Struktur',
    description: '',
    amount: '50000000',
    date: '2025-05-26',
    status: 'Paid' as 'Paid' | 'Pending' | 'Overdue',
    referenceNo: '',
  });

  const summary = useMemo(() => {
    const contractValue = projects.reduce((s, p) => s + p.contractValue, 0);
    const totalRab = rabItems.reduce((s, r) => s + r.totalPrice, 0);
    const actualCost = projects.reduce((s, p) => s + p.actualCost, 0);
    const revenue = financeTransactions
      .filter((t) => t.type === 'Revenue' || (t.type === 'Invoice' && t.status === 'Paid'))
      .reduce((s, t) => s + t.amount, 0);
    const expense = financeTransactions
      .filter((t) => t.type === 'Expense' || t.type === 'Payment')
      .reduce((s, t) => s + t.amount, 0);
    const remainingBudget = totalRab - actualCost;
    const profit = revenue - expense;
    return { contractValue, totalRab, actualCost, revenue, expense, remainingBudget, profit };
  }, [financeTransactions, projects, rabItems]);

  const cashflowChartData = useMemo(() => {
    return projects.slice(0, 5).map((p) => {
      const rev = financeTransactions
        .filter((f) => f.projectId === p.id && (f.type === 'Revenue' || f.type === 'Invoice'))
        .reduce((s, f) => s + f.amount, 0);
      const exp = financeTransactions
        .filter((f) => f.projectId === p.id && (f.type === 'Expense' || f.type === 'Payment'))
        .reduce((s, f) => s + f.amount, 0);
      return {
        name: p.name.slice(0, 16),
        revenue: Math.round((rev / 1_000_000_000) * 100) / 100,
        expense: Math.round((exp / 1_000_000_000) * 100) / 100,
      };
    });
  }, [financeTransactions, projects]);

  const typeFilter: FinanceTxType | 'All' =
    activeRoute === 'finance-expense'
      ? 'Expense'
      : activeRoute === 'finance-invoice'
      ? 'Invoice'
      : activeRoute === 'finance-payment'
      ? 'Payment'
      : 'All';

  const filteredTx = financeTransactions.filter((t) => typeFilter === 'All' || t.type === typeFilter);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim()) return;
    await addFinanceTx({
      projectId: form.projectId || projects[0]?.id || '',
      type: form.type,
      category: form.category.trim(),
      description: form.description.trim(),
      amount: Math.max(0, Number(form.amount) || 0),
      date: form.date,
      status: form.status,
      referenceNo: form.referenceNo.trim() || `FIN-${Date.now().toString().slice(-4)}`,
    });
    setModalOpen(false);
    setForm((f) => ({ ...f, description: '' }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Manajemen Keuangan (Finance & Cashflow)</h1>
          <p className="text-[12.5px] text-slate-400">
            Pengendalian arus kas proyek, pengeluaran aktual, penagihan invoice termin, dan pelacakan pembayaran.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold self-start"
        >
          <Plus className="w-4 h-4" /> Catat Transaksi
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {[
          { label: 'Cashflow', route: 'finance-cashflow' as const },
          { label: 'Expense', route: 'finance-expense' as const },
          { label: 'Invoice', route: 'finance-invoice' as const },
          { label: 'Payment', route: 'finance-payment' as const },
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Nilai Kontrak</div>
          <div className="text-[14px] font-bold text-white font-mono tabular-nums mt-1">{formatRupiah(summary.contractValue)}</div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Total RAB</div>
          <div className="text-[14px] font-bold text-sky-400 font-mono tabular-nums mt-1">{formatRupiah(summary.totalRab)}</div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Biaya Aktual</div>
          <div className="text-[14px] font-bold text-amber-400 font-mono tabular-nums mt-1">{formatRupiah(summary.actualCost)}</div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Revenue Masuk</div>
          <div className="text-[14px] font-bold text-emerald-400 font-mono tabular-nums mt-1">{formatRupiah(summary.revenue)}</div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Total Expense</div>
          <div className="text-[14px] font-bold text-rose-400 font-mono tabular-nums mt-1">{formatRupiah(summary.expense)}</div>
        </div>
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5">
          <div className="text-[11px] text-slate-400">Profit Bersih</div>
          <div className={`text-[14px] font-bold font-mono tabular-nums mt-1 ${summary.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatRupiah(summary.profit)}
          </div>
        </div>
      </div>

      {activeRoute === 'finance-cashflow' && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4">
          <h3 className="text-[14px] font-semibold text-white mb-3 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-amber-400" /> Grafik Cashflow per Proyek (Miliar Rp)
          </h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cashflowChartData}>
                <CartesianGrid stroke="rgba(56,189,248,0.1)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${v} M`} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#051526', border: '1px solid rgba(56,189,248,0.25)', borderRadius: '8px' }} />
                <Bar dataKey="revenue" name="Revenue (M)" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                <Bar dataKey="expense" name="Expense (M)" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Ledger Table */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px] text-[12px]">
          <thead>
            <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
              <th className="py-3 px-4">No. Referensi</th>
              <th className="py-3 px-3">Tanggal</th>
              <th className="py-3 px-3">Proyek</th>
              <th className="py-3 px-3">Tipe</th>
              <th className="py-3 px-3">Deskripsi</th>
              <th className="py-3 px-3 text-right">Nominal</th>
              <th className="py-3 px-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-400/10">
            {filteredTx.map((t) => {
              const proj = projects.find((p) => p.id === t.projectId);
              return (
                <tr key={t.id} className="hover:bg-[#0C2540]/50">
                  <td className="py-2.5 px-4 font-mono text-sky-400">{t.referenceNo}</td>
                  <td className="py-2.5 px-3 tabular-nums text-slate-400">{formatTanggal(t.date)}</td>
                  <td className="py-2.5 px-3 text-slate-300">{proj?.name}</td>
                  <td className="py-2.5 px-3 font-medium text-amber-400">{t.type}</td>
                  <td className="py-2.5 px-3 text-white">{t.description}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-white">{formatRupiah(t.amount)}</td>
                  <td className="py-2.5 px-4 text-right"><StatusBadge status={t.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Transaksi Keuangan">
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
              <label className="block text-[11px] text-slate-400 mb-1">Tipe Transaksi</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as FinanceTxType })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                <option value="Revenue">Revenue</option>
                <option value="Expense">Expense</option>
                <option value="Invoice">Invoice</option>
                <option value="Payment">Payment</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nominal (Rp)</label>
              <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'Paid' | 'Pending' | 'Overdue' })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Deskripsi *</label>
            <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">Simpan Transaksi</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
