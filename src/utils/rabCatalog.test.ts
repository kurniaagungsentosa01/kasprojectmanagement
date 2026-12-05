import test from 'node:test';
import assert from 'node:assert/strict';
import type { RabCatalogItem } from '../types/erp';
import {
  buildAvailableRabCategories,
  detectRabCatalogLayout,
  filterRabCatalog,
  inferRabCategory,
  parseRabCatalogMatrix,
  parseRupiahNumber,
  sortRabCatalogItems,
  validateNewRabCategoryName,
} from './rabCatalog';

test('parseRupiahNumber parses numbers and formatted Indonesian/US currency strings', () => {
  assert.equal(parseRupiahNumber(79600), 79600);
  assert.equal(parseRupiahNumber('Rp 1.502.300'), 1502300);
  assert.equal(parseRupiahNumber('Rp. 79.600,-'), 79600);
  assert.equal(parseRupiahNumber('Rp.79.600'), 79600);
  assert.equal(parseRupiahNumber('79.600,-'), 79600);
  assert.equal(parseRupiahNumber('79.600,00'), 79600);
  assert.equal(parseRupiahNumber('1,389,300'), 1389300);
  assert.equal(parseRupiahNumber('79600.00'), 79600);
  assert.equal(parseRupiahNumber(''), 0);
  assert.equal(parseRupiahNumber('Rp'), 0);
});

test('inferRabCategory maps Indonesian work headings to RabCategory', () => {
  assert.equal(inferRabCategory('', 'I. PEKERJAAN PERSIAPAN'), 'Pekerjaan Persiapan');
  assert.equal(inferRabCategory('', "Pengukuran dan pemasangan 1 m' Bouwplank"), 'Pekerjaan Persiapan');
  assert.equal(inferRabCategory('Struktur', ''), 'Struktur');
  assert.equal(inferRabCategory('', 'Pengecatan Dinding Interior'), 'Finishing');
  assert.equal(inferRabCategory('', 'Instalasi Listrik Penerangan'), 'MEP');
});

test('parseRabCatalogMatrix extracts items, detects headers below title rows, and skips section headings', () => {
  const matrix: unknown[][] = [
    ['DAFTAR HARGA SATUAN PEKERJAAN (DUP)'],
    [''],
    ['Kode', 'Uraian Pekerjaan', 'Satuan', 'Harga Satuan'],
    ['I', 'PEKERJAAN PERSIAPAN', '', ''],
    ['DUP-0001', "No. 1 — Pengukuran dan pemasangan 1 m' Bouwplank", "m'", 'Rp 79.600'],
    ['DUP-0002', 'No. 2 — Pembuatan 1 m2 Gudang Semen dan Peralatan', 'm2', 1502300],
    ['DUP-0005', 'No. 5 — Pembuatan 1 Buah Kotak Adukan Ukuran 40x50x25cm', 'buah', '266.600'],
  ];

  const items = parseRabCatalogMatrix(matrix, 'Harga_Kontrak_2026.xlsx');
  assert.equal(items.length, 3);
  assert.deepEqual(items[0], {
    code: 'DUP-0001',
    category: 'Pekerjaan Persiapan',
    description: "No. 1 — Pengukuran dan pemasangan 1 m' Bouwplank",
    unit: "m'",
    unitPrice: 79600,
    sortOrder: 0,
    sourceFileName: 'Harga_Kontrak_2026.xlsx',
  });
  assert.equal(items[1].unit, 'm2');
  assert.equal(items[1].unitPrice, 1502300);
  assert.equal(items[1].sortOrder, 1);
  assert.equal(items[2].unit, 'buah');
  assert.equal(items[2].unitPrice, 266600);
  assert.equal(items[2].sortOrder, 2);
});

test('parseRabCatalogMatrix handles split Rp currency column and multi-row headers without returning Rp 0', () => {
  const matrix: unknown[][] = [
    ['RINCIAN HARGA KONTRAK SIPIL'],
    ['No', 'Uraian Pekerjaan', 'Satuan', 'Harga Satuan', ''],
    ['1', "Pengukuran dan pemasangan 1 m' Bouwplank", 'm1', 'Rp', '79.600,-'],
    ['2', 'Pembuatan 1 m2 Gudang Semen dan Peralatan', 'm2', 'Rp', 1502300],
    ['3', 'Pembongkaran 1 m3 Dinding Tembok Bata', 'm3', 'Rp', 'Rp. 412.500,-'],
  ];

  const detected = detectRabCatalogLayout(matrix);
  assert.equal(detected.headerRowIndex, 1);
  assert.equal(detected.mapping.unitPrice, 4);

  const items = parseRabCatalogMatrix(matrix, 'Rincian Harga Kontrak Sipil.xlsx');
  assert.equal(items.length, 3);
  assert.equal(items[0].code, '1');
  assert.equal(items[0].unit, 'm1');
  assert.equal(items[0].unitPrice, 79600);
  assert.equal(items[1].unitPrice, 1502300);
  assert.equal(items[2].unitPrice, 412500);
});

test('parseRabCatalogMatrix handles two-row Upah/Bahan/Jumlah subheaders and manual mapping overrides', () => {
  const matrix: unknown[][] = [
    ['No', 'Uraian Pekerjaan', 'Sat', 'Harga Satuan', '', ''],
    ['', '', '', 'Upah', 'Bahan', 'Jumlah'],
    ['1', 'Cor Beton K-350', 'm3', 350000, 1200000, 1550000],
    ['2', 'Pemasangan Bekisting Kolom', 'm2', 95000, 185000, 280000],
  ];

  const items = parseRabCatalogMatrix(matrix, 'AHSP.xlsx');
  assert.equal(items.length, 2);
  assert.equal(items[0].unitPrice, 1550000);
  assert.equal(items[1].unitPrice, 280000);

  const customMapped = parseRabCatalogMatrix(matrix, 'AHSP.xlsx', {
    headerRowIndex: 1,
    dataStartRowIndex: 2,
    mapping: { code: 0, category: -1, description: 1, unit: 2, unitPrice: 3 },
  });
  assert.equal(customMapped[0].unitPrice, 350000);
});

