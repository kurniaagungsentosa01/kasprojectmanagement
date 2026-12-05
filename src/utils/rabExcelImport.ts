import { DEFAULT_RAB_CATEGORIES, type RabCategory } from '../types/erp';
import {
  CATEGORY_ALIASES,
  CODE_ALIASES,
  DESC_ALIASES,
  PRICE_ALIASES,
  SUMMARY_ROW_REGEX,
  UNIT_ALIASES,
  UNIT_VALUE_REGEX,
  columnIndexToLetter,
  findBestPriceColumn,
  findColumnIndex,
  inferRabCategory,
  looksLikeDataRow,
  normalizeHeaderCell,
  parseDecimalNumber,
  parseRupiahNumber,
  type RabCatalogColumnPreview,
} from './rabCatalog';

export const VOLUME_ALIASES = [
  'volume pekerjaan',
  'volume',
  'vol.',
  'vol',
  'qty',
  'quantity',
  'kuantitas',
  'jumlah volume',
  'jml vol',
  'jml',
];

export interface RabExcelColumnMapping {
  code: number;
  category: number;
  description: number;
  volume: number;
  unit: number;
  unitPrice: number;
}

export interface RabExcelDetectionResult {
  headerRowIndex: number;
  dataStartRowIndex: number;
  mapping: RabExcelColumnMapping;
  columns: RabCatalogColumnPreview[];
  hasRecognizedHeader: boolean;
}

export interface ParsedRabExcelItem {
  code: string;
  category: RabCategory;
  description: string;
  volume: number;
  unit: string;
  unitPrice: number;
}

export interface RabExcelParseStats {
  totalRowsScanned: number;
  validCount: number;
  skippedEmptyRows: number;
  skippedSectionRows: number;
  skippedSummaryRows: number;
  skippedRepeatedHeaderRows: number;
  skippedInvalidRows: number;
}

export interface ParseRabImportOptions {
  headerRowIndex?: number;
  dataStartRowIndex?: number;
  mapping?: RabExcelColumnMapping;
  availableCategories?: string[];
}

function isEmptyOrDashCell(val: unknown): boolean {
  const t = String(val ?? '').trim();
  return t === '' || /^[-–—]+$/.test(t);
}

function findVolumeColumnIndex(headers: string[], exclude: Set<number>): number {
  for (const alias of VOLUME_ALIASES) {
    const exact = headers.findIndex((h, idx) => !exclude.has(idx) && h === alias);
    if (exact !== -1) return exact;
  }
  for (const alias of VOLUME_ALIASES) {
    if (alias === 'jml') continue; // avoid matching "jml harga" via loose partial
    const partial = headers.findIndex(
      (h, idx) => !exclude.has(idx) && h.includes(alias) && !h.includes('harga') && !h.includes('rp')
    );
    if (partial !== -1) return partial;
  }
  return -1;
}

