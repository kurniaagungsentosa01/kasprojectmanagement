import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMaterialTxUpdateToStock,
  calculateAhspTotal,
  calculateAttendanceSnapshot,
  calculateBackupVolume,
  calculateCostControlByCategory,
  calculateDashboardKPIs,
  calculatePayroll,
  calculateProgressSeries,
  calculateRabTotal,
  canWriteModule,
  formatRupiah,
  formatTanggal,
  hasModuleAccess,
  selectRabIdsForDelete,
} from './calculations';
import type { AttendanceRecord, FinanceTransaction, Material, ProgressUpdate, Project, RabItem, Worker } from '../types/erp';

test('formatRupiah formats Indonesian currency accurately', () => {
  assert.equal(formatRupiah(12500000000), 'Rp 12.500.000.000');
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(-250000), '-Rp 250.000');
});

test('formatTanggal formats DD MMM YYYY in Indonesian', () => {
  assert.equal(formatTanggal('2025-05-26'), '26 Mei 2025');
  assert.equal(formatTanggal('2025-08-17'), '17 Agu 2025');
});

test('calculateRabTotal computes volume * unitPrice', () => {
  assert.equal(calculateRabTotal(120, 850000), 102000000);
  assert.equal(calculateRabTotal(-5, 100000), 0);
});

test('calculateAhspTotal sums non-negative labor, material, and equipment costs', () => {
  assert.equal(calculateAhspTotal(425000, 1785000, 190000), 2400000);
  assert.equal(calculateAhspTotal(-1000, 50000, Number.NaN), 50000);
});

test('calculateBackupVolume evaluates geometric takeoff formulas', () => {
  assert.equal(calculateBackupVolume(10, 0.4, 0.6, 8, 'P x L x T x Jml'), 19.2);
  assert.equal(calculateBackupVolume(12, 5, 0, 2, 'P x L x Jml'), 120);
  assert.equal(calculateBackupVolume(25, 0, 0, 4, 'P x Jml'), 100);
});

test('calculatePayroll computes Basic, Overtime, Gross, and Net salary accurately', () => {
  const res = calculatePayroll({
    daysPresent: 22,
    dailyWage: 160000,
    overtimeHours: 10,
    allowance: 300000,
    bonus: 200000,
    deduction: 150000,
  });
  // Basic: 22 * 160000 = 3,520,000
  // OT: 10 * (160000/8) * 1.5 = 300,000
  // Gross: 3,520,000 + 300,000 + 300,000 + 200,000 = 4,320,000
  // Net: 4,320,000 - 150,000 = 4,170,000
  assert.equal(res.basicSalary, 3520000);
  assert.equal(res.overtimePay, 300000);
  assert.equal(res.grossSalary, 4320000);
  assert.equal(res.netSalary, 4170000);
});

test('calculateDashboardKPIs aggregates contracts, costs, and profit/loss', () => {
  const projects: Project[] = [
    {
      id: 'p1', ownerId: 'u1', code: 'PRJ-01', name: 'Gedung A', client: 'Client A',
      location: 'Jakarta', contractValue: 10_000_000_000, actualCost: 6_000_000_000,
      progress: 60, startDate: '2025-01-01', endDate: '2025-12-01',
      projectManager: 'Fajar', status: 'On Track',
    },
    {
      id: 'p2', ownerId: 'u1', code: 'PRJ-02', name: 'Gudang B', client: 'Client B',
      location: 'Surabaya', contractValue: 5_000_000_000, actualCost: 2_000_000_000,
      progress: 40, startDate: '2025-02-01', endDate: '2025-11-01',
      projectManager: 'Fajar', status: 'Warning',
    },
  ];
  const tx: FinanceTransaction[] = [
    { id: 'f1', ownerId: 'u1', projectId: 'p1', type: 'Revenue', category: 'Termin', description: 'Termin 1', amount: 9_000_000_000, date: '2025-04-01', status: 'Paid', referenceNo: 'INV-1' },
    { id: 'f2', ownerId: 'u1', projectId: 'p1', type: 'Expense', category: 'Material', description: 'Besi', amount: 7_500_000_000, date: '2025-04-05', status: 'Paid', referenceNo: 'EXP-1' },
  ];
  const kpi = calculateDashboardKPIs(projects, tx);
  assert.equal(kpi.activeProjectsCount, 2);
  assert.equal(kpi.totalContractValue, 15_000_000_000);
  assert.equal(kpi.totalActualCost, 8_000_000_000);
  assert.equal(kpi.remainingBudget, 7_000_000_000);
  assert.equal(kpi.avgPhysicalProgress, 50);
  assert.equal(kpi.profitLoss, 1_500_000_000);
});

