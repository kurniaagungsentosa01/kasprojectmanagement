import type {
  ProgressUpdate,
  RabItem,
  ScheduleItem,
  ScheduleStatus,
} from '../types/erp';
import { calculateProgressSeries } from './calculations';

const DAY_MS = 86_400_000;
const MONTH_NAMES_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function todayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateMs(dateStr?: string): number {
  if (!dateStr) return Date.UTC(2026, 0, 1);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]) - 1;
    const d = Number(match[3]);
    return Date.UTC(y, m, d);
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return Date.UTC(2026, 0, 1);
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

export function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  return toIsoDate(parseIsoDateMs(dateStr) + days * DAY_MS);
}

export function diffDaysInclusive(startStr: string, endStr: string): number {
  const start = parseIsoDateMs(startStr);
  const end = parseIsoDateMs(endStr);
  if (end < start) return 1;
  return Math.max(1, Math.round((end - start) / DAY_MS) + 1);
}

export function computeProgressFromVolume(completedVolume: number, targetVolume: number): number {
  const target = Number(targetVolume) || 0;
  if (target <= 0) return 0;
  const completed = Math.max(0, Number(completedVolume) || 0);
  const pct = (completed / target) * 100;
  return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
}

export function computeVolumeFromProgress(progressPct: number, targetVolume: number): number {
  const target = Math.max(0, Number(targetVolume) || 0);
  if (target <= 0) return 0;
  const pct = Math.min(100, Math.max(0, Number(progressPct) || 0));
  return Math.round(((target * pct) / 100) * 1000) / 1000;
}

export function deriveScheduleStatus(
  progress: number,
  endDate: string,
  refDate: string = todayIsoDate(),
  currentStatus?: ScheduleStatus
): ScheduleStatus {
  const p = Math.min(100, Math.max(0, Number(progress) || 0));
  if (p >= 100) return 'Completed';
  if (endDate && endDate < refDate) return 'Delayed';
  if (p > 0) return currentStatus === 'Delayed' ? 'Delayed' : 'In Progress';
  return currentStatus === 'Delayed' ? 'Delayed' : 'Not Started';
}

/**
 * Computes normalized percentages summing to 100% across a list of schedule items.
 * Priority: explicit weightPct -> budgetAmount -> duration -> equal weight.
 */
export function normalizeScheduleWeights(items: ScheduleItem[]): number[] {
  if (items.length === 0) return [];

  const explicitWeights = items.map((i) => Math.max(0, Number(i.weightPct) || 0));
  const sumExplicit = explicitWeights.reduce((s, w) => s + w, 0);

  let raw: number[];
  if (sumExplicit > 0) {
    raw = explicitWeights;
  } else {
    const budgets = items.map((i) => Math.max(0, Number(i.budgetAmount) || 0));
    const sumBudgets = budgets.reduce((s, b) => s + b, 0);
    if (sumBudgets > 0) {
      raw = budgets;
    } else {
      const durations = items.map((i) => Math.max(1, Number(i.duration) || 1));
      const sumDurations = durations.reduce((s, d) => s + d, 0);
      raw = sumDurations > 0 ? durations : items.map(() => 1);
    }
  }

  const total = raw.reduce((s, v) => s + v, 0) || 1;
  return raw.map((v) => (v / total) * 100);
}

export function computeTaskPlannedProgressAtDate(
  item: Pick<ScheduleItem, 'startDate' | 'endDate'>,
  refDate: string = todayIsoDate()
): number {
  const start = parseIsoDateMs(item.startDate);
  const end = parseIsoDateMs(item.endDate);
  const ref = parseIsoDateMs(refDate);

  if (ref < start) return 0;
  if (ref >= end) return 100;

  const totalDays = Math.max(1, Math.round((end - start) / DAY_MS) + 1);
  const elapsedDays = Math.max(0, Math.round((ref - start) / DAY_MS) + 1);
  return Math.min(100, Math.max(0, Math.round((elapsedDays / totalDays) * 1000) / 10));
}

export interface LookAheadMatch {
  inLookAhead: boolean;
  reason: 'Overdue' | 'Berlangsung' | 'Segera Dimulai' | null;
}

