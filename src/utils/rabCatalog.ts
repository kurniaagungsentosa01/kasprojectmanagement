import { DEFAULT_RAB_CATEGORIES, type RabCatalogItem, type RabCategory } from '../types/erp';

const VALID_CATEGORIES: RabCategory[] = [...DEFAULT_RAB_CATEGORIES];

export const CODE_ALIASES = [
  'kode analisa',
  'kode ahsp',
  'kode item',
  'kode pekerjaan',
  'kode',
  'code',
  'no. analisa',
  'no analisa',
  'no.',
  'no',
  'nomor',
  'id',
];

export const DESC_ALIASES = [
  'uraian pekerjaan',
  'uraian analisa',
  'nama pekerjaan',
  'item pekerjaan',
  'pekerjaan',
  'uraian',
  'deskripsi',
  'description',
  'nama item',
  'item',
];

export const UNIT_ALIASES = ['satuan', 'sat.', 'sat', 'unit', 'uom'];

export const PRICE_ALIASES = [
  'harga satuan pekerjaan',
  'harga satuan (rp)',
  'harga satuan nego',
  'harga satuan penawaran',
  'harga setelah nego',
  'harga satuan',
  'harga kontrak',
  'harga penawaran',
  'harga nego',
  'setelah nego',
  'after nego',
  'hrg nego',
  'hrg satuan',
  'hrg sat',
  'harga sat',
  'h satuan',
  'h sat',
  'total harga satuan',
  'biaya satuan',
  'nilai satuan',
  'hsp',
  'unit price',
  'unit cost',
  'penawaran',
  'harga (rp)',
  'harga',
  'nego',
  'price',
  'tarif',
  'rate',
  'hps',
  'jumlah harga',
  'total harga',
  'nilai',
  'jumlah',
  'total',
];

export const CATEGORY_ALIASES = ['jenis pekerjaan', 'kategori', 'category', 'divisi', 'kelompok', 'bidang'];

export const UNIT_VALUE_REGEX =
  /^(m|m1|m'|m`|m2|m²|m3|m³|ls|lumpsum|kg|ton|bh|buah|unit|set|ttk|titik|btg|batang|lbr|lembar|zak|sak|roll|hari|hr|oh|jam|bln|bulan|paket|pkt|pcs|dos|box|kaleng|klg|ltr|liter|l)$/i;

export const SUMMARY_ROW_REGEX =
  /^(jumlah(\s+total|\s+harga|\s+biaya)?|total(\s+harga|\s+biaya|\s+rab|\s+keseluruhan)?|sub\s*total|subtotal|grand\s*total|ppn(\s+\d+%)?|pajak|dibulatkan|terbilang|rekapitulasi|catatan|keterangan|mengetahui|disetujui|dibuat\s+oleh|diperiksa\s+oleh)\b/i;

export interface RabCatalogColumnMapping {
  code: number;
  category: number;
  description: number;
  unit: number;
  unitPrice: number;
}

export interface RabCatalogColumnPreview {
  index: number;
  letter: string;
  header: string;
  sample: string;
}

export interface RabCatalogDetectionResult {
  headerRowIndex: number;
  dataStartRowIndex: number;
  mapping: RabCatalogColumnMapping;
  columns: RabCatalogColumnPreview[];
  hasRecognizedHeader: boolean;
}

export interface ParseRabCatalogOptions {
  headerRowIndex?: number;
  dataStartRowIndex?: number;
  mapping?: RabCatalogColumnMapping;
}

export function normalizeHeaderCell(val: unknown): string {
  return String(val ?? '')
    .replace(/\r?\n|\t/g, ' ')
    .replace(/[._/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function columnIndexToLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out || 'A';
}

export function parseDecimalNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  }
  const str = String(raw ?? '').trim();
  if (!str) return 0;

  let cleaned = str.replace(/\s+/g, '');
  if (!/\d/.test(cleaned)) return 0;

  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (/^\d+,\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  } else {
    cleaned = cleaned.replace(/[^0-9.]/g, '');
  }

  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function parseRupiahNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : 0;
  }
  const str = String(raw ?? '').trim();
  if (!str) return 0;

  let cleaned = str
    .replace(/(?:rp|idr)\.?\s*/gi, '')
    .replace(/[,/]-\s*$/g, '')
    .replace(/\s+/g, '')
    .replace(/^[.:]+/, '');

  if (!cleaned || !/\d/.test(cleaned)) return 0;

  // Indonesian thousands separators (e.g. "1.502.300" or "79.600,00") vs US ("1,502,300.00")
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (/^\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    // Plain decimal number e.g. "79600.00"
  } else {
    cleaned = cleaned.replace(/[^0-9.]/g, '');
  }

  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
}

