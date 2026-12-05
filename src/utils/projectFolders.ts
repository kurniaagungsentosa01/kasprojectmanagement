import type { Project, ProjectFolder, ProjectFolderColor } from '../types/erp';

export const PROJECT_FOLDER_COLORS: Array<{
  key: ProjectFolderColor;
  label: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    key: 'sky',
    label: 'Biru Langit',
    dotClass: 'bg-sky-400',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  },
  {
    key: 'amber',
    label: 'Oranye Konstruksi',
    dotClass: 'bg-amber-400',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  },
  {
    key: 'emerald',
    label: 'Hijau Emerald',
    dotClass: 'bg-emerald-400',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  },
  {
    key: 'violet',
    label: 'Ungu Indigo',
    dotClass: 'bg-violet-400',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
  },
  {
    key: 'rose',
    label: 'Merah Mawar',
    dotClass: 'bg-rose-400',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  },
  {
    key: 'slate',
    label: 'Abu Netral',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  },
];

export type FolderFilterValue = 'ALL' | 'UNCATEGORIZED' | string;

export function getProjectFolderColorStyle(color?: ProjectFolderColor) {
  return PROJECT_FOLDER_COLORS.find((c) => c.key === color) || PROJECT_FOLDER_COLORS[0];
}

export function validateProjectFolderName(
  rawName: string,
  existingFolders: ProjectFolder[],
  excludeId?: string
): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawName.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Nama folder wajib diisi.' };
  }
  if (normalized.length > 80) {
    return { valid: false, normalized, error: 'Nama folder maksimal 80 karakter.' };
  }
  const lower = normalized.toLowerCase();
  const duplicate = existingFolders.some(
    (f) => f.id !== excludeId && f.name.trim().toLowerCase() === lower
  );
  if (duplicate) {
    return { valid: false, normalized, error: `Folder "${normalized}" sudah ada.` };
  }
  return { valid: true, normalized };
}

export function resolveMovedProjectFolderId(targetFolderId: string | null | undefined): string {
  const trimmed = (targetFolderId || '').trim();
  if (!trimmed || trimmed === 'UNCATEGORIZED' || trimmed === 'ALL') return '';
  return trimmed;
}

export function buildFolderMap(folders: ProjectFolder[]): Record<string, ProjectFolder> {
  const map: Record<string, ProjectFolder> = {};
  for (const folder of folders) {
    map[folder.id] = folder;
  }
  return map;
}

export function sortProjectFolders(folders: ProjectFolder[]): ProjectFolder[] {
  return [...folders].sort((a, b) => {
    const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return a.name.localeCompare(b.name, 'id');
  });
}

export function computeFolderCounts(
  projects: Project[],
  folders: ProjectFolder[]
): {
  total: number;
  uncategorized: number;
  byFolderId: Record<string, number>;
} {
  const folderMap = buildFolderMap(folders);
  const byFolderId: Record<string, number> = {};
  for (const f of folders) {
    byFolderId[f.id] = 0;
  }

  let uncategorized = 0;
  for (const project of projects) {
    const fid = (project.folderId || '').trim();
    if (fid && folderMap[fid]) {
      byFolderId[fid] = (byFolderId[fid] || 0) + 1;
    } else {
      uncategorized += 1;
    }
  }

  return {
    total: projects.length,
    uncategorized,
    byFolderId,
  };
}

export function filterProjectsByFolder(
  projects: Project[],
  selectedFolder: FolderFilterValue,
  folders: ProjectFolder[]
): Project[] {
  if (!selectedFolder || selectedFolder === 'ALL') return projects;
  const folderMap = buildFolderMap(folders);
  if (selectedFolder === 'UNCATEGORIZED') {
    return projects.filter((p) => {
      const fid = (p.folderId || '').trim();
      return !fid || !folderMap[fid];
    });
  }
  return projects.filter((p) => (p.folderId || '').trim() === selectedFolder);
}
