import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah } from './calculations';
import {
  detectRabCatalogLayout,
  parseRabCatalogMatrix,
  type RabCatalogDetectionResult,
} from './rabCatalog';
import {
  detectRabImportLayout,
  parseRabImportMatrix,
  type ParsedRabExcelItem,
  type RabExcelDetectionResult,
  type RabExcelParseStats,
} from './rabExcelImport';
import type { PayrollRun, RabCatalogItem } from '../types/erp';

function extractSheetMatrix(sheet: XLSX.WorkSheet): unknown[][] {
  const ref = sheet['!ref'];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const maxRow = Math.min(range.e.r, range.s.r + 5000);
  const maxCol = Math.min(range.e.c, range.s.c + 50);

  const matrix: unknown[][] = [];
  for (let r = range.s.r; r <= maxRow; r++) {
    const rowArr: unknown[] = [];
    for (let c = range.s.c; c <= maxCol; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr] as XLSX.CellObject | undefined;
      if (!cell) {
        rowArr.push('');
      } else if (typeof cell.v === 'number') {
        rowArr.push(cell.v);
      } else if (cell.v !== undefined && cell.v !== null && String(cell.v).trim() !== '') {
        rowArr.push(cell.v);
      } else if (cell.w !== undefined && String(cell.w).trim() !== '') {
        rowArr.push(cell.w);
      } else {
        rowArr.push('');
      }
    }
    matrix.push(rowArr);
  }

    // Propagate horizontal merged headers in the first 25 rows so multi-column header spans remain readable per column
  const merges = sheet['!merges'] || [];
  for (const m of merges) {
    const topRel = m.s.r - range.s.r;
    const leftRel = m.s.c - range.s.c;
    const rightRel = m.e.c - range.s.c;
    if (topRel >= 0 && topRel < Math.min(25, matrix.length) && leftRel >= 0) {
      const val = matrix[topRel]?.[leftRel];
      if (val !== undefined && String(val).trim() !== '') {
        for (let c = leftRel + 1; c <= Math.min(rightRel, maxCol - range.s.c); c++) {
          if (String(matrix[topRel]?.[c] ?? '').trim() === '') {
            matrix[topRel][c] = val;
          }
        }
      }
    }
  }

  // Trim trailing completely empty rows caused by styled/formatted Excel ranges
  while (
    matrix.length > 0 &&
    matrix[matrix.length - 1].every((cell) => String(cell ?? '').trim() === '')
  ) {
    matrix.pop();
  }

  // Trim trailing completely empty columns
  let maxUsedCol = 0;
  for (const row of matrix) {
    for (let c = row.length - 1; c >= maxUsedCol; c--) {
      if (String(row[c] ?? '').trim() !== '') {
        maxUsedCol = c + 1;
        break;
      }
    }
  }
  if (maxUsedCol > 0) {
    for (let r = 0; r < matrix.length; r++) {
      if (matrix[r].length > maxUsedCol) {
        matrix[r] = matrix[r].slice(0, maxUsedCol);
      }
    }
  }

  return matrix;
}

export interface RabCatalogSheetInspection {
  name: string;
  matrix: unknown[][];
  detected: RabCatalogDetectionResult;
  totalRows: number;
  previewCount: number;
  nonZeroPriceCount: number;
}

export interface RabCatalogWorkbookInspection {
  fileName: string;
  sheets: RabCatalogSheetInspection[];
  recommendedSheetIndex: number;
}

export async function inspectRabCatalogWorkbook(file: File): Promise<RabCatalogWorkbookInspection> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true });

  const sheets: RabCatalogSheetInspection[] = workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    const matrix = extractSheetMatrix(sheet);
    const detected = detectRabCatalogLayout(matrix);
    const parsed = parseRabCatalogMatrix(matrix, file.name, {
      headerRowIndex: detected.headerRowIndex,
      dataStartRowIndex: detected.dataStartRowIndex,
      mapping: detected.mapping,
    });
    const nonZeroPriceCount = parsed.filter((item) => item.unitPrice > 0).length;
    return {
      name,
      matrix,
      detected,
      totalRows: matrix.length,
      previewCount: parsed.length,
      nonZeroPriceCount,
    };
  });

  let recommendedSheetIndex = 0;
  let bestScore = -1;
  sheets.forEach((s, idx) => {
    const score = s.nonZeroPriceCount * 10 + s.previewCount;
    if (score > bestScore) {
      bestScore = score;
      recommendedSheetIndex = idx;
    }
  });

  return {
    fileName: file.name,
    sheets,
    recommendedSheetIndex,
  };
}

export async function parseRabCatalogExcel(
  file: File
): Promise<Array<Omit<RabCatalogItem, 'id' | 'ownerId'>>> {
  const inspection = await inspectRabCatalogWorkbook(file);
  const chosen = inspection.sheets[inspection.recommendedSheetIndex];
  if (!chosen) return [];
  return parseRabCatalogMatrix(chosen.matrix, file.name, {
    headerRowIndex: chosen.detected.headerRowIndex,
    dataStartRowIndex: chosen.detected.dataStartRowIndex,
    mapping: chosen.detected.mapping,
  });
}