export function inferRabCategory(rawCategory?: string, fallbackHeading?: string): RabCategory {
  const candidates = [rawCategory || '', fallbackHeading || ''];
  for (const cand of candidates) {
    const lower = cand.trim().toLowerCase();
    if (!lower) continue;
    const exact = VALID_CATEGORIES.find((c) => c.toLowerCase() === lower);
    if (exact) return exact;
    if (
      lower.includes('persiapan') ||
      lower.includes('pendahuluan') ||
      lower.includes('mobilisasi') ||
      lower.includes('bouwplank') ||
      lower.includes('gudang') ||
      lower.includes('bedeng') ||
      lower.includes('direksi keet') ||
      lower.includes('steger') ||
      lower.includes('perancah') ||
      lower.includes('jalan sementara') ||
      lower.includes('pembersihan') ||
      lower.includes('pembongkaran') ||
      lower.includes('bongkar')
    ) {
      return 'Pekerjaan Persiapan';
    }
    if (
      lower.includes('tanah') ||
      lower.includes('galian') ||
      lower.includes('urugan') ||
      lower.includes('timbunan') ||
      lower.includes('pondasi') ||
      lower.includes('pemancangan')
    ) {
      return 'Pekerjaan Tanah';
    }
    if (
      lower.includes('struktur') ||
      lower.includes('beton') ||
      lower.includes('besi') ||
      lower.includes('pembesian') ||
      lower.includes('bekisting') ||
      lower.includes('baja') ||
      lower.includes('kolom') ||
      lower.includes('balok') ||
      lower.includes('sloof') ||
      lower.includes('pelat')
    ) {
      return 'Struktur';
    }
    if (
      lower.includes('mep') ||
      lower.includes('elektrik') ||
      lower.includes('listrik') ||
      lower.includes('plumbing') ||
      lower.includes('pipa') ||
      lower.includes('mekanikal') ||
      lower.includes('sanitair') ||
      lower.includes('kloset') ||
      lower.includes('wastafel') ||
      lower.includes('kabel') ||
      lower.includes('saklar') ||
      lower.includes('lampu')
    ) {
      return 'MEP';
    }
    if (
      lower.includes('finishing') ||
      lower.includes('cat') ||
      lower.includes('pengecatan') ||
      lower.includes('plafon') ||
      lower.includes('gypsum') ||
      lower.includes('keramik') ||
      lower.includes('granit') ||
      lower.includes('lantai')
    ) {
      return 'Finishing';
    }
    if (
      lower.includes('arsitektur') ||
      lower.includes('dinding') ||
      lower.includes('pasangan') ||
      lower.includes('plesteran') ||
      lower.includes('acian') ||
      lower.includes('bata') ||
      lower.includes('hebel') ||
      lower.includes('pintu') ||
      lower.includes('jendela') ||
      lower.includes('kusen') ||
      lower.includes('atap') ||
      lower.includes('genteng')
    ) {
      return 'Arsitektur';
    }
  }
  return 'Pekerjaan Lain';
}

