import type {
  AttendanceRecord,
  FinanceTransaction,
  Material,
  MaterialTransaction,
  ProgressUpdate,
  Project,
  RabItem,
  UserRole,
  Worker,
} from '../types/erp';

const MONTH_NAMES_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const absFormatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp ${absFormatted}`;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(0)} Jt`;
  }
  return formatRupiah(amount);
}

export function formatTanggal(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = MONTH_NAMES_ID[parsed.getMonth()];
  const year = parsed.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatMonthYear(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return `${MONTH_NAMES_ID[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function calculateRabTotal(volume: number, unitPrice: number): number {
  const v = Number.isFinite(volume) && volume > 0 ? volume : 0;
  const p = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0;
  return Math.round(v * p);
}

export function calculateAhspTotal(laborCost: number, materialCost: number, equipmentCost: number): number {
  const l = Number.isFinite(laborCost) && laborCost > 0 ? laborCost : 0;
  const m = Number.isFinite(materialCost) && materialCost > 0 ? materialCost : 0;
  const e = Number.isFinite(equipmentCost) && equipmentCost > 0 ? equipmentCost : 0;
  return Math.round(l + m + e);
}

export function calculateBackupVolume(
  length: number,
  width: number,
  height: number,
  count: number,
  formula: string = 'P x L x T x Jml'
): number {
  const l = Number.isFinite(length) ? length : 0;
  const w = Number.isFinite(width) ? width : 0;
  const h = Number.isFinite(height) ? height : 0;
  const c = Number.isFinite(count) ? count : 0;

  let raw = 0;
  if (formula === 'P x L x Jml') {
    raw = l * w * c;
  } else if (formula === 'P x T x Jml') {
    raw = l * h * c;
  } else if (formula === 'P x Jml') {
    raw = l * c;
  } else {
    raw = l * w * h * c;
  }
  return Math.round(raw * 1000) / 1000;
}

export interface PayrollCalculationInput {
  daysPresent: number;
  dailyWage: number;
  overtimeHours: number;
  allowance: number;
  bonus: number;
  deduction: number;
}

export interface PayrollCalculationResult {
  basicSalary: number;
  overtimePay: number;
  grossSalary: number;
  netSalary: number;
}

export function calculatePayroll(input: PayrollCalculationInput): PayrollCalculationResult {
  const days = Math.max(0, Number(input.daysPresent) || 0);
  const wage = Math.max(0, Number(input.dailyWage) || 0);
  const otHours = Math.max(0, Number(input.overtimeHours) || 0);
  const allowance = Math.max(0, Number(input.allowance) || 0);
  const bonus = Math.max(0, Number(input.bonus) || 0);
  const deduction = Math.max(0, Number(input.deduction) || 0);

  const basicSalary = Math.round(days * wage);
  // Indonesian construction standard hourly overtime rate ~ (dailyWage / 8) * 1.5
  const overtimePay = Math.round(otHours * (wage / 8) * 1.5);
  const grossSalary = basicSalary + overtimePay + allowance + bonus;
  const netSalary = Math.max(0, grossSalary - deduction);

  return { basicSalary, overtimePay, grossSalary, netSalary };
}

export interface DashboardKPIs {
  activeProjectsCount: number;
  totalContractValue: number;
  avgPhysicalProgress: number;
  totalActualCost: number;
  remainingBudget: number;
  profitLoss: number;
}

export function calculateDashboardKPIs(
  projects: Project[],
  financeTransactions: FinanceTransaction[]
): DashboardKPIs {
  const activeProjects = projects.filter((p) => p.status !== 'Completed' && p.status !== 'On Hold');
  const activeProjectsCount = activeProjects.length;
  const totalContractValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);
  const totalActualCost = projects.reduce((sum, p) => sum + (p.actualCost || 0), 0);
  const remainingBudget = totalContractValue - totalActualCost;

  const avgPhysicalProgress =
    projects.length > 0
      ? Math.round((projects.reduce((sum, p) => sum + (p.progress || 0), 0) / projects.length) * 10) / 10
      : 0;

  const revenue = financeTransactions
    .filter((t) => t.type === 'Revenue' || (t.type === 'Invoice' && t.status === 'Paid'))
    .reduce((sum, t) => sum + t.amount, 0);
  const expense = financeTransactions
    .filter((t) => t.type === 'Expense' || t.type === 'Payment')
    .reduce((sum, t) => sum + t.amount, 0);

  const profitLoss = revenue > 0 || expense > 0 ? revenue - expense : Math.round(totalContractValue * 0.08 - totalActualCost * 0.03);

  return {
    activeProjectsCount,
    totalContractValue,
    avgPhysicalProgress,
    totalActualCost,
    remainingBudget,
    profitLoss,
  };
}

export function calculateCostControlByCategory(
  rabItems: RabItem[],
  projectId: string = 'all'
): Array<{ category: string; rab: number; realisasi: number }> {
  const targetCategories = ['Struktur', 'Arsitektur', 'MEP', 'Pekerjaan Lain'] as const;
  const filtered = projectId === 'all' ? rabItems : rabItems.filter((item) => item.projectId === projectId);

  return targetCategories.map((cat) => {
    const matching = filtered.filter((item) =>
      cat === 'Pekerjaan Lain'
        ? item.category !== 'Struktur' && item.category !== 'Arsitektur' && item.category !== 'MEP'
        : item.category === cat
    );
    const rabSum = matching.reduce((s, i) => s + (i.totalPrice || 0), 0);
    const realSum = matching.reduce((s, i) => s + (i.realizedCost || 0), 0);
    return {
      category: cat,
      rab: Math.round((rabSum / 1_000_000_000) * 100) / 100, // in Miliar Rp for readable chart scale
      realisasi: Math.round((realSum / 1_000_000_000) * 100) / 100,
    };
  });
}

export function calculateProgressSeries(
  updates: ProgressUpdate[],
  projectId: string = 'all'
): Array<{ month: string; planned: number; actual: number }> {
  const monthly = updates.filter((u) => u.periodType === 'Monthly');
  const filtered = projectId === 'all' ? monthly : monthly.filter((u) => u.projectId === projectId);

  return MONTH_NAMES_ID.map((month) => {
    const rows = filtered.filter((u) => u.periodLabel === month);
    if (rows.length === 0) {
      return { month, planned: 0, actual: 0 };
    }
    const planned = Math.round((rows.reduce((s, r) => s + r.planned, 0) / rows.length) * 10) / 10;
    const actual = Math.round((rows.reduce((s, r) => s + r.actual, 0) / rows.length) * 10) / 10;
    return { month, planned, actual };
  });
}

export function calculateProjectStatusBreakdown(projects: Project[]) {
  const total = projects.length || 1;
  const onTrack = projects.filter((p) => p.status === 'On Track' || p.status === 'Completed' || p.status === 'Planning').length;
  const warning = projects.filter((p) => p.status === 'Warning' || p.status === 'On Hold').length;
  const critical = projects.filter((p) => p.status === 'Critical').length;

  return {
    onTrack: { count: onTrack, pct: Math.round((onTrack / total) * 1000) / 10 },
    warning: { count: warning, pct: Math.round((warning / total) * 1000) / 10 },
    critical: { count: critical, pct: Math.round((critical / total) * 1000) / 10 },
  };
}

export function calculateAttendanceSnapshot(
  workers: Worker[],
  attendance: AttendanceRecord[],
  targetDate?: string
): { total: number; hadir: number; izin: number; alpha: number; pct: number } {
  const activeWorkers = workers.filter((w) => w.status === 'Active');
  const total = activeWorkers.length;
  if (total === 0) return { total: 0, hadir: 0, izin: 0, alpha: 0, pct: 0 };

  const latestDate =
    targetDate ||
    attendance.reduce((max, r) => (r.date > max ? r.date : max), attendance[0]?.date || '');

  const dayRecords = attendance.filter((r) => r.date === latestDate);
  const hadir = dayRecords.filter((r) => r.status === 'Hadir').length;
  const izin = dayRecords.filter((r) => r.status === 'Izin' || r.status === 'Sakit').length;
  const alpha = dayRecords.filter((r) => r.status === 'Alpha').length;
  const pct = Math.round((hadir / total) * 1000) / 10;

  return { total, hadir, izin, alpha, pct };
}

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  'Super Admin': ['*'],
  Admin: ['*'],
  'Project Manager': [
    'dashboard', 'projects', 'rab', 'schedule', 'tasks', 'progress',
    'manpower', 'attendance', 'payroll', 'materials', 'equipment',
    'procurement', 'vendors', 'finance', 'documents', 'reports', 'settings',
  ],
  'Site Manager': [
    'dashboard', 'projects', 'schedule', 'tasks', 'progress',
    'manpower', 'attendance', 'materials', 'equipment', 'documents', 'reports',
  ],
  Engineer: ['dashboard', 'projects', 'rab', 'schedule', 'tasks', 'progress', 'materials', 'equipment', 'documents'],
  Drafter: ['dashboard', 'projects', 'rab', 'tasks', 'documents'],
  'Quantity Surveyor': ['dashboard', 'projects', 'rab', 'progress', 'procurement', 'documents', 'reports'],
  Finance: ['dashboard', 'projects', 'rab', 'procurement', 'vendors', 'finance', 'payroll', 'reports'],
  'HR / Payroll': ['dashboard', 'manpower', 'attendance', 'payroll', 'reports'],
  Warehouse: ['dashboard', 'projects', 'materials', 'equipment', 'procurement', 'vendors', 'documents'],
  Viewer: ['dashboard', 'projects', 'progress', 'reports'],
};

export function hasModuleAccess(role: UserRole, moduleKey: string): boolean {
  const allowed = ROLE_PERMISSIONS[role] || [];
  if (allowed.includes('*')) return true;
  return allowed.includes(moduleKey);
}

const PROJECT_WRITE_ROLES: UserRole[] = ['Super Admin', 'Admin', 'Project Manager', 'Site Manager'];

export function canWriteModule(role: UserRole, moduleKey: string): boolean {
  if (role === 'Viewer') return false;
  if (!hasModuleAccess(role, moduleKey)) return false;
  if (moduleKey === 'projects') {
    return PROJECT_WRITE_ROLES.includes(role);
  }
  return true;
}

export function selectRabIdsForDelete(rabItems: RabItem[], projectId?: string): string[] {
  const targets =
    projectId && projectId !== 'all' ? rabItems.filter((r) => r.projectId === projectId) : rabItems;
  return targets.map((r) => r.id);
}

export function getMaterialTxSignedDelta(type: MaterialTransaction['type'], quantity: number): number {
  const q = Math.max(0, Number(quantity) || 0);
  if (type === 'In') return q;
  if (type === 'Out') return -q;
  return 0;
}

export function applyMaterialTxUpdateToStock(
  materials: Material[],
  oldTx: Pick<MaterialTransaction, 'materialId' | 'type' | 'quantity'>,
  nextTx: Pick<MaterialTransaction, 'materialId' | 'type' | 'quantity'> | null
): Array<{ materialId: string; nextStock: number }> {
  const deltaByMaterial = new Map<string, number>();

  const oldDelta = -getMaterialTxSignedDelta(oldTx.type, oldTx.quantity);
  if (oldDelta !== 0) {
    deltaByMaterial.set(oldTx.materialId, (deltaByMaterial.get(oldTx.materialId) || 0) + oldDelta);
  }

  if (nextTx) {
    const newDelta = getMaterialTxSignedDelta(nextTx.type, nextTx.quantity);
    if (newDelta !== 0) {
      deltaByMaterial.set(nextTx.materialId, (deltaByMaterial.get(nextTx.materialId) || 0) + newDelta);
    }
  }

  const updates: Array<{ materialId: string; nextStock: number }> = [];
  for (const [materialId, delta] of deltaByMaterial.entries()) {
    if (delta === 0) continue;
    const mat = materials.find((m) => m.id === materialId);
    if (!mat) continue;
    updates.push({
      materialId,
      nextStock: Math.max(0, mat.stock + delta),
    });
  }
  return updates;
}