export function detectRabImportLayout(matrix: unknown[][]): RabExcelDetectionResult {
  const maxCols = matrix
    .slice(0, 60)
    .reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), 0);

  let bestHeaderRow = -1;
  let bestDataStartRow = 0;
  let bestScore = 0;
  let bestHeaders: string[] = [];
  let bestMapping: RabExcelColumnMapping = {
    code: maxCols > 1 ? 0 : -1,
    category: -1,
    description: maxCols > 1 ? 1 : 0,
    volume: -1,
    unit: maxCols > 2 ? 2 : -1,
    unitPrice: maxCols > 3 ? 3 : -1,
  };

  const scanLimit = Math.min(matrix.length, 35);
  for (let i = 0; i < scanLimit; i++) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const nextRow = i + 1 < matrix.length && Array.isArray(matrix[i + 1]) ? matrix[i + 1] : [];

    const rowNonEmptyCount = row.filter((c) => normalizeHeaderCell(c) !== '').length;
    const nextNonEmptyCount = nextRow.filter((c) => normalizeHeaderCell(c) !== '').length;
    const nextHasSubheaderKeyword = nextRow.some((c) =>
      /\b(upah|tenaga|bahan|material|alat|peralatan|jumlah|total|rp|sat|satuan|harga|vol|volume)\b/.test(
        normalizeHeaderCell(c)
      )
    );
    const useTwoRow =
      rowNonEmptyCount >= 2 &&
      nextNonEmptyCount >= 2 &&
      !looksLikeDataRow(row) &&
      !looksLikeDataRow(nextRow) &&
      nextHasSubheaderKeyword;

    const variants: Array<{ headers: string[]; dataStart: number; bonus: number }> = [
      {
        headers: Array.from({ length: maxCols }, (_, c) => normalizeHeaderCell(row[c])),
        dataStart: i + 1,
        bonus: 0,
      },
    ];
    if (useTwoRow) {
      variants.push({
        headers: Array.from({ length: maxCols }, (_, c) =>
          `${normalizeHeaderCell(row[c])} ${normalizeHeaderCell(nextRow[c])}`.trim()
        ),
        dataStart: i + 2,
        bonus: 0.5,
      });
    }

    for (const variant of variants) {
      const used = new Set<number>();
      const descIdx = findColumnIndex(variant.headers, DESC_ALIASES, used);
      if (descIdx !== -1) used.add(descIdx);
      const unitIdx = findColumnIndex(variant.headers, UNIT_ALIASES, used);
      if (unitIdx !== -1) used.add(unitIdx);
      const volumeIdx = findVolumeColumnIndex(variant.headers, used);
      if (volumeIdx !== -1) used.add(volumeIdx);
      const codeIdx = findColumnIndex(variant.headers, CODE_ALIASES, used);
      if (codeIdx !== -1) used.add(codeIdx);
      const catIdx = findColumnIndex(variant.headers, CATEGORY_ALIASES, used);
      if (catIdx !== -1) used.add(catIdx);
      const rawPriceIdx = findColumnIndex(variant.headers, PRICE_ALIASES, used);

      const score =
        (descIdx !== -1 ? 3 : 0) +
        (rawPriceIdx !== -1 ? 3 : 0) +
        (volumeIdx !== -1 ? 2.5 : 0) +
        (unitIdx !== -1 ? 2 : 0) +
        (codeIdx !== -1 ? 1 : 0) +
        (catIdx !== -1 ? 1 : 0) +
        variant.bonus;

      if (score > bestScore && descIdx !== -1) {
        bestScore = score;
        bestHeaderRow = i;
        bestDataStartRow = variant.dataStart;
        bestHeaders = variant.headers;
        bestMapping = {
          code: codeIdx,
          category: catIdx,
          description: descIdx,
          volume: volumeIdx,
          unit: unitIdx,
          unitPrice: rawPriceIdx,
        };
      }
    }
  }

  const hasRecognizedHeader = bestHeaderRow !== -1;

  if (!hasRecognizedHeader) {
    const sampleRows = matrix.slice(0, Math.min(matrix.length, 40));
    const unitScores = Array.from({ length: maxCols }, () => 0);
    const textLengths = Array.from({ length: maxCols }, () => 0);
    const codeScores = Array.from({ length: maxCols }, () => 0);

    for (const row of sampleRows) {
      if (!Array.isArray(row)) continue;
      for (let c = 0; c < maxCols; c++) {
        const val = String(row[c] ?? '').trim();
        if (!val) continue;
        if (UNIT_VALUE_REGEX.test(val)) unitScores[c] += 2;
        if (val.length <= 20 && /^[a-z0-9._\-/]+$/i.test(val)) codeScores[c] += 1;
        if (!/^\d+([.,]\d+)?$/.test(val) && !UNIT_VALUE_REGEX.test(val)) {
          textLengths[c] += val.length;
        }
      }
    }

    const descCol = textLengths.reduce((best, len, idx) => (len > textLengths[best] ? idx : best), 0);
    const unitCol = unitScores.reduce(
      (best, sc, idx) => (idx !== descCol && sc > (best === -1 ? 0 : unitScores[best]) ? idx : best),
      -1
    );
    const codeCol = codeScores.reduce(
      (best, sc, idx) => (idx !== descCol && idx !== unitCol && sc > (best === -1 ? 0 : codeScores[best]) ? idx : best),
      -1
    );

    bestHeaderRow = -1;
    bestDataStartRow = 0;
    bestHeaders = Array.from({ length: maxCols }, () => '');
    bestMapping = {
      code: codeCol,
      category: -1,
      description: maxCols > 0 ? descCol : -1,
      volume: -1,
      unit: unitCol,
      unitPrice: -1,
    };
  }

  const excludedForPrice = new Set<number>();
  if (bestMapping.description >= 0) excludedForPrice.add(bestMapping.description);
  if (bestMapping.unit >= 0) excludedForPrice.add(bestMapping.unit);
  if (bestMapping.code >= 0) excludedForPrice.add(bestMapping.code);
  if (bestMapping.volume >= 0) excludedForPrice.add(bestMapping.volume);
  if (bestMapping.category >= 0) excludedForPrice.add(bestMapping.category);

  bestMapping.unitPrice = findBestPriceColumn(
    matrix,
    bestDataStartRow,
    maxCols,
    bestHeaders,
    bestMapping.unitPrice,
    excludedForPrice
  );

  // If no Volume header existed, try inferring a small-number column right next to Unit
  if (bestMapping.volume < 0 && bestMapping.unit >= 0 && maxCols > 0) {
    const candidates = [bestMapping.unit - 1, bestMapping.unit + 1].filter(
      (c) =>
        c >= 0 &&
        c < maxCols &&
        c !== bestMapping.description &&
        c !== bestMapping.code &&
        c !== bestMapping.category &&
        c !== bestMapping.unitPrice
    );
    for (const c of candidates) {
      let numericSamples = 0;
      for (let r = bestDataStartRow; r < Math.min(matrix.length, bestDataStartRow + 30); r++) {
        const row = Array.isArray(matrix[r]) ? matrix[r] : [];
        const txt = String(row[c] ?? '').trim();
        if (!txt || /^rp/i.test(txt)) continue;
        const num = parseDecimalNumber(row[c]);
        if (num > 0 && num < 100000) numericSamples++;
      }
      if (numericSamples >= 2) {
        bestMapping.volume = c;
        break;
      }
    }
  }

  const headerSourceRow = bestHeaderRow >= 0 && Array.isArray(matrix[bestHeaderRow]) ? matrix[bestHeaderRow] : [];
  const subHeaderRow =
    bestHeaderRow >= 0 && bestDataStartRow - bestHeaderRow > 1 && Array.isArray(matrix[bestHeaderRow + 1])
      ? matrix[bestHeaderRow + 1]
      : [];

  const columns: RabCatalogColumnPreview[] = Array.from({ length: maxCols }, (_, colIdx) => {
    const h1 = String(headerSourceRow[colIdx] ?? '').replace(/\s+/g, ' ').trim();
    const h2 = String(subHeaderRow[colIdx] ?? '').replace(/\s+/g, ' ').trim();
    const headerLabel = [h1, h2].filter(Boolean).join(' / ') || `Kolom ${columnIndexToLetter(colIdx)}`;

    let sample = '';
    for (let r = bestDataStartRow; r < Math.min(matrix.length, bestDataStartRow + 15); r++) {
      const row = Array.isArray(matrix[r]) ? matrix[r] : [];
      const val = String(row[colIdx] ?? '').trim();
      if (val) {
        sample = val;
        break;
      }
    }

    return {
      index: colIdx,
      letter: columnIndexToLetter(colIdx),
      header: headerLabel,
      sample,
    };
  });

  return {
    headerRowIndex: bestHeaderRow,
    dataStartRowIndex: bestDataStartRow,
    mapping: bestMapping,
    columns,
    hasRecognizedHeader,
  };
}

