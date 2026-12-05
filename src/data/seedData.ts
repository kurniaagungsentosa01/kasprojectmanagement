import type { DemoStoreData } from '../utils/demoPersistence';

export const USER_AVATAR_URL = '/src/assets/images/avatar_fajar_ardianto_1795451763614.jpg';

export function buildEmptyStoreData(): DemoStoreData {
  return {
    projects: [],
    projectFolders: [],
    rabItems: [],
    rabCategories: [],
    rabCatalogItems: [],
    backupVolumes: [],
    ahspItems: [],
    schedules: [],
    tasks: [],
    progressUpdates: [],
    workers: [],
    attendance: [],
    payrolls: [],
    materials: [],
    materialTransactions: [],
    equipment: [],
    vendors: [],
    procurementOrders: [],
    financeTransactions: [],
    documents: [],
    activityLogs: [],
    notifications: [],
  };
}

export const LEGACY_SEED_COLLECTION_IDS: Record<string, string[]> = {
  projects: [
    'prj-gedung-kantor',
    'prj-rumah-tinggal',
    'prj-gudang',
    'prj-fasilitas-produksi',
    'prj-aula',
    'prj-klinik-utama',
    'prj-showroom-otomotif',
    'prj-kantor-cabang',
  ],
  rab_items: Array.from({ length: 9 }, (_, i) => `rab-${String(i + 1).padStart(2, '0')}`),
  backup_volumes: ['bv-01', 'bv-02', 'bv-03'],
  schedules: Array.from({ length: 6 }, (_, i) => `sch-${String(i + 1).padStart(2, '0')}`),
  tasks: Array.from({ length: 6 }, (_, i) => `tsk-${String(i + 1).padStart(2, '0')}`),
  progress_updates: ['kantor', 'gudang', 'rumah'].flatMap((slug) =>
    Array.from({ length: 12 }, (_, idx) => `prog-${slug}-${idx}`)
  ),
  workers: Array.from({ length: 48 }, (_, i) => `wrk-${String(i + 1).padStart(3, '0')}`),
  attendance: Array.from({ length: 48 }, (_, i) => `att-${String(i + 1).padStart(3, '0')}`),
  payrolls: Array.from({ length: 12 }, (_, i) => `pay-mei-${i + 1}`),
  materials: Array.from({ length: 6 }, (_, i) => `mat-${String(i + 1).padStart(2, '0')}`),
  material_transactions: ['mtx-01', 'mtx-02', 'mtx-03'],
  equipment: ['eq-01', 'eq-02', 'eq-03', 'eq-04'],
  vendors: ['vnd-01', 'vnd-02', 'vnd-03', 'vnd-04'],
  procurement_orders: ['po-01', 'po-02', 'po-03', 'po-04'],
  finance_transactions: Array.from({ length: 7 }, (_, i) => `fin-${String(i + 1).padStart(2, '0')}`),
  documents: ['doc-01', 'doc-02', 'doc-03', 'doc-04'],
  activity_logs: ['act-01', 'act-02', 'act-03', 'act-04', 'act-05'],
  notifications: ['ntf-01', 'ntf-02', 'ntf-03', 'ntf-04'],
};

export const LEGACY_SEED_STORE_KEYS: Record<keyof DemoStoreData, string[]> = {
  projects: LEGACY_SEED_COLLECTION_IDS.projects,
  projectFolders: [],
  rabItems: LEGACY_SEED_COLLECTION_IDS.rab_items,
  rabCategories: [],
  rabCatalogItems: [],
  backupVolumes: LEGACY_SEED_COLLECTION_IDS.backup_volumes,
  ahspItems: [],
  schedules: LEGACY_SEED_COLLECTION_IDS.schedules,
  tasks: LEGACY_SEED_COLLECTION_IDS.tasks,
  progressUpdates: LEGACY_SEED_COLLECTION_IDS.progress_updates,
  workers: LEGACY_SEED_COLLECTION_IDS.workers,
  attendance: LEGACY_SEED_COLLECTION_IDS.attendance,
  payrolls: LEGACY_SEED_COLLECTION_IDS.payrolls,
  materials: LEGACY_SEED_COLLECTION_IDS.materials,
  materialTransactions: LEGACY_SEED_COLLECTION_IDS.material_transactions,
  equipment: LEGACY_SEED_COLLECTION_IDS.equipment,
  vendors: LEGACY_SEED_COLLECTION_IDS.vendors,
  procurementOrders: LEGACY_SEED_COLLECTION_IDS.procurement_orders,
  financeTransactions: LEGACY_SEED_COLLECTION_IDS.finance_transactions,
  documents: LEGACY_SEED_COLLECTION_IDS.documents,
  activityLogs: LEGACY_SEED_COLLECTION_IDS.activity_logs,
  notifications: LEGACY_SEED_COLLECTION_IDS.notifications,
};
