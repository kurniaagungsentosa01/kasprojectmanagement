import type {
  ActivityLog,
  AhspItem,
  AttendanceRecord,
  BackupVolume,
  Equipment,
  FinanceTransaction,
  Material,
  MaterialTransaction,
  NotificationItem,
  PayrollRun,
  ProcurementOrder,
  ProgressUpdate,
  Project,
  ProjectDocument,
  ProjectFolder,
  RabCatalogItem,
  RabCustomCategory,
  RabItem,
  ScheduleItem,
  TaskItem,
  Vendor,
  Worker,
} from '../types/erp';

export const DEMO_STORE_STORAGE_KEY = 'kas_demo_store_v1';
export const DEMO_ACTIVE_SESSION_KEY = 'kas_demo_active';
export const LEGACY_SEED_PURGED_STORAGE_KEY = 'kas_seed_purged_v1';
export const FIRESTORE_SEED_PURGED_PREFIX = 'kas_seed_purged_';

export interface DemoStoreData {
  projects: Project[];
  projectFolders: ProjectFolder[];
  rabItems: RabItem[];
  rabCategories: RabCustomCategory[];
  rabCatalogItems: RabCatalogItem[];
  backupVolumes: BackupVolume[];
  ahspItems: AhspItem[];
  schedules: ScheduleItem[];
  tasks: TaskItem[];
  progressUpdates: ProgressUpdate[];
  workers: Worker[];
  attendance: AttendanceRecord[];
  payrolls: PayrollRun[];
  materials: Material[];
  materialTransactions: MaterialTransaction[];
  equipment: Equipment[];
  vendors: Vendor[];
  procurementOrders: ProcurementOrder[];
  financeTransactions: FinanceTransaction[];
  documents: ProjectDocument[];
  activityLogs: ActivityLog[];
  notifications: NotificationItem[];
}

const STORE_KEYS: Array<keyof DemoStoreData> = [
  'projects',
  'projectFolders',
  'rabItems',
  'rabCategories',
  'rabCatalogItems',
  'backupVolumes',
  'ahspItems',
  'schedules',
  'tasks',
  'progressUpdates',
  'workers',
  'attendance',
  'payrolls',
  'materials',
  'materialTransactions',
  'equipment',
  'vendors',
  'procurementOrders',
  'financeTransactions',
  'documents',
  'activityLogs',
  'notifications',
];

export function stripLegacySeedFromStore(
  store: DemoStoreData,
  legacyIdsByKey: Record<keyof DemoStoreData, string[]>
): DemoStoreData {
  const cleaned: Record<string, unknown> = {};
  for (const key of STORE_KEYS) {
    const legacySet = new Set(legacyIdsByKey[key] || []);
    const list = store[key] as Array<{ id: string }>;
    cleaned[key] = list.filter((item) => !legacySet.has(item.id));
  }
  return cleaned as unknown as DemoStoreData;
}

export function loadDemoStore(
  fallback: DemoStoreData,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined = typeof window !== 'undefined' ? window.localStorage : null,
  legacyIdsByKey?: Record<keyof DemoStoreData, string[]>
): DemoStoreData {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(DEMO_STORE_STORAGE_KEY);
    if (!raw) {
      storage.setItem(LEGACY_SEED_PURGED_STORAGE_KEY, '1');
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<Record<keyof DemoStoreData, unknown>>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const merged: Record<string, unknown> = {};
    for (const key of STORE_KEYS) {
      const candidate = parsed[key];
      merged[key] = Array.isArray(candidate) ? candidate : fallback[key];
    }
    let result = merged as unknown as DemoStoreData;

    if (legacyIdsByKey && storage.getItem(LEGACY_SEED_PURGED_STORAGE_KEY) !== '1') {
      result = stripLegacySeedFromStore(result, legacyIdsByKey);
      storage.setItem(DEMO_STORE_STORAGE_KEY, JSON.stringify(result));
      storage.setItem(LEGACY_SEED_PURGED_STORAGE_KEY, '1');
    }

    return result;
  } catch {
    return fallback;
  }
}

export function saveDemoStore(
  data: DemoStoreData,
  storage: Pick<Storage, 'setItem'> | null | undefined = typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage) return;
  try {
    storage.setItem(DEMO_STORE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode failures cleanly
  }
}

export function isLegacySeedPurgedForUid(
  uid: string,
  storage: Pick<Storage, 'getItem'> | null | undefined = typeof window !== 'undefined' ? window.localStorage : null
): boolean {
  if (!storage || !uid) return false;
  try {
    return storage.getItem(`${FIRESTORE_SEED_PURGED_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markLegacySeedPurgedForUid(
  uid: string,
  storage: Pick<Storage, 'setItem'> | null | undefined = typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage || !uid) return;
  try {
    storage.setItem(`${FIRESTORE_SEED_PURGED_PREFIX}${uid}`, '1');
  } catch {
    // Ignore storage quota / private mode failures cleanly
  }
}

export function isLegacySeedDocId(docId: string, uid: string, seedIds: string[]): boolean {
  const prefix = `${uid.slice(0, 8)}-`;
  return seedIds.some((seedId) => docId === seedId || docId === `${prefix}${seedId}`);
}