export function findColumnIndex(headers: string[], aliases: string[], exclude: Set<number> = new Set()): number {
  for (const alias of aliases) {
    const exact = headers.findIndex((h, idx) => !exclude.has(idx) && h === alias);
    if (exact !== -1) return exact;
  }
  for (const alias of aliases) {
    const partial = headers.findIndex((h, idx) => !exclude.has(idx) && h.includes(alias));
    if (partial !== -1) return partial;
  }
  return -1;
}

export function looksLikeDataRow(row: unknown[]): boolean {
  const nonEmpty = row.map((c) => String(c ?? '').trim()).filter(Boolean);
  if (nonEmpty.length < 2) return false;
  const hasUnitCell = nonEmpty.some((c) => UNIT_VALUE_REGEX.test(c));
  const hasBigPrice = nonEmpty.some((c) => parseRupiahNumber(c) >= 100);
  return hasUnitCell || hasBigPrice;
}

function isLikelyPriceColumn(
  matrix: unknown[][],
  startRow: number,
  colIndex: number
): { positiveCount: number; nonZeroLargeCount: number; sampleCount: number } {
  if (colIndex < 0) return { positiveCount: 0, nonZeroLargeCount: 0, sampleCount: 0 };
  let positiveCount = 0;
  let nonZeroLargeCount = 0;
  let sampleCount = 0;
  const limit = Math.min(matrix.length, startRow + 50);

  for (let r = startRow; r < limit; r++) {
    const row = Array.isArray(matrix[r]) ? matrix[r] : [];
    const raw = row[colIndex];
    const text = String(raw ?? '').trim();
    if (!text) continue;
    sampleCount++;
    const num = parseRupiahNumber(raw);
    if (num > 0) {
      positiveCount++;
      if (num >= 100) nonZeroLargeCount++;
    }
  }

  return { positiveCount, nonZeroLargeCount, sampleCount };
}

function findUnitPriceFromTotalColumn(
  matrix: unknown[][],
  startRow: number,
  colCount: number,
  headers: string[],
  totalColIdx: number,
  excludedCols: Set<number>
): number | null {
  if (totalColIdx < 0) return null;
  const volIdx = headers.findIndex((h) => /\b(vol|volume|qty|kuantitas|jumlah vol)\b/.test(h));
  if (volIdx < 0 || volIdx === totalColIdx) return null;

  const limit = Math.min(matrix.length, startRow + 50);
  for (let c = 0; c < colCount; c++) {
    if (c === totalColIdx || c === volIdx || excludedCols.has(c)) continue;
    let matches = 0;
    let checked = 0;
    let hasNonOneVolume = false;

    for (let r = startRow; r < limit; r++) {
      const row = Array.isArray(matrix[r]) ? matrix[r] : [];
      const volNum = parseDecimalNumber(row[volIdx]);
      const priceNum = parseRupiahNumber(row[c]);
      const totalNum = parseRupiahNumber(row[totalColIdx]);
      if (volNum > 0 && priceNum > 0 && totalNum > 0) {
        checked++;
        if (Math.abs(volNum - 1) > 0.01) hasNonOneVolume = true;
        if (Math.abs(volNum * priceNum - totalNum) / totalNum <= 0.03) {
          matches++;
        }
      }
    }

    if (checked >= 2 && hasNonOneVolume && matches >= Math.ceil(checked * 0.6)) {
      return c;
    }
  }
  return null;
}

