import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatTanggal } from '../utils/calculations';
import { ConfirmDialog, Modal } from '../components/ui/CommonUI';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';
import {
  createDriveFolder,
  deleteDriveFile,
  downloadDriveFile,
  DRIVE_FOLDER_MIME,
  DriveAuthError,
  type DriveFileItem,
  formatDriveFileSize,
  getDriveFileTypeLabel,
  listDriveFiles,
  mapDriveMimeToDocCategory,
  renameDriveFile,
  uploadFileToDrive,
} from '../services/googleDrive';
import type { DocumentCategory, ProjectDocument } from '../types/erp';

const DOC_CATEGORIES: DocumentCategory[] = [
  'Contract', 'Drawing', 'Shop Drawing', 'RAB', 'BOQ', 'Report', 'Invoice', 'Photo', 'Other',
];

function isSafeHttpsUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const DocumentsPage: React.FC = () => {
  const {
    documents,
    projects,
    userProfile,
    firebaseUser,
    driveAccessToken,
    connectGoogleDrive,
    clearDriveAccessToken,
    addDocument,
    deleteDocument,
    pushToast,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'archive' | 'drive'>('archive');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<ProjectDocument | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<ProjectDocument | null>(null);

  const [form, setForm] = useState({
    projectId: projects[0]?.id || '',
    name: '',
    category: 'Shop Drawing' as DocumentCategory,
    version: 'v1.0',
    fileSize: '2.4 MB',
    fileUrl: '',
  });

  // Google Drive State
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveMutating, setDriveMutating] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveSearch, setDriveSearch] = useState('');
  const [folderStack, setFolderStack] = useState<Array<{ id: string; name: string }>>([
    { id: 'root', name: 'My Drive' },
  ]);
  const [selectedDriveIds, setSelectedDriveIds] = useState<string[]>([]);
  const [newFolderModalOpen, setNewFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<DriveFileItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [pendingConfirmRename, setPendingConfirmRename] = useState<{
    file: DriveFileItem;
    newName: string;
  } | null>(null);
  const [confirmDeleteDriveFiles, setConfirmDeleteDriveFiles] = useState<DriveFileItem[] | null>(null);
  const [linkDriveTarget, setLinkDriveTarget] = useState<DriveFileItem | null>(null);
  const [linkProjectId, setLinkProjectId] = useState<string>(projects[0]?.id || '');
  const [linkCategory, setLinkCategory] = useState<DocumentCategory>('Other');
  const driveUploadRef = useRef<HTMLInputElement>(null);

  const currentFolder = folderStack[folderStack.length - 1] || { id: 'root', name: 'My Drive' };

  const filtered = useMemo(
    () => documents.filter((d) => catFilter === 'All' || d.category === catFilter),
    [catFilter, documents]
  );

  const loadDriveFiles = useCallback(
    async (tokenOverride?: string | null) => {
      const token = tokenOverride ?? driveAccessToken;
      if (!token) return;
      setDriveLoading(true);
      setDriveError(null);
      try {
        const res = await listDriveFiles(token, {
          folderId: currentFolder.id,
          searchText: driveSearch,
        });
        setDriveFiles(res.files);
        setSelectedDriveIds([]);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearDriveAccessToken();
          setDriveError(err.message);
        } else {
          const message = err instanceof Error ? err.message : 'Gagal memuat daftar file Google Drive.';
          setDriveError(message);
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [clearDriveAccessToken, currentFolder.id, driveAccessToken, driveSearch]
  );

  useEffect(() => {
    if (activeTab === 'drive' && driveAccessToken) {
      void loadDriveFiles();
    }
  }, [activeTab, driveAccessToken, loadDriveFiles]);

  const handleConnectDrive = async () => {
    const token = await connectGoogleDrive();
    if (token) {
      await loadDriveFiles(token);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const sizeMb = (f.size / (1024 * 1024)).toFixed(2);
    setForm((prev) => ({
      ...prev,
      name: f.name,
      fileSize: Number(sizeMb) >= 0.1 ? `${sizeMb} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await addDocument({
      projectId: form.projectId || projects[0]?.id || '',
      name: form.name.trim().slice(0, 180),
      category: form.category,
      uploadedBy: userProfile.displayName,
      uploadDate: new Date().toISOString().slice(0, 10),
      fileSize: form.fileSize,
      version: form.version,
      fileUrl: isSafeHttpsUrl(form.fileUrl.trim()) ? form.fileUrl.trim().slice(0, 500) : undefined,
    });
    setModalOpen(false);
    setForm((f) => ({ ...f, name: '', fileUrl: '' }));
  };

  const handleDownload = (d: ProjectDocument) => {
    const lines = [
      'CV KURNIA AGUNG SENTOSA',
      `Dokumen: ${d.name}`,
      `Kategori: ${d.category}`,
      `Versi: ${d.version}`,
      `Diunggah oleh: ${d.uploadedBy} (${d.uploadDate})`,
    ];
    if (d.fileUrl) lines.push(`Tautan Google Drive: ${d.fileUrl}`);
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = d.name;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'Mengunduh Dokumen', description: d.name, type: 'info' });
  };

  const handleDriveUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !driveAccessToken) return;
    setDriveMutating(true);
    try {
      const created = await uploadFileToDrive(driveAccessToken, file, currentFolder.id);
      pushToast({ title: 'Berhasil Diunggah ke Drive', description: created.name, type: 'success' });
      await loadDriveFiles();
    } catch (err) {
      if (err instanceof DriveAuthError) clearDriveAccessToken();
      pushToast({
        title: 'Gagal Mengunggah ke Drive',
        description: err instanceof Error ? err.message : 'Periksa koneksi atau izin Google Drive.',
        type: 'error',
      });
    } finally {
      setDriveMutating(false);
    }
  };

  const handleCreateDriveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveAccessToken || !newFolderName.trim()) return;
    setDriveMutating(true);
    try {
      const folder = await createDriveFolder(driveAccessToken, newFolderName.trim(), currentFolder.id);
      setNewFolderModalOpen(false);
      setNewFolderName('');
      pushToast({ title: 'Folder Drive Dibuat', description: folder.name, type: 'success' });
      await loadDriveFiles();
    } catch (err) {
      if (err instanceof DriveAuthError) clearDriveAccessToken();
      pushToast({
        title: 'Gagal Membuat Folder',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat folder.',
        type: 'error',
      });
    } finally {
      setDriveMutating(false);
    }
  };

  const executeConfirmedRename = async () => {
    if (!pendingConfirmRename || !driveAccessToken) return;
    const { file, newName } = pendingConfirmRename;
    setPendingConfirmRename(null);
    setDriveMutating(true);
    try {
      const updated = await renameDriveFile(driveAccessToken, file.id, newName);
      pushToast({ title: 'Nama File Diperbarui', description: updated.name, type: 'success' });
      await loadDriveFiles();
    } catch (err) {
      if (err instanceof DriveAuthError) clearDriveAccessToken();
      pushToast({
        title: 'Gagal Mengubah Nama',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengubah nama file.',
        type: 'error',
      });
    } finally {
      setDriveMutating(false);
    }
  };

  const executeConfirmedDriveDelete = async () => {
    if (!confirmDeleteDriveFiles || !driveAccessToken) return;
    const targets = confirmDeleteDriveFiles;
    setConfirmDeleteDriveFiles(null);
    setDriveMutating(true);
    try {
      for (const file of targets) {
        await deleteDriveFile(driveAccessToken, file.id);
      }
      pushToast({
        title: 'File Google Drive Dihapus',
        description: `${targets.length} item berhasil dihapus dari Google Drive.`,
        type: 'info',
      });
      await loadDriveFiles();
    } catch (err) {
      if (err instanceof DriveAuthError) clearDriveAccessToken();
      pushToast({
        title: 'Gagal Menghapus File Drive',
        description: err instanceof Error ? err.message : 'Periksa izin akses Google Drive.',
        type: 'error',
      });
    } finally {
      setDriveMutating(false);
    }
  };

  const handleDriveDownload = async (file: DriveFileItem) => {
    if (!driveAccessToken) return;
    try {
      await downloadDriveFile(driveAccessToken, file);
      pushToast({ title: 'Mengunduh dari Google Drive', description: file.name, type: 'info' });
    } catch (err) {
      if (err instanceof DriveAuthError) clearDriveAccessToken();
      pushToast({
        title: 'Gagal Mengunduh File',
        description: err instanceof Error ? err.message : 'Tidak dapat mengunduh file ini.',
        type: 'error',
      });
    }
  };

  const openLinkModal = (file: DriveFileItem) => {
    setLinkDriveTarget(file);
    setLinkProjectId(projects[0]?.id || '');
    setLinkCategory(mapDriveMimeToDocCategory(file.mimeType, file.name));
  };

  const handleConfirmLinkToArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkDriveTarget) return;
    await addDocument({
      projectId: linkProjectId || projects[0]?.id || '',
      name: linkDriveTarget.name.slice(0, 180),
      category: linkCategory,
      uploadedBy: userProfile.displayName,
      uploadDate: (linkDriveTarget.modifiedTime || new Date().toISOString()).slice(0, 10),
      fileSize: formatDriveFileSize(linkDriveTarget.size),
      version: 'Drive',
      fileUrl: isSafeHttpsUrl(linkDriveTarget.webViewLink) ? linkDriveTarget.webViewLink.slice(0, 500) : undefined,
    });
    setLinkDriveTarget(null);
  };

  const toggleSelectDriveFile = (id: string) => {
    setSelectedDriveIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const selectedDriveItems = useMemo(
    () => driveFiles.filter((f) => selectedDriveIds.includes(f.id)),
    [driveFiles, selectedDriveIds]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Document Management Center</h1>
          <p className="text-[12.5px] text-slate-400">
            Arsip terpusat kontrak SPK, Shop Drawing, RAB/BOQ, laporan harian, dan integrasi Google Drive.
          </p>
        </div>

        {activeTab === 'archive' ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold self-start"
          >
            <Plus className="w-4 h-4" /> Upload Dokumen
          </button>
        ) : driveAccessToken ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={driveUploadRef}
              type="file"
              onChange={(e) => void handleDriveUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={driveLoading || driveMutating}
              onClick={() => void loadDriveFiles()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:border-sky-400/40 text-[12px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${driveLoading ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
            <button
              type="button"
              disabled={driveMutating}
              onClick={() => setNewFolderModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:border-sky-400/40 text-[12px]"
            >
              <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
              Folder Baru
            </button>
            <button
              type="button"
              disabled={driveMutating}
              onClick={() => driveUploadRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
            >
              <Upload className="w-4 h-4" />
              Upload ke Drive
            </button>
          </div>
        ) : null}
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('archive')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium border whitespace-nowrap ${
            activeTab === 'archive'
              ? 'bg-[#EA7818] text-white border-[#EA7818]'
              : 'bg-[#081C30] text-slate-300 border-sky-400/15 hover:border-sky-400/35'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Arsip Dokumen Proyek
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('drive')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium border whitespace-nowrap ${
            activeTab === 'drive'
              ? 'bg-[#EA7818] text-white border-[#EA7818]'
              : 'bg-[#081C30] text-slate-300 border-sky-400/15 hover:border-sky-400/35'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5" />
          Google Drive
        </button>
      </div>

      {activeTab === 'archive' ? (
        <>
          {/* Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...DOC_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 rounded-[6px] text-[11.5px] font-medium border ${
                  catFilter === cat
                    ? 'bg-[#EA7818] text-white border-[#EA7818]'
                    : 'bg-[#081C30] text-slate-300 border-sky-400/15'
                }`}
              >
                {cat === 'All' ? 'Semua' : cat}
              </button>
            ))}
          </div>

          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px] text-[12px]">
              <thead>
                <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <th className="py-3 px-4">Nama Dokumen</th>
                  <th className="py-3 px-3">Proyek</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Versi</th>
                  <th className="py-3 px-3">Ukuran</th>
                  <th className="py-3 px-3">Uploaded By</th>
                  <th className="py-3 px-3">Tanggal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-[12.5px] text-slate-400">
                      Belum ada dokumen proyek. Klik &ldquo;Upload Dokumen&rdquo; atau tautkan file dari tab Google Drive.
                    </td>
                  </tr>
                )}
                {filtered.map((d) => {
                  const proj = projects.find((p) => p.id === d.projectId);
                  return (
                    <tr key={d.id} className="hover:bg-[#0C2540]/50">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2 text-white font-medium">
                          <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                          <span>{d.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{proj?.name || '-'}</td>
                      <td className="py-2.5 px-3 text-amber-400 font-medium">{d.category}</td>
                      <td className="py-2.5 px-3 font-mono text-sky-400">{d.version}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-300">{d.fileSize}</td>
                      <td className="py-2.5 px-3 text-slate-300">{d.uploadedBy}</td>
                      <td className="py-2.5 px-3 tabular-nums text-slate-400">{formatTanggal(d.uploadDate)}</td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {isSafeHttpsUrl(d.fileUrl) && (
                          <a
                            href={d.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Buka ${d.name} di Google Drive`}
                            title="Buka di Google Drive"
                            className="inline-flex p-1.5 text-amber-400 hover:bg-amber-500/15 rounded"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button type="button" onClick={() => setPreviewDoc(d)} aria-label={`Preview ${d.name}`} className="p-1.5 text-sky-400 hover:bg-sky-500/15 rounded">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDownload(d)} aria-label={`Download ${d.name}`} className="p-1.5 text-emerald-400 hover:bg-emerald-500/15 rounded">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteDoc(d)} aria-label={`Hapus ${d.name}`} className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : !driveAccessToken ? (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-8 flex flex-col items-center text-center max-w-xl mx-auto my-4">
          <div className="w-12 h-12 rounded-[10px] bg-sky-500/15 border border-sky-400/25 flex items-center justify-center mb-4">
            <HardDrive className="w-6 h-6 text-sky-400" />
          </div>
          <h2 className="text-[16px] font-bold text-white">Hubungkan Google Drive</h2>
          <p className="text-[12.5px] text-slate-300 mt-2 leading-relaxed">
            Masuk dengan akun Google untuk menjelajahi folder, mengunggah file proyek, mengunduh dokumen, dan menautkan arsip Google Drive langsung ke proyek konstruksi Anda dengan izin akses dari Anda.
          </p>
          {driveError && (
            <div className="mt-3 px-3 py-2 rounded-[6px] bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[12px]">
              {driveError}
            </div>
          )}
          <div className="mt-5">
            <GoogleSignInButton onClick={() => void handleConnectDrive()} label="Sign in with Google" />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Drive Toolbar: Breadcrumb + Search + Bulk Delete */}
          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 text-[12px]">
              {folderStack.map((folder, index) => (
                <React.Fragment key={folder.id}>
                  {index > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-500" />}
                  <button
                    type="button"
                    onClick={() => setFolderStack((prev) => prev.slice(0, index + 1))}
                    className={`px-2 py-1 rounded-[5px] transition-colors ${
                      index === folderStack.length - 1
                        ? 'text-white font-semibold bg-[#0C2540]'
                        : 'text-sky-400 hover:bg-white/5'
                    }`}
                  >
                    {folder.name}
                  </button>
                </React.Fragment>
              ))}
              {firebaseUser?.email && (
                <span className="ml-2 text-[11px] text-slate-400 hidden sm:inline">
                  ({firebaseUser.email})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedDriveItems.length > 0 && (
                <button
                  type="button"
                  disabled={driveMutating}
                  onClick={() => setConfirmDeleteDriveFiles(selectedDriveItems)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25 text-[12px] font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Terpilih ({selectedDriveItems.length})
                </button>
              )}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={driveSearch}
                  onChange={(e) => setDriveSearch(e.target.value)}
                  placeholder="Cari file di Google Drive..."
                  className="pl-8 pr-3 py-1.5 rounded-[6px] bg-[#041526] border border-sky-400/20 text-[12px] text-white placeholder:text-slate-400 w-56"
                />
              </div>
            </div>
          </div>

          {driveError && (
            <div className="px-4 py-2.5 rounded-[7px] bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[12px]">
              {driveError}
            </div>
          )}

          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px] text-[12px]">
              <thead>
                <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <th className="py-3 px-3 w-10">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua file Google Drive"
                      checked={driveFiles.length > 0 && selectedDriveIds.length === driveFiles.length}
                      onChange={(e) =>
                        setSelectedDriveIds(e.target.checked ? driveFiles.map((f) => f.id) : [])
                      }
                      className="rounded border-sky-400/30 bg-[#041526]"
                    />
                  </th>
                  <th className="py-3 px-3">Nama File / Folder</th>
                  <th className="py-3 px-3">Tipe</th>
                  <th className="py-3 px-3 text-right">Ukuran</th>
                  <th className="py-3 px-3">Terakhir Diubah</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {driveLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-[12.5px] text-slate-400">
                      Memuat daftar file dari Google Drive...
                    </td>
                  </tr>
                ) : driveFiles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-[12.5px] text-slate-400">
                      Tidak ada file di folder Google Drive ini.
                    </td>
                  </tr>
                ) : (
                  driveFiles.map((file) => {
                    const isFolder = file.mimeType === DRIVE_FOLDER_MIME;
                    return (
                      <tr key={file.id} className="hover:bg-[#0C2540]/50">
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${file.name}`}
                            checked={selectedDriveIds.includes(file.id)}
                            onChange={() => toggleSelectDriveFile(file.id)}
                            className="rounded border-sky-400/30 bg-[#041526]"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          {isFolder ? (
                            <button
                              type="button"
                              onClick={() =>
                                setFolderStack((prev) => [...prev, { id: file.id, name: file.name }])
                              }
                              className="flex items-center gap-2 text-amber-300 hover:text-amber-200 font-medium text-left"
                            >
                              <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                              <span>{file.name}</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-2 text-white font-medium">
                              <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                              <span>{file.name}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">{getDriveFileTypeLabel(file.mimeType)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                          {isFolder ? '-' : formatDriveFileSize(file.size)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-slate-400">
                          {file.modifiedTime ? formatTanggal(file.modifiedTime) : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          {!isFolder && (
                            <button
                              type="button"
                              onClick={() => openLinkModal(file)}
                              title="Tautkan ke Arsip Proyek"
                              aria-label={`Tautkan ${file.name} ke proyek`}
                              className="p-1.5 text-sky-400 hover:bg-sky-500/15 rounded"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isSafeHttpsUrl(file.webViewLink) && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka di Google Drive"
                              aria-label={`Buka ${file.name} di Google Drive`}
                              className="inline-flex p-1.5 text-slate-300 hover:bg-white/10 rounded"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {!isFolder && (
                            <button
                              type="button"
                              onClick={() => void handleDriveDownload(file)}
                              title="Unduh File"
                              aria-label={`Unduh ${file.name}`}
                              className="p-1.5 text-emerald-400 hover:bg-emerald-500/15 rounded"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRenameTarget(file);
                              setRenameValue(file.name);
                            }}
                            title="Ubah Nama File"
                            aria-label={`Ubah nama ${file.name}`}
                            className="p-1.5 text-amber-400 hover:bg-amber-500/15 rounded"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDriveFiles([file])}
                            title="Hapus dari Google Drive"
                            aria-label={`Hapus ${file.name}`}
                            className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upload Archive Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Upload Dokumen Proyek">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-[12.5px]">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Pilih File dari Perangkat</label>
            <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-[7px] border border-dashed border-sky-400/30 bg-[#041526] cursor-pointer hover:border-sky-400/60 text-slate-300">
              <Upload className="w-4 h-4 text-sky-400" />
              <span>Pilih dokumen (PDF, DWG, XLSX, JPG)</span>
              <input type="file" onChange={handleFileSelect} className="hidden" />
            </label>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Nama Dokumen *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" placeholder="Shop Drawing Pondasi.pdf" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
              <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kategori</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DocumentCategory })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                {DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">Simpan Dokumen</button>
          </div>
        </form>
      </Modal>

      {/* Preview Archive Modal */}
      <Modal open={Boolean(previewDoc)} onClose={() => setPreviewDoc(null)} title={previewDoc?.name || 'Preview Dokumen'}>
        {previewDoc && (
          <div className="space-y-3 text-[12.5px]">
            <div className="p-4 rounded-[8px] bg-[#051220] border border-sky-400/20 space-y-1.5">
              <div><span className="text-slate-400">Kategori:</span> <span className="text-amber-400 font-semibold">{previewDoc.category}</span></div>
              <div><span className="text-slate-400">Versi:</span> <span className="font-mono text-sky-400">{previewDoc.version}</span></div>
              <div><span className="text-slate-400">Ukuran:</span> <span className="font-mono text-white">{previewDoc.fileSize}</span></div>
              <div><span className="text-slate-400">Diunggah oleh:</span> <span className="text-white">{previewDoc.uploadedBy} ({formatTanggal(previewDoc.uploadDate)})</span></div>
            </div>
            <div className="flex justify-end gap-2">
              {isSafeHttpsUrl(previewDoc.fileUrl) && (
                <a
                  href={previewDoc.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-[6px] border border-sky-400/30 text-sky-300 hover:bg-sky-500/10 font-medium inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" /> Buka di Drive
                </a>
              )}
              <button type="button" onClick={() => handleDownload(previewDoc)} className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold inline-flex items-center gap-1.5">
                <Download className="w-4 h-4" /> Unduh Dokumen
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Drive Folder Modal */}
      <Modal open={newFolderModalOpen} onClose={() => setNewFolderModalOpen(false)} title="Buat Folder di Google Drive" maxWidth="max-w-md">
        <form onSubmit={(e) => void handleCreateDriveFolder(e)} className="space-y-3 text-[12.5px]">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Nama Folder *</label>
            <input
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Contoh: Shop Drawing Proyek 2026"
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewFolderModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">
              Batal
            </button>
            <button type="submit" disabled={driveMutating} className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              Buat Folder
            </button>
          </div>
        </form>
      </Modal>

      {/* Rename Drive File Input Modal -> feeds ConfirmDialog */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Ubah Nama File Google Drive"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!renameTarget || !renameValue.trim() || renameValue.trim() === renameTarget.name) {
              setRenameTarget(null);
              return;
            }
            setPendingConfirmRename({ file: renameTarget, newName: renameValue.trim() });
            setRenameTarget(null);
          }}
          className="space-y-3 text-[12.5px]"
        >
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Nama Baru *</label>
            <input
              required
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRenameTarget(null)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              Lanjutkan
            </button>
          </div>
        </form>
      </Modal>

      {/* Link Drive File to Project Archive Modal */}
      <Modal
        open={Boolean(linkDriveTarget)}
        onClose={() => setLinkDriveTarget(null)}
        title="Tautkan File Google Drive ke Proyek"
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void handleConfirmLinkToArchive(e)} className="space-y-3 text-[12.5px]">
          <div className="p-3 rounded-[6px] bg-[#051220] border border-sky-400/15 text-slate-200 font-medium truncate">
            {linkDriveTarget?.name}
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Proyek Tujuan</label>
            <select
              value={linkProjectId}
              onChange={(e) => setLinkProjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Kategori Dokumen</label>
            <select
              value={linkCategory}
              onChange={(e) => setLinkCategory(e.target.value as DocumentCategory)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            >
              {DOC_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLinkDriveTarget(null)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              Simpan ke Arsip Proyek
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Archive Delete */}
      <ConfirmDialog
        open={Boolean(confirmDeleteDoc)}
        onCancel={() => setConfirmDeleteDoc(null)}
        onConfirm={() => {
          if (confirmDeleteDoc) void deleteDocument(confirmDeleteDoc.id).catch(() => undefined);
          setConfirmDeleteDoc(null);
        }}
        title="Hapus Dokumen Proyek"
        message={`Hapus dokumen "${confirmDeleteDoc?.name}" dari arsip proyek?`}
      />

      {/* Explicit Confirmation for Google Drive Rename */}
      <ConfirmDialog
        open={Boolean(pendingConfirmRename)}
        onCancel={() => setPendingConfirmRename(null)}
        onConfirm={() => void executeConfirmedRename()}
        title="Konfirmasi Ubah Nama di Google Drive"
        confirmLabel="Simpan Perubahan"
        confirmVariant="primary"
        message={`Ubah nama file "${pendingConfirmRename?.file.name}" di Google Drive menjadi "${pendingConfirmRename?.newName}"?`}
      />

      {/* Explicit Confirmation for Google Drive Delete */}
      <ConfirmDialog
        open={Boolean(confirmDeleteDriveFiles)}
        onCancel={() => setConfirmDeleteDriveFiles(null)}
        onConfirm={() => void executeConfirmedDriveDelete()}
        title="Hapus dari Google Drive"
        confirmLabel="Hapus File"
        message={
          confirmDeleteDriveFiles && confirmDeleteDriveFiles.length > 1
            ? `Apakah Anda yakin ingin menghapus ${confirmDeleteDriveFiles.length} item (${confirmDeleteDriveFiles.map((f) => f.name).join(', ')}) dari Google Drive? Tindakan ini tidak dapat dibatalkan.`
            : `Apakah Anda yakin ingin menghapus "${confirmDeleteDriveFiles?.[0]?.name}" secara permanen dari Google Drive? Tindakan ini tidak dapat dibatalkan.`
        }
      />
    </div>
  );
};
