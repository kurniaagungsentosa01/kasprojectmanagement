import assert from 'node:assert/strict';
import test from 'node:test';
import type { ProgressUpdate, RabItem, ScheduleItem } from '../types/erp';
import {
  buildAutoProgressSCurve,
  buildSchedulesFromRab,
  buildWeeklyTimeGrid,
  computeProgressFromVolume,
  computeScheduleSummary,
  computeVolumeFromProgress,
  deriveScheduleStatus,
  isScheduleInLookAhead,
  normalizeScheduleWeights,
  shiftScheduleWeekRange,
} from './scheduleProgress';

const sampleRabs: RabItem[] = [
  {
    id: 'rab-1',
    ownerId: 'u1',
    projectId: 'p1',
    code: 'A.01',
    category: 'Pekerjaan Persiapan',
    description: 'Pembersihan & Bouwplank',
    volume: 100,
    unit: 'm2',
    unitPrice: 50_000,
    totalPrice: 5_000_000,
    realizedCost: 0,
  },
  {
    id: 'rab-2',
    ownerId: 'u1',
    projectId: 'p1',
    code: 'B.01',
    category: 'Struktur',
    description: 'Cor Beton K-300',
    volume: 50,
    unit: 'm3',
    unitPrice: 1_500_000,
    totalPrice: 75_000_000,
    realizedCost: 0,
  },
  {
    id: 'rab-3',
    ownerId: 'u1',
    projectId: 'p1',
    code: 'B.02',
    category: 'Struktur',
    description: 'Pembesian Tulangan',
    volume: 2000,
    unit: 'kg',
    unitPrice: 10_000,
    totalPrice: 20_000_000,
    realizedCost: 0,
  },
];

test('computeProgressFromVolume and computeVolumeFromProgress clamp and round cleanly', () => {
  assert.equal(computeProgressFromVolume(25, 50), 50);
  assert.equal(computeProgressFromVolume(60, 50), 100);
  assert.equal(computeProgressFromVolume(-5, 50), 0);
  assert.equal(computeProgressFromVolume(10, 0), 0);
  assert.equal(computeVolumeFromProgress(50, 50), 25);
  assert.equal(computeVolumeFromProgress(120, 50), 50);
});

test('deriveScheduleStatus determines status from progress and deadline', () => {
  assert.equal(deriveScheduleStatus(100, '2026-01-10', '2026-05-01'), 'Completed');
  assert.equal(deriveScheduleStatus(40, '2026-04-01', '2026-05-01'), 'Delayed');
  assert.equal(deriveScheduleStatus(40, '2026-06-01', '2026-05-01'), 'In Progress');
  assert.equal(deriveScheduleStatus(0, '2026-06-01', '2026-05-01'), 'Not Started');
});

test('buildSchedulesFromRab generates category-grouped weighted schedules and prevents duplicates', () => {
  const generated = buildSchedulesFromRab(sampleRabs, [], {
    projectId: 'p1',
    mode: 'category',
    projectStartDate: '2026-06-01',
    projectEndDate: '2026-06-28',
    defaultPic: 'Fajar Ardianto',
  });

  assert.equal(generated.length, 2);
  assert.equal(generated[0].category, 'Pekerjaan Persiapan');
  assert.equal(generated[0].weightPct, 5);
  assert.equal(generated[1].category, 'Struktur');
  assert.equal(generated[1].weightPct, 95);

  const existing: ScheduleItem[] = generated.map((g, i) => ({
    ...g,
    id: `sch-${i}`,
    ownerId: 'u1',
  }));
  const duplicateCheck = buildSchedulesFromRab(sampleRabs, existing, {
    projectId: 'p1',
    mode: 'category',
    projectStartDate: '2026-06-01',
    projectEndDate: '2026-06-28',
    defaultPic: 'Fajar Ardianto',
  });
  assert.equal(duplicateCheck.length, 0);
});

test('buildSchedulesFromRab generates item-level schedules preserving volumes and units', () => {
  const generated = buildSchedulesFromRab(sampleRabs, [], {
    projectId: 'p1',
    mode: 'item',
    projectStartDate: '2026-06-01',
    projectEndDate: '2026-06-28',
    defaultPic: 'Fajar Ardianto',
  });

  assert.equal(generated.length, 3);
  assert.equal(generated[1].rabItemId, 'rab-2');
  assert.equal(generated[1].targetVolume, 50);
  assert.equal(generated[1].unit, 'm3');
  assert.equal(generated[1].weightPct, 75);
});

test('normalizeScheduleWeights and computeScheduleSummary compute weighted project progress', () => {
  const schedules: ScheduleItem[] = [
    {
      id: 's1',
      ownerId: 'u1',
      projectId: 'p1',
      task: 'Persiapan',
      startDate: '2026-06-01',
      endDate: '2026-06-07',
      duration: 7,
      progress: 100,
      pic: 'Fajar',
      status: 'Completed',
      weightPct: 20,
    },
    {
      id: 's2',
      ownerId: 'u1',
      projectId: 'p1',
      task: 'Struktur',
      startDate: '2026-06-08',
      endDate: '2026-06-21',
      duration: 14,
      progress: 50,
      pic: 'Fajar',
      status: 'In Progress',
      weightPct: 80,
    },
  ];

  const weights = normalizeScheduleWeights(schedules);
  assert.deepEqual(weights, [20, 80]);

  const summary = computeScheduleSummary(schedules, '2026-06-14');
  // At 2026-06-14: s1 is 100% planned (w=0.2), s2 is 7/14 = 50% planned (w=0.8) -> 20 + 40 = 60%
  assert.equal(summary.plannedPct, 60);
  // Actual: 0.2*100 + 0.8*50 = 60%
  assert.equal(summary.actualPct, 60);
  assert.equal(summary.deviationPct, 0);
  assert.equal(summary.completedCount, 1);
});

