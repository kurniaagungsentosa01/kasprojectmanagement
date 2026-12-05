import test from 'node:test';
import assert from 'node:assert/strict';
import { detectRabImportLayout, parseRabImportMatrix } from './rabExcelImport';
import { parseRabCatalogMatrix } from './rabCatalog';

test('parseRabImportMatrix skips 500 blank/styled rows and pre-numbered template rows with zero phantom items', () => {
  const matrix: unknown[][] = [
    ['RENCANA ANGGARAN BIAYA (RAB)'],
    ['Proyek: Pembangunan Gedung Workshop'],
    [''],
    ['No.', 'Kode', 'Uraian Pekerjaan', 'Volume', 'Satuan', 'Harga Satuan', 'Total Harga'],
    ['I', '', 'PEKERJAAN PERSIAPAN', '', '', '', ''],
    ['1', 'STR-01', 'Pembersihan Lahan & Bouwplank', '1', 'ls', 'Rp 12.500.000', 'Rp 12.500.000'],
    ['2', 'STR-02', 'Galian Tanah Pondasi Footplate', '45,5', 'm3', '125.000', '5.687.500'],
    ['', '', '-', '', '', '', ''],
    ['', '', 'SUB TOTAL PEKERJAAN PERSIAPAN', '', '', '', '18.187.500'],
    ['', '', 'PPN 11%', '', '', '', '2.000.625'],
    ['', '', 'GRAND TOTAL RAB', '', '', '', '20.188.125'],
  ];

  // Append 300 pre-numbered empty template rows + 200 completely empty formatted rows
  for (let n = 3; n <= 302; n++) {
    matrix.push([n, '', '', '', '', '', '']);
  }
  for (let b = 0; b < 200; b++) {
    matrix.push(['', '', '', '', '', '', '']);
  }

  const detected = detectRabImportLayout(matrix);
  assert.equal(detected.headerRowIndex, 3);
  assert.equal(detected.mapping.description, 2);
  assert.equal(detected.mapping.volume, 3);
  assert.equal(detected.mapping.unit, 4);
  assert.equal(detected.mapping.unitPrice, 5);

  const { items, stats } = parseRabImportMatrix(matrix);
  assert.equal(items.length, 2);
  assert.equal(items[0].description, 'Pembersihan Lahan & Bouwplank');
  assert.equal(items[0].code, 'STR-01');
  assert.equal(items[0].category, 'Pekerjaan Persiapan');
  assert.equal(items[0].volume, 1);
  assert.equal(items[0].unit, 'ls');
  assert.equal(items[0].unitPrice, 12500000);

  assert.equal(items[1].description, 'Galian Tanah Pondasi Footplate');
  assert.equal(items[1].volume, 45.5);
  assert.equal(items[1].unit, 'm3');
  assert.equal(items[1].unitPrice, 125000);

  // Verify zero placeholder items were ever fabricated
  assert.ok(items.every((it) => it.description !== 'Item Impor Excel' && it.description.trim().length > 0));
  assert.equal(stats.skippedSectionRows, 1);
  assert.equal(stats.skippedSummaryRows, 3);
  assert.equal(stats.skippedEmptyRows, 501);
});

test('parseRabImportMatrix handles exported ERP Excel format and custom categories cleanly', () => {
  const matrix: unknown[][] = [
    ['Kode', 'Jenis Pekerjaan', 'Uraian', 'Volume', 'Satuan', 'Harga Satuan', 'Total Harga'],
    ['KST-01', 'Pekerjaan Pondasi Dalam', 'Pekerjaan Tiang Pancang Mini Pile', 24, 'm1', 425000, 10200000],
    ['KST-02', 'Struktur', 'Cor Beton Bertulang K-350', '18,25', 'm3', '1.850.000', 33762500],
    ['', '', '', '', '', '', ''],
    ['', '', 'Total Harga', '', '', '', 43962500],
  ];

  const { items } = parseRabImportMatrix(matrix, {
    availableCategories: ['Pekerjaan Persiapan', 'Struktur', 'Pekerjaan Pondasi Dalam'],
  });
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    code: 'KST-01',
    category: 'Pekerjaan Pondasi Dalam',
    description: 'Pekerjaan Tiang Pancang Mini Pile',
    volume: 24,
    unit: 'm1',
    unitPrice: 425000,
  });
  assert.equal(items[1].category, 'Struktur');
  assert.equal(items[1].volume, 18.25);
  assert.equal(items[1].unitPrice, 1850000);
});

test('parseRabImportMatrix keeps valid BOQ items without prices while skipping repeated headers and signature blocks', () => {
  const matrix: unknown[][] = [
    ['No', 'Uraian Pekerjaan', 'Vol', 'Satuan', 'Harga Satuan'],
    ['A', 'PEKERJAAN ARSITEKTUR', '', '', ''],
    ['1', 'Pasangan Dinding Bata Ringan', 120, 'm2', ''],
    ['No', 'Uraian Pekerjaan', 'Vol', 'Satuan', 'Harga Satuan'],
    ['2', 'Plesteran & Acian Dinding', 240, 'm2', 0],
    ['', 'Mengetahui, Kepala Proyek', '', '', ''],
    ['', 'Jumlah Total', '', '', 0],
  ];

  const { items, stats } = parseRabImportMatrix(matrix);
  assert.equal(items.length, 2);
  assert.equal(items[0].description, 'Pasangan Dinding Bata Ringan');
  assert.equal(items[0].category, 'Arsitektur');
  assert.equal(items[0].volume, 120);
  assert.equal(items[0].unit, 'm2');
  assert.equal(items[0].unitPrice, 0);
  assert.equal(stats.skippedRepeatedHeaderRows, 1);
  assert.equal(stats.skippedSummaryRows, 2);
});

test('parseRabImportMatrix returns 0 items for completely blank sheet or pre-numbered blank sheet', () => {
  const onlyNumbers: unknown[][] = [
    ['No', 'Uraian', 'Volume', 'Satuan', 'Harga Satuan'],
    ...Array.from({ length: 100 }, (_, i) => [i + 1, '', '', '', '']),
  ];
  const { items, stats } = parseRabImportMatrix(onlyNumbers);
  assert.equal(items.length, 0);
  assert.equal(stats.skippedEmptyRows, 100);

  // Also ensure parseRabCatalogMatrix skips pre-numbered blank template rows
  const catalogItems = parseRabCatalogMatrix(onlyNumbers, 'Empty_Template.xlsx');
  assert.equal(catalogItems.length, 0);
});