export function findBestPriceColumn(
  matrix: unknown[][],
  startRow: number,
  colCount: number,
  headers: string[],
  candidateIdx: number,
  excludedCols: Set<number>
): number {
  const candidateHeader = headers[candidateIdx] || '';
  const isComponentSubheader = /\b(upah|tenaga|bahan|material|alat|peralatan|koef|koefisien|bobot)\b/.test(
    candidateHeader
  );
  const isTotalHeader = /\b(total|jumlah|nilai|amount)\b/.test(candidateHeader) && !candidateHeader.includes('satuan');

  // If matched header looks like Total (Volume x Harga Satuan), switch to the column satisfying Volume * Price ≈ Total
  if (candidateIdx >= 0 && isTotalHeader) {
    const unitColFromProduct = findUnitPriceFromTotalColumn(
      matrix,
      startRow,
      colCount,
      headers,
      candidateIdx,
      excludedCols
    );
    if (unitColFromProduct !== null) return unitColFromProduct;
  }

  const candidateStats = isLikelyPriceColumn(matrix, startRow, candidateIdx);
  if (
    candidateIdx >= 0 &&
    !isComponentSubheader &&
    candidateStats.positiveCount >= 2 &&
    candidateStats.positiveCount >= Math.ceil(candidateStats.sampleCount * 0.25)
  ) {
    return candidateIdx;
  }

  // Classic Indonesian RAB layout: "Harga Satuan" merged over ["Rp", 79600]
  if (
    candidateIdx >= 0 &&
    !isComponentSubheader &&
    candidateIdx + 1 < colCount &&
    !excludedCols.has(candidateIdx + 1)
  ) {
    const adjStats = isLikelyPriceColumn(matrix, startRow, candidateIdx + 1);
    if (adjStats.positiveCount >= 1 && adjStats.positiveCount > candidateStats.positiveCount) {
      return candidateIdx + 1;
    }
  }

  // Otherwise score every non-excluded column by numeric price evidence + header relevance
  let bestCol = candidateIdx;
  let bestScore = -1;

  for (let c = 0; c < colCount; c++) {
    if (excludedCols.has(c)) continue;
    const stats = isLikelyPriceColumn(matrix, startRow, c);
    if (stats.positiveCount === 0) continue;

    const h = headers[c] || '';
    const isSubComp = /\b(upah|tenaga|bahan|material|alat|peralatan|koef|koefisien|bobot)\b/.test(h);
    const headerBoost = isSubComp
      ? -15
      : h.includes('harga satuan') || h.includes('hsp')
      ? 40
      : h.includes('harga') || h.includes('price') || h.includes('tarif') || h.includes('biaya') || h.includes('nego') || h.includes('penawaran')
      ? 30
      : h.includes('jumlah') || h.includes('total') || h.includes('nilai') || h.includes('rp')
      ? 20
      : 0;
    const penaltyForCodeOrQty =
      h === 'no' || h === 'no.' || h === 'nomor' || h === 'kode' || h.includes('vol') || h.includes('qty')
        ? -50
        : 0;

    // Slight right-side tie-breaker because unit price sits to the right of description & unit
    const score = stats.nonZeroLargeCount * 4 + stats.positiveCount * 2 + headerBoost + penaltyForCodeOrQty + c * 0.1;
    if (score > bestScore) {
      bestScore = score;
      bestCol = c;
    }
  }

  if (bestCol >= 0) {
    const unitColFromProduct = findUnitPriceFromTotalColumn(
      matrix,
      startRow,
      colCount,
      headers,
      bestCol,
      excludedCols
    );
    if (unitColFromProduct !== null) return unitColFromProduct;
  }

  return bestCol;
}