test('isScheduleInLookAhead catches overdue unfinished, active, and next-14-days tasks', () => {
  const ref = '2026-06-15';
  assert.equal(
    isScheduleInLookAhead({ startDate: '2026-06-01', endDate: '2026-06-10', progress: 80, status: 'In Progress' }, ref).reason,
    'Overdue'
  );
  assert.equal(
    isScheduleInLookAhead({ startDate: '2026-06-01', endDate: '2026-06-10', progress: 100, status: 'Completed' }, ref).inLookAhead,
    false
  );
  assert.equal(
    isScheduleInLookAhead({ startDate: '2026-06-12', endDate: '2026-06-20', progress: 20, status: 'In Progress' }, ref).reason,
    'Berlangsung'
  );
  assert.equal(
    isScheduleInLookAhead({ startDate: '2026-06-25', endDate: '2026-07-05', progress: 0, status: 'Not Started' }, ref).reason,
    'Segera Dimulai'
  );
  assert.equal(
    isScheduleInLookAhead({ startDate: '2026-07-05', endDate: '2026-07-15', progress: 0, status: 'Not Started' }, ref).inLookAhead,
    false
  );
});

test('buildWeeklyTimeGrid builds M1..Mn matrix with cumulative planned & actual, and shiftScheduleWeekRange adjusts bar', () => {
  const schedules: ScheduleItem[] = [
    {
      id: 's1',
      ownerId: 'u1',
      projectId: 'p1',
      task: 'Pondasi',
      startDate: '2026-06-01',
      endDate: '2026-06-14',
      duration: 14,
      progress: 50,
      pic: 'Fajar',
      status: 'In Progress',
      weightPct: 40,
    },
    {
      id: 's2',
      ownerId: 'u1',
      projectId: 'p1',
      task: 'Atap',
      startDate: '2026-06-15',
      endDate: '2026-06-28',
      duration: 14,
      progress: 0,
      pic: 'Fajar',
      status: 'Not Started',
      weightPct: 60,
    },
  ];

  const grid = buildWeeklyTimeGrid(schedules, undefined, undefined, '2026-06-10');
  assert.equal(grid.weeks.length, 4);
  assert.equal(grid.weeks[0].label, 'M1');
  assert.equal(grid.weeks[3].label, 'M4');
  assert.deepEqual(grid.weeklyPlannedTotals, [20, 20, 30, 30]);
  assert.deepEqual(grid.cumulativePlanned, [20, 40, 70, 100]);
  assert.equal(grid.cumulativeActual[1], 20);
  assert.equal(grid.cumulativeActual[2], null);

  // Clicking M3 on s1 extends endDate to M3 endDate
  const shifted = shiftScheduleWeekRange(grid.rows[0], grid.weeks[2], grid.weeks, '2026-06-10');
  assert.equal(shifted.startDate, '2026-06-01');
  assert.equal(shifted.endDate, grid.weeks[2].endDate);
  assert.equal(shifted.duration, 21);
});

test('buildAutoProgressSCurve derives weekly & monthly Kurva-S from schedules and falls back to manual logs', () => {
  const schedules: ScheduleItem[] = [
    {
      id: 's1',
      ownerId: 'u1',
      projectId: 'p1',
      task: 'Pekerjaan A',
      startDate: '2026-06-01',
      endDate: '2026-06-28',
      duration: 28,
      progress: 50,
      pic: 'Fajar',
      status: 'In Progress',
      weightPct: 100,
    },
  ];
  const weeklyCurve = buildAutoProgressSCurve(schedules, [], 'Weekly', 'p1', undefined, undefined, '2026-06-10');
  assert.equal(weeklyCurve.length, 4);
  assert.equal(weeklyCurve[3].planned, 100);

  const monthlyCurve = buildAutoProgressSCurve(schedules, [], 'Monthly', 'p1', undefined, undefined, '2026-06-10');
  assert.equal(monthlyCurve.length, 6);
  assert.equal(monthlyCurve[0].actual, 50);

  const manualUpdates: ProgressUpdate[] = [
    {
      id: 'pu1',
      ownerId: 'u1',
      projectId: 'p2',
      periodType: 'Monthly',
      periodLabel: 'Mei',
      planned: 35,
      actual: 40,
      date: '2026-05-20',
    },
  ];
  const fallbackCurve = buildAutoProgressSCurve([], manualUpdates, 'Monthly', 'p2');
  const meiPoint = fallbackCurve.find((pt) => pt.month === 'Mei');
  assert.equal(meiPoint?.planned, 35);
  assert.equal(meiPoint?.actual, 40);
});
