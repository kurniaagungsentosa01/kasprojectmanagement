import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Download,
  FileSpreadsheet,
  Lock,
  Printer,
  Unlock,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah } from '../utils/calculations';
import { exportPayslipPdf, exportTableToPdf, exportToExcel } from '../utils/exporters';
import { Modal } from '../components/ui/CommonUI';
import type { PayrollPeriodType } from '../types/erp';

export const PayrollPage: React.FC = () => {
  const { payrolls, workers, projects, generatePayrollForPeriod, toggleLockPayroll } = useAppStore();
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [genOpen, setGenOpen] = useState(false);

  const [genForm, setGenForm] = useState({
    periodLabel: 'Juni 2025',
    periodType: 'Monthly' as PayrollPeriodType,
    projectId: 'all',
    allowance: '250000',
    bonus: '100000',
    deduction: '0',
  });

  const filtered = useMemo(
    () => (periodFilter === 'all' ? payrolls : payrolls.filter((p) => p.periodLabel === periodFilter)),
    [payrolls, periodFilter]
  );

  const periods = useMemo(() => Array.from(new Set(payrolls.map((p) => p.periodLabel))), [payrolls]);
  const totalNet = useMemo(() => filtered.reduce((s, p) => s + p.netSalary, 0), [filtered]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await generatePayrollForPeriod({
      periodLabel: genForm.periodLabel.trim() || 'Juni 2025',
      periodType: genForm.periodType,
      projectId: genForm.projectId,
      allowance: Math.max(0, Number(genForm.allowance) || 0),
      bonus: Math.max(0, Number(genForm.bonus) || 0),
      deduction: Math.max(0, Number(genForm.deduction) || 0),
    });
    setGenOpen(false);
  };

  const handleExportExcel = () => {
    exportToExcel(
      filtered.map((p) => {
        const w = workers.find((x) => x.id === p.workerId);
        return {
          Periode: p.periodLabel,
          Tipe: p.periodType,
          Nama: w?.name || p.workerId,
          'Hari Hadir': p.daysPresent,
          'Upah Harian': p.dailyWage,
          'Gaji Pokok': p.basicSalary,
          Lembur: p.overtimePay,
          Tunjangan: p.allowance,
          Bonus: p.bonus,
          Potongan: p.deduction,
          'Net Salary': p.netSalary,
        };
      }),
      'Payroll-Kurnia-Agung-Sentosa',
      'Payroll'
    );
  };

  const handleExportPdf = () => {
    exportTableToPdf(
      'REKAPITULASI PAYROLL PEKERJA PROYEK',
      `Total Pembayaran Bersih: ${formatRupiah(totalNet)}`,
      ['Periode', 'Nama Pekerja', 'Hadir', 'Gaji Pokok', 'Lembur', 'Tunjangan+Bonus', 'Potongan', 'Net Salary'],
      filtered.map((p) => {
        const w = workers.find((x) => x.id === p.workerId);
        return [
          p.periodLabel,
          w?.name || p.workerId,
          `${p.daysPresent} hr`,
          formatRupiah(p.basicSalary),
          formatRupiah(p.overtimePay),
          formatRupiah(p.allowance + p.bonus),
          formatRupiah(p.deduction),
          formatRupiah(p.netSalary),
        ];
      }),
      'Rekap-Payroll-Kurnia-Agung-Sentosa'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Payroll Terintegrasi Absensi</h1>
          <p className="text-[12.5px] text-slate-400">
            Formula otomatis: Gaji Pokok = Hari Hadir × Upah Harian; Gross = Pokok + Lembur + Tunjangan + Bonus; Net = Gross - Potongan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Periode Payroll"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="bg-[#081C30] border border-sky-400/20 rounded-[7px] px-3 py-2 text-[12px] text-white"
          >
            <option value="all">Semua Periode</option>
            {periods.map((per) => (
              <option key={per} value={per}>{per}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 text-[12px]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 text-[12px]"
          >
            <Download className="w-3.5 h-3.5 text-rose-400" /> PDF
          </button>
          <button
            type="button"
            onClick={() => setGenOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
          >
            <Calculator className="w-4 h-4" /> Generate Payroll
          </button>
        </div>
      </div>

      {/* Summary Banner */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] text-slate-400">Total Net Payroll Ditampilkan ({filtered.length} slip)</div>
          <div className="text-[22px] font-bold text-amber-400 font-mono tabular-nums mt-0.5">{formatRupiah(totalNet)}</div>
        </div>
        <div className="text-[11.5px] text-slate-400">
          Slip yang sudah dikunci (<span className="text-emerald-400 font-semibold">Locked</span>) terlindungi dari perubahan non-admin.
        </div>
      </div>

      {/* Payroll Table */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[980px] text-[12px]">
          <thead>
            <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
              <th className="py-3 px-4">Pekerja</th>
              <th className="py-3 px-3">Periode</th>
              <th className="py-3 px-2 text-right">Hadir</th>
              <th className="py-3 px-3 text-right">Basic Salary</th>
              <th className="py-3 px-3 text-right">Overtime</th>
              <th className="py-3 px-3 text-right">Tunjangan & Bonus</th>
              <th className="py-3 px-3 text-right">Potongan</th>
              <th className="py-3 px-3 text-right">Net Salary</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-400/10">
            {filtered.map((p) => {
              const w = workers.find((x) => x.id === p.workerId);
              const proj = projects.find((x) => x.id === p.projectId);
              return (
                <tr key={p.id} className="hover:bg-[#0C2540]/50">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-white">{w?.name || p.workerId}</div>
                    <div className="text-[10.5px] text-slate-400">{w?.position} · {proj?.name}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {p.periodLabel} <span className="text-[10.5px] text-sky-400">({p.periodType})</span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">{p.daysPresent} hr</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">{formatRupiah(p.basicSalary)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-400">{formatRupiah(p.overtimePay)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400">{formatRupiah(p.allowance + p.bonus)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-400">{formatRupiah(p.deduction)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-400">{formatRupiah(p.netSalary)}</td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          exportPayslipPdf(
                            p,
                            w?.name || p.workerId,
                            w?.workerCode || p.workerId,
                            w?.position || 'Pekerja',
                            proj?.name || 'Proyek'
                          )
                        }
                        title="Print Payslip PDF"
                        aria-label={`Print payslip ${w?.name}`}
                        className="p-1.5 rounded-[5px] text-sky-400 hover:bg-sky-500/15"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleLockPayroll(p.id, !p.locked)}
                        title={p.locked ? 'Buka Kunci Payroll' : 'Lock Payroll'}
                        aria-label={`${p.locked ? 'Unlock' : 'Lock'} payroll ${w?.name}`}
                        className={`p-1.5 rounded-[5px] ${
                          p.locked ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-400 hover:bg-amber-500/15'
                        }`}
                      >
                        {p.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Generate Payroll Otomatis">
        <form onSubmit={(e) => void handleGenerate(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Label Periode</label>
              <input value={genForm.periodLabel} onChange={(e) => setGenForm({ ...genForm, periodLabel: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tipe Periode</label>
              <select value={genForm.periodType} onChange={(e) => setGenForm({ ...genForm, periodType: e.target.value as PayrollPeriodType })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Bi-weekly">Bi-weekly</option>
                <option value="Monthly">Monthly</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
            <select value={genForm.projectId} onChange={(e) => setGenForm({ ...genForm, projectId: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
              <option value="all">Semua Proyek</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Allowance (Rp)</label>
              <input type="number" value={genForm.allowance} onChange={(e) => setGenForm({ ...genForm, allowance: e.target.value })} className="w-full px-2.5 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Bonus (Rp)</label>
              <input type="number" value={genForm.bonus} onChange={(e) => setGenForm({ ...genForm, bonus: e.target.value })} className="w-full px-2.5 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Deduction (Rp)</label>
              <input type="number" value={genForm.deduction} onChange={(e) => setGenForm({ ...genForm, deduction: e.target.value })} className="w-full px-2.5 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGenOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">Generate Sekarang</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
