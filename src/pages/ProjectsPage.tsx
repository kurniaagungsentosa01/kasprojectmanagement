import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Building2,
  Check,
  Edit3,
  Eye,
  GripVertical,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { formatMonthYear, formatRupiah } from '../utils/calculations';
import {
  buildFolderMap,
  computeFolderCounts,
  filterProjectsByFolder,
  type FolderFilterValue,
  getProjectFolderColorStyle,
  PROJECT_FOLDER_COLORS,
  sortProjectFolders,
  validateProjectFolderName,
} from '../utils/projectFolders';
import { ConfirmDialog, EmptyState, Modal, ProgressBar, StatusBadge } from '../components/ui/CommonUI';
import { ProjectFolderStrip } from '../components/projects/ProjectFolderStrip';
import type { Project, ProjectFolder, ProjectFolderColor, ProjectStatus } from '../types/erp';

const STATUS_OPTIONS: ProjectStatus[] = ['Planning', 'On Track', 'Warning', 'Critical', 'Completed', 'On Hold'];
const IMAGE_PRESETS = [
  '/src/assets/images/project_gedung_kantor_1795451764028.jpg',
  '/src/assets/images/project_rumah_tinggal_1795451763555.jpg',
  '/src/assets/images/project_gudang_industri_1795451764170.jpg',
  '/src/assets/images/project_fasilitas_produksi_1795451764066.jpg',
  '/src/assets/images/project_aula_serbaguna_1795451762803.jpg',
];