function resolveImportedCategory(
  rawCategory: string,
  activeSectionHeading: string,
  description: string,
  knownCategories: string[]
): RabCategory {
  const cleanCat = rawCategory.replace(/\s+/g, ' ').trim();
  if (cleanCat && !/^[-–—./_]+$/.test(cleanCat) && !/^\d+([.,]\d+)?$/.test(cleanCat)) {
    const knownMatch = knownCategories.find((c) => c.toLowerCase() === cleanCat.toLowerCase());
    if (knownMatch) return knownMatch;
    const defaultMatch = DEFAULT_RAB_CATEGORIES.find((c) => c.toLowerCase() === cleanCat.toLowerCase());
    if (defaultMatch) return defaultMatch;
    // Preserve explicit custom category name from Excel
    return cleanCat.slice(0, 80);
  }
  return inferRabCategory('', activeSectionHeading || description);
}

export function parseRabImportMatrix(
  matrix: unknown[][],
  options?: ParseRabImportOptions
): { items: ParsedRabExcelItem[]; stats: RabExcelParseStats } {
  const emptyStats: RabExcelParseStats = {
    totalRowsScanned: 0,
    validCount: 0,
    skippedEmptyRows: 0,
    skippedSectionRows: 0,
    skippedSummaryRows: 0,
    skippedRepeatedHeaderRows: 0,
    skippedInvalidRows: 0,
  };

  if (!Array.isArray(matrix) || matrix.length === 0) {
    return { items: [], stats: emptyStats };
  }

  const detected = detectRabImportLayout(matrix);
  const headerRowIdx = options?.headerRowIndex !== undefined ? options.headerRowIndex : detected.headerRowIndex;
  const startRowIdx =
    options?.dataStartRowIndex !== undefined
      ? options.dataStartRowIndex
      : options?.headerRowIndex !== undefined
      ? options.headerRowIndex + 1
      : detected.dataStartRowIndex;
  const colMap = options?.mapping ?? detected.mapping;
  const knownCategories = options?.availableCategories ?? [...DEFAULT_RAB_CATEGORIES];

  if (colMap.description < 0) {
    return { items: [], stats: emptyStats };
  }

  const items: ParsedRabExcelItem[] = [];
  let activeSectionHeading = '';
  const stats: RabExcelParseStats = { ...emptyStats };

  for (let r = Math.max(0, startRowIdx); r < matrix.length; r++) {
    if (r === headerRowIdx) continue;
    stats.totalRowsScanned++;

    const row = Array.isArray(matrix[r]) ? matrix[r] : [];
    if (row.every((c) => isEmptyOrDashCell(c))) {
      stats.skippedEmptyRows++;
      continue;
    }

    const rawCode = colMap.code >= 0 ? String(row[colMap.code] ?? '').replace(/\s+/g, ' ').trim() : '';
    const rawDesc = colMap.description >= 0 ? String(row[colMap.description] ?? '').replace(/\s+/g, ' ').trim() : '';
    const rawUnit = colMap.unit >= 0 ? String(row[colMap.unit] ?? '').replace(/\s+/g, ' ').trim() : '';
    const rawVol = colMap.volume >= 0 ? row[colMap.volume] : '';
    const rawPrice = colMap.unitPrice >= 0 ? row[colMap.unitPrice] : '';
    const rawCategory = colMap.category >= 0 ? String(row[colMap.category] ?? '').replace(/\s+/g, ' ').trim() : '';

    // Never fabricate placeholder descriptions ("Item Impor Excel") or fall back to No./Kode on empty template rows
    if (!rawDesc || /^[-–—./_]+$/.test(rawDesc) || /^(n\/a|na|null|undefined)$/i.test(rawDesc)) {
      stats.skippedEmptyRows++;
      continue;
    }

    const hasValidUnit = rawUnit !== '' && !/^[-–—./_]+$/.test(rawUnit);
    const hasNumericVolume = colMap.volume >= 0 && String(rawVol ?? '').trim() !== '' && /\d/.test(String(rawVol));
    const hasNumericPrice = colMap.unitPrice >= 0 && String(rawPrice ?? '').trim() !== '' && /\d/.test(String(rawPrice));

    // Skip repeated embedded header rows inside multi-page spreadsheets
    if (
      (DESC_ALIASES.includes(normalizeHeaderCell(rawDesc)) || /^uraian/i.test(normalizeHeaderCell(rawDesc))) &&
      !hasNumericVolume &&
      !hasNumericPrice
    ) {
      stats.skippedRepeatedHeaderRows++;
      continue;
    }

    // Skip summary / subtotal / tax / signature rows
    if (
      (SUMMARY_ROW_REGEX.test(rawDesc) || SUMMARY_ROW_REGEX.test(rawCode)) &&
      (!hasValidUnit || !hasNumericVolume)
    ) {
      stats.skippedSummaryRows++;
      continue;
    }

    // Skip numeric-only noise in description when row has neither unit nor volume nor price
    if (/^\d+([.,]\d+)?$/.test(rawDesc) && !hasValidUnit && !hasNumericVolume && !hasNumericPrice) {
      stats.skippedInvalidRows++;
      continue;
    }

    // Section / Category heading rows (text only: no unit, no volume, no price)
    if (!hasValidUnit && !hasNumericVolume && !hasNumericPrice) {
      activeSectionHeading = rawDesc;
      stats.skippedSectionRows++;
      continue;
    }

    const description = rawDesc.slice(0, 300);
    const cleanCode = rawCode && !/^[-–—]+$/.test(rawCode) ? rawCode : '';
    const code = (cleanCode || `IMP-${items.length + 1}`).slice(0, 40);
    const volume = colMap.volume < 0 ? 1 : parseDecimalNumber(rawVol);
    const unit = (hasValidUnit ? rawUnit : 'ls').slice(0, 20);
    const unitPrice = parseRupiahNumber(rawPrice);
    const category = resolveImportedCategory(rawCategory, activeSectionHeading, description, knownCategories);

    items.push({
      code,
      category,
      description,
      volume,
      unit,
      unitPrice,
    });
  }

  stats.validCount = items.length;
  return { items, stats };
}