export function isScheduleInLookAhead(
  item: Pick<ScheduleItem, 'startDate' | 'endDate' | 'progress' | 'status'>,
  refDate: string = todayIsoDate(),
  windowDays: number = 14
): LookAheadMatch {
  const p = Math.min(100, Math.max(0, Number(item.progress) || 0));
  if (p < 100 && item.endDate < refDate) {
    return { inLookAhead: true, reason: 'Overdue' };
  }
  const windowEnd = addDaysIso(refDate, Math.max(1, windowDays));
  if (item.startDate <= windowEnd && item.endDate >= refDate) {
    if (item.startDate <= refDate) {
      return { inLookAhead: true, reason: 'Berlangsung' };
    }
    return { inLookAhead: true, reason: 'Segera Dimulai' };
  }
  return { inLookAhead: false, reason: null };
}

export interface ScheduleSummary {
  taskCount: number;
  rawWeightPct: number;
  plannedPct: number;
  actualPct: number;
  deviationPct: number;
  completedCount: number;
  delayedCount: number;
  lookAheadCount: number;
}

export function computeScheduleSummary(
  items: ScheduleItem[],
  refDate: string = todayIsoDate()
): ScheduleSummary {
  if (items.length === 0) {
    return {
      taskCount: 0,
      rawWeightPct: 0,
      plannedPct: 0,
      actualPct: 0,
      deviationPct: 0,
      completedCount: 0,
      delayedCount: 0,
      lookAheadCount: 0,
    };
  }

  const weights = normalizeScheduleWeights(items);
  let plannedSum = 0;
  let actualSum = 0;
  let completedCount = 0;
  let delayedCount = 0;
  let lookAheadCount = 0;
  let rawWeight = 0;

  items.forEach((item, idx) => {
    const w = weights[idx] / 100;
    const p = Math.min(100, Math.max(0, Number(item.progress) || 0));
    const taskPlanned = computeTaskPlannedProgressAtDate(item, refDate);
    plannedSum += w * taskPlanned;
    actualSum += w * p;
    rawWeight += Math.max(0, Number(item.weightPct) || 0);

    if (p >= 100 || item.status === 'Completed') completedCount += 1;
    if (item.status === 'Delayed' || (p < 100 && item.endDate < refDate)) delayedCount += 1;
    if (isScheduleInLookAhead(item, refDate).inLookAhead) lookAheadCount += 1;
  });

  const plannedPct = Math.round(plannedSum * 10) / 10;
  const actualPct = Math.round(actualSum * 10) / 10;
  const deviationPct = Math.round((actualPct - plannedPct) * 10) / 10;

  return {
    taskCount: items.length,
    rawWeightPct: Math.round(rawWeight * 10) / 10,
    plannedPct,
    actualPct,
    deviationPct,
    completedCount,
    delayedCount,
    lookAheadCount,
  };
}

export interface RabToScheduleOptions {
  projectId: string;
  mode: 'category' | 'item';
  projectStartDate: string;
  projectEndDate: string;
  defaultPic: string;
  selectedKeys?: string[];
}