test('sortRabCatalogItems and filterRabCatalog preserve exact sortOrder across searches', () => {
  const shuffled: RabCatalogItem[] = [
    { id: 'z-id', ownerId: 'u1', code: '9', category: 'Arsitektur', description: 'Pembongkaran Dinding', unit: 'm3', unitPrice: 400000, sortOrder: 8 },
    { id: 'a-id', ownerId: 'u1', code: '1', category: 'Pekerjaan Persiapan', description: 'Bouwplank', unit: 'm1', unitPrice: 79600, sortOrder: 0 },
    { id: 'm-id', ownerId: 'u1', code: '2', category: 'Pekerjaan Persiapan', description: 'Gudang Semen', unit: 'm2', unitPrice: 1502300, sortOrder: 1 },
  ];

  const ordered = sortRabCatalogItems(shuffled);
  assert.deepEqual(ordered.map((x) => x.code), ['1', '2', '9']);

  const catalog: RabCatalogItem[] = Array.from({ length: 85 }, (_, i) => ({
    id: `cat-${i + 1}`,
    ownerId: 'u1',
    code: `DUP-${String(i + 1).padStart(4, '0')}`,
    category: i % 2 === 0 ? 'Struktur' : 'Arsitektur',
    description: i === 42 ? 'Pekerjaan Cor Kolom Beton K-350' : `Pekerjaan Standar Item ${i + 1}`,
    unit: i === 42 ? 'm3' : 'm2',
    unitPrice: (i + 1) * 10000,
    sortOrder: i,
  }));

  const all = filterRabCatalog(catalog, '', 60);
  assert.equal(all.totalMatches, 85);
  assert.equal(all.matches.length, 60);
  assert.equal(all.matches[0].code, 'DUP-0001');

  const narrowed = filterRabCatalog(catalog, 'kolom k-350', 60);
  assert.equal(narrowed.totalMatches, 1);
  assert.equal(narrowed.matches[0].code, 'DUP-0043');
  assert.equal(narrowed.matches[0].unit, 'm3');
  assert.equal(narrowed.matches[0].unitPrice, 430000);
});

test('detectRabCatalogLayout picks unit price over Total column using Volume * Price ≈ Total', () => {
  const matrix: unknown[][] = [
    ['REKAPITULASI AFTER NEGO'],
    [''],
    ['No', 'Uraian Pekerjaan', 'Satuan', 'Volume', 'Hrg Kontrak', 'Total'],
    ['1', "Pengukuran dan pemasangan 1 m' Bouwplank", 'm1', '2.857,00', 79600, 227417200],
    ['2', 'Pembuatan 1 m2 Gudang Semen dan Peralatan', 'm2', 322, 1502300, 483740600],
    ['3', 'Pembuatan 1 m2 Rumah Jaga (Konstruksi Kayu)', 'm2', 382, 1389300, 530712600],
  ];

  const detected = detectRabCatalogLayout(matrix);
  assert.equal(detected.headerRowIndex, 2);
  assert.equal(detected.mapping.unitPrice, 4);

  const items = parseRabCatalogMatrix(matrix, 'Rincian Harga Kontrak Sipil.xlsx');
  assert.equal(items.length, 3);
  assert.equal(items[0].unitPrice, 79600);
  assert.equal(items[1].unitPrice, 1502300);
  assert.equal(items[2].unitPrice, 1389300);

  const matrixHsat: unknown[][] = [
    ['No', 'Uraian Pekerjaan', 'Satuan', 'H.Sat'],
    ['1', 'Pekerjaan Galian Tanah', 'm3', 'Rp. 125.000,-'],
    ['2', 'Pekerjaan Urugan Pasir', 'm3', 'Rp. 240.000,-'],
  ];
  const hsatItems = parseRabCatalogMatrix(matrixHsat);
  assert.equal(hsatItems.length, 2);
  assert.equal(hsatItems[0].unitPrice, 125000);
  assert.equal(hsatItems[1].unitPrice, 240000);
});

test('buildAvailableRabCategories and validateNewRabCategoryName handle custom categories cleanly', () => {
  const categories = buildAvailableRabCategories(
    ['Pekerjaan Pondasi', 'struktur', '  Drainase & Jalan  '],
    [{ category: 'Pekerjaan Lanskap' }, { category: 'Pekerjaan Pondasi' }]
  );
  assert.ok(categories.includes('Struktur'));
  assert.ok(categories.includes('Pekerjaan Pondasi'));
  assert.ok(categories.includes('Drainase & Jalan'));
  assert.ok(categories.includes('Pekerjaan Lanskap'));
  // Case-insensitive deduplication preserves default 'Struktur' casing
  assert.equal(categories.filter((c) => c.toLowerCase() === 'struktur').length, 1);

  assert.deepEqual(validateNewRabCategoryName('   ', categories), { ok: false, reason: 'empty' });
  assert.deepEqual(validateNewRabCategoryName('x'.repeat(81), categories), { ok: false, reason: 'too_long' });
  assert.deepEqual(validateNewRabCategoryName('pekerjaan pondasi', categories), {
    ok: false,
    reason: 'duplicate',
    existingMatch: 'Pekerjaan Pondasi',
  });
  assert.deepEqual(validateNewRabCategoryName('  Pekerjaan   Facade  ', categories), {
    ok: true,
    name: 'Pekerjaan Facade',
  });
});
