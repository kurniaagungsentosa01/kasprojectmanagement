import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  clearInMemoryAccessToken,
  db,
  getInMemoryAccessToken,
  googleProvider,
  handleFirestoreError,
  OperationType,
  setInMemoryAccessToken,
} from '../lib/firebase';
import {
  buildEmptyStoreData,
  LEGACY_SEED_COLLECTION_IDS,
  LEGACY_SEED_STORE_KEYS,
  USER_AVATAR_URL,
} from '../data/seedData';
import {
  applyMaterialTxUpdateToStock,
  calculateAhspTotal,
  calculateBackupVolume,
  calculatePayroll,
  calculateRabTotal,
  canWriteModule,
  hasModuleAccess,
  selectRabIdsForDelete,
} from '../utils/calculations';
import {
  DEMO_ACTIVE_SESSION_KEY,
  type DemoStoreData,
  isLegacySeedDocId,
  isLegacySeedPurgedForUid,
  loadDemoStore,
  markLegacySeedPurgedForUid,
  saveDemoStore,
} from '../utils/demoPersistence';
import { buildAvailableRabCategories, sortRabCatalogItems, validateNewRabCategoryName } from '../utils/rabCatalog';
import {
  resolveMovedProjectFolderId,
  sortProjectFolders,
  validateProjectFolderName,
} from '../utils/projectFolders';
import { buildSchedulesFromRab, computeScheduleSummary } from '../utils/scheduleProgress';
import type {
  ActivityLog,
  AhspItem,
  AppRoute,
  AttendanceRecord,
  BackupVolume,
  Equipment,
  FinanceTransaction,
  Material,
  MaterialTransaction,
  NotificationItem,
  PayrollPeriodType,
  PayrollRun,
  ProcurementOrder,
  ProgressUpdate,
  Project,
  ProjectDocument,
  ProjectFolder,
  ProjectFolderColor,
  RabCatalogItem,
  RabCustomCategory,
  RabItem,
  ScheduleItem,
  TaskItem,
  UserProfile,
  UserRole,
  Vendor,
  Worker,
} from '../types/erp';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface AppStoreValue {
  // Auth & Navigation
  authReady: boolean;
  firebaseUser: User | null;
  driveAccessToken: string | null;
  isDemoMode: boolean;
  userProfile: UserProfile;
  loadingData: boolean;
  activeRoute: AppRoute;
  selectedProjectId: string | null;
  projectStatusFilter: string;
  globalSearchQuery: string;
  toasts: ToastMessage[];

  setGlobalSearchQuery: (q: string) => void;
  setProjectStatusFilter: (status: string) => void;
  navigate: (route: AppRoute, projectId?: string | null) => void;
  signInWithGoogle: () => Promise<void>;
  connectGoogleDrive: () => Promise<string | null>;
  clearDriveAccessToken: () => void;
  enterDemoMode: () => void;
  logout: () => Promise<void>;
  setActiveRole: (role: UserRole) => Promise<void>;
  canSwitchRoles: boolean;
  canAccess: (moduleKey: string) => boolean;
  canWrite: (moduleKey: string) => boolean;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Domain Data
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

  // CRUD Actions
  addProject: (data: Omit<Project, 'id' | 'ownerId'>) => Promise<void>;
  updateProject: (id: string, data: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  addProjectFolder: (name: string, color?: ProjectFolderColor) => Promise<ProjectFolder | null>;
  updateProjectFolder: (id: string, data: Partial<Pick<ProjectFolder, 'name' | 'color' | 'sortOrder'>>) => Promise<boolean>;
  deleteProjectFolder: (id: string) => Promise<void>;
  moveProjectToFolder: (projectId: string, folderId: string) => Promise<void>;

  addRabItem: (data: Omit<RabItem, 'id' | 'ownerId' | 'totalPrice'>) => Promise<void>;
  updateRabItem: (id: string, data: Partial<RabItem>) => Promise<void>;
  deleteRabItem: (id: string) => Promise<void>;
  deleteAllRabItems: (projectId?: string) => Promise<void>;
  duplicateRabItem: (item: RabItem) => Promise<void>;
  importRabItems: (
    projectId: string,
    items: Array<{
      code: string;
      category: RabItem['category'];
      description: string;
      volume: number;
      unit: string;
      unitPrice: number;
    }>
  ) => Promise<void>;

  importRabCatalogItems: (
    items: Array<Omit<RabCatalogItem, 'id' | 'ownerId'>>,
    mode?: 'replace' | 'append'
  ) => Promise<void>;
  clearRabCatalogItems: () => Promise<void>;
  addRabCategory: (name: string) => Promise<string | null>;
  deleteRabCategory: (id: string) => Promise<void>;

  addBackupVolume: (data: Omit<BackupVolume, 'id' | 'ownerId' | 'volume'>) => Promise<void>;
  deleteBackupVolume: (id: string) => Promise<void>;
  syncBackupToRab: (backup: BackupVolume) => Promise<void>;

  addAhspItem: (data: Omit<AhspItem, 'id' | 'ownerId' | 'totalUnitPrice'>) => Promise<void>;
  updateAhspItem: (id: string, data: Partial<AhspItem>) => Promise<void>;
  deleteAhspItem: (id: string) => Promise<void>;

  addSchedule: (data: Omit<ScheduleItem, 'id' | 'ownerId'>) => Promise<void>;
  updateSchedule: (id: string, data: Partial<ScheduleItem>) => Promise<void>;
  deleteSchedule: (id: string) => Promise<void>;
  syncSchedulesFromRab: (
    projectId: string,
    mode: 'category' | 'item',
    options?: {
      startDate?: string;
      endDate?: string;
      pic?: string;
      selectedKeys?: string[];
    }
  ) => Promise<number>;

  addTask: (data: Omit<TaskItem, 'id' | 'ownerId'>) => Promise<void>;
  updateTask: (id: string, data: Partial<TaskItem>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  addProgressUpdate: (data: Omit<ProgressUpdate, 'id' | 'ownerId'>) => Promise<void>;

  addWorker: (data: Omit<Worker, 'id' | 'ownerId'>) => Promise<void>;
  updateWorker: (id: string, data: Partial<Worker>) => Promise<void>;
  deleteWorker: (id: string) => Promise<void>;

  upsertAttendance: (data: Omit<AttendanceRecord, 'id' | 'ownerId'>) => Promise<void>;

  generatePayrollForPeriod: (params: {
    periodLabel: string;
    periodType: PayrollPeriodType;
    projectId: string;
    allowance: number;
    bonus: number;
    deduction: number;
  }) => Promise<void>;
  toggleLockPayroll: (id: string, locked: boolean) => Promise<void>;

  addMaterial: (data: Omit<Material, 'id' | 'ownerId'>) => Promise<void>;
  updateMaterial: (id: string, data: Partial<Material>) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  recordMaterialTx: (data: Omit<MaterialTransaction, 'id' | 'ownerId'>) => Promise<void>;
  updateMaterialTx: (id: string, data: Partial<MaterialTransaction>) => Promise<void>;
  deleteMaterialTx: (id: string) => Promise<void>;

  addEquipment: (data: Omit<Equipment, 'id' | 'ownerId'>) => Promise<void>;
  updateEquipment: (id: string, data: Partial<Equipment>) => Promise<void>;
  deleteEquipment: (id: string) => Promise<void>;

  addProcurement: (data: Omit<ProcurementOrder, 'id' | 'ownerId'>) => Promise<void>;
  updateProcurement: (id: string, data: Partial<ProcurementOrder>) => Promise<void>;

  addVendor: (data: Omit<Vendor, 'id' | 'ownerId'>) => Promise<void>;
  addFinanceTx: (data: Omit<FinanceTransaction, 'id' | 'ownerId'>) => Promise<void>;
  addDocument: (data: Omit<ProjectDocument, 'id' | 'ownerId'>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;

  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function cleanPayload<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const DEFAULT_PROFILE: UserProfile = {
  uid: 'demo-fajar-ardianto',
  displayName: 'Fajar Ardianto',
  email: 'fajar.ardianto@kurniaagungsentosa.co.id',
  role: 'Project Manager',
  avatarUrl: USER_AVATAR_URL,
};

function parseRouteFromHash(): { route: AppRoute; projectId: string | null } {
  if (typeof window === 'undefined') return { route: 'dashboard', projectId: null };
  const path = window.location.pathname || '/';
  const match = path.match(/^\/projects\/([a-zA-Z0-9_\-]+)$/);
  if (match) {
    return { route: 'project-detail', projectId: match[1] };
  }
  return { route: 'dashboard', projectId: null };
}

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRoute = parseRouteFromHash();
  const initialAutostart =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('autostart') === '1' ||
      window.sessionStorage.getItem(DEMO_ACTIVE_SESSION_KEY) === '1');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() => getInMemoryAccessToken());
  const [isDemoMode, setIsDemoMode] = useState<boolean>(initialAutostart);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [loadingData, setLoadingData] = useState(false);

  const [activeRoute, setActiveRoute] = useState<AppRoute>(initialRoute.route);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(initialRoute.projectId);
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>('All');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const emptyDemoStore = useMemo(() => buildEmptyStoreData(), []);
  const initialDemoData = useMemo(
    () => loadDemoStore(emptyDemoStore, undefined, LEGACY_SEED_STORE_KEYS),
    [emptyDemoStore]
  );
  const [projects, setProjects] = useState<Project[]>(initialDemoData.projects);
  const [projectFolders, setProjectFolders] = useState<ProjectFolder[]>(initialDemoData.projectFolders);
  const [rabItems, setRabItems] = useState<RabItem[]>(initialDemoData.rabItems);
  const [rabCategories, setRabCategories] = useState<RabCustomCategory[]>(initialDemoData.rabCategories);
  const [rabCatalogItems, setRabCatalogItems] = useState<RabCatalogItem[]>(initialDemoData.rabCatalogItems);
  const [backupVolumes, setBackupVolumes] = useState<BackupVolume[]>(initialDemoData.backupVolumes);
  const [ahspItems, setAhspItems] = useState<AhspItem[]>(initialDemoData.ahspItems);
  const [schedules, setSchedules] = useState<ScheduleItem[]>(initialDemoData.schedules);
  const [tasks, setTasks] = useState<TaskItem[]>(initialDemoData.tasks);
  const [progressUpdates, setProgressUpdates] = useState<ProgressUpdate[]>(initialDemoData.progressUpdates);
  const [workers, setWorkers] = useState<Worker[]>(initialDemoData.workers);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(initialDemoData.attendance);
  const [payrolls, setPayrolls] = useState<PayrollRun[]>(initialDemoData.payrolls);
  const [materials, setMaterials] = useState<Material[]>(initialDemoData.materials);
  const [materialTransactions, setMaterialTransactions] = useState<MaterialTransaction[]>(initialDemoData.materialTransactions);
  const [equipment, setEquipment] = useState<Equipment[]>(initialDemoData.equipment);
  const [vendors, setVendors] = useState<Vendor[]>(initialDemoData.vendors);
  const [procurementOrders, setProcurementOrders] = useState<ProcurementOrder[]>(initialDemoData.procurementOrders);
  const [financeTransactions, setFinanceTransactions] = useState<FinanceTransaction[]>(initialDemoData.financeTransactions);
  const [documents, setDocuments] = useState<ProjectDocument[]>(initialDemoData.documents);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(initialDemoData.activityLogs);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialDemoData.notifications);

  const applyDemoStoreToState = useCallback((store: DemoStoreData) => {
    setProjects(store.projects);
    setProjectFolders(store.projectFolders);
    setRabItems(store.rabItems);
    setRabCategories(store.rabCategories);
    setRabCatalogItems(store.rabCatalogItems);
    setBackupVolumes(store.backupVolumes);
    setAhspItems(store.ahspItems);
    setSchedules(store.schedules);
    setTasks(store.tasks);
    setProgressUpdates(store.progressUpdates);
    setWorkers(store.workers);
    setAttendance(store.attendance);
    setPayrolls(store.payrolls);
    setMaterials(store.materials);
    setMaterialTransactions(store.materialTransactions);
    setEquipment(store.equipment);
    setVendors(store.vendors);
    setProcurementOrders(store.procurementOrders);
    setFinanceTransactions(store.financeTransactions);
    setDocuments(store.documents);
    setActivityLogs(store.activityLogs);
    setNotifications(store.notifications);
  }, []);

  useEffect(() => {
    if (!authReady || firebaseUser || !isDemoMode) return;
    saveDemoStore({
      projects,
      projectFolders,
      rabItems,
      rabCategories,
      rabCatalogItems,
      backupVolumes,
      ahspItems,
      schedules,
      tasks,
      progressUpdates,
      workers,
      attendance,
      payrolls,
      materials,
      materialTransactions,
      equipment,
      vendors,
      procurementOrders,
      financeTransactions,
      documents,
      activityLogs,
      notifications,
    });
  }, [
    authReady,
    firebaseUser,
    isDemoMode,
    projects,
    projectFolders,
    rabItems,
    rabCategories,
    rabCatalogItems,
    backupVolumes,
    ahspItems,
    schedules,
    tasks,
    progressUpdates,
    workers,
    attendance,
    payrolls,
    materials,
    materialTransactions,
    equipment,
    vendors,
    procurementOrders,
    financeTransactions,
    documents,
    activityLogs,
    notifications,
  ]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((route: AppRoute, projectId: string | null = null) => {
    setActiveRoute(route);
    setSelectedProjectId(projectId);
    if (typeof window !== 'undefined') {
      const targetUrl =
        route === 'project-detail' && projectId
          ? `/projects/${projectId}${window.location.search}`
          : `/${window.location.search}`;
      window.history.pushState({ route, projectId }, '', targetUrl);
    }
  }, []);

  useEffect(() => {
    const handlePop = () => {
      const parsed = parseRouteFromHash();
      setActiveRoute(parsed.route);
      setSelectedProjectId(parsed.projectId);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const purgeLegacySeedFromFirestore = useCallback(async (uid: string, email: string | null) => {
    if (isLegacySeedPurgedForUid(uid)) return;

    const isAdminUser = email === 'fajarardianto345@gmail.com';
    const deleteTasks: Array<Promise<void>> = [];

    await Promise.allSettled(
      Object.entries(LEGACY_SEED_COLLECTION_IDS).map(async ([colName, seedIds]) => {
        const snap = await getDocs(query(collection(db, colName), where('ownerId', '==', uid)));
        for (const d of snap.docs) {
          if (!isLegacySeedDocId(d.id, uid, seedIds)) continue;
          if (colName === 'payrolls' && (d.data() as { locked?: boolean }).locked && !isAdminUser) {
            continue;
          }
          deleteTasks.push(deleteDoc(doc(db, colName, d.id)));
        }
      })
    );

    if (deleteTasks.length > 0) {
      await Promise.allSettled(deleteTasks);
    }
    markLegacySeedPurgedForUid(uid);
  }, []);

  // Auth listener
  useEffect(() => {
    let resolved = false;
    const fallbackTimer = window.setTimeout(
      () => {
        if (!resolved) {
          setAuthReady(true);
        }
      },
      initialAutostart ? 400 : 4000
    );

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      resolved = true;
      window.clearTimeout(fallbackTimer);
      setFirebaseUser(user);
      if (user) {
        setIsDemoMode(false);
        setLoadingData(true);
        try {
          let adminFlag = user.email === 'fajarardianto345@gmail.com';
          if (!adminFlag) {
            try {
              const adminDoc = await getDoc(doc(db, 'admins', user.uid));
              adminFlag = adminDoc.exists();
            } catch {
              adminFlag = false;
            }
          }
          setIsAdminUser(adminFlag);

          const userRef = doc(db, 'users', user.uid);
          const snap = await getDoc(userRef);
          const defaultRole: UserRole = adminFlag ? 'Super Admin' : 'Project Manager';
          const safeDisplayName = (user.displayName || 'Fajar Ardianto').trim().slice(0, 120) || 'Fajar Ardianto';
          const safeEmail = (user.email || 'user@kurniaagungsentosa.co.id').trim().slice(0, 160);
          const safeAvatar =
            user.photoURL && user.photoURL.length <= 500 ? user.photoURL : USER_AVATAR_URL;

          if (!snap.exists()) {
            const newProfile: UserProfile = {
              uid: user.uid,
              displayName: safeDisplayName,
              email: safeEmail,
              role: defaultRole,
              avatarUrl: safeAvatar,
              hasSeeded: true,
            };
            await setDoc(userRef, {
              ...newProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setUserProfile(newProfile);
            markLegacySeedPurgedForUid(user.uid);
          } else {
            const data = snap.data() as UserProfile;
            setUserProfile({
              uid: data.uid,
              displayName: data.displayName,
              email: data.email,
              role: data.role,
              avatarUrl: data.avatarUrl || USER_AVATAR_URL,
              hasSeeded: true,
            });
            await purgeLegacySeedFromFirestore(user.uid, user.email);
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
          } catch (formattedErr) {
            console.error('Auth profile sync error:', formattedErr);
          }
        } finally {
          setLoadingData(false);
        }
      } else {
        clearInMemoryAccessToken();
        setDriveAccessToken(null);
        setIsAdminUser(false);
        setUserProfile(DEFAULT_PROFILE);
      }
      setAuthReady(true);
    });
    return () => {
      window.clearTimeout(fallbackTimer);
      unsubAuth();
    };
  }, [initialAutostart, purgeLegacySeedFromFirestore]);

  // Real-time Firestore listeners when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const unsubs: Array<() => void> = [];

    const formatTimestampValue = (val: unknown): unknown => {
      if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
        const d = (val as { toDate: () => Date }).toDate();
        return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
      }
      return val;
    };

    const bind = <T extends { id: string }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const q = query(collection(db, colName), where('ownerId', '==', uid));
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const rows = snapshot.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            if (colName === 'notifications' && raw.createdAt) {
              raw.createdAt = formatTimestampValue(raw.createdAt);
            }
            return { ...(raw as Omit<T, 'id'>), id: d.id } as T;
          });
          if (colName === 'rab_catalog_items') {
            setter(sortRabCatalogItems(rows as unknown as RabCatalogItem[]) as unknown as T[]);
          } else if (colName === 'project_folders') {
            setter(sortProjectFolders(rows as unknown as ProjectFolder[]) as unknown as T[]);
          } else {
            setter(rows);
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, colName)
      );
      unsubs.push(unsub);
    };

    bind<Project>('projects', setProjects);
    bind<ProjectFolder>('project_folders', setProjectFolders);
    bind<RabItem>('rab_items', setRabItems);
    bind<RabCustomCategory>('rab_categories', setRabCategories);
    bind<RabCatalogItem>('rab_catalog_items', setRabCatalogItems);
    bind<BackupVolume>('backup_volumes', setBackupVolumes);
    bind<AhspItem>('ahsp_items', setAhspItems);
    bind<ScheduleItem>('schedules', setSchedules);
    bind<TaskItem>('tasks', setTasks);
    bind<ProgressUpdate>('progress_updates', setProgressUpdates);
    bind<Worker>('workers', setWorkers);
    bind<AttendanceRecord>('attendance', setAttendance);
    bind<PayrollRun>('payrolls', setPayrolls);
    bind<Material>('materials', setMaterials);
    bind<MaterialTransaction>('material_transactions', setMaterialTransactions);
    bind<Equipment>('equipment', setEquipment);
    bind<Vendor>('vendors', setVendors);
    bind<ProcurementOrder>('procurement_orders', setProcurementOrders);
    bind<FinanceTransaction>('finance_transactions', setFinanceTransactions);
    bind<ProjectDocument>('documents', setDocuments);
    bind<ActivityLog>('activity_logs', setActivityLogs);
    bind<NotificationItem>('notifications', setNotifications);

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser]);

  const ownerId = firebaseUser?.uid || 'demo-fajar-ardianto';

  const signInWithGoogle = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken ?? null;
      setInMemoryAccessToken(token);
      setDriveAccessToken(token);
      pushToast({ title: 'Berhasil Masuk', description: 'Terhubung dengan Firebase Firestore & Google Drive.', type: 'success' });
    } catch (err) {
      pushToast({
        title: 'Login Gagal',
        description: err instanceof Error ? err.message : 'Gagal membuka jendela login Google.',
        type: 'error',
      });
    }
  }, [pushToast]);

  const connectGoogleDrive = useCallback(async (): Promise<string | null> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken ?? null;
      if (!token) {
        throw new Error('Token akses Google Drive tidak diterima.');
      }
      setInMemoryAccessToken(token);
      setDriveAccessToken(token);
      pushToast({
        title: 'Google Drive Terhubung',
        description: `Izin akses Drive aktif untuk ${result.user.email || 'akun Google Anda'}.`,
        type: 'success',
      });
      return token;
    } catch (err) {
      pushToast({
        title: 'Koneksi Google Drive Gagal',
        description: err instanceof Error ? err.message : 'Gagal menghubungkan akun Google Drive.',
        type: 'error',
      });
      return null;
    }
  }, [pushToast]);

  const clearDriveAccessToken = useCallback(() => {
    clearInMemoryAccessToken();
    setDriveAccessToken(null);
  }, []);

  const enterDemoMode = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(DEMO_ACTIVE_SESSION_KEY, '1');
    }
    applyDemoStoreToState(loadDemoStore(emptyDemoStore, undefined, LEGACY_SEED_STORE_KEYS));
    setIsDemoMode(true);
    pushToast({
      title: 'Mode Demo Aktif',
      description: 'Ruang kerja lokal CV Kurnia Agung Sentosa siap digunakan.',
      type: 'info',
    });
  }, [applyDemoStoreToState, emptyDemoStore, pushToast]);

  const logout = useCallback(async () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(DEMO_ACTIVE_SESSION_KEY);
    }
    clearInMemoryAccessToken();
    setDriveAccessToken(null);
    if (firebaseUser) {
      await firebaseSignOut(auth);
    }
    applyDemoStoreToState(loadDemoStore(emptyDemoStore, undefined, LEGACY_SEED_STORE_KEYS));
    setIsDemoMode(false);
    pushToast({ title: 'Keluar Berhasil', description: 'Sesi Anda telah diakhiri.', type: 'info' });
  }, [applyDemoStoreToState, emptyDemoStore, firebaseUser, pushToast]);

  const canSwitchRoles = !firebaseUser || isAdminUser;

  const setActiveRole = useCallback(
    async (role: UserRole) => {
      if (firebaseUser && !isAdminUser) {
        pushToast({
          title: 'Akses Ditolak',
          description: 'Hanya Admin yang dapat mengubah atau menyimulasikan role pengguna.',
          type: 'error',
        });
        return;
      }
      setUserProfile((prev) => ({ ...prev, role }));
      if (firebaseUser && isAdminUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), { role, updatedAt: serverTimestamp() });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
      pushToast({ title: 'Role Diperbarui', description: `Role aktif: ${role}`, type: 'success' });
    },
    [firebaseUser, isAdminUser, pushToast]
  );

  const canAccess = useCallback(
    (moduleKey: string) => hasModuleAccess(userProfile.role, moduleKey),
    [userProfile.role]
  );

  const canWrite = useCallback(
    (moduleKey: string) => canWriteModule(userProfile.role, moduleKey),
    [userProfile.role]
  );

  const logActivity = useCallback(
    async (projectId: string, action: string, category: string) => {
      const id = makeId('act');
      const entry: ActivityLog = {
        id,
        ownerId,
        projectId,
        actorName: userProfile.displayName,
        action,
        category,
        timestamp: 'Baru saja',
      };
      if (firebaseUser) {
        try {
          const { id: _id, ...rest } = entry;
          await setDoc(doc(db, 'activity_logs', id), { ...rest, createdAt: serverTimestamp() });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `activity_logs/${id}`);
        }
      } else {
        setActivityLogs((prev) => [entry, ...prev]);
      }
    },
    [firebaseUser, ownerId, userProfile.displayName]
  );

  // Generic Firestore helpers
  const createRecord = useCallback(
    async <T extends { id: string }>(
      colName: string,
      id: string,
      payload: Omit<T, 'id'>,
      localSetter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const record = { ...payload, id } as T;
      if (firebaseUser) {
        try {
          await setDoc(
            doc(db, colName, id),
            cleanPayload({
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } catch (err) {
          pushToast({
            title: 'Gagal Menyimpan ke Database',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.CREATE, `${colName}/${id}`);
        }
      } else {
        localSetter((prev) => [record, ...prev]);
      }
    },
    [firebaseUser, pushToast]
  );

  const updateRecord = useCallback(
    async <T extends { id: string }>(
      colName: string,
      id: string,
      patch: Partial<T>,
      localSetter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      if (firebaseUser) {
        try {
          await updateDoc(doc(db, colName, id), cleanPayload({ ...patch, updatedAt: serverTimestamp() }));
        } catch (err) {
          pushToast({
            title: 'Gagal Memperbarui Database',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.UPDATE, `${colName}/${id}`);
        }
      } else {
        localSetter((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
      }
    },
    [firebaseUser, pushToast]
  );

  const deleteRecord = useCallback(
    async <T extends { id: string }>(
      colName: string,
      id: string,
      localSetter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, colName, id));
        } catch (err) {
          pushToast({
            title: 'Gagal Menghapus Data',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.DELETE, `${colName}/${id}`);
        }
      } else {
        localSetter((prev) => prev.filter((item) => item.id !== id));
      }
    },
    [firebaseUser, pushToast]
  );

  // Domain CRUD Implementations
  const addProject = useCallback(
    async (data: Omit<Project, 'id' | 'ownerId'>) => {
      const id = makeId('prj');
      await createRecord<Project>('projects', id, { ...data, ownerId }, setProjects);
      await logActivity(id, `Proyek baru "${data.name}" ditambahkan.`, 'Project');
      pushToast({ title: 'Proyek Ditambahkan', description: data.name, type: 'success' });
    },
    [createRecord, logActivity, ownerId, pushToast]
  );

  const updateProject = useCallback(
    async (id: string, data: Partial<Project>) => {
      await updateRecord<Project>('projects', id, data, setProjects);
      pushToast({ title: 'Proyek Diperbarui', type: 'success' });
    },
    [pushToast, updateRecord]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      await deleteRecord<Project>('projects', id, setProjects);
      if (selectedProjectId === id) {
        setSelectedProjectId(null);
        if (activeRoute === 'project-detail') {
          navigate('projects');
        }
      }
      pushToast({ title: 'Proyek Dihapus', type: 'info' });
    },
    [activeRoute, deleteRecord, navigate, pushToast, selectedProjectId]
  );

  const addProjectFolder = useCallback(
    async (rawName: string, color: ProjectFolderColor = 'sky'): Promise<ProjectFolder | null> => {
      const validation = validateProjectFolderName(rawName, projectFolders);
      if (!validation.valid) {
        pushToast({
          title: 'Nama Folder Tidak Valid',
          description: validation.error,
          type: 'warning',
        });
        return null;
      }
      const nextSortOrder =
        projectFolders.reduce((max, f) => Math.max(max, f.sortOrder ?? 0), 0) + 1;
      const id = makeId('pfld');
      const payload: Omit<ProjectFolder, 'id'> = {
        ownerId,
        name: validation.normalized,
        color,
        sortOrder: nextSortOrder,
      };
      await createRecord<ProjectFolder>('project_folders', id, payload, setProjectFolders);
      pushToast({
        title: 'Folder Proyek Dibuat',
        description: validation.normalized,
        type: 'success',
      });
      return { ...payload, id };
    },
    [createRecord, ownerId, projectFolders, pushToast]
  );

  const updateProjectFolder = useCallback(
    async (
      id: string,
      data: Partial<Pick<ProjectFolder, 'name' | 'color' | 'sortOrder'>>
    ): Promise<boolean> => {
      const patch: Partial<ProjectFolder> = { ...data };
      if (typeof data.name === 'string') {
        const validation = validateProjectFolderName(data.name, projectFolders, id);
        if (!validation.valid) {
          pushToast({
            title: 'Nama Folder Tidak Valid',
            description: validation.error,
            type: 'warning',
          });
          return false;
        }
        patch.name = validation.normalized;
      }
      await updateRecord<ProjectFolder>('project_folders', id, patch, setProjectFolders);
      pushToast({ title: 'Folder Proyek Diperbarui', type: 'success' });
      return true;
    },
    [projectFolders, pushToast, updateRecord]
  );

  const deleteProjectFolder = useCallback(
    async (id: string) => {
      const folder = projectFolders.find((f) => f.id === id);
      const affected = projects.filter((p) => (p.folderId || '') === id);

      if (firebaseUser) {
        try {
          for (let i = 0; i < affected.length; i += 400) {
            const batch = writeBatch(db);
            for (const p of affected.slice(i, i + 400)) {
              batch.update(doc(db, 'projects', p.id), {
                folderId: '',
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }
          await deleteDoc(doc(db, 'project_folders', id));
        } catch (err) {
          pushToast({
            title: 'Gagal Menghapus Folder',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.DELETE, `project_folders/${id}`);
        }
      } else {
        setProjects((prev) =>
          prev.map((p) => ((p.folderId || '') === id ? { ...p, folderId: '' } : p))
        );
        setProjectFolders((prev) => prev.filter((f) => f.id !== id));
      }

      pushToast({
        title: 'Folder Dihapus',
        description: folder
          ? affected.length > 0
            ? `Folder "${folder.name}" dihapus dan ${affected.length} proyek dipindahkan ke Tanpa Folder.`
            : `Folder "${folder.name}" berhasil dihapus.`
          : undefined,
        type: 'info',
      });
    },
    [firebaseUser, projectFolders, projects, pushToast]
  );

  const moveProjectToFolder = useCallback(
    async (projectId: string, targetFolderId: string) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project) return;
      const nextFolderId = resolveMovedProjectFolderId(targetFolderId);
      if ((project.folderId || '') === nextFolderId) return;

      const targetFolder = nextFolderId
        ? projectFolders.find((f) => f.id === nextFolderId)
        : undefined;

      await updateRecord<Project>('projects', projectId, { folderId: nextFolderId }, setProjects);
      pushToast({
        title: 'Proyek Dipindahkan',
        description: targetFolder
          ? `"${project.name}" dipindahkan ke folder "${targetFolder.name}".`
          : `"${project.name}" dipindahkan ke Tanpa Folder.`,
        type: 'success',
      });
    },
    [projectFolders, projects, pushToast, updateRecord]
  );

  const addRabItem = useCallback(
    async (data: Omit<RabItem, 'id' | 'ownerId' | 'totalPrice'>) => {
      const id = makeId('rab');
      const totalPrice = calculateRabTotal(data.volume, data.unitPrice);
      await createRecord<RabItem>('rab_items', id, { ...data, ownerId, totalPrice }, setRabItems);
      pushToast({ title: 'Item RAB Ditambahkan', description: data.description, type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const updateRabItem = useCallback(
    async (id: string, data: Partial<RabItem>) => {
      const current = rabItems.find((r) => r.id === id);
      const nextVol = data.volume ?? current?.volume ?? 0;
      const nextPrice = data.unitPrice ?? current?.unitPrice ?? 0;
      const totalPrice = calculateRabTotal(nextVol, nextPrice);
      await updateRecord<RabItem>('rab_items', id, { ...data, totalPrice }, setRabItems);
      pushToast({ title: 'Item RAB Diperbarui', type: 'success' });
    },
    [pushToast, rabItems, updateRecord]
  );

  const deleteRabItem = useCallback(
    async (id: string) => {
      await deleteRecord<RabItem>('rab_items', id, setRabItems);
      pushToast({ title: 'Item RAB Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const deleteAllRabItems = useCallback(
    async (projectId?: string) => {
      const targetIds = selectRabIdsForDelete(rabItems, projectId);
      if (targetIds.length === 0) return;

      if (firebaseUser) {
        try {
          for (let i = 0; i < targetIds.length; i += 400) {
            const batch = writeBatch(db);
            for (const id of targetIds.slice(i, i + 400)) {
              batch.delete(doc(db, 'rab_items', id));
            }
            await batch.commit();
          }
        } catch (err) {
          pushToast({
            title: 'Gagal Menghapus Semua Item RAB',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.DELETE, 'rab_items');
        }
      } else {
        const idSet = new Set(targetIds);
        setRabItems((prev) => prev.filter((item) => !idSet.has(item.id)));
      }

      pushToast({
        title: 'Semua Item RAB Dihapus',
        description: `${targetIds.length} item RAB berhasil dihapus.`,
        type: 'info',
      });
    },
    [firebaseUser, pushToast, rabItems]
  );

  const duplicateRabItem = useCallback(
    async (item: RabItem) => {
      const id = makeId('rab');
      await createRecord<RabItem>(
        'rab_items',
        id,
        {
          ownerId,
          projectId: item.projectId,
          code: `${item.code}-COPY`,
          category: item.category,
          description: `${item.description} (Salinan)`,
          volume: item.volume,
          unit: item.unit,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          realizedCost: 0,
        },
        setRabItems
      );
      pushToast({ title: 'Item RAB Diduplikasi', type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const importRabItems = useCallback(
    async (
      projectId: string,
      items: Array<{
        code: string;
        category: RabItem['category'];
        description: string;
        volume: number;
        unit: string;
        unitPrice: number;
      }>
    ) => {
      const targetProjectId = projectId.trim();
      if (!targetProjectId) {
        pushToast({
          title: 'Proyek Tujuan Belum Dipilih',
          description: 'Buat atau pilih proyek terlebih dahulu sebelum mengimpor RAB.',
          type: 'warning',
        });
        return;
      }

      const sanitized = items
        .map((item, idx) => {
          const description = (item.description || '').replace(/\s+/g, ' ').trim().slice(0, 300);
          if (!description || /^[-–—./_]+$/.test(description) || description === 'Item Impor Excel') {
            return null;
          }
          const code = ((item.code || '').replace(/\s+/g, ' ').trim() || `IMP-${idx + 1}`).slice(0, 40);
          const category = ((item.category || '').replace(/\s+/g, ' ').trim() || 'Pekerjaan Lain').slice(0, 80);
          const unit = ((item.unit || '').replace(/\s+/g, ' ').trim() || 'ls').slice(0, 20);
          const volume = Number.isFinite(Number(item.volume)) && Number(item.volume) >= 0 ? Number(item.volume) : 0;
          const unitPrice =
            Number.isFinite(Number(item.unitPrice)) && Number(item.unitPrice) >= 0 ? Math.round(Number(item.unitPrice)) : 0;
          const totalPrice = calculateRabTotal(volume, unitPrice);
          return {
            ownerId,
            projectId: targetProjectId,
            code,
            category,
            description,
            volume,
            unit,
            unitPrice,
            totalPrice,
            realizedCost: 0,
          };
        })
        .filter((item): item is Omit<RabItem, 'id'> => item !== null);

      if (sanitized.length === 0) {
        pushToast({
          title: 'Tidak Ada Item Valid',
          description: 'File Excel tidak memiliki baris uraian pekerjaan RAB yang valid.',
          type: 'warning',
        });
        return;
      }

      const batchStamp = Date.now().toString(36);
      const batchRand = Math.random().toString(36).slice(2, 6);

      if (firebaseUser) {
        try {
          for (let i = 0; i < sanitized.length; i += 400) {
            const writeB = writeBatch(db);
            const slice = sanitized.slice(i, i + 400);
            for (let offset = 0; offset < slice.length; offset++) {
              const id = `rab-${batchStamp}-${String(i + offset).padStart(4, '0')}-${batchRand}`;
              writeB.set(
                doc(db, 'rab_items', id),
                cleanPayload({
                  ...slice[offset],
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              );
            }
            await writeB.commit();
          }
        } catch (err) {
          pushToast({
            title: 'Gagal Mengimpor RAB Excel',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.WRITE, 'rab_items');
        }
      } else {
        const mapped: RabItem[] = sanitized.map((item, idx) => ({
          ...item,
          id: `rab-${batchStamp}-${String(idx).padStart(4, '0')}-${batchRand}`,
        }));
        setRabItems((prev) => [...prev, ...mapped]);
      }

      pushToast({
        title: 'Impor Excel Berhasil',
        description: `${sanitized.length} item RAB valid berhasil ditambahkan.`,
        type: 'success',
      });
    },
    [firebaseUser, ownerId, pushToast]
  );

  const importRabCatalogItems = useCallback(
    async (
      items: Array<Omit<RabCatalogItem, 'id' | 'ownerId'>>,
      mode: 'replace' | 'append' = 'replace'
    ) => {
      if (items.length === 0) return;

      const baseOrder =
        mode === 'append'
          ? rabCatalogItems.reduce((max, x) => Math.max(max, x.sortOrder ?? 0), -1) + 1
          : 0;
      const batchStamp = Date.now().toString(36);
      const batchRand = Math.random().toString(36).slice(2, 6);

      if (firebaseUser) {
        try {
          if (mode === 'replace' && rabCatalogItems.length > 0) {
            for (let i = 0; i < rabCatalogItems.length; i += 400) {
              const delBatch = writeBatch(db);
              for (const existing of rabCatalogItems.slice(i, i + 400)) {
                delBatch.delete(doc(db, 'rab_catalog_items', existing.id));
              }
              await delBatch.commit();
            }
          }

          for (let i = 0; i < items.length; i += 400) {
            const writeB = writeBatch(db);
            const slice = items.slice(i, i + 400);
            for (let offset = 0; offset < slice.length; offset++) {
              const item = slice[offset];
              const globalIdx = i + offset;
              const id = `rcat-${batchStamp}-${String(globalIdx).padStart(5, '0')}-${batchRand}`;
              writeB.set(
                doc(db, 'rab_catalog_items', id),
                cleanPayload({
                  ...item,
                  sortOrder: baseOrder + globalIdx,
                  ownerId,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              );
            }
            await writeB.commit();
          }
        } catch (err) {
          pushToast({
            title: 'Gagal Menyimpan Database Excel',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.WRITE, 'rab_catalog_items');
        }
      } else {
        const mapped: RabCatalogItem[] = items.map((item, idx) => ({
          ...item,
          sortOrder: baseOrder + idx,
          id: `rcat-${batchStamp}-${String(idx).padStart(5, '0')}-${batchRand}`,
          ownerId,
        }));
        setRabCatalogItems((prev) =>
          sortRabCatalogItems(mode === 'replace' ? mapped : [...prev, ...mapped])
        );
      }

      pushToast({
        title: 'Database Item RAB Diimpor',
        description: `${items.length} item referensi harga satuan & satuan siap dipilih.`,
        type: 'success',
      });
    },
    [firebaseUser, ownerId, pushToast, rabCatalogItems]
  );

  const clearRabCatalogItems = useCallback(async () => {
    if (rabCatalogItems.length === 0) return;
    if (firebaseUser) {
      try {
        for (let i = 0; i < rabCatalogItems.length; i += 400) {
          const delBatch = writeBatch(db);
          for (const existing of rabCatalogItems.slice(i, i + 400)) {
            delBatch.delete(doc(db, 'rab_catalog_items', existing.id));
          }
          await delBatch.commit();
        }
      } catch (err) {
        pushToast({
          title: 'Gagal Menghapus Database Excel',
          description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
          type: 'error',
        });
        handleFirestoreError(err, OperationType.DELETE, 'rab_catalog_items');
      }
    } else {
      setRabCatalogItems([]);
    }
    pushToast({ title: 'Database Item RAB Dikosongkan', type: 'info' });
  }, [firebaseUser, pushToast, rabCatalogItems]);

  const addRabCategory = useCallback(
    async (rawName: string): Promise<string | null> => {
      const existingList = buildAvailableRabCategories(
        rabCategories.map((c) => c.name),
        rabItems
      );
      const validation = validateNewRabCategoryName(rawName, existingList);
      if (validation.ok === false) {
        if (validation.reason === 'duplicate' && validation.existingMatch) {
          pushToast({
            title: 'Kategori Sudah Ada',
            description: `Kategori "${validation.existingMatch}" langsung dipilih.`,
            type: 'info',
          });
          return validation.existingMatch;
        }
        pushToast({
          title: 'Nama Kategori Tidak Valid',
          description:
            validation.reason === 'too_long'
              ? 'Panjang nama kategori maksimal 80 karakter.'
              : 'Masukkan nama kategori terlebih dahulu.',
          type: 'warning',
        });
        return null;
      }

      const id = `rcatg-${Date.now().toString(36).padStart(9, '0')}-${Math.random().toString(36).slice(2, 6)}`;
      await createRecord<RabCustomCategory>(
        'rab_categories',
        id,
        { ownerId, name: validation.name },
        setRabCategories
      );
      pushToast({
        title: 'Kategori RAB Ditambahkan',
        description: `Kategori "${validation.name}" siap digunakan.`,
        type: 'success',
      });
      return validation.name;
    },
    [createRecord, ownerId, pushToast, rabCategories, rabItems]
  );

  const deleteRabCategory = useCallback(
    async (id: string) => {
      await deleteRecord<RabCustomCategory>('rab_categories', id, setRabCategories);
      pushToast({ title: 'Kategori Kustom Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const addBackupVolume = useCallback(
    async (data: Omit<BackupVolume, 'id' | 'ownerId' | 'volume'>) => {
      const id = makeId('bv');
      const volume = calculateBackupVolume(data.length, data.width, data.height, data.count, data.formula);
      await createRecord<BackupVolume>('backup_volumes', id, { ...data, ownerId, volume }, setBackupVolumes);
      pushToast({ title: 'Backup Volume Tersimpan', description: `Volume terhitung: ${volume} ${data.unit}`, type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const deleteBackupVolume = useCallback(
    async (id: string) => {
      await deleteRecord<BackupVolume>('backup_volumes', id, setBackupVolumes);
      pushToast({ title: 'Backup Volume Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const syncBackupToRab = useCallback(
    async (backup: BackupVolume) => {
      if (!backup.rabItemId) {
        pushToast({ title: 'Pilih Item RAB Target', description: 'Backup volume belum dihubungkan ke item RAB.', type: 'warning' });
        return;
      }
      const target = rabItems.find((r) => r.id === backup.rabItemId);
      if (!target) return;
      const totalPrice = calculateRabTotal(backup.volume, target.unitPrice);
      await updateRecord<RabItem>('rab_items', target.id, { volume: backup.volume, totalPrice }, setRabItems);
      pushToast({ title: 'Volume Disinkronkan ke RAB', description: `${target.code} diperbarui menjadi ${backup.volume} ${target.unit}`, type: 'success' });
    },
    [pushToast, rabItems, updateRecord]
  );

  const addAhspItem = useCallback(
    async (data: Omit<AhspItem, 'id' | 'ownerId' | 'totalUnitPrice'>) => {
      const id = makeId('ahsp');
      const totalUnitPrice = calculateAhspTotal(data.laborCost, data.materialCost, data.equipmentCost);
      await createRecord<AhspItem>('ahsp_items', id, { ...data, ownerId, totalUnitPrice }, setAhspItems);
      pushToast({ title: 'Analisa Harga Ditambahkan', description: data.description, type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const updateAhspItem = useCallback(
    async (id: string, data: Partial<AhspItem>) => {
      const current = ahspItems.find((a) => a.id === id);
      const nextLabor = data.laborCost ?? current?.laborCost ?? 0;
      const nextMaterial = data.materialCost ?? current?.materialCost ?? 0;
      const nextEquipment = data.equipmentCost ?? current?.equipmentCost ?? 0;
      const totalUnitPrice = calculateAhspTotal(nextLabor, nextMaterial, nextEquipment);
      await updateRecord<AhspItem>('ahsp_items', id, { ...data, totalUnitPrice }, setAhspItems);
      pushToast({ title: 'Analisa Harga Diperbarui', type: 'success' });
    },
    [ahspItems, pushToast, updateRecord]
  );

  const deleteAhspItem = useCallback(
    async (id: string) => {
      await deleteRecord<AhspItem>('ahsp_items', id, setAhspItems);
      pushToast({ title: 'Analisa Harga Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const sanitizeScheduleFields = useCallback(
    <T extends Partial<Omit<ScheduleItem, 'id' | 'ownerId'>>>(data: T): T => {
      const out = { ...data };
      if (out.task !== undefined) out.task = out.task.trim().slice(0, 200) || 'Pekerjaan';
      if (out.pic !== undefined) out.pic = out.pic.trim().slice(0, 100) || 'Fajar Ardianto';
      if (out.dependency !== undefined) out.dependency = out.dependency.trim().slice(0, 80);
      if (out.scheduleType !== undefined) out.scheduleType = out.scheduleType.trim().slice(0, 40) as ScheduleItem['scheduleType'];
      if (out.rabItemId !== undefined) out.rabItemId = out.rabItemId.trim().slice(0, 128);
      if (out.category !== undefined) out.category = out.category.trim().slice(0, 80);
      if (out.unit !== undefined) out.unit = out.unit.trim().slice(0, 20);
      if (out.notes !== undefined) out.notes = out.notes.trim().slice(0, 300);
      if (out.duration !== undefined) out.duration = Math.max(1, Number(out.duration) || 1);
      if (out.progress !== undefined) out.progress = Math.min(100, Math.max(0, Number(out.progress) || 0));
      if (out.weightPct !== undefined) out.weightPct = Math.min(100, Math.max(0, Number(out.weightPct) || 0));
      if (out.targetVolume !== undefined) out.targetVolume = Math.max(0, Number(out.targetVolume) || 0);
      if (out.completedVolume !== undefined) out.completedVolume = Math.max(0, Number(out.completedVolume) || 0);
      if (out.budgetAmount !== undefined) out.budgetAmount = Math.max(0, Number(out.budgetAmount) || 0);
      return out;
    },
    []
  );

  const syncProjectProgressFromSchedules = useCallback(
    async (projectId: string, nextSchedules: ScheduleItem[]) => {
      if (!projectId) return;
      const projectScheds = nextSchedules.filter((s) => s.projectId === projectId);
      if (projectScheds.length === 0) return;
      const summary = computeScheduleSummary(projectScheds);
      const nextProgress = Math.min(100, Math.max(0, summary.actualPct));
      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'projects', projectId), {
            progress: nextProgress,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Skip project progress auto-sync:', err);
        }
      } else {
        setProjects((prev) =>
          prev.map((p) => (p.id === projectId ? { ...p, progress: nextProgress } : p))
        );
      }
    },
    [firebaseUser]
  );

  const addSchedule = useCallback(
    async (data: Omit<ScheduleItem, 'id' | 'ownerId'>) => {
      const id = makeId('sch');
      const safe = sanitizeScheduleFields(data);
      const record: ScheduleItem = { ...safe, id, ownerId };
      await createRecord<ScheduleItem>('schedules', id, { ...safe, ownerId }, setSchedules);
      const nextList = [record, ...schedules];
      await syncProjectProgressFromSchedules(safe.projectId, nextList);
      pushToast({ title: 'Jadwal Ditambahkan', type: 'success' });
    },
    [createRecord, ownerId, pushToast, sanitizeScheduleFields, schedules, syncProjectProgressFromSchedules]
  );

  const updateSchedule = useCallback(
    async (id: string, data: Partial<ScheduleItem>) => {
      const existing = schedules.find((s) => s.id === id);
      const safe = sanitizeScheduleFields(data);
      await updateRecord<ScheduleItem>('schedules', id, safe, setSchedules);
      if (existing) {
        const nextList = schedules.map((s) => (s.id === id ? { ...s, ...safe } : s));
        await syncProjectProgressFromSchedules(existing.projectId, nextList);
      }
    },
    [sanitizeScheduleFields, schedules, syncProjectProgressFromSchedules, updateRecord]
  );

  const deleteSchedule = useCallback(
    async (id: string) => {
      const existing = schedules.find((s) => s.id === id);
      await deleteRecord<ScheduleItem>('schedules', id, setSchedules);
      if (existing) {
        const nextList = schedules.filter((s) => s.id !== id);
        await syncProjectProgressFromSchedules(existing.projectId, nextList);
      }
      pushToast({ title: 'Jadwal Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast, schedules, syncProjectProgressFromSchedules]
  );

  const syncSchedulesFromRab = useCallback(
    async (
      projectId: string,
      mode: 'category' | 'item',
      options?: {
        startDate?: string;
        endDate?: string;
        pic?: string;
        selectedKeys?: string[];
      }
    ): Promise<number> => {
      const proj = projects.find((p) => p.id === projectId);
      const todayStr = new Date().toISOString().slice(0, 10);
      const projectStartDate = options?.startDate || proj?.startDate || todayStr;
      const projectEndDate = options?.endDate || proj?.endDate || projectStartDate;
      const defaultPic = options?.pic || proj?.projectManager || userProfile.displayName || 'Fajar Ardianto';

      const generated = buildSchedulesFromRab(rabItems, schedules, {
        projectId,
        mode,
        projectStartDate,
        projectEndDate,
        defaultPic,
        selectedKeys: options?.selectedKeys,
      });

      if (generated.length === 0) {
        pushToast({
          title: 'Tidak Ada Item Baru',
          description: 'Semua kategori atau item RAB pada proyek ini sudah masuk ke jadwal.',
          type: 'info',
        });
        return 0;
      }

      const stamp = Date.now().toString(36);
      const rand = Math.random().toString(36).slice(2, 6);
      const createdRecords: ScheduleItem[] = generated.map((item, idx) => ({
        ...sanitizeScheduleFields(item),
        id: `sch-${stamp}-${String(idx).padStart(4, '0')}-${rand}`,
        ownerId,
      }));

      if (firebaseUser) {
        try {
          for (let i = 0; i < createdRecords.length; i += 400) {
            const batch = writeBatch(db);
            for (const rec of createdRecords.slice(i, i + 400)) {
              const { id, ...rest } = rec;
              batch.set(
                doc(db, 'schedules', id),
                cleanPayload({
                  ...rest,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              );
            }
            await batch.commit();
          }
        } catch (err) {
          pushToast({
            title: 'Gagal Sinkronisasi Jadwal dari RAB',
            description: err instanceof Error ? err.message : 'Periksa izin akses atau koneksi Firestore.',
            type: 'error',
          });
          handleFirestoreError(err, OperationType.WRITE, 'schedules');
        }
      } else {
        setSchedules((prev) => [...createdRecords, ...prev]);
      }

      const nextList = [...createdRecords, ...schedules];
      await syncProjectProgressFromSchedules(projectId, nextList);
      await logActivity(projectId, `${createdRecords.length} pekerjaan disinkronkan dari RAB ke Schedule.`, 'Schedule');
      pushToast({
        title: `${createdRecords.length} Pekerjaan Disinkronkan dari RAB`,
        description: 'Bobot pekerjaan otomatis dihitung berdasarkan nilai kontrak RAB.',
        type: 'success',
      });
      return createdRecords.length;
    },
    [
      firebaseUser,
      logActivity,
      ownerId,
      projects,
      pushToast,
      rabItems,
      sanitizeScheduleFields,
      schedules,
      syncProjectProgressFromSchedules,
      userProfile.displayName,
    ]
  );

  const addTask = useCallback(
    async (data: Omit<TaskItem, 'id' | 'ownerId'>) => {
      await createRecord<TaskItem>('tasks', makeId('tsk'), { ...data, ownerId }, setTasks);
      await logActivity(data.projectId, `Task baru "${data.title}" dibuat.`, 'Task');
      pushToast({ title: 'Task Ditambahkan', type: 'success' });
    },
    [createRecord, logActivity, ownerId, pushToast]
  );

  const updateTask = useCallback(
    async (id: string, data: Partial<TaskItem>) => {
      await updateRecord<TaskItem>('tasks', id, data, setTasks);
      pushToast({ title: 'Status Task Diperbarui', type: 'success' });
    },
    [pushToast, updateRecord]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      await deleteRecord<TaskItem>('tasks', id, setTasks);
      pushToast({ title: 'Task Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const addProgressUpdate = useCallback(
    async (data: Omit<ProgressUpdate, 'id' | 'ownerId'>) => {
      await createRecord<ProgressUpdate>('progress_updates', makeId('prg'), { ...data, ownerId }, setProgressUpdates);
      await updateRecord<Project>('projects', data.projectId, { progress: data.actual }, setProjects);
      await logActivity(data.projectId, `Progress fisik diperbarui menjadi ${data.actual}% (${data.periodLabel}).`, 'Progress');
      pushToast({ title: 'Progress Tersimpan', description: 'Progress proyek di dashboard otomatis diperbarui.', type: 'success' });
    },
    [createRecord, logActivity, ownerId, pushToast, updateRecord]
  );

  const addWorker = useCallback(
    async (data: Omit<Worker, 'id' | 'ownerId'>) => {
      await createRecord<Worker>('workers', makeId('wrk'), { ...data, ownerId }, setWorkers);
      pushToast({ title: 'Pekerja Ditambahkan', description: data.name, type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const updateWorker = useCallback(
    async (id: string, data: Partial<Worker>) => {
      await updateRecord<Worker>('workers', id, data, setWorkers);
      pushToast({ title: 'Data Pekerja Diperbarui', type: 'success' });
    },
    [pushToast, updateRecord]
  );

  const deleteWorker = useCallback(
    async (id: string) => {
      await deleteRecord<Worker>('workers', id, setWorkers);
      pushToast({ title: 'Pekerja Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const upsertAttendance = useCallback(
    async (data: Omit<AttendanceRecord, 'id' | 'ownerId'>) => {
      const existing = attendance.find((a) => a.date === data.date && a.workerId === data.workerId);
      if (existing) {
        await updateRecord<AttendanceRecord>('attendance', existing.id, data, setAttendance);
      } else {
        await createRecord<AttendanceRecord>('attendance', makeId('att'), { ...data, ownerId }, setAttendance);
      }
      await logActivity(data.projectId, `Absensi tercatat (${data.status}) untuk tanggal ${data.date}.`, 'Attendance');
      pushToast({ title: 'Absensi Disimpan', type: 'success' });
    },
    [attendance, createRecord, logActivity, ownerId, pushToast, updateRecord]
  );

  const generatePayrollForPeriod = useCallback(
    async (params: {
      periodLabel: string;
      periodType: PayrollPeriodType;
      projectId: string;
      allowance: number;
      bonus: number;
      deduction: number;
    }) => {
      const targetWorkers =
        params.projectId === 'all'
          ? workers.filter((w) => w.status === 'Active')
          : workers.filter((w) => w.status === 'Active' && w.projectId === params.projectId);

      const defaultDays = params.periodType === 'Daily' ? 1 : params.periodType === 'Weekly' ? 6 : params.periodType === 'Bi-weekly' ? 12 : 24;

      let count = 0;
      for (const w of targetWorkers.slice(0, 16)) {
        const hadirCount = attendance.filter((a) => a.workerId === w.id && a.status === 'Hadir').length;
        const otHours = attendance.filter((a) => a.workerId === w.id).reduce((s, a) => s + (a.overtimeHours || 0), 0);
        const daysPresent = hadirCount > 0 ? Math.max(hadirCount, defaultDays) : defaultDays;
        const calc = calculatePayroll({
          daysPresent,
          dailyWage: w.dailyWage,
          overtimeHours: otHours,
          allowance: params.allowance,
          bonus: params.bonus,
          deduction: params.deduction,
        });
        await createRecord<PayrollRun>(
          'payrolls',
          makeId('pay'),
          {
            ownerId,
            periodLabel: params.periodLabel,
            periodType: params.periodType,
            workerId: w.id,
            projectId: w.projectId,
            daysPresent,
            dailyWage: w.dailyWage,
            basicSalary: calc.basicSalary,
            overtimePay: calc.overtimePay,
            allowance: params.allowance,
            bonus: params.bonus,
            deduction: params.deduction,
            grossSalary: calc.grossSalary,
            netSalary: calc.netSalary,
            locked: false,
          },
          setPayrolls
        );
        count++;
      }
      pushToast({ title: 'Payroll Digenerate', description: `${count} slip gaji dibuat untuk periode ${params.periodLabel}.`, type: 'success' });
    },
    [attendance, createRecord, ownerId, pushToast, workers]
  );

  const toggleLockPayroll = useCallback(
    async (id: string, locked: boolean) => {
      await updateRecord<PayrollRun>('payrolls', id, { locked }, setPayrolls);
      pushToast({ title: locked ? 'Payroll Dikunci' : 'Kunci Payroll Dibuka', type: 'info' });
    },
    [pushToast, updateRecord]
  );

  const sanitizeMaterialFields = useCallback(
    <T extends Partial<Omit<Material, 'id' | 'ownerId'>>>(data: T): T => {
      const out = { ...data };
      if (out.code !== undefined) out.code = out.code.trim().slice(0, 40) || 'MAT-1';
      if (out.name !== undefined) out.name = out.name.trim().slice(0, 140) || 'Material';
      if (out.unit !== undefined) out.unit = out.unit.trim().slice(0, 20) || 'Unit';
      if (out.supplier !== undefined) out.supplier = out.supplier.trim().slice(0, 140);
      if (out.stock !== undefined) out.stock = Math.max(0, Number(out.stock) || 0);
      if (out.minStock !== undefined) out.minStock = Math.max(0, Number(out.minStock) || 0);
      if (out.price !== undefined) out.price = Math.max(0, Number(out.price) || 0);
      return out;
    },
    []
  );

  const addMaterial = useCallback(
    async (data: Omit<Material, 'id' | 'ownerId'>) => {
      const safe = sanitizeMaterialFields(data);
      await createRecord<Material>('materials', makeId('mat'), { ...safe, ownerId }, setMaterials);
      pushToast({ title: 'Material Ditambahkan', description: safe.name, type: 'success' });
    },
    [createRecord, ownerId, pushToast, sanitizeMaterialFields]
  );

  const updateMaterial = useCallback(
    async (id: string, data: Partial<Material>) => {
      const safe = sanitizeMaterialFields(data);
      await updateRecord<Material>('materials', id, safe, setMaterials);
      pushToast({ title: 'Data Material Diperbarui', description: safe.name, type: 'success' });
    },
    [pushToast, sanitizeMaterialFields, updateRecord]
  );

  const deleteMaterial = useCallback(
    async (id: string) => {
      await deleteRecord<Material>('materials', id, setMaterials);
      pushToast({ title: 'Material Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const sanitizeMaterialTxFields = useCallback(
    <T extends Partial<Omit<MaterialTransaction, 'id' | 'ownerId'>>>(data: T): T => {
      const out = { ...data };
      if (out.quantity !== undefined) out.quantity = Math.max(1, Number(out.quantity) || 1);
      if (out.date !== undefined) out.date = out.date.trim().slice(0, 30) || new Date().toISOString().slice(0, 10);
      if (out.notes !== undefined) out.notes = out.notes.trim().slice(0, 300);
      return out;
    },
    []
  );

  const recordMaterialTx = useCallback(
    async (data: Omit<MaterialTransaction, 'id' | 'ownerId'>) => {
      const safe = sanitizeMaterialTxFields(data);
      await createRecord<MaterialTransaction>('material_transactions', makeId('mtx'), { ...safe, ownerId }, setMaterialTransactions);
      const mat = materials.find((m) => m.id === safe.materialId);
      if (mat && safe.type !== 'Request') {
        const nextStock = safe.type === 'In' ? mat.stock + safe.quantity : Math.max(0, mat.stock - safe.quantity);
        await updateRecord<Material>('materials', mat.id, { stock: nextStock }, setMaterials);
      }
      await logActivity(safe.projectId, `Transaksi material ${safe.type} (${safe.quantity} unit).`, 'Material');
      pushToast({ title: `Transaksi Material (${safe.type}) Dicatat`, type: 'success' });
    },
    [createRecord, logActivity, materials, ownerId, pushToast, sanitizeMaterialTxFields, updateRecord]
  );

  const updateMaterialTx = useCallback(
    async (id: string, data: Partial<MaterialTransaction>) => {
      const existing = materialTransactions.find((tx) => tx.id === id);
      const safe = sanitizeMaterialTxFields(data);
      await updateRecord<MaterialTransaction>('material_transactions', id, safe, setMaterialTransactions);
      if (existing) {
        const merged = { ...existing, ...safe };
        const stockAdjustments = applyMaterialTxUpdateToStock(materials, existing, merged);
        for (const adj of stockAdjustments) {
          await updateRecord<Material>('materials', adj.materialId, { stock: adj.nextStock }, setMaterials);
        }
      }
      pushToast({ title: 'Transaksi Material Diperbarui', type: 'success' });
    },
    [materialTransactions, materials, pushToast, sanitizeMaterialTxFields, updateRecord]
  );

  const deleteMaterialTx = useCallback(
    async (id: string) => {
      const existing = materialTransactions.find((tx) => tx.id === id);
      await deleteRecord<MaterialTransaction>('material_transactions', id, setMaterialTransactions);
      if (existing) {
        const stockAdjustments = applyMaterialTxUpdateToStock(materials, existing, null);
        for (const adj of stockAdjustments) {
          await updateRecord<Material>('materials', adj.materialId, { stock: adj.nextStock }, setMaterials);
        }
      }
      pushToast({ title: 'Transaksi Material Dihapus', type: 'info' });
    },
    [deleteRecord, materialTransactions, materials, pushToast, updateRecord]
  );

  const sanitizeEquipmentFields = useCallback(
    <T extends Partial<Omit<Equipment, 'id' | 'ownerId'>>>(data: T): T => {
      const today = new Date().toISOString().slice(0, 10);
      const out = { ...data };
      if (out.code !== undefined) out.code = out.code.trim().slice(0, 40) || 'EQ-01';
      if (out.name !== undefined) out.name = out.name.trim().slice(0, 140) || 'Alat Berat';
      if (out.category !== undefined) out.category = out.category.trim().slice(0, 80) || 'Umum';
      if (out.projectId !== undefined) out.projectId = out.projectId.trim() || 'general';
      if (out.purchaseDate !== undefined) out.purchaseDate = out.purchaseDate.trim().slice(0, 30) || today;
      if (out.lastMaintenance !== undefined) out.lastMaintenance = out.lastMaintenance.trim().slice(0, 30) || today;
      if (out.nextMaintenance !== undefined) out.nextMaintenance = out.nextMaintenance.trim().slice(0, 30) || today;
      return out;
    },
    []
  );

  const addEquipment = useCallback(
    async (data: Omit<Equipment, 'id' | 'ownerId'>) => {
      const safe = sanitizeEquipmentFields(data);
      await createRecord<Equipment>('equipment', makeId('eq'), { ...safe, ownerId }, setEquipment);
      pushToast({ title: 'Alat Berat Ditambahkan', description: safe.name, type: 'success' });
    },
    [createRecord, ownerId, pushToast, sanitizeEquipmentFields]
  );

  const updateEquipment = useCallback(
    async (id: string, data: Partial<Equipment>) => {
      const { purchaseDate: _purchaseDate, ownerId: _ownerId, id: _id, ...editableFields } = data;
      const safe = sanitizeEquipmentFields(editableFields);
      await updateRecord<Equipment>('equipment', id, safe, setEquipment);
      pushToast({ title: 'Data Alat Diperbarui', type: 'success' });
    },
    [pushToast, sanitizeEquipmentFields, updateRecord]
  );

  const deleteEquipment = useCallback(
    async (id: string) => {
      await deleteRecord<Equipment>('equipment', id, setEquipment);
      pushToast({ title: 'Alat Berat Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const addProcurement = useCallback(
    async (data: Omit<ProcurementOrder, 'id' | 'ownerId'>) => {
      await createRecord<ProcurementOrder>('procurement_orders', makeId('po'), { ...data, ownerId }, setProcurementOrders);
      pushToast({ title: 'Purchase Request Dibuat', description: data.prNumber, type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const updateProcurement = useCallback(
    async (id: string, data: Partial<ProcurementOrder>) => {
      await updateRecord<ProcurementOrder>('procurement_orders', id, data, setProcurementOrders);
      pushToast({ title: 'Procurement Diperbarui', type: 'success' });
    },
    [pushToast, updateRecord]
  );

  const addVendor = useCallback(
    async (data: Omit<Vendor, 'id' | 'ownerId'>) => {
      await createRecord<Vendor>('vendors', makeId('vnd'), { ...data, ownerId }, setVendors);
      pushToast({ title: 'Vendor Ditambahkan', description: data.name, type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const addFinanceTx = useCallback(
    async (data: Omit<FinanceTransaction, 'id' | 'ownerId'>) => {
      await createRecord<FinanceTransaction>('finance_transactions', makeId('fin'), { ...data, ownerId }, setFinanceTransactions);
      pushToast({ title: 'Transaksi Keuangan Dicatat', description: data.referenceNo, type: 'success' });
    },
    [createRecord, ownerId, pushToast]
  );

  const addDocument = useCallback(
    async (data: Omit<ProjectDocument, 'id' | 'ownerId'>) => {
      await createRecord<ProjectDocument>('documents', makeId('doc'), { ...data, ownerId }, setDocuments);
      await logActivity(data.projectId, `Dokumen "${data.name}" diupload (${data.version}).`, 'Document');
      pushToast({ title: 'Dokumen Diupload', description: data.name, type: 'success' });
    },
    [createRecord, logActivity, ownerId, pushToast]
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      await deleteRecord<ProjectDocument>('documents', id, setDocuments);
      pushToast({ title: 'Dokumen Dihapus', type: 'info' });
    },
    [deleteRecord, pushToast]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      await updateRecord<NotificationItem>('notifications', id, { read: true }, setNotifications);
    },
    [updateRecord]
  );

  const markAllNotificationsRead = useCallback(async () => {
    for (const n of notifications.filter((x) => !x.read)) {
      await updateRecord<NotificationItem>('notifications', n.id, { read: true }, setNotifications);
    }
    pushToast({ title: 'Semua Notifikasi Dibaca', type: 'info' });
  }, [notifications, pushToast, updateRecord]);

  const value: AppStoreValue = {
    authReady,
    firebaseUser,
    driveAccessToken,
    isDemoMode,
    userProfile,
    loadingData,
    activeRoute,
    selectedProjectId,
    projectStatusFilter,
    globalSearchQuery,
    toasts,
    setGlobalSearchQuery,
    setProjectStatusFilter,
    navigate,
    signInWithGoogle,
    connectGoogleDrive,
    clearDriveAccessToken,
    enterDemoMode,
    logout,
    setActiveRole,
    canSwitchRoles,
    canAccess,
    canWrite,
    pushToast,
    dismissToast,
    projects,
    projectFolders,
    rabItems,
    rabCategories,
    rabCatalogItems,
    backupVolumes,
    ahspItems,
    schedules,
    tasks,
    progressUpdates,
    workers,
    attendance,
    payrolls,
    materials,
    materialTransactions,
    equipment,
    vendors,
    procurementOrders,
    financeTransactions,
    documents,
    activityLogs,
    notifications,
    addProject,
    updateProject,
    deleteProject,
    addProjectFolder,
    updateProjectFolder,
    deleteProjectFolder,
    moveProjectToFolder,
    addRabItem,
    updateRabItem,
    deleteRabItem,
    deleteAllRabItems,
    duplicateRabItem,
    importRabItems,
    importRabCatalogItems,
    clearRabCatalogItems,
    addRabCategory,
    deleteRabCategory,
    addBackupVolume,
    deleteBackupVolume,
    syncBackupToRab,
    addAhspItem,
    updateAhspItem,
    deleteAhspItem,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    syncSchedulesFromRab,
    addTask,
    updateTask,
    deleteTask,
    addProgressUpdate,
    addWorker,
    updateWorker,
    deleteWorker,
    upsertAttendance,
    generatePayrollForPeriod,
    toggleLockPayroll,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    recordMaterialTx,
    updateMaterialTx,
    deleteMaterialTx,
    addEquipment,
    updateEquipment,
    deleteEquipment,
    addProcurement,
    updateProcurement,
    addVendor,
    addFinanceTx,
    addDocument,
    deleteDocument,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
};

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