export function buildSchedulesFromRab(
  rabItems: RabItem[],
  existingSchedules: ScheduleItem[],
  options: RabToScheduleOptions
): Array<Omit<ScheduleItem, 'id' | 'ownerId'>> {
  const projectRabs = rabItems.filter((r) => r.projectId === options.projectId);
  if (projectRabs.length === 0) return [];

  const totalProjectBudget = projectRabs.reduce((s, r) => s + Math.max(0, Number(r.totalPrice) || 0), 0);
  const startMs = parseIsoDateMs(options.projectStartDate);
  const rawEndMs = parseIsoDateMs(options.projectEndDate);
  const endMs = rawEndMs > startMs ? rawEndMs : startMs + 29 * DAY_MS;
  const totalProjectDays = Math.max(7, Math.round((endMs - startMs) / DAY_MS) + 1);
  const selectedSet = options.selectedKeys ? new Set(options.selectedKeys) : null;
  const safePic = (options.defaultPic || 'Fajar Ardianto').trim().slice(0, 100) || 'Fajar Ardianto';

  const projectSchedules = existingSchedules.filter((s) => s.projectId === options.projectId);

  if (options.mode === 'category') {
    const grouped = new Map<string, { category: string; totalBudget: number; count: number }>();
    for (const r of projectRabs) {
      const cat = (r.category || 'Pekerjaan Lain').trim().slice(0, 80) || 'Pekerjaan Lain';
      const entry = grouped.get(cat) || { category: cat, totalBudget: 0, count: 0 };
      entry.totalBudget += Math.max(0, Number(r.totalPrice) || 0);
      entry.count += 1;
      grouped.set(cat, entry);
    }

    const existingCategoryTasks = new Set(
      projectSchedules
        .filter((s) => !s.rabItemId && s.category)
        .map((s) => (s.category || '').trim().toLowerCase())
    );

    const candidates = Array.from(grouped.values()).filter((g) => {
      if (existingCategoryTasks.has(g.category.toLowerCase())) return false;
      if (selectedSet && !selectedSet.has(g.category)) return false;
      return true;
    });

    if (candidates.length === 0) return [];

    const sliceCount = candidates.length;
    return candidates.map((group, idx) => {
      const startOffset = Math.floor((idx / sliceCount) * Math.max(1, totalProjectDays - 7));
      const nextOffset = Math.min(
        totalProjectDays - 1,
        Math.max(startOffset + 6, Math.floor(((idx + 1.35) / sliceCount) * totalProjectDays) - 1)
      );
      const startDate = toIsoDate(startMs + startOffset * DAY_MS);
      const endDate = toIsoDate(startMs + nextOffset * DAY_MS);
      const duration = diffDaysInclusive(startDate, endDate);
      const weightPct =
        totalProjectBudget > 0
          ? Math.min(100, Math.round((group.totalBudget / totalProjectBudget) * 10000) / 100)
          : Math.min(100, Math.round((group.count / projectRabs.length) * 10000) / 100);

      return {
        projectId: options.projectId,
        task: `Pekerjaan ${group.category}`.slice(0, 200),
        startDate,
        endDate,
        duration,
        progress: 0,
        dependency: idx === 0 ? '-' : `Tahap ${idx}`,
        pic: safePic,
        status: 'Not Started',
        scheduleType: 'Master',
        category: group.category,
        weightPct,
        targetVolume: 100,
        completedVolume: 0,
        unit: '%',
        budgetAmount: Math.round(group.totalBudget),
        notes: `${group.count} item RAB (${group.category})`.slice(0, 300),
      };
    });
  }

  // Mode: 'item'
  const existingRabIds = new Set(projectSchedules.map((s) => s.rabItemId).filter(Boolean));
  const itemCandidates = projectRabs.filter((r) => {
    if (existingRabIds.has(r.id)) return false;
    if (selectedSet && !selectedSet.has(r.id)) return false;
    return true;
  });

  if (itemCandidates.length === 0) return [];

  const totalItems = itemCandidates.length;
  return itemCandidates.map((r, idx) => {
    const startOffset = Math.floor((idx / totalItems) * Math.max(1, totalProjectDays - 7));
    const span = Math.max(6, Math.ceil(totalProjectDays / Math.max(2, Math.min(totalItems, 6))));
    const endOffset = Math.min(totalProjectDays - 1, startOffset + span);
    const startDate = toIsoDate(startMs + startOffset * DAY_MS);
    const endDate = toIsoDate(startMs + endOffset * DAY_MS);
    const duration = diffDaysInclusive(startDate, endDate);
    const budgetAmount = Math.max(0, Math.round(Number(r.totalPrice) || 0));
    const weightPct =
      totalProjectBudget > 0
        ? Math.min(100, Math.round((budgetAmount / totalProjectBudget) * 10000) / 100)
        : Math.min(100, Math.round((1 / projectRabs.length) * 10000) / 100);
    const labelPrefix = r.code ? `[${r.code}] ` : '';

    return {
      projectId: options.projectId,
      task: `${labelPrefix}${r.description}`.trim().slice(0, 200),
      startDate,
      endDate,
      duration,
      progress: 0,
      dependency: '-',
      pic: safePic,
      status: 'Not Started',
      scheduleType: 'Master',
      rabItemId: r.id,
      category: (r.category || 'Pekerjaan Lain').trim().slice(0, 80) || 'Pekerjaan Lain',
      weightPct,
      targetVolume: Math.max(0, Number(r.volume) || 0),
      completedVolume: 0,
      unit: (r.unit || 'ls').trim().slice(0, 20) || 'ls',
      budgetAmount,
    };
  });
}

