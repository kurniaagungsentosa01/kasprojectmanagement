import type { DocumentCategory } from '../types/erp';

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
}

export interface DriveListResult {
  files: DriveFileItem[];
  nextPageToken?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Sesi izin Google Drive kedaluwarsa atau belum terhubung.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function buildDriveSearchQuery(options: { searchText?: string; folderId?: string } = {}): string {
  const clauses: string[] = ['trashed = false'];
  const trimmedSearch = options.searchText?.trim();

  if (options.folderId && !trimmedSearch) {
    clauses.push(`'${escapeDriveQueryValue(options.folderId)}' in parents`);
  }

  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQueryValue(trimmedSearch)}'`);
  }

  return clauses.join(' and ');
}

export function formatDriveFileSize(bytesStr?: string): string {
  if (!bytesStr) return '-';
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function getDriveExportTarget(mimeType: string): { exportMime: string; extension: string } | null {
  switch (mimeType) {
    case 'application/vnd.google-apps.document':
      return { exportMime: 'application/pdf', extension: '.pdf' };
    case 'application/vnd.google-apps.spreadsheet':
      return {
        exportMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        extension: '.xlsx',
      };
    case 'application/vnd.google-apps.presentation':
      return { exportMime: 'application/pdf', extension: '.pdf' };
    case 'application/vnd.google-apps.drawing':
      return { exportMime: 'image/png', extension: '.png' };
    default:
      return null;
  }
}

export function getDriveFileTypeLabel(mimeType: string): string {
  if (mimeType === DRIVE_FOLDER_MIME) return 'Folder';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Docs';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheets';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.startsWith('image/')) return 'Gambar';
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType === 'text/csv') return 'Spreadsheet';
  if (mimeType.includes('dwg') || mimeType.includes('acad')) return 'CAD / DWG';
  return 'File';
}

export function mapDriveMimeToDocCategory(mimeType: string, name: string): DocumentCategory {
  const lower = name.toLowerCase();
  if (lower.includes('rab')) return 'RAB';
  if (lower.includes('boq')) return 'BOQ';
  if (lower.includes('spk') || lower.includes('kontrak') || lower.includes('contract')) return 'Contract';
  if (lower.includes('shop')) return 'Shop Drawing';
  if (lower.includes('dwg') || lower.includes('gambar') || lower.includes('drawing')) return 'Drawing';
  if (lower.includes('invoice') || lower.includes('tagihan') || lower.includes('kwitansi')) return 'Invoice';
  if (lower.includes('laporan') || lower.includes('report')) return 'Report';
  if (mimeType.startsWith('image/')) return 'Photo';
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'RAB';
  return 'Other';
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401 || res.status === 403) {
    let reason = '';
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      reason = errBody.error?.message || '';
    } catch {
      // ignore parse failure
    }
    if (res.status === 401) {
      throw new DriveAuthError(reason || 'Token Google Drive kedaluwarsa. Silakan hubungkan ulang akun Google.');
    }
    throw new Error(reason || 'Akses ke Google Drive ditolak.');
  }
  if (!res.ok) {
    let errText = `Google Drive API error (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) errText = body.error.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(errText);
  }
  return res;
}

export async function listDriveFiles(
  accessToken: string,
  options: { searchText?: string; folderId?: string; pageToken?: string; pageSize?: number } = {}
): Promise<DriveListResult> {
  const params = new URLSearchParams({
    q: buildDriveSearchQuery({ searchText: options.searchText, folderId: options.folderId || 'root' }),
    fields: 'nextPageToken, files(id, name, mimeType, size, modifiedTime, webViewLink, iconLink, parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: String(options.pageSize ?? 40),
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  if (options.pageToken) params.set('pageToken', options.pageToken);

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res);
  const json = (await res.json()) as DriveListResult;
  return {
    files: Array.isArray(json.files) ? json.files : [],
    nextPageToken: json.nextPageToken,
  };
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId: string = 'root'
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: name.trim(),
    mimeType: DRIVE_FOLDER_MIME,
  };
  if (parentId && parentId !== 'root') {
    metadata.parents = [parentId];
  }

  const res = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,size,modifiedTime,webViewLink,parents&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    }
  );
  await handleDriveResponse(res);
  return (await res.json()) as DriveFileItem;
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File,
  parentId: string = 'root'
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: file.name,
  };
  if (parentId && parentId !== 'root') {
    metadata.parents = [parentId];
  }

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents&supportsAllDrives=true',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );
  await handleDriveResponse(res);
  return (await res.json()) as DriveFileItem;
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink,parents&supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
  await handleDriveResponse(res);
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  await handleDriveResponse(res);
}

export async function downloadDriveFile(accessToken: string, file: DriveFileItem): Promise<void> {
  const exportTarget = getDriveExportTarget(file.mimeType);
  const url = exportTarget
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(exportTarget.exportMime)}`
    : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = exportTarget && !file.name.endsWith(exportTarget.extension)
    ? `${file.name}${exportTarget.extension}`
    : file.name;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}