export function exportToExcel(rows: Record<string, unknown>[], filename: string, sheetName = 'Data') {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportTableToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(4, 21, 38);
  doc.rect(0, 0, 297, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('CV KURNIA AGUNG SENTOSA — Construction Project Management', 14, 11);
  doc.setFontSize(10);
  doc.setTextColor(245, 158, 11);
  doc.text(title, 14, 18);
  doc.setTextColor(200, 215, 230);
  doc.setFontSize(8.5);
  doc.text(subtitle, 14, 23);

  autoTable(doc, {
    head: [headers],
    body: rows,
    startY: 32,
    theme: 'grid',
    headStyles: { fillColor: [8, 28, 48], textColor: [255, 255, 255], fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [241, 245, 249] },
  });

  doc.save(`${filename}.pdf`);
}

export function exportPayslipPdf(
  payroll: PayrollRun,
  workerName: string,
  workerCode: string,
  position: string,
  projectName: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  doc.setFillColor(4, 21, 38);
  doc.rect(0, 0, 148, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.text('CV KURNIA AGUNG SENTOSA', 12, 11);
  doc.setFontSize(8.5);
  doc.setTextColor(245, 158, 11);
  doc.text('SLIP GAJI PEKERJA PROYEK (PAYSLIP)', 12, 18);
  doc.setTextColor(203, 213, 225);
  doc.text(`Periode: ${payroll.periodLabel} (${payroll.periodType})`, 12, 23);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text(`ID Pekerja : ${workerCode}`, 12, 36);
  doc.text(`Nama       : ${workerName}`, 12, 42);
  doc.text(`Jabatan    : ${position}`, 12, 48);
  doc.text(`Proyek     : ${projectName}`, 12, 54);
  doc.text(`Hari Hadir : ${payroll.daysPresent} hari`, 12, 60);

  autoTable(doc, {
    startY: 66,
    head: [['Komponen Penghasilan / Potongan', 'Nominal']],
    body: [
      [`Gaji Pokok (${payroll.daysPresent} hr x ${formatRupiah(payroll.dailyWage)})`, formatRupiah(payroll.basicSalary)],
      ['Upah Lembur (Overtime)', formatRupiah(payroll.overtimePay)],
      ['Tunjangan Proyek (Allowance)', formatRupiah(payroll.allowance)],
      ['Bonus Kinerja', formatRupiah(payroll.bonus)],
      ['Total Penghasilan Bruto (Gross)', formatRupiah(payroll.grossSalary)],
      ['Potongan (Deduction)', `- ${formatRupiah(payroll.deduction)}`],
      ['GAJI BERSIH DITERIMA (NET SALARY)', formatRupiah(payroll.netSalary)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [234, 120, 24], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
  });

  doc.save(`Payslip-${workerCode}-${payroll.periodLabel.replace(/\s+/g, '_')}.pdf`);
}

export interface RabImportSheetInspection {
  name: string;
  matrix: unknown[][];
  detected: RabExcelDetectionResult;
  totalRows: number;
  previewCount: number;
  nonZeroPriceCount: number;
  stats: RabExcelParseStats;
}

export interface RabImportWorkbookInspection {
  fileName: string;
  sheets: RabImportSheetInspection[];
  recommendedSheetIndex: number;
}

export async function inspectRabImportWorkbook(
  file: File,
  availableCategories?: string[]
): Promise<RabImportWorkbookInspection> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true });

  const sheets: RabImportSheetInspection[] = workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    const matrix = extractSheetMatrix(sheet);
    const detected = detectRabImportLayout(matrix);
    const { items, stats } = parseRabImportMatrix(matrix, {
      headerRowIndex: detected.headerRowIndex,
      dataStartRowIndex: detected.dataStartRowIndex,
      mapping: detected.mapping,
      availableCategories,
    });
    const nonZeroPriceCount = items.filter((item) => item.unitPrice > 0).length;
    return {
      name,
      matrix,
      detected,
      totalRows: matrix.length,
      previewCount: items.length,
      nonZeroPriceCount,
      stats,
    };
  });

  let recommendedSheetIndex = 0;
  let bestScore = -1;
  sheets.forEach((s, idx) => {
    const score =
      s.previewCount * 10 +
      s.nonZeroPriceCount * 5 +
      (s.detected.hasRecognizedHeader ? 20 : 0);
    if (score > bestScore) {
      bestScore = score;
      recommendedSheetIndex = idx;
    }
  });

  return {
    fileName: file.name,
    sheets,
    recommendedSheetIndex,
  };
}

export async function parseRabExcelFile(
  file: File,
  availableCategories?: string[]
): Promise<ParsedRabExcelItem[]> {
  const inspection = await inspectRabImportWorkbook(file, availableCategories);
  const chosen = inspection.sheets[inspection.recommendedSheetIndex];
  if (!chosen) return [];
  return parseRabImportMatrix(chosen.matrix, {
    headerRowIndex: chosen.detected.headerRowIndex,
    dataStartRowIndex: chosen.detected.dataStartRowIndex,
    mapping: chosen.detected.mapping,
    availableCategories,
  }).items;
}


export function exportRabCatalogTemplate() {
  exportToExcel(
    [
      {
        Kode: 'DUP-0001',
        'Jenis Pekerjaan': 'Pekerjaan Persiapan',
        'Uraian Pekerjaan': "No. 1 — Pengukuran dan pemasangan 1 m' Bouwplank",
        Satuan: "m'",
        'Harga Satuan': 79600,
      },
      {
        Kode: 'DUP-0002',
        'Jenis Pekerjaan': 'Struktur',
        'Uraian Pekerjaan': 'Pekerjaan Cor Beton Bertulang Mutu K-350',
        Satuan: 'm3',
        'Harga Satuan': 2400000,
      },
    ],
    'Template-Database-Item-RAB',
    'Database_RAB'
  );
}
