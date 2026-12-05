import React from 'react';
import {
  Edit3,
  Folder,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  Layers,
  Trash2,
} from 'lucide-react';
import {
  type FolderFilterValue,
  getProjectFolderColorStyle,
} from '../../utils/projectFolders';
import type { ProjectFolder } from '../../types/erp';

interface ProjectFolderStripProps {
  folders: ProjectFolder[];
  counts: {
    total: number;
    uncategorized: number;
    byFolderId: Record<string, number>;
  };
  selectedFolder: FolderFilterValue;
  onSelectFolder: (value: FolderFilterValue) => void;
  canManage: boolean;
  draggingProjectId: string | null;
  dragOverTarget: string | null;
  onDragOverTarget: (target: string | null) => void;
  onDropOnTarget: (targetFolderId: string, projectId: string) => void;
  onOpenAddFolder: () => void;
  onOpenEditFolder: (folder: ProjectFolder) => void;
  onRequestDeleteFolder: (folder: ProjectFolder) => void;
}

export const ProjectFolderStrip: React.FC<ProjectFolderStripProps> = ({
  folders,
  counts,
  selectedFolder,
  onSelectFolder,
  canManage,
  draggingProjectId,
  dragOverTarget,
  onDragOverTarget,
  onDropOnTarget,
  onOpenAddFolder,
  onOpenEditFolder,
  onRequestDeleteFolder,
}) => {
  const handleDragOver = (e: React.DragEvent<HTMLElement>, targetId: string) => {
    if (!canManage) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTarget !== targetId) {
      onDragOverTarget(targetId);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLElement>, targetId: string) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && dragOverTarget === targetId) {
      onDragOverTarget(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>, targetFolderId: string) => {
    if (!canManage) return;
    e.preventDefault();
    const droppedProjectId = e.dataTransfer.getData('text/plain') || draggingProjectId;
    onDragOverTarget(null);
    if (droppedProjectId) {
      onDropOnTarget(targetFolderId, droppedProjectId);
    }
  };

  return (
    <section
      aria-label="Folder Proyek"
      className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderKanban className="w-4 h-4 text-sky-400" />
          <h2 className="text-[12.5px] font-semibold text-white">Folder Kategori Proyek</h2>
          <span className="text-[11px] text-slate-400 font-mono tabular-nums">
            ({folders.length} folder)
          </span>
        </div>
        {canManage && (
          <p className="text-[11px] text-slate-400">
            {folders.length > 0
              ? 'Seret baris proyek ke folder di bawah atau pilih pada kolom Folder untuk memindahkan proyek.'
              : 'Buat folder untuk mengelompokkan proyek sesuai kategori Anda.'}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-stretch gap-2">
        {/* All Projects */}
        <button
          type="button"
          onClick={() => onSelectFolder('ALL')}
          aria-pressed={selectedFolder === 'ALL'}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-[7px] border text-[12px] transition-colors ${
            selectedFolder === 'ALL'
              ? 'bg-[#EA7818] text-white border-[#EA7818] font-semibold'
              : 'bg-[#041526] text-slate-200 border-sky-400/15 hover:border-sky-400/40'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>Semua Proyek</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10.5px] font-mono tabular-nums ${
              selectedFolder === 'ALL' ? 'bg-black/20 text-white' : 'bg-white/5 text-slate-300'
            }`}
          >
            {counts.total}
          </span>
        </button>

        {/* Uncategorized / Tanpa Folder (also drop target) */}
        <div
          data-testid="folder-drop-UNCATEGORIZED"
          onDragOver={(e) => handleDragOver(e, 'UNCATEGORIZED')}
          onDragLeave={(e) => handleDragLeave(e, 'UNCATEGORIZED')}
          onDrop={(e) => handleDrop(e, '')}
          className={`inline-flex items-center rounded-[7px] border transition-all ${
            dragOverTarget === 'UNCATEGORIZED'
              ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/35'
              : selectedFolder === 'UNCATEGORIZED'
                ? 'bg-[#0E2B48] border-sky-400/60 text-white'
                : 'bg-[#041526] border-sky-400/15 hover:border-sky-400/40 text-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectFolder('UNCATEGORIZED')}
            aria-pressed={selectedFolder === 'UNCATEGORIZED'}
            className="inline-flex items-center gap-2 px-3 py-2 text-[12px] text-left"
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className={selectedFolder === 'UNCATEGORIZED' ? 'font-semibold text-white' : ''}>
              Tanpa Folder
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-300 text-[10.5px] font-mono tabular-nums">
              {counts.uncategorized}
            </span>
          </button>
        </div>

        {/* User-defined Folders */}
        {folders.map((folder) => {
          const isSelected = selectedFolder === folder.id;
          const isDragOver = dragOverTarget === folder.id;
          const colorStyle = getProjectFolderColorStyle(folder.color);
          const count = counts.byFolderId[folder.id] || 0;

          return (
            <div
              key={folder.id}
              data-testid={`folder-drop-${folder.id}`}
              onDragOver={(e) => handleDragOver(e, folder.id)}
              onDragLeave={(e) => handleDragLeave(e, folder.id)}
              onDrop={(e) => handleDrop(e, folder.id)}
              className={`inline-flex items-center rounded-[7px] border transition-all ${
                isDragOver
                  ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/35'
                  : isSelected
                    ? 'bg-[#0E2B48] border-amber-400/70 text-white'
                    : 'bg-[#041526] border-sky-400/15 hover:border-sky-400/40 text-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectFolder(folder.id)}
                aria-pressed={isSelected}
                className="inline-flex items-center gap-2 pl-3 pr-2 py-2 text-[12px] text-left"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${colorStyle.dotClass}`} />
                <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className={isSelected ? 'font-semibold text-white' : ''}>{folder.name}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-300 text-[10.5px] font-mono tabular-nums">
                  {count}
                </span>
              </button>

              {canManage && (
                <div className="inline-flex items-center pr-1.5 gap-0.5 border-l border-sky-400/10 pl-1">
                  <button
                    type="button"
                    onClick={() => onOpenEditFolder(folder)}
                    aria-label={`Edit folder ${folder.name}`}
                    className="p-1 rounded text-slate-400 hover:text-amber-300 hover:bg-amber-500/15 transition-colors"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteFolder(folder)}
                    aria-label={`Hapus folder ${folder.name}`}
                    className="p-1 rounded text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {canManage && (
          <button
            type="button"
            onClick={onOpenAddFolder}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] border border-dashed border-sky-400/35 hover:border-amber-400/70 bg-[#041526]/60 hover:bg-[#0C2540] text-sky-300 hover:text-amber-300 text-[12px] font-medium transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Buat Folder</span>
          </button>
        )}
      </div>
    </section>
  );
};