test('calculateCostControlByCategory and calculateProgressSeries filter by project', () => {
  const rab: RabItem[] = [
    { id: 'r1', ownerId: 'u1', projectId: 'p1', code: 'S-1', category: 'Struktur', description: 'Beton', volume: 100, unit: 'm3', unitPrice: 10_000_000, totalPrice: 1_000_000_000, realizedCost: 800_000_000 },
    { id: 'r2', ownerId: 'u1', projectId: 'p2', code: 'A-1', category: 'Arsitektur', description: 'Dinding', volume: 200, unit: 'm2', unitPrice: 10_000_000, totalPrice: 2_000_000_000, realizedCost: 1_500_000_000 },
  ];
  const p1Cost = calculateCostControlByCategory(rab, 'p1');
  assert.equal(p1Cost.find((c) => c.category === 'Struktur')?.rab, 1);
  assert.equal(p1Cost.find((c) => c.category === 'Arsitektur')?.rab, 0);

  const updates: ProgressUpdate[] = [
    { id: 'u1', ownerId: 'u1', projectId: 'p1', periodType: 'Monthly', periodLabel: 'Jan', planned: 10, actual: 12, date: '2025-01-31' },
    { id: 'u2', ownerId: 'u1', projectId: 'p2', periodType: 'Monthly', periodLabel: 'Jan', planned: 20, actual: 18, date: '2025-01-31' },
  ];
  const allSeries = calculateProgressSeries(updates, 'all');
  assert.equal(allSeries[0].planned, 15);
  assert.equal(allSeries[0].actual, 15);
  const p1Series = calculateProgressSeries(updates, 'p1');
  assert.equal(p1Series[0].actual, 12);
});

test('calculateAttendanceSnapshot and RBAC permissions behave deterministically', () => {
  const workers: Worker[] = [
    { id: 'w1', ownerId: 'u1', workerCode: 'W01', name: 'Budi', position: 'Mandor', phone: '081', dailyWage: 180000, joinDate: '2025-01-01', projectId: 'p1', status: 'Active' },
    { id: 'w2', ownerId: 'u1', workerCode: 'W02', name: 'Agus', position: 'Tukang', phone: '082', dailyWage: 150000, joinDate: '2025-01-01', projectId: 'p1', status: 'Active' },
  ];
  const att: AttendanceRecord[] = [
    { id: 'a1', ownerId: 'u1', date: '2025-05-26', workerId: 'w1', projectId: 'p1', status: 'Hadir', overtimeHours: 0 },
    { id: 'a2', ownerId: 'u1', date: '2025-05-26', workerId: 'w2', projectId: 'p1', status: 'Izin', overtimeHours: 0 },
  ];
  const snap = calculateAttendanceSnapshot(workers, att, '2025-05-26');
  assert.equal(snap.total, 2);
  assert.equal(snap.hadir, 1);
  assert.equal(snap.izin, 1);
  assert.equal(snap.pct, 50);

  assert.equal(hasModuleAccess('Finance', 'finance'), true);
  assert.equal(hasModuleAccess('Finance', 'materials'), false);
  assert.equal(hasModuleAccess('Warehouse', 'materials'), true);
  assert.equal(hasModuleAccess('Super Admin', 'settings'), true);

  // Viewer is strictly read-only even on viewable modules
  assert.equal(hasModuleAccess('Viewer', 'projects'), true);
  assert.equal(hasModuleAccess('Viewer', 'progress'), true);
  assert.equal(canWriteModule('Viewer', 'projects'), false);
  assert.equal(canWriteModule('Viewer', 'progress'), false);
  assert.equal(canWriteModule('Viewer', 'finance'), false);

  // Module write checks match role scope
  assert.equal(canWriteModule('Project Manager', 'projects'), true);
  assert.equal(canWriteModule('Site Manager', 'projects'), true);
  assert.equal(canWriteModule('Engineer', 'projects'), false);
  assert.equal(canWriteModule('Engineer', 'rab'), true);
  assert.equal(canWriteModule('Finance', 'finance'), true);
  assert.equal(canWriteModule('Finance', 'materials'), false);
  assert.equal(canWriteModule('Warehouse', 'materials'), true);
});