export function detectRabCatalogLayout(matrix: unknown[][]): RabCatalogDetectionResult {
  const maxCols = matrix.slice(0, 60).reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), 0);

  let bestHeaderRow = -1;
  let bestDataStartRow = 0;
  let bestScore = 0;
  let bestHeaders: string[] = [];
  let bestMapping: RabCatalogColumnMapping = {
    code: maxCols > 1 ? 0 : -1,
    category: -1,
    description: maxCols > 1 ? 1 : 0,
    unit: maxCols > 2 ? 2 : -1,
    unitPrice: maxCols > 3 ? 3 : -1,
  };

  const scanLimit = Math.min(matrix.length, 30);
  for (let i = 0; i < scanLimit; i++) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const nextRow = i + 1 < matrix.length && Array.isArray(matrix[i + 1]) ? matrix[i + 1] : [];

    // Try single-row header and 2-row merged/subheader combination only when row i has >= 2 header cells
    const rowNonEmptyCount = row.filter((c) => normalizeHeaderCell(c) !== '').length;
    const nextNonEmptyCount = nextRow.filter((c) => normalizeHeaderCell(c) !== '').length;
    const nextHasSubheaderKeyword = nextRow.some((c) =>
      /\b(upah|tenaga|bahan|material|alat|peralatan|jumlah|total|rp|sat|satuan|harga)\b/.test(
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
      const codeIdx = findColumnIndex(variant.headers, CODE_ALIASES, used);
      if (codeIdx !== -1) used.add(codeIdx);
      const catIdx = findColumnIndex(variant.headers, CATEGORY_ALIASES, used);
      if (catIdx !== -1) used.add(catIdx);
      const rawPriceIdx = findColumnIndex(variant.headers, PRICE_ALIASES, used);

      const score =
        (descIdx !== -1 ? 3 : 0) +
        (rawPriceIdx !== -1 ? 3 : 0) +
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
          unit: unitIdx,
          unitPrice: rawPriceIdx,
        };
      }
    }
  }

  const hasRecognizedHeader = bestHeaderRow !== -1;

  if (!hasRecognizedHeader) {
    // Infer columns purely from data samples when no header row exists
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
    const unitCol = unitScores.reduce((best, sc, idx) => (idx !== descCol && sc > (best === -1 ? 0 : unitScores[best]) ? idx : best), -1);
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
      description: descCol,
      unit: unitCol,
      unitPrice: -1,
    };
  }

  const excludedForPrice = new Set<number>();
  if (bestMapping.description >= 0) excludedForPrice.add(bestMapping.description);
  if (bestMapping.unit >= 0) excludedForPrice.add(bestMapping.unit);
  if (bestMapping.code >= 0) excludedForPrice.add(bestMapping.code);

  bestMapping.unitPrice = findBestPriceColumn(
    matrix,
    bestDataStartRow,
    maxCols,
    bestHeaders,
    bestMapping.unitPrice,
    excludedForPrice
  );

  // Build column previews for UI column mapping inspector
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

