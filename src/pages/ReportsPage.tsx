import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah, formatTanggal } from '../utils/calculations';
import { exportTableToPdf, exportToExcel } from '../utils/exporters';

const REPORT_TYPES = [
  'Project Progress',
  'Cost Report',
  'Budget Report',
  'Manpower',
  'Attendance',
  'Payroll',
  'Material',
  'Equipment',
  'Procurement',
  'Cashflow',
] as const;

type ReportType = (typeof REPORT_TYPES)[number];

export const ReportsPage: React.FC = () => {
  const {
    projects,
    rabItems,
    workers,
    attendance,
    payrolls,
    materials,
    equipment,
    procurementOrders,
    financeTransactions,
  } = useAppStore();

  const [reportType, setReportType] = useState<ReportType>('Project Progress');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('2025-01-01');
  const [dateTo, setDateTo] = useState('2025-12-31');

  const { headers, rows } = useMemo(() => {
    const matchProj = (pid: string) => projectFilter === 'all' || pid === projectFilter;
    const projName = (pid: string) => projects.find((p) => p.id === pid)?.name || pid;

    switch (reportType) {
      case 'Project Progress':
        return {
          headers: ['Kode', 'Nama Proyek', 'Lokasi', 'Nilai Kontrak', 'Biaya Aktual', 'Progress', 'Status'],
          rows: projects
            .filter((p) => matchProj(p.id))
            .map((p) => [p.code, p.name, p.location, formatRupiah(p.contractValue), formatRupiah(p.actualCost), `${p.progress}%`, p.status]),
        };
      case 'Cost Report':
      case 'Budget Report':
        return {
          headers: ['Kode', 'Proyek', 'Kategori', 'Uraian', 'Total RAB', 'Realisasi'],
          rows: rabItems
            .filter((r) => matchProj(r.projectId))
            .map((r) => [r.code, projName(r.projectId), r.category, r.description, formatRupiah(r.totalPrice), formatRupiah(r.realizedCost)]),
        };
      case 'Manpower':
        return {
          headers: ['ID', 'Nama', 'Jabatan', 'Proyek', 'Upah Harian', 'Status'],
          rows: workers
            .filter((w) => matchProj(w.projectId))
            .slice(0, 25)
            .map((w) => [w.workerCode, w.name, w.position, projName(w.projectId), formatRupiah(w.dailyWage), w.status]),
        };
      case 'Attendance':
        return {
          headers: ['Tanggal', 'Worker ID', 'Proyek', 'Status', 'Jam Lembur'],
          rows: attendance
            .filter((a) => matchProj(a.projectId) && a.date >= dateFrom && a.date <= dateTo)
            .slice(0, 25)
            .map((a) => [formatTanggal(a.date), a.workerId, projName(a.projectId), a.status, `${a.overtimeHours} jam`]),
        };
      case 'Payroll':
        return {
          headers: ['Periode', 'Worker ID', 'Proyek', 'Hadir', 'Basic Salary', 'Net Salary'],
          rows: payrolls
            .filter((p) => matchProj(p.projectId))
            .map((p) => [p.periodLabel, p.workerId, projName(p.projectId), `${p.daysPresent} hr`, formatRupiah(p.basicSalary), formatRupiah(p.netSalary)]),
        };
      case 'Material':
        return {
          headers: ['Kode', 'Nama Material', 'Proyek', 'Stok', 'Min Stok', 'Harga Satuan'],
          rows: materials
            .filter((m) => matchProj(m.projectId))
            .map((m) => [m.code, m.name, projName(m.projectId), `${m.stock} ${m.unit}`, `${m.minStock} ${m.unit}`, formatRupiah(m.price)]),
        };
      case 'Equipment':
        return {
          headers: ['Kode', 'Nama Alat', 'Kategori', 'Proyek', 'Kondisi', 'Status'],
          rows: equipment
            .filter((e) => matchProj(e.projectId))
            .map((e) => [e.code, e.name, e.category, projName(e.projectId), e.condition, e.status]),
        };
      case 'Procurement':
        return {
          headers: ['No. PR/PO', 'Proyek', 'Item', 'Tahap', 'Status', 'Nilai'],
          rows: procurementOrders
            .filter((o) => matchProj(o.projectId))
            .map((o) => [o.prNumber, projName(o.projectId), o.itemSummary, o.stage, o.status, formatRupiah(o.totalAmount)]),
        };
      case 'Cashflow':
        return {
          headers: ['Ref No.', 'Tanggal', 'Proyek', 'Tipe', 'Deskripsi', 'Nominal', 'Status'],
          rows: financeTransactions
            .filter((f) => matchProj(f.projectId) && f.date >= dateFrom && f.date <= dateTo)
            .map((f) => [f.referenceNo, formatTanggal(f.date), projName(f.projectId), f.type, f.description, formatRupiah(f.amount), f.status]),
        };
    }
  }, [attendance, dateFrom, dateTo, equipment, financeTransactions, materials, payrolls, procurementOrders, projectFilter, projects, rabItems, reportType, workers]);

  const handleExcel = () => {
    const objRows = rows.map((r) => {
      const rec: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        rec[h] = r[i];
      });
      return rec;
    });
    exportToExcel(objRows, `Laporan-${reportType.replace(/\s+/g, '-')}`, reportType.slice(0, 28));
  };

  const handlePdf = () => {
    exportTableToPdf(
      `LAPORAN ${reportType.toUpperCase()}`,
      `Periode: ${formatTanggal(dateFrom)} s/d ${formatTanggal(dateTo)}`,
      headers,
      rows,
      `Laporan-${reportType.replace(/\s+/g, '-')}`
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[20px] font-bold text-white">Reporting Center</h1>
          <p className="text-[12.5px] text-slate-400">
            Laporan terintegrasi seluruh modul konstruksi dengan filter proyek, rentang tanggal, ekspor Excel, PDF, dan cetak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 text-[12px]">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> Export Excel
          </button>
          <button type="button" onClick={handlePdf} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 text-[12px]">
            <Download className="w-3.5 h-3.5 text-rose-400" /> Export PDF
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] text-white text-[12px] font-semibold">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Report Type Selector */}
      <div className="flex flex-wrap gap-1.5 no-print">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt}
            type="button"
            onClick={() => setReportType(rt)}
            className={`px-3 py-1.5 rounded-[6px] text-[11.5px] font-medium border ${
              reportType === rt
                ? 'bg-[#EA7818] text-white border-[#EA7818]'
                : 'bg-[#081C30] text-slate-300 border-sky-400/15'
            }`}
          >
            {rt}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5 flex flex-wrap items-center gap-3 no-print">
        <select
          aria-label="Filter proyek laporan"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="bg-[#041526] border border-sky-400/20 rounded-[6px] px-3 py-1.5 text-[12px] text-white"
        >
          <option value="all">Semua Proyek</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <div className="flex items-center gap-2 text-[12px] text-slate-300">
          <span>Dari:</span>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-[#041526] border border-sky-400/20 rounded-[6px] px-2.5 py-1.5 text-white" />
          <span>s/d:</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-[#041526] border border-sky-400/20 rounded-[6px] px-2.5 py-1.5 text-white" />
        </div>
      </div>

      {/* Preview Table */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
        <div className="px-4 py-3 border-b border-sky-400/15 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-white">Laporan {reportType}</h3>
          <span className="text-[11px] text-slate-400">{rows.length} baris data</span>
        </div>
        <table className="w-full text-left border-collapse min-w-[740px] text-[12px]">
          <thead>
            <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
              {headers.map((h) => (
                <th key={h} className="py-3 px-4">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-400/10">
            {rows.map((row, idx) => (
              <tr key={idx} className="hover:bg-[#0C2540]/50">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="py-2.5 px-4 text-slate-200 tabular-nums">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