export interface WeekBucket {
  weekIndex: number;
  label: string;
  startDate: string;
  endDate: string;
  shortRange: string;
}

export interface WeeklyTimeGridRow {
  item: ScheduleItem;
  normalizedWeight: number;
  startWeekIndex: number;
  endWeekIndex: number;
  weeklyPlanned: number[];
}

export interface WeeklyTimeGridData {
  weeks: WeekBucket[];
  rows: WeeklyTimeGridRow[];
  weeklyPlannedTotals: number[];
  cumulativePlanned: number[];
  cumulativeActual: Array<number | null>;
}

function formatShortDateId(iso: string): string {
  const ms = parseIsoDateMs(iso);
  const d = new Date(ms);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTH_NAMES_ID[d.getUTCMonth()]}`;
}

export function buildWeeklyTimeGrid(
  items: ScheduleItem[],
  fallbackStart?: string,
  fallbackEnd?: string,
  refDate: string = todayIsoDate()
): WeeklyTimeGridData {
  const baseStart =
    items.length > 0
      ? items.reduce((min, i) => (i.startDate < min ? i.startDate : min), items[0].startDate)
      : fallbackStart || refDate;
  const rawEnd =
    items.length > 0
      ? items.reduce((max, i) => (i.endDate > max ? i.endDate : max), items[0].endDate)
      : fallbackEnd || addDaysIso(baseStart, 55);

  const startMs = parseIsoDateMs(baseStart);
  const endMs = Math.max(parseIsoDateMs(rawEnd), startMs + 6 * DAY_MS);
  const totalDays = Math.max(7, Math.round((endMs - startMs) / DAY_MS) + 1);
  const weekCount = Math.min(60, Math.max(4, Math.ceil(totalDays / 7)));

  const weeks: WeekBucket[] = Array.from({ length: weekCount }, (_, idx) => {
    const wStart = toIsoDate(startMs + idx * 7 * DAY_MS);
    const wEnd = toIsoDate(startMs + (idx * 7 + 6) * DAY_MS);
    return {
      weekIndex: idx,
      label: `M${idx + 1}`,
      startDate: wStart,
      endDate: wEnd,
      shortRange: `${formatShortDateId(wStart)} - ${formatShortDateId(wEnd)}`,
    };
  });

  const weights = normalizeScheduleWeights(items);
  const weeklyPlannedTotals = new Array<number>(weekCount).fill(0);
  const weeklyActualTotals = new Array<number>(weekCount).fill(0);

  // Determine current week index up to which actual realization is plotted
  let currentWeekIdx = weeks.findIndex((w) => w.startDate <= refDate && refDate <= w.endDate);
  if (currentWeekIdx === -1) {
    currentWeekIdx = refDate > weeks[weeks.length - 1].endDate ? weeks.length - 1 : 0;
  }

  const rows: WeeklyTimeGridRow[] = items.map((item, idx) => {
    const normWeight = weights[idx];
    const tStartMs = parseIsoDateMs(item.startDate);
    const tEndMs = Math.max(tStartMs, parseIsoDateMs(item.endDate));
    const weeklyPlanned = new Array<number>(weekCount).fill(0);

    const overlapDaysPerWeek = weeks.map((w) => {
      const wStartMs = parseIsoDateMs(w.startDate);
      const wEndMs = parseIsoDateMs(w.endDate);
      const oStart = Math.max(tStartMs, wStartMs);
      const oEnd = Math.min(tEndMs, wEndMs);
      if (oEnd < oStart) return 0;
      return Math.round((oEnd - oStart) / DAY_MS) + 1;
    });

    const totalOverlap = overlapDaysPerWeek.reduce((s, d) => s + d, 0);
    let firstIdx = overlapDaysPerWeek.findIndex((d) => d > 0);
    let lastIdx = -1;
    for (let i = overlapDaysPerWeek.length - 1; i >= 0; i--) {
      if (overlapDaysPerWeek[i] > 0) {
        lastIdx = i;
        break;
      }
    }
    if (firstIdx === -1) {
      firstIdx = tEndMs < startMs ? 0 : weekCount - 1;
      lastIdx = firstIdx;
      overlapDaysPerWeek[firstIdx] = 1;
    }

    const denom = totalOverlap > 0 ? totalOverlap : 1;
    for (let w = 0; w < weekCount; w++) {
      if (overlapDaysPerWeek[w] > 0) {
        const wShare = (normWeight * overlapDaysPerWeek[w]) / denom;
        weeklyPlanned[w] = Math.round(wShare * 100) / 100;
        weeklyPlannedTotals[w] += wShare;
      }
    }

    // Earned weight for this task allocated smoothly across active weeks up to max(firstIdx, currentWeekIdx)
    const itemActualWeight = normWeight * (Math.min(100, Math.max(0, Number(item.progress) || 0)) / 100);
    if (itemActualWeight > 0) {
      const activeUpToNow: number[] = [];
      for (let w = firstIdx; w <= Math.min(lastIdx, currentWeekIdx); w++) {
        activeUpToNow.push(w);
      }
      if (activeUpToNow.length === 0) {
        weeklyActualTotals[Math.min(currentWeekIdx, weekCount - 1)] += itemActualWeight;
      } else {
        const perActiveWeek = itemActualWeight / activeUpToNow.length;
        for (const w of activeUpToNow) {
          weeklyActualTotals[w] += perActiveWeek;
        }
      }
    }

    return {
      item,
      normalizedWeight: Math.round(normWeight * 100) / 100,
      startWeekIndex: firstIdx,
      endWeekIndex: lastIdx,
      weeklyPlanned,
    };
  });

  const roundedWeeklyPlanned = weeklyPlannedTotals.map((v) => Math.round(v * 100) / 100);
  const cumulativePlanned: number[] = [];
  let runningPlanned = 0;
  for (let w = 0; w < weekCount; w++) {
    runningPlanned += weeklyPlannedTotals[w];
    cumulativePlanned.push(Math.min(100, Math.round(runningPlanned * 10) / 10));
  }

  const cumulativeActual: Array<number | null> = [];
  let runningActual = 0;
  const hasAnyActual = weeklyActualTotals.some((v) => v > 0);
  for (let w = 0; w < weekCount; w++) {
    runningActual += weeklyActualTotals[w];
    if (w > currentWeekIdx && !hasAnyActual) {
      cumulativeActual.push(null);
    } else if (w > currentWeekIdx && weeklyActualTotals[w] === 0) {
      cumulativeActual.push(null);
    } else {
      cumulativeActual.push(Math.min(100, Math.round(runningActual * 10) / 10));
    }
  }

  return {
    weeks,
    rows,
    weeklyPlannedTotals: roundedWeeklyPlanned,
    cumulativePlanned,
    cumulativeActual,
  };
}

export function shiftScheduleWeekRange(
  row: WeeklyTimeGridRow,
  clickedWeek: WeekBucket,
  allWeeks: WeekBucket[],
  refDate: string = todayIsoDate()
): { startDate: string; endDate: string; duration: number; status: ScheduleStatus } {
  const { startWeekIndex, endWeekIndex, item } = row;
  const clickedIdx = clickedWeek.weekIndex;
  let nextStartIdx = startWeekIndex;
  let nextEndIdx = endWeekIndex;

  if (clickedIdx < startWeekIndex) {
    nextStartIdx = clickedIdx;
  } else if (clickedIdx > endWeekIndex) {
    nextEndIdx = clickedIdx;
  } else if (clickedIdx === startWeekIndex && endWeekIndex > startWeekIndex) {
    nextStartIdx = startWeekIndex + 1;
  } else if (clickedIdx === endWeekIndex && endWeekIndex > startWeekIndex) {
    nextEndIdx = endWeekIndex - 1;
  } else if (clickedIdx > startWeekIndex && clickedIdx < endWeekIndex) {
    nextEndIdx = clickedIdx;
  }

  const startDate = allWeeks[nextStartIdx]?.startDate || item.startDate;
  const endDate = allWeeks[nextEndIdx]?.endDate || item.endDate;
  const duration = diffDaysInclusive(startDate, endDate);
  const status = deriveScheduleStatus(item.progress, endDate, refDate, item.status);

  return { startDate, endDate, duration, status };
}

export interface AutoSCurvePoint {
  month: string;
  label: string;
  planned: number;
  actual: number | null;
  weeklyPlanned?: number;
}

export function buildAutoProgressSCurve(
  schedules: ScheduleItem[],
  manualUpdates: ProgressUpdate[],
  period: 'Weekly' | 'Monthly',
  projectId: string = 'all',
  projectStartDate?: string,
  projectEndDate?: string,
  refDate: string = todayIsoDate()
): AutoSCurvePoint[] {
  const filteredSchedules =
    projectId === 'all' ? schedules : schedules.filter((s) => s.projectId === projectId);

  if (filteredSchedules.length === 0) {
    if (period === 'Monthly') {
      return calculateProgressSeries(manualUpdates, projectId).map((p) => ({
        month: p.month,
        label: p.month,
        planned: p.planned,
        actual: p.actual,
      }));
    }
    const weeklyManual = manualUpdates.filter(
      (u) => u.periodType === 'Weekly' && (projectId === 'all' || u.projectId === projectId)
    );
    return weeklyManual.map((u) => ({
      month: u.periodLabel,
      label: u.periodLabel,
      planned: u.planned,
      actual: u.actual,
    }));
  }

  if (period === 'Weekly') {
    const grid = buildWeeklyTimeGrid(filteredSchedules, projectStartDate, projectEndDate, refDate);
    return grid.weeks.map((w, idx) => ({
      month: w.label,
      label: `${w.label} (${w.shortRange})`,
      planned: grid.cumulativePlanned[idx],
      actual: grid.cumulativeActual[idx],
      weeklyPlanned: grid.weeklyPlannedTotals[idx],
    }));
  }

  // Monthly curve derived from weighted schedules
  const minStart = filteredSchedules.reduce(
    (m, s) => (s.startDate < m ? s.startDate : m),
    filteredSchedules[0].startDate
  );
  const maxEnd = filteredSchedules.reduce(
    (m, s) => (s.endDate > m ? s.endDate : m),
    filteredSchedules[0].endDate
  );

  const sDate = new Date(parseIsoDateMs(minStart));
  const eDate = new Date(parseIsoDateMs(maxEnd));
  const startYear = sDate.getUTCFullYear();
  const startMonth = sDate.getUTCMonth();
  const endYear = eDate.getUTCFullYear();
  const endMonth = eDate.getUTCMonth();

  const totalMonths = Math.max(1, (endYear - startYear) * 12 + (endMonth - startMonth) + 1);
  const bucketCount = Math.min(24, Math.max(6, totalMonths));
  const summary = computeScheduleSummary(filteredSchedules, refDate);

  const buckets: Array<{ label: string; endIso: string }> = [];
  for (let i = 0; i < bucketCount; i++) {
    const totalM = startYear * 12 + startMonth + i;
    const y = Math.floor(totalM / 12);
    const m = totalM % 12;
    const lastDayMs = Date.UTC(y, m + 1, 0);
    const label = `${MONTH_NAMES_ID[m]} ${String(y).slice(-2)}`;
    buckets.push({ label, endIso: toIsoDate(lastDayMs) });
  }

  const refMonthEnd = (() => {
    const r = new Date(parseIsoDateMs(refDate));
    return toIsoDate(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0));
  })();

  let lastActualIdx = buckets.findIndex((b) => b.endIso >= refMonthEnd);
  if (lastActualIdx === -1) lastActualIdx = buckets.length - 1;

  return buckets.map((b, idx) => {
    const monthSummary = computeScheduleSummary(filteredSchedules, b.endIso);
    let actual: number | null = null;
    if (idx <= lastActualIdx) {
      if (lastActualIdx === 0 || idx === lastActualIdx) {
        actual = summary.actualPct;
      } else {
        // Interpolate cumulative actual up to current month proportionally with planned shape
        const plannedAtNow = Math.max(0.01, buckets[lastActualIdx] ? computeScheduleSummary(filteredSchedules, buckets[lastActualIdx].endIso).plannedPct : 1);
        const ratio = Math.min(1, monthSummary.plannedPct / plannedAtNow);
        actual = Math.round(summary.actualPct * ratio * 10) / 10;
      }
    }
    return {
      month: b.label,
      label: b.label,
      planned: monthSummary.plannedPct,
      actual,
    };
  });
}