export const ProjectsPage: React.FC = () => {
  const {
    projects,
    projectFolders,
    projectStatusFilter,
    setProjectStatusFilter,
    navigate,
    canWrite,
    addProject,
    updateProject,
    deleteProject,
    addProjectFolder,
    updateProjectFolder,
    deleteProjectFolder,
    moveProjectToFolder,
  } = useAppStore();
  const canModifyProjects = canWrite('projects');

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'contractValue' | 'progress'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [folderFilter, setFolderFilter] = useState<FolderFilterValue>('ALL');
  const [draggingProjectId, setDraggingProjectId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null);

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<ProjectFolder | null>(null);
  const [folderFormName, setFolderFormName] = useState('');
  const [folderFormColor, setFolderFormColor] = useState<ProjectFolderColor>('sky');
  const [folderFormError, setFolderFormError] = useState('');
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState<ProjectFolder | null>(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    client: '',
    location: '',
    contractValue: '',
    actualCost: '0',
    progress: '0',
    startDate: '2025-05-01',
    endDate: '2025-12-31',
    projectManager: 'Fajar Ardianto',
    status: 'On Track' as ProjectStatus,
    folderId: '',
    description: '',
    imageUrl: IMAGE_PRESETS[0],
  });
  const [formError, setFormError] = useState('');

  const sortedFolders = useMemo(() => sortProjectFolders(projectFolders), [projectFolders]);
  const folderMap = useMemo(() => buildFolderMap(sortedFolders), [sortedFolders]);
  const folderCounts = useMemo(
    () => computeFolderCounts(projects, sortedFolders),
    [projects, sortedFolders]
  );

  // Reset folder filter to ALL if selected custom folder no longer exists
  useEffect(() => {
    if (
      folderFilter !== 'ALL' &&
      folderFilter !== 'UNCATEGORIZED' &&
      !folderMap[folderFilter]
    ) {
      setFolderFilter('ALL');
    }
  }, [folderFilter, folderMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const byFolder = filterProjectsByFolder(projects, folderFilter, sortedFolders);
    return byFolder
      .filter((p) => {
        const matchesStatus =
          projectStatusFilter === 'All' ||
          p.status === projectStatusFilter ||
          (projectStatusFilter === 'On Track' && (p.status === 'On Track' || p.status === 'Completed' || p.status === 'Planning')) ||
          (projectStatusFilter === 'Warning' && (p.status === 'Warning' || p.status === 'On Hold'));
        const matchesQuery =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          p.client.toLowerCase().includes(q);
        return matchesStatus && matchesQuery;
      })
      .sort((a, b) => {
        const valA = a[sortBy];
        const valB = b[sortBy];
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDir === 'asc' ? valA - valB : valB - valA;
        }
        return sortDir === 'asc'
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });
  }, [projects, folderFilter, sortedFolders, projectStatusFilter, search, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openAdd = () => {
    const defaultFolderId =
      folderFilter !== 'ALL' && folderFilter !== 'UNCATEGORIZED' && folderMap[folderFilter]
        ? folderFilter
        : '';
    setEditing(null);
    setForm({
      code: `KAS-25-0${projects.length + 1}`,
      name: '',
      client: '',
      location: '',
      contractValue: '',
      actualCost: '0',
      progress: '0',
      startDate: '2025-05-26',
      endDate: '2025-12-30',
      projectManager: 'Fajar Ardianto',
      status: 'On Track',
      folderId: defaultFolderId,
      description: '',
      imageUrl: IMAGE_PRESETS[projects.length % IMAGE_PRESETS.length],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setForm({
      code: p.code,
      name: p.name,
      client: p.client,
      location: p.location,
      contractValue: String(p.contractValue),
      actualCost: String(p.actualCost),
      progress: String(p.progress),
      startDate: p.startDate,
      endDate: p.endDate,
      projectManager: p.projectManager,
      status: p.status,
      folderId: p.folderId && folderMap[p.folderId] ? p.folderId : '',
      description: p.description || '',
      imageUrl: p.imageUrl || IMAGE_PRESETS[0],
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim() || !form.client.trim() || !form.location.trim()) {
      setFormError('Kode, Nama Proyek, Klien, dan Lokasi wajib diisi.');
      return;
    }
    const contractValue = Number(form.contractValue);
    if (!Number.isFinite(contractValue) || contractValue <= 0) {
      setFormError('Nilai Kontrak harus lebih besar dari 0.');
      return;
    }

    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      client: form.client.trim(),
      location: form.location.trim(),
      contractValue,
      actualCost: Math.max(0, Number(form.actualCost) || 0),
      progress: Math.min(100, Math.max(0, Number(form.progress) || 0)),
      startDate: form.startDate,
      endDate: form.endDate,
      projectManager: form.projectManager.trim() || 'Fajar Ardianto',
      status: form.status,
      folderId: form.folderId.trim(),
      description: form.description.trim(),
      imageUrl: form.imageUrl,
    };

    if (editing) {
      await updateProject(editing.id, payload);
    } else {
      await addProject(payload);
    }
    setModalOpen(false);
  };

  const openAddFolder = () => {
    setEditingFolder(null);
    setFolderFormName('');
    setFolderFormColor('sky');
    setFolderFormError('');
    setFolderModalOpen(true);
  };

  const openEditFolder = (folder: ProjectFolder) => {
    setEditingFolder(folder);
    setFolderFormName(folder.name);
    setFolderFormColor(folder.color || 'sky');
    setFolderFormError('');
    setFolderModalOpen(true);
  };

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProjectFolderName(
      folderFormName,
      projectFolders,
      editingFolder?.id
    );
    if (!validation.valid) {
      setFolderFormError(validation.error || 'Nama folder tidak valid.');
      return;
    }

    if (editingFolder) {
      const ok = await updateProjectFolder(editingFolder.id, {
        name: validation.normalized,
        color: folderFormColor,
      });
      if (ok) setFolderModalOpen(false);
    } else {
      const created = await addProjectFolder(validation.normalized, folderFormColor);
      if (created) setFolderModalOpen(false);
    }
  };

  const toggleSort = (col: 'name' | 'contractValue' | 'progress') => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const activeFolderObj =
    folderFilter !== 'ALL' && folderFilter !== 'UNCATEGORIZED' ? folderMap[folderFilter] : undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">Manajemen Proyek</h1>
          <p className="text-[12.5px] text-slate-400">
            Kelompokkan proyek ke folder kategori Anda, pantau nilai kontrak, progres fisik, dan status.
          </p>
        </div>
        {canModifyProjects && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12.5px] font-semibold transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <Plus className="w-4 h-4" />
            Tambah Proyek
          </button>
        )}
      </div>

      {/* Folder Organizer & Drag-and-Drop Targets */}
      <ProjectFolderStrip
        folders={sortedFolders}
        counts={folderCounts}
        selectedFolder={folderFilter}
        onSelectFolder={(val) => {
          setFolderFilter(val);
          setPage(1);
        }}
        canManage={canModifyProjects}
        draggingProjectId={draggingProjectId}
        dragOverTarget={dragOverTarget}
        onDragOverTarget={setDragOverTarget}
        onDropOnTarget={(targetFolderId, projectId) => {
          void moveProjectToFolder(projectId, targetFolderId);
          setDraggingProjectId(null);
        }}
        onOpenAddFolder={openAddFolder}
        onOpenEditFolder={openEditFolder}
        onRequestDeleteFolder={(folder) => setConfirmDeleteFolder(folder)}
      />

      {/* Filter & Search Bar */}
      <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode, nama proyek, klien, lokasi..."
            className="w-full pl-9 pr-3 py-1.5 text-[12.5px] bg-[#041526] border border-sky-400/20 rounded-[6px] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...STATUS_OPTIONS].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setProjectStatusFilter(st);
                setPage(1);
              }}
              className={`px-2.5 py-1 text-[11.5px] font-medium rounded-[6px] border transition-colors ${
                projectStatusFilter === st
                  ? 'bg-[#EA7818] text-white border-[#EA7818]'
                  : 'bg-[#041526] text-slate-300 border-sky-400/15 hover:border-sky-400/40'
              }`}
            >
              {st === 'All' ? 'Semua' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {paginated.length === 0 ? (
        <EmptyState
          title={
            activeFolderObj
              ? `Folder "${activeFolderObj.name}" Masih Kosong`
              : folderFilter === 'UNCATEGORIZED'
                ? 'Semua Proyek Sudah Masuk Folder'
                : 'Tidak Ada Proyek Ditemukan'
          }
          description={
            activeFolderObj
              ? 'Seret proyek dari folder lain atau pilih folder ini pada kolom Folder untuk memindahkan proyek ke sini.'
              : 'Coba ubah kata kunci pencarian, filter folder, atau filter status proyek.'
          }
          actionLabel={
            folderFilter !== 'ALL'
              ? 'Lihat Semua Proyek'
              : canModifyProjects
                ? 'Tambah Proyek Baru'
                : undefined
          }
          onAction={
            folderFilter !== 'ALL'
              ? () => {
                  setFolderFilter('ALL');
                  setPage(1);
                }
              : canModifyProjects
                ? openAdd
                : undefined
          }
          icon={<Building2 className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-sky-400/15 bg-[#061627] text-[11px] text-slate-400 font-semibold">
                  <th className="py-3 px-3 whitespace-nowrap">Kode</th>
                  <th className="py-3 px-2.5 min-w-[185px]">
                    <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-white">
                      Nama Proyek <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-2.5">Folder</th>
                  <th className="py-3 px-2.5">Klien & Lokasi</th>
                  <th className="py-3 px-2.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('contractValue')} className="inline-flex items-center gap-1 hover:text-white">
                      Nilai Kontrak <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-2.5 w-32">
                    <button type="button" onClick={() => toggleSort('progress')} className="inline-flex items-center gap-1 hover:text-white">
                      Progress <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-2.5 whitespace-nowrap">Periode</th>
                  <th className="py-3 px-2.5">Status</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10 text-[12px]">
                {paginated.map((p) => {
                  const assignedFolder = p.folderId ? folderMap[p.folderId] : undefined;
                  const currentFolderValue = assignedFolder ? assignedFolder.id : '';
                  const isDragging = draggingProjectId === p.id;
                  const folderColor = getProjectFolderColorStyle(assignedFolder?.color);

                  return (
                    <tr
                      key={p.id}
                      data-testid={`project-row-${p.id}`}
                      draggable={canModifyProjects}
                      onDragStart={(e) => {
                        if (!canModifyProjects) return;
                        setDraggingProjectId(p.id);
                        e.dataTransfer.setData('text/plain', p.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggingProjectId(null);
                        setDragOverTarget(null);
                      }}
                      className={`hover:bg-[#0C2540]/60 transition-colors ${
                        isDragging ? 'opacity-50 bg-[#0C2540]/80' : ''
                      }`}
                    >
                      <td className="py-3 px-3 font-mono text-[11.5px] text-sky-400 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canModifyProjects && (
                            <span
                              title="Seret ke folder di atas untuk memindahkan proyek"
                              className="text-slate-500 hover:text-amber-400 cursor-grab active:cursor-grabbing"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                          )}
                          <span>{p.code}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2.5">
                        <button
                          type="button"
                          onClick={() => navigate('project-detail', p.id)}
                          className="flex items-center gap-2.5 text-left group"
                        >
                          <div className="w-10 h-7 rounded-[5px] bg-[#041526] border border-sky-400/20 overflow-hidden shrink-0">
                            {p.imageUrl && (
                              <img src={p.imageUrl} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-white group-hover:text-amber-400 transition-colors">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-400">PM: {p.projectManager}</div>
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-2.5">
                        {canModifyProjects ? (
                          <select
                            aria-label={`Pindahkan folder ${p.name}`}
                            value={currentFolderValue}
                            onChange={(e) => void moveProjectToFolder(p.id, e.target.value)}
                            className="max-w-[145px] px-2 py-1 rounded-[5px] bg-[#041526] border border-sky-400/20 text-[11.5px] text-slate-200 focus:outline-none focus:border-amber-400/60"
                          >
                            <option value="">Tanpa Folder</option>
                            {sortedFolders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        ) : assignedFolder ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] border text-[11px] font-medium ${folderColor.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${folderColor.dotClass}`} />
                            {assignedFolder.name}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">Tanpa Folder</span>
                        )}
                      </td>
                      <td className="py-3 px-2.5">
                        <div className="text-slate-200">{p.client}</div>
                        <div className="text-[11px] text-slate-400">{p.location}</div>
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {formatRupiah(p.contractValue)}
                      </td>
                      <td className="py-3 px-2.5">
                        <ProgressBar
                          value={p.progress}
                          color={p.status === 'Critical' ? 'red' : p.status === 'Warning' ? 'orange' : 'green'}
                          showLabel
                        />
                      </td>
                      <td className="py-3 px-2.5 text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                        {formatMonthYear(p.startDate)} – {formatMonthYear(p.endDate)}
                      </td>
                      <td className="py-3 px-2.5">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => navigate('project-detail', p.id)}
                            aria-label={`Detail ${p.name}`}
                            className="p-1.5 rounded-[5px] text-sky-400 hover:bg-sky-500/15"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canModifyProjects && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                aria-label={`Edit ${p.name}`}
                                className="p-1.5 rounded-[5px] text-amber-400 hover:bg-amber-500/15"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(p)}
                                aria-label={`Hapus ${p.name}`}
                                className="p-1.5 rounded-[5px] text-rose-400 hover:bg-rose-500/15"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-sky-400/15 flex items-center justify-between text-[12px] text-slate-400">
            <span>
              Menampilkan {paginated.length} dari {filtered.length} proyek
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 rounded-[5px] border border-sky-400/20 disabled:opacity-40 hover:bg-white/5 text-slate-200"
              >
                Prev
              </button>
              <span className="px-2 tabular-nums text-white">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 rounded-[5px] border border-sky-400/20 disabled:opacity-40 hover:bg-white/5 text-slate-200"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Project Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Proyek' : 'Tambah Proyek Baru'}
        subtitle="Isi detail kontrak, folder kategori, dan jadwal pelaksanaan proyek."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 text-[12.5px]">
          {formError && (
            <div className="p-2.5 rounded-[6px] bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[12px]">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kode Proyek *</label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="KAS-25-009"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nama Proyek *</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="Pembangunan Ruko 4 Lantai"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Klien *</label>
              <input
                value={form.client}
                onChange={(e) => setForm({ ...form, client: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="PT Mitra Utama"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Lokasi *</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="Jl. Sudirman, Jakarta"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nilai Kontrak (Rp) *</label>
              <input
                type="number"
                value={form.contractValue}
                onChange={(e) => setForm({ ...form, contractValue: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
                placeholder="5000000000"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Biaya Aktual (Rp)</label>
              <input
                type="number"
                value={form.actualCost}
                onChange={(e) => setForm({ ...form, actualCost: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tanggal Selesai</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Project Manager</label>
              <input
                value={form.projectManager}
                onChange={(e) => setForm({ ...form, projectManager: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Status Proyek</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Folder Kategori</label>
              <select
                value={form.folderId}
                onChange={(e) => setForm({ ...form, folderId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="">Tanpa Folder</option>
                {sortedFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Progress Fisik (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.progress}
                onChange={(e) => setForm({ ...form, progress: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Deskripsi Pekerjaan</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              placeholder="Lingkup pekerjaan struktur, arsitektur, dan MEP..."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300 hover:bg-white/5"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] text-white font-semibold"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Proyek'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Folder Modal */}
      <Modal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        title={editingFolder ? 'Edit Folder Proyek' : 'Buat Folder Proyek Baru'}
        subtitle="Kelompokkan proyek berdasarkan klien, jenis pekerjaan, atau wilayah."
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void handleFolderSubmit(e)} className="space-y-4 text-[12.5px]">
          {folderFormError && (
            <div className="p-2.5 rounded-[6px] bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[12px]">
              {folderFormError}
            </div>
          )}

          <div>
            <label htmlFor="folder-name-input" className="block text-[11px] text-slate-400 mb-1">
              Nama Folder *
            </label>
            <input
              id="folder-name-input"
              value={folderFormName}
              onChange={(e) => {
                setFolderFormName(e.target.value);
                if (folderFormError) setFolderFormError('');
              }}
              maxLength={80}
              placeholder="Misal: Proyek Pemerintah, Swasta, Gedung..."
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white focus:outline-none focus:border-amber-400/60"
            />
          </div>

          <div>
            <span className="block text-[11px] text-slate-400 mb-1.5">Warna Penanda Folder</span>
            <div className="grid grid-cols-3 gap-2">
              {PROJECT_FOLDER_COLORS.map((c) => {
                const active = folderFormColor === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setFolderFormColor(c.key)}
                    aria-pressed={active}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-[6px] border text-[11.5px] transition-colors ${
                      active
                        ? 'bg-[#0E2B48] border-amber-400 text-white font-semibold'
                        : 'bg-[#041526] border-sky-400/15 text-slate-300 hover:border-sky-400/40'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${c.dotClass}`} />
                      <span className="truncate">{c.label}</span>
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFolderModalOpen(false)}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300 hover:bg-white/5"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] text-white font-semibold"
            >
              {editingFolder ? 'Simpan Perubahan' : 'Simpan Folder'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) void deleteProject(confirmDelete.id).catch(() => undefined);
          setConfirmDelete(null);
        }}
        title="Hapus Proyek"
        message={`Apakah Anda yakin ingin menghapus proyek "${confirmDelete?.name}"? Tindakan ini tidak dapat dibatalkan.`}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteFolder)}
        onCancel={() => setConfirmDeleteFolder(null)}
        onConfirm={() => {
          if (confirmDeleteFolder) {
            if (folderFilter === confirmDeleteFolder.id) setFolderFilter('ALL');
            void deleteProjectFolder(confirmDeleteFolder.id).catch(() => undefined);
          }
          setConfirmDeleteFolder(null);
        }}
        title="Hapus Folder Proyek"
        message={`Hapus folder "${confirmDeleteFolder?.name}"? Proyek di dalam folder ini tidak akan terhapus dan otomatis dipindahkan ke Tanpa Folder.`}
      />
    </div>
  );
};