export function parseRabCatalogMatrix(
  matrix: unknown[][],
  sourceFileName?: string,
  options?: ParseRabCatalogOptions
): Array<Omit<RabCatalogItem, 'id' | 'ownerId'>> {
  if (!Array.isArray(matrix) || matrix.length === 0) return [];

  const detected = detectRabCatalogLayout(matrix);
  const headerRowIdx = options?.headerRowIndex !== undefined ? options.headerRowIndex : detected.headerRowIndex;
  const startRowIdx =
    options?.dataStartRowIndex !== undefined
      ? options.dataStartRowIndex
      : options?.headerRowIndex !== undefined
      ? options.headerRowIndex + 1
      : detected.dataStartRowIndex;
  const colMap = options?.mapping ?? detected.mapping;

  const results: Array<Omit<RabCatalogItem, 'id' | 'ownerId'>> = [];
  let activeSectionHeading = '';
  const cleanSource = sourceFileName ? sourceFileName.trim().slice(0, 180) : undefined;

  for (let r = Math.max(0, startRowIdx); r < matrix.length; r++) {
    if (r === headerRowIdx) continue;
    const row = Array.isArray(matrix[r]) ? matrix[r] : [];
    if (row.every((c) => {
      const t = String(c ?? '').trim();
      return t === '' || /^[-–—]+$/.test(t);
    })) continue;

    const rawCode = colMap.code >= 0 ? String(row[colMap.code] ?? '').replace(/\s+/g, ' ').trim() : '';
    const rawDesc = colMap.description >= 0 ? String(row[colMap.description] ?? '').replace(/\s+/g, ' ').trim() : '';
    const rawUnit = colMap.unit >= 0 ? String(row[colMap.unit] ?? '').replace(/\s+/g, ' ').trim() : '';
    const rawPrice = colMap.unitPrice >= 0 ? row[colMap.unitPrice] : '';
    const rawCategory = colMap.category >= 0 ? String(row[colMap.category] ?? '').replace(/\s+/g, ' ').trim() : '';

    // Never fabricate catalog items from blank or pre-numbered template rows (e.g. "1", "2", ... with empty Uraian)
    if (!rawDesc || /^[-–—./_]+$/.test(rawDesc)) {
      continue;
    }

    if ((SUMMARY_ROW_REGEX.test(rawDesc) || SUMMARY_ROW_REGEX.test(rawCode)) && (!rawUnit || rawUnit === '-')) {
      continue;
    }

    const hasValidUnit = rawUnit !== '' && !/^[-–—./]+$/.test(rawUnit);
    const hasNumericPrice = String(rawPrice ?? '').trim() !== '' && /\d/.test(String(rawPrice));
    const parsedPrice = parseRupiahNumber(rawPrice);

    // Skip repeated table headers embedded mid-sheet
    if (DESC_ALIASES.includes(normalizeHeaderCell(rawDesc)) && !hasNumericPrice) {
      continue;
    }

    // Track section/group divider rows (no unit and no price) as category hints without importing them as items
    if (!hasValidUnit && !hasNumericPrice) {
      activeSectionHeading = rawDesc;
      continue;
    }

    const description = rawDesc.slice(0, 300);
    if (!description) continue;

    const cleanCode = rawCode && !/^[-–—]+$/.test(rawCode) ? rawCode : '';
    const code = (cleanCode || `DB-${String(results.length + 1).padStart(4, '0')}`).slice(0, 40);
    const unit = (hasValidUnit ? rawUnit : 'ls').slice(0, 20);
    const category = inferRabCategory(rawCategory, activeSectionHeading || description);

    results.push({
      code,
      category,
      description,
      unit,
      unitPrice: parsedPrice,
      sortOrder: results.length,
      ...(cleanSource ? { sourceFileName: cleanSource } : {}),
    });
  }

  return results;
}

export function sortRabCatalogItems(items: RabCatalogItem[]): RabCatalogItem[] {
  return [...items].sort((a, b) => {
    const ao = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return a.id.localeCompare(b.id);
  });
}

export function filterRabCatalog(
  items: RabCatalogItem[],
  searchQuery: string,
  limit: number = 60
): { matches: RabCatalogItem[]; totalMatches: number } {
  const ordered = sortRabCatalogItems(items);
  const tokens = searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return {
      matches: ordered.slice(0, limit),
      totalMatches: ordered.length,
    };
  }

  const matched = ordered.filter((item) => {
    const haystack = `${item.code} ${item.description} ${item.unit} ${item.category}`.toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });

  return {
    matches: matched.slice(0, limit),
    totalMatches: matched.length,
  };
}

export function buildAvailableRabCategories(
  customCategoryNames: string[],
  itemsWithCategory: Array<{ category?: string }> = []
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushUnique = (raw: string | undefined) => {
    const clean = (raw || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  for (const def of DEFAULT_RAB_CATEGORIES) pushUnique(def);
  for (const custom of customCategoryNames) pushUnique(custom);
  for (const item of itemsWithCategory) pushUnique(item.category);

  return result;
}

export function validateNewRabCategoryName(
  rawName: string,
  existingCategories: string[]
):
  | { ok: true; name: string }
  | { ok: false; reason: 'empty' | 'too_long' | 'duplicate'; existingMatch?: string } {
  const normalized = rawName.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { ok: false, reason: 'empty' };
  }
  if (normalized.length > 80) {
    return { ok: false, reason: 'too_long' };
  }
  const existing = existingCategories.find((c) => c.trim().toLowerCase() === normalized.toLowerCase());
  if (existing) {
    return { ok: false, reason: 'duplicate', existingMatch: existing };
  }
  return { ok: true, name: normalized };
}
