export type UserRole =
  | 'Super Admin'
  | 'Admin'
  | 'Project Manager'
  | 'Site Manager'
  | 'Engineer'
  | 'Drafter'
  | 'Quantity Surveyor'
  | 'Finance'
  | 'HR / Payroll'
  | 'Warehouse'
  | 'Viewer';

export type ProjectStatus =
  | 'Planning'
  | 'On Track'
  | 'Warning'
  | 'Critical'
  | 'Completed'
  | 'On Hold';

export const DEFAULT_RAB_CATEGORIES = [
  'Pekerjaan Persiapan',
  'Pekerjaan Tanah',
  'Struktur',
  'Arsitektur',
  'MEP',
  'Finishing',
  'Pekerjaan Lain',
] as const;

export type RabCategory = string;

export interface RabCustomCategory {
  id: string;
  ownerId: string;
  name: string;
}

export type ScheduleStatus = 'Not Started' | 'In Progress' | 'Delayed' | 'Completed';
export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type AttendanceStatus = 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';
export type PayrollPeriodType = 'Daily' | 'Weekly' | 'Bi-weekly' | 'Monthly';
export type EquipmentStatus = 'Available' | 'In Use' | 'Maintenance' | 'Damaged';
export type EquipmentCondition = 'Baik' | 'Perlu Servis' | 'Rusak Ringan' | 'Rusak Berat';
export type ProcurementStage = 'Purchase Request' | 'Quotation' | 'Purchase Order' | 'Delivery' | 'Received';
export type ProcurementStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Ordered' | 'Delivered' | 'Completed' | 'Rejected';
export type FinanceTxType = 'Revenue' | 'Expense' | 'Invoice' | 'Payment';
export type DocumentCategory = 'Contract' | 'Drawing' | 'Shop Drawing' | 'RAB' | 'BOQ' | 'Report' | 'Invoice' | 'Photo' | 'Other';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  hasSeeded?: boolean;
}

export type ProjectFolderColor = 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'slate';

export interface ProjectFolder {
  id: string;
  ownerId: string;
  name: string;
  color?: ProjectFolderColor;
  sortOrder?: number;
}

export interface Project {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  client: string;
  location: string;
  contractValue: number;
  actualCost: number;
  progress: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  projectManager: string;
  status: ProjectStatus;
  folderId?: string;
  description?: string;
  imageUrl?: string;
}

export interface RabItem {
  id: string;
  ownerId: string;
  projectId: string;
  code: string;
  category: RabCategory;
  description: string;
  volume: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  realizedCost: number;
}

export interface RabCatalogItem {
  id: string;
  ownerId: string;
  code: string;
  category: RabCategory;
  description: string;
  unit: string;
  unitPrice: number;
  sourceFileName?: string;
  sortOrder?: number;
}

export interface BackupVolume {
  id: string;
  ownerId: string;
  projectId: string;
  rabItemId?: string;
  code: string;
  category: string;
  description: string;
  length: number;
  width: number;
  height: number;
  count: number;
  formula: string;
  volume: number;
  unit: string;
  notes?: string;
}

export interface AhspItem {
  id: string;
  ownerId: string;
  code: string;
  description: string;
  laborCost: number;
  materialCost: number;
  equipmentCost: number;
  totalUnitPrice: number;
}

export interface ScheduleItem {
  id: string;
  ownerId: string;
  projectId: string;
  task: string;
  startDate: string;
  endDate: string;
  duration: number;
  progress: number;
  dependency?: string;
  pic: string;
  status: ScheduleStatus;
  scheduleType?: 'Master' | 'Weekly' | 'Look Ahead';
  rabItemId?: string;
  category?: string;
  weightPct?: number;
  targetVolume?: number;
  completedVolume?: number;
  unit?: string;
  budgetAmount?: number;
  notes?: string;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  assignee: string;
  attachmentCount?: number;
  commentCount?: number;
}

export interface ProgressUpdate {
  id: string;
  ownerId: string;
  projectId: string;
  periodType: 'Daily' | 'Weekly' | 'Monthly';
  periodLabel: string;
  planned: number;
  actual: number;
  notes?: string;
  date: string;
}

export interface Worker {
  id: string;
  ownerId: string;
  workerCode: string;
  name: string;
  position: string;
  phone: string;
  dailyWage: number;
  joinDate: string;
  projectId: string;
  status: 'Active' | 'Inactive' | 'On Leave';
  photoUrl?: string;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  date: string;
  workerId: string;
  projectId: string;
  status: AttendanceStatus;
  checkIn?: string;
  checkOut?: string;
  overtimeHours: number;
  notes?: string;
}

export interface PayrollRun {
  id: string;
  ownerId: string;
  periodLabel: string;
  periodType: PayrollPeriodType;
  workerId: string;
  projectId: string;
  daysPresent: number;
  dailyWage: number;
  basicSalary: number;
  overtimePay: number;
  allowance: number;
  bonus: number;
  deduction: number;
  grossSalary: number;
  netSalary: number;
  locked: boolean;
}

export interface Material {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
  price: number;
  supplier: string;
  projectId: string;
}

export interface MaterialTransaction {
  id: string;
  ownerId: string;
  materialId: string;
  projectId: string;
  type: 'In' | 'Out' | 'Request';
  quantity: number;
  date: string;
  status: 'Pending' | 'Approved' | 'Completed';
  notes?: string;
}

export interface Equipment {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  category: string;
  projectId: string;
  condition: EquipmentCondition;
  status: EquipmentStatus;
  purchaseDate: string;
  lastMaintenance: string;
  nextMaintenance: string;
}

export interface ProcurementOrder {
  id: string;
  ownerId: string;
  prNumber: string;
  projectId: string;
  vendorId: string;
  itemSummary: string;
  totalAmount: number;
  requestDate: string;
  stage: ProcurementStage;
  status: ProcurementStatus;
}

export interface Vendor {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  contactPerson: string;
  category: string;
  rating: number;
}

export interface FinanceTransaction {
  id: string;
  ownerId: string;
  projectId: string;
  type: FinanceTxType;
  category: string;
  description: string;
  amount: number;
  date: string;
  status: 'Paid' | 'Pending' | 'Overdue';
  referenceNo: string;
}

export interface ProjectDocument {
  id: string;
  ownerId: string;
  projectId: string;
  name: string;
  category: DocumentCategory;
  uploadedBy: string;
  uploadDate: string;
  fileSize: string;
  version: string;
  fileUrl?: string;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  projectId: string;
  actorName: string;
  action: string;
  category: string;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  read: boolean;
  createdAt: string;
}

export type AppRoute =
  | 'dashboard'
  | 'projects'
  | 'project-detail'
  | 'rab'
  | 'boq'
  | 'analisa-harga'
  | 'backup-volume'
  | 'schedule-master'
  | 'schedule-weekly'
  | 'schedule-lookahead'
  | 'tasks-all'
  | 'tasks-my'
  | 'progress-project'
  | 'progress-weekly'
  | 'manpower'
  | 'attendance'
  | 'payroll'
  | 'materials-list'
  | 'materials-request'
  | 'materials-usage'
  | 'equipment-list'
  | 'equipment-usage'
  | 'equipment-maintenance'
  | 'procurement'
  | 'vendors'
  | 'finance-cashflow'
  | 'finance-expense'
  | 'finance-invoice'
  | 'finance-payment'
  | 'documents'
  | 'reports'
  | 'settings';