test('buildEmptyStoreData starts with zero seed records across all collections', async () => {
  const { buildEmptyStoreData, LEGACY_SEED_COLLECTION_IDS } = await import('../data/seedData');
  const empty = buildEmptyStoreData();
  for (const val of Object.values(empty)) {
    assert.deepEqual(val, []);
  }
  assert.equal(LEGACY_SEED_COLLECTION_IDS.projects.length, 8);
  assert.equal(LEGACY_SEED_COLLECTION_IDS.workers.length, 48);
});

test('selectRabIdsForDelete selects either project-scoped RAB IDs or all RAB IDs', () => {
  const items: RabItem[] = [
    { id: 'rab-1', ownerId: 'u1', projectId: 'p1', code: 'A.1', category: 'Struktur', description: 'Beton', volume: 1, unit: 'm3', unitPrice: 1000, totalPrice: 1000, realizedCost: 0 },
    { id: 'rab-2', ownerId: 'u1', projectId: 'p1', code: 'A.2', category: 'Struktur', description: 'Besi', volume: 2, unit: 'kg', unitPrice: 500, totalPrice: 1000, realizedCost: 0 },
    { id: 'rab-3', ownerId: 'u1', projectId: 'p2', code: 'B.1', category: 'Arsitektur', description: 'Cat', volume: 3, unit: 'm2', unitPrice: 200, totalPrice: 600, realizedCost: 0 },
  ];

  assert.deepEqual(selectRabIdsForDelete(items, 'p1'), ['rab-1', 'rab-2']);
  assert.deepEqual(selectRabIdsForDelete(items, 'p2'), ['rab-3']);
  assert.deepEqual(selectRabIdsForDelete(items, 'all'), ['rab-1', 'rab-2', 'rab-3']);
  assert.deepEqual(selectRabIdsForDelete(items), ['rab-1', 'rab-2', 'rab-3']);
});

test('applyMaterialTxUpdateToStock reconciles stock on edit, material swap, and delete', () => {
  const mats: Material[] = [
    { id: 'm1', ownerId: 'u1', code: 'M-1', name: 'Semen', unit: 'Sak', stock: 150, minStock: 20, price: 70000, supplier: '-', projectId: 'p1' },
    { id: 'm2', ownerId: 'u1', code: 'M-2', name: 'Pasir', unit: 'm3', stock: 40, minStock: 10, price: 200000, supplier: '-', projectId: 'p1' },
  ];

  // Revert In 50 -> stock 100
  assert.deepEqual(
    applyMaterialTxUpdateToStock(mats, { materialId: 'm1', type: 'In', quantity: 50 }, null),
    [{ materialId: 'm1', nextStock: 100 }]
  );

  // Edit In 50 -> Out 20 on same material -> delta -70 -> stock 80
  assert.deepEqual(
    applyMaterialTxUpdateToStock(
      mats,
      { materialId: 'm1', type: 'In', quantity: 50 },
      { materialId: 'm1', type: 'Out', quantity: 20 }
    ),
    [{ materialId: 'm1', nextStock: 80 }]
  );

  // Swap material from m1 (In 50) to m2 (In 15) -> m1: 100, m2: 55
  assert.deepEqual(
    applyMaterialTxUpdateToStock(
      mats,
      { materialId: 'm1', type: 'In', quantity: 50 },
      { materialId: 'm2', type: 'In', quantity: 15 }
    ),
    [
      { materialId: 'm1', nextStock: 100 },
      { materialId: 'm2', nextStock: 55 },
    ]
  );

  // Ignore missing/deleted materials safely
  assert.deepEqual(
    applyMaterialTxUpdateToStock(mats, { materialId: 'deleted-mat', type: 'In', quantity: 50 }, null),
    []
  );
});

