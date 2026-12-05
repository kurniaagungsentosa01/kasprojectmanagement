import React, { useMemo, useRef, useState } from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  Link2,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { calculateAhspTotal, calculateBackupVolume, calculateRabTotal, formatRupiah } from '../utils/calculations';
import {
  buildAvailableRabCategories,
  columnIndexToLetter,
  detectRabCatalogLayout,
  filterRabCatalog,
  parseRabCatalogMatrix,
  type RabCatalogColumnMapping,
} from '../utils/rabCatalog';
import {
  detectRabImportLayout,
  parseRabImportMatrix,
  type RabExcelColumnMapping,
} from '../utils/rabExcelImport';
import {
  exportRabCatalogTemplate,
  exportTableToPdf,
  exportToExcel,
  inspectRabCatalogWorkbook,
  inspectRabImportWorkbook,
  type RabCatalogWorkbookInspection,
  type RabImportWorkbookInspection,
} from '../utils/exporters';
import { ConfirmDialog, Modal } from '../components/ui/CommonUI';
import {
  DEFAULT_RAB_CATEGORIES,
  type AhspItem,
  type BackupVolume,
  type RabCatalogItem,
  type RabCategory,
  type RabItem,
} from '../types/erp';

export const RabPage: React.FC = () => {
  const {
    activeRoute,
    navigate,
    projects,
    rabItems,
    rabCategories,
    rabCatalogItems,
    backupVolumes,
    ahspItems,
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
    pushToast,
  } = useAppStore();

  const [selectedProject, setSelectedProject] = useState<string>(projects[0]?.id || 'all');
  const [rabModalOpen, setRabModalOpen] = useState(false);
  const [editingRab, setEditingRab] = useState<RabItem | null>(null);
  const [confirmDeleteRab, setConfirmDeleteRab] = useState<RabItem | null>(null);
  const [confirmDeleteAllRab, setConfirmDeleteAllRab] = useState(false);
  const [deletingAllRab, setDeletingAllRab] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [inlineAddCategoryOpen, setInlineAddCategoryOpen] = useState(false);
  const [inlineCategoryInput, setInlineCategoryInput] = useState('');
  const [bvModalOpen, setBvModalOpen] = useState(false);
  const [ahspModalOpen, setAhspModalOpen] = useState(false);
  const [editingAhsp, setEditingAhsp] = useState<AhspItem | null>(null);
  const [confirmDeleteAhsp, setConfirmDeleteAhsp] = useState<AhspItem | null>(null);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [confirmClearCatalog, setConfirmClearCatalog] = useState(false);
  const [catalogImportMode, setCatalogImportMode] = useState<'replace' | 'append'>('replace');
  const [catalogImporting, setCatalogImporting] = useState(false);
  const [catalogPickerOpen, setCatalogPickerOpen] = useState(true);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogManageSearch, setCatalogManageSearch] = useState('');
  const [previewShowAll, setPreviewShowAll] = useState(false);
  const [manageShowAll, setManageShowAll] = useState(false);
  const [pickerLimit, setPickerLimit] = useState(100);
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<RabCatalogItem | null>(null);
  const [ahspLinkOpen, setAhspLinkOpen] = useState(false);
  const [importDraft, setImportDraft] = useState<{
    inspection: RabCatalogWorkbookInspection;
    sheetIndex: number;
    headerRowIndex: number;
    dataStartRowIndex: number;
    mapping: RabCatalogColumnMapping;
  } | null>(null);
  const [rabImporting, setRabImporting] = useState(false);
  const [rabPreviewShowAll, setRabPreviewShowAll] = useState(false);
  const [rabImportDraft, setRabImportDraft] = useState<{
    inspection: RabImportWorkbookInspection;
    targetProjectId: string;
    sheetIndex: number;
    headerRowIndex: number;
    dataStartRowIndex: number;
    mapping: RabExcelColumnMapping;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const catalogFileInputRef = useRef<HTMLInputElement>(null);

  const [ahspForm, setAhspForm] = useState({
    code: '',
    description: '',
    laborCost: '0',
    materialCost: '0',
    equipmentCost: '0',
  });

  const [rabForm, setRabForm] = useState({
    projectId: projects[0]?.id || '',
    code: '',
    category: 'Struktur' as RabCategory,
    description: '',
    volume: '10',
    unit: 'm3',
    unitPrice: '1000000',
    realizedCost: '0',
  });

  const [bvForm, setBvForm] = useState({
    projectId: projects[0]?.id || '',
    rabItemId: '',
    code: '',
    category: 'Struktur',
    description: '',
    length: '1',
    width: '1',
    height: '1',
    count: '1',
    formula: 'P x L x T x Jml',
    unit: 'm3',
    notes: '',
  });

  const filteredRabs = useMemo(
    () => (selectedProject === 'all' ? rabItems : rabItems.filter((r) => r.projectId === selectedProject)),
    [rabItems, selectedProject]
  );

  const filteredBvs = useMemo(
    () => (selectedProject === 'all' ? backupVolumes : backupVolumes.filter((b) => b.projectId === selectedProject)),
    [backupVolumes, selectedProject]
  );

  const availableCategories = useMemo(
    () =>
      buildAvailableRabCategories(
        rabCategories.map((c) => c.name),
        rabItems
      ),
    [rabCategories, rabItems]
  );

  const groupedByCategory = useMemo(() => {
    return availableCategories
      .map((cat) => {
        const items = filteredRabs.filter((r) => r.category === cat);
        const subtotal = items.reduce((s, i) => s + i.totalPrice, 0);
        return { category: cat, items, subtotal };
      })
      .filter((g) => g.items.length > 0);
  }, [availableCategories, filteredRabs]);

  const grandTotal = useMemo(
    () => filteredRabs.reduce((s, i) => s + i.totalPrice, 0),
    [filteredRabs]
  );

  const liveTotalPreview = calculateRabTotal(Number(rabForm.volume), Number(rabForm.unitPrice));
  const liveAhspPreview = calculateAhspTotal(
    Number(ahspForm.laborCost),
    Number(ahspForm.materialCost),
    Number(ahspForm.equipmentCost)
  );
  const liveBvPreview = calculateBackupVolume(
    Number(bvForm.length),
    Number(bvForm.width),
    Number(bvForm.height),
    Number(bvForm.count),
    bvForm.formula
  );

  const openAddAhsp = () => {
    setEditingAhsp(null);
    setAhspForm({
      code: `AHS-${String(ahspItems.length + 1).padStart(2, '0')}`,
      description: '',
      laborCost: '0',
      materialCost: '0',
      equipmentCost: '0',
    });
    setAhspModalOpen(true);
  };

  const openEditAhsp = (item: AhspItem) => {
    setEditingAhsp(item);
    setAhspForm({
      code: item.code,
      description: item.description,
      laborCost: String(item.laborCost),
      materialCost: String(item.materialCost),
      equipmentCost: String(item.equipmentCost),
    });
    setAhspModalOpen(true);
  };

  const handleSaveAhsp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ahspForm.description.trim()) return;
    const payload = {
      code: (ahspForm.code.trim() || `AHS-${ahspItems.length + 1}`).slice(0, 40),
      description: ahspForm.description.trim().slice(0, 300),
      laborCost: Math.max(0, Number(ahspForm.laborCost) || 0),
      materialCost: Math.max(0, Number(ahspForm.materialCost) || 0),
      equipmentCost: Math.max(0, Number(ahspForm.equipmentCost) || 0),
    };
    if (editingAhsp) {
      await updateAhspItem(editingAhsp.id, payload);
    } else {
      await addAhspItem(payload);
    }
    setAhspModalOpen(false);
  };

  const liveCatalogSearch = useMemo(
    () => filterRabCatalog(rabCatalogItems, catalogSearch, pickerLimit),
    [catalogSearch, pickerLimit, rabCatalogItems]
  );

  const manageCatalogSearch = useMemo(
    () =>
      filterRabCatalog(
        rabCatalogItems,
        catalogManageSearch,
        manageShowAll ? Math.max(rabCatalogItems.length, 5000) : 200
      ),
    [catalogManageSearch, manageShowAll, rabCatalogItems]
  );

  const draftSheet = useMemo(() => {
    if (!importDraft) return null;
    return importDraft.inspection.sheets[importDraft.sheetIndex] ?? null;
  }, [importDraft]);

  const draftColumnOptions = useMemo(() => {
    if (!draftSheet || !importDraft) return [];
    const matrix = draftSheet.matrix;
    const maxCols = matrix.slice(0, 60).reduce((m, row) => Math.max(m, Array.isArray(row) ? row.length : 0), 0);
    const headerRow =
      importDraft.headerRowIndex >= 0 && Array.isArray(matrix[importDraft.headerRowIndex])
        ? matrix[importDraft.headerRowIndex]
        : [];
    return Array.from({ length: maxCols }, (_, colIdx) => {
      const header = String(headerRow[colIdx] ?? '').replace(/\s+/g, ' ').trim();
      let sample = '';
      for (let r = Math.max(0, importDraft.dataStartRowIndex); r < Math.min(matrix.length, importDraft.dataStartRowIndex + 15); r++) {
        const val = String((Array.isArray(matrix[r]) ? matrix[r][colIdx] : '') ?? '').trim();
        if (val) {
          sample = val;
          break;
        }
      }
      return {
        index: colIdx,
        letter: columnIndexToLetter(colIdx),
        header: header || `Kolom ${columnIndexToLetter(colIdx)}`,
        sample,
      };
    });
  }, [draftSheet, importDraft]);

  const draftPreviewItems = useMemo(() => {
    if (!draftSheet || !importDraft) return [];
    return parseRabCatalogMatrix(draftSheet.matrix, importDraft.inspection.fileName, {
      headerRowIndex: importDraft.headerRowIndex,
      dataStartRowIndex: importDraft.dataStartRowIndex,
      mapping: importDraft.mapping,
    });
  }, [draftSheet, importDraft]);

  const draftNonZeroPriceCount = useMemo(
    () => draftPreviewItems.filter((item) => item.unitPrice > 0).length,
    [draftPreviewItems]
  );

  const rabDraftSheet = useMemo(() => {
    if (!rabImportDraft) return null;
    return rabImportDraft.inspection.sheets[rabImportDraft.sheetIndex] ?? null;
  }, [rabImportDraft]);

  const rabDraftColumnOptions = useMemo(() => {
    if (!rabDraftSheet || !rabImportDraft) return [];
    const matrix = rabDraftSheet.matrix;
    const maxCols = matrix.slice(0, 60).reduce((m, row) => Math.max(m, Array.isArray(row) ? row.length : 0), 0);
    const headerRow =
      rabImportDraft.headerRowIndex >= 0 && Array.isArray(matrix[rabImportDraft.headerRowIndex])
        ? matrix[rabImportDraft.headerRowIndex]
        : [];
    return Array.from({ length: maxCols }, (_, colIdx) => {
      const header = String(headerRow[colIdx] ?? '').replace(/\s+/g, ' ').trim();
      let sample = '';
      for (
        let r = Math.max(0, rabImportDraft.dataStartRowIndex);
        r < Math.min(matrix.length, rabImportDraft.dataStartRowIndex + 15);
        r++
      ) {
        const val = String((Array.isArray(matrix[r]) ? matrix[r][colIdx] : '') ?? '').trim();
        if (val) {
          sample = val;
          break;
        }
      }
      return {
        index: colIdx,
        letter: columnIndexToLetter(colIdx),
        header: header || `Kolom ${columnIndexToLetter(colIdx)}`,
        sample,
      };
    });
  }, [rabDraftSheet, rabImportDraft]);

  const rabDraftParsed = useMemo(() => {
    if (!rabDraftSheet || !rabImportDraft) {
      return {
        items: [],
        stats: {
          totalRowsScanned: 0,
          validCount: 0,
          skippedEmptyRows: 0,
          skippedSectionRows: 0,
          skippedSummaryRows: 0,
          skippedRepeatedHeaderRows: 0,
          skippedInvalidRows: 0,
        },
      };
    }
    return parseRabImportMatrix(rabDraftSheet.matrix, {
      headerRowIndex: rabImportDraft.headerRowIndex,
      dataStartRowIndex: rabImportDraft.dataStartRowIndex,
      mapping: rabImportDraft.mapping,
      availableCategories,
    });
  }, [availableCategories, rabDraftSheet, rabImportDraft]);

  const rabDraftTotalBudget = useMemo(
    () => rabDraftParsed.items.reduce((sum, item) => sum + calculateRabTotal(item.volume, item.unitPrice), 0),
    [rabDraftParsed.items]
  );

  const openAddRab = () => {
    setEditingRab(null);
    setSelectedCatalogItem(null);
    setCatalogSearch('');
    setPickerLimit(100);
    setCatalogPickerOpen(true);
    setAhspLinkOpen(false);
    setInlineAddCategoryOpen(false);
    setInlineCategoryInput('');
    setRabForm({
      projectId: selectedProject === 'all' ? projects[0]?.id || '' : selectedProject,
      code: `ITM-${filteredRabs.length + 1}`,
      category: 'Struktur',
      description: '',
      volume: '1',
      unit: 'm3',
      unitPrice: '0',
      realizedCost: '0',
    });
    setRabModalOpen(true);
  };

  const openEditRab = (item: RabItem) => {
    setEditingRab(item);
    setSelectedCatalogItem(null);
    setCatalogSearch('');
    setCatalogPickerOpen(false);
    setAhspLinkOpen(false);
    setInlineAddCategoryOpen(false);
    setInlineCategoryInput('');
    setRabForm({
      projectId: item.projectId,
      code: item.code,
      category: item.category,
      description: item.description,
      volume: String(item.volume),
      unit: item.unit,
      unitPrice: String(item.unitPrice),
      realizedCost: String(item.realizedCost),
    });
    setRabModalOpen(true);
  };

  const handleSaveInlineCategory = async () => {
    if (savingCategory) return;
    setSavingCategory(true);
    try {
      const created = await addRabCategory(inlineCategoryInput);
      if (created) {
        setRabForm((prev) => ({ ...prev, category: created }));
        setInlineCategoryInput('');
        setInlineAddCategoryOpen(false);
      }
    } finally {
      setSavingCategory(false);
    }
  };

  const handleSaveCategoryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingCategory) return;
    setSavingCategory(true);
    try {
      const created = await addRabCategory(newCategoryInput);
      if (created) {
        setNewCategoryInput('');
      }
    } finally {
      setSavingCategory(false);
    }
  };

  const handleSelectCatalogItem = (item: RabCatalogItem) => {
    setSelectedCatalogItem(item);
    setRabForm((prev) => ({
      ...prev,
      code: item.code,
      category: item.category,
      description: item.description,
      unit: item.unit,
      unitPrice: String(item.unitPrice),
    }));
    setCatalogPickerOpen(false);
  };

  const handleCatalogExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCatalogImporting(true);
    try {
      const inspection = await inspectRabCatalogWorkbook(file);
      const chosen = inspection.sheets[inspection.recommendedSheetIndex];
      if (!chosen || chosen.matrix.length === 0) {
        pushToast({
          title: 'File Excel Kosong / Tidak Terbaca',
          description: 'Pastikan file memiliki sheet dengan data item RAB.',
          type: 'warning',
        });
        return;
      }
      setPreviewShowAll(false);
      setImportDraft({
        inspection,
        sheetIndex: inspection.recommendedSheetIndex,
        headerRowIndex: chosen.detected.headerRowIndex,
        dataStartRowIndex: chosen.detected.dataStartRowIndex,
        mapping: chosen.detected.mapping,
      });
    } catch {
      pushToast({
        title: 'Gagal Membaca File Excel',
        description: 'Pastikan format file .xlsx, .xls, atau .csv valid.',
        type: 'error',
      });
    } finally {
      setCatalogImporting(false);
    }
  };

  const handleConfirmImportDraft = async () => {
    if (!importDraft || draftPreviewItems.length === 0) return;
    setCatalogImporting(true);
    try {
      await importRabCatalogItems(draftPreviewItems, catalogImportMode);
      setImportDraft(null);
      setCatalogPickerOpen(true);
    } finally {
      setCatalogImporting(false);
    }
  };

  const handleSaveRab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rabForm.description.trim()) return;
    const payload = {
      projectId: rabForm.projectId || projects[0]?.id || '',
      code: rabForm.code.trim() || 'ITEM',
      category: rabForm.category,
      description: rabForm.description.trim(),
      volume: Math.max(0, Number(rabForm.volume) || 0),
      unit: rabForm.unit.trim() || 'ls',
      unitPrice: Math.max(0, Number(rabForm.unitPrice) || 0),
      realizedCost: Math.max(0, Number(rabForm.realizedCost) || 0),
    };
    if (editingRab) {
      await updateRabItem(editingRab.id, payload);
    } else {
      await addRabItem(payload);
    }
    setRabModalOpen(false);
  };

  const handleSaveBv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bvForm.description.trim()) return;
    await addBackupVolume({
      projectId: bvForm.projectId || projects[0]?.id || '',
      rabItemId: bvForm.rabItemId || undefined,
      code: bvForm.code.trim() || `BV-${filteredBvs.length + 1}`,
      category: bvForm.category,
      description: bvForm.description.trim(),
      length: Number(bvForm.length) || 0,
      width: Number(bvForm.width) || 0,
      height: Number(bvForm.height) || 0,
      count: Number(bvForm.count) || 1,
      formula: bvForm.formula,
      unit: bvForm.unit.trim() || 'm3',
      notes: bvForm.notes.trim(),
    });
    setBvModalOpen(false);
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRabImporting(true);
    try {
      const inspection = await inspectRabImportWorkbook(file, availableCategories);
      const chosen = inspection.sheets[inspection.recommendedSheetIndex];
      const hasAnyData = inspection.sheets.some((s) => s.matrix.length > 0);
      if (!chosen || !hasAnyData) {
        pushToast({
          title: 'File Excel Kosong / Tidak Terbaca',
          description: 'Pastikan file memiliki sheet dengan data item RAB yang berisi uraian pekerjaan.',
          type: 'warning',
        });
        return;
      }
      const targetProj = selectedProject === 'all' ? projects[0]?.id || '' : selectedProject;
      setRabPreviewShowAll(false);
      setRabImportDraft({
        inspection,
        targetProjectId: targetProj,
        sheetIndex: inspection.recommendedSheetIndex,
        headerRowIndex: chosen.detected.headerRowIndex,
        dataStartRowIndex: chosen.detected.dataStartRowIndex,
        mapping: chosen.detected.mapping,
      });
    } catch {
      pushToast({
        title: 'Gagal Membaca File Excel',
        description: 'Pastikan format file .xlsx, .xls, atau .csv valid.',
        type: 'error',
      });
    } finally {
      setRabImporting(false);
    }
  };

  const handleConfirmRabImportDraft = async () => {
    if (!rabImportDraft || rabDraftParsed.items.length === 0) return;
    if (!rabImportDraft.targetProjectId) {
      pushToast({
        title: 'Proyek Tujuan Belum Dipilih',
        description: 'Pilih atau buat proyek terlebih dahulu sebelum mengimpor RAB.',
        type: 'warning',
      });
      return;
    }
    setRabImporting(true);
    try {
      await importRabItems(rabImportDraft.targetProjectId, rabDraftParsed.items);
      setRabImportDraft(null);
    } finally {
      setRabImporting(false);
    }
  };

  const handleExportExcel = () => {
    exportToExcel(
      filteredRabs.map((r) => ({
        Kode: r.code,
        'Jenis Pekerjaan': r.category,
        Uraian: r.description,
        Volume: r.volume,
        Satuan: r.unit,
        'Harga Satuan': r.unitPrice,
        'Total Harga': r.totalPrice,
      })),
      'RAB-BOQ-Kurnia-Agung-Sentosa',
      'RAB'
    );
  };

  const handleExportPdf = () => {
    const projName = projects.find((p) => p.id === selectedProject)?.name || 'Semua Proyek';
    exportTableToPdf(
      `RENCANA ANGGARAN BIAYA (RAB) — ${projName}`,
      `Grand Total: ${formatRupiah(grandTotal)}`,
      ['Kode', 'Jenis Pekerjaan', 'Uraian', 'Volume', 'Satuan', 'Harga Satuan', 'Total Harga'],
      filteredRabs.map((r) => [
        r.code,
        r.category,
        r.description,
        r.volume,
        r.unit,
        formatRupiah(r.unitPrice),
        formatRupiah(r.totalPrice),
      ]),
      'RAB-Kurnia-Agung-Sentosa'
    );
  };

  const isBackupTab = activeRoute === 'backup-volume';
  const isAnalisaTab = activeRoute === 'analisa-harga';
  const isBoqTab = activeRoute === 'boq';

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-white">
            {isBackupTab
              ? 'Backup Volume Pekerjaan'
              : isAnalisaTab
              ? 'Analisa Harga Satuan Pekerjaan (AHSP)'
              : isBoqTab
              ? 'Bill of Quantities (BOQ)'
              : 'Rencana Anggaran Biaya (RAB)'}
          </h1>
          <p className="text-[12.5px] text-slate-400">
            Perhitungan volume teknis, harga satuan, subtotal kategori, dan ekspor dokumen kontrak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Proyek RAB"
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="bg-[#081C30] border border-sky-400/20 rounded-[7px] px-3 py-2 text-[12px] text-white"
          >
            <option value="all">Semua Proyek</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {!isBackupTab && !isAnalisaTab && (
            <>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={(e) => void handleExcelUpload(e)} className="hidden" />
              <input
                ref={catalogFileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => void handleCatalogExcelUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:border-sky-400/40 text-[12px]"
              >
                <Tag className="w-3.5 h-3.5 text-sky-400" />
                <span>Kategori</span>
                {rabCategories.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono text-[10.5px]">
                    +{rabCategories.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setCatalogModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/25 text-slate-200 hover:border-sky-400/50 text-[12px]"
              >
                <Database className="w-3.5 h-3.5 text-amber-400" />
                <span>Database Excel</span>
                {rabCatalogItems.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[10.5px]">
                    {rabCatalogItems.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                disabled={rabImporting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:border-sky-400/40 disabled:opacity-50 text-[12px]"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                {rabImporting ? 'Membaca Excel...' : 'Impor Excel'}
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:border-sky-400/40 text-[12px]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Excel
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:border-sky-400/40 text-[12px]"
              >
                <Download className="w-3.5 h-3.5 text-rose-400" />
                PDF
              </button>
              <button
                type="button"
                onClick={openAddRab}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
              >
                <Plus className="w-4 h-4" />
                Tambah Item
              </button>
              {!isBoqTab && (
                <button
                  type="button"
                  disabled={filteredRabs.length === 0 || deletingAllRab}
                  onClick={() => setConfirmDeleteAllRab(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-medium transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  Hapus Semua Item RAB
                </button>
              )}
            </>
          )}

          {isAnalisaTab && (
            <button
              type="button"
              onClick={openAddAhsp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
            >
              <Plus className="w-4 h-4" />
              Tambah Analisa Harga
            </button>
          )}

          {isBackupTab && (
            <button
              type="button"
              onClick={() => setBvModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
            >
              <Plus className="w-4 h-4" />
              Tambah Backup Volume
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {[
          { label: 'RAB', route: 'rab' as const },
          { label: 'BOQ', route: 'boq' as const },
          { label: 'Analisa Harga', route: 'analisa-harga' as const },
          { label: 'Backup Volume', route: 'backup-volume' as const },
        ].map((tab) => (
          <button
            key={tab.route}
            type="button"
            onClick={() => navigate(tab.route)}
            className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium border whitespace-nowrap ${
              activeRoute === tab.route
                ? 'bg-[#EA7818] text-white border-[#EA7818]'
                : 'bg-[#081C30] text-slate-300 border-sky-400/15 hover:border-sky-400/35'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ANALISA HARGA */}
      {isAnalisaTab && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px] text-[12px]">
              <thead>
                <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <th className="py-3 px-4">Kode AHSP</th>
                  <th className="py-3 px-3">Uraian Analisa Pekerjaan</th>
                  <th className="py-3 px-3 text-right">Komponen Upah</th>
                  <th className="py-3 px-3 text-right">Komponen Material</th>
                  <th className="py-3 px-3 text-right">Komponen Alat</th>
                  <th className="py-3 px-4 text-right">Harga Satuan Total</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {ahspItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-[12.5px] text-slate-400">
                      Belum ada data analisa harga satuan pekerjaan. Klik &ldquo;Tambah Analisa Harga&rdquo; untuk menambahkan analisa baru.
                    </td>
                  </tr>
                )}
                {ahspItems.map((a) => (
                  <tr key={a.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-3 px-4 font-mono text-sky-400">{a.code}</td>
                    <td className="py-3 px-3 text-white font-medium">{a.description}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{formatRupiah(a.laborCost)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{formatRupiah(a.materialCost)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{formatRupiah(a.equipmentCost)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-amber-400">
                      {formatRupiah(a.totalUnitPrice)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditAhsp(a)}
                          aria-label={`Edit ${a.code}`}
                          className="p-1.5 rounded-[5px] text-amber-400 hover:bg-amber-500/15"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAhsp(a)}
                          aria-label={`Hapus ${a.code}`}
                          className="p-1.5 rounded-[5px] text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BACKUP VOLUME */}
      {isBackupTab && (
        <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px] text-[12px]">
              <thead>
                <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <th className="py-3 px-3">Kode</th>
                  <th className="py-3 px-3">Jenis Pekerjaan</th>
                  <th className="py-3 px-3">Uraian</th>
                  <th className="py-3 px-2 text-right">P (m)</th>
                  <th className="py-3 px-2 text-right">L (m)</th>
                  <th className="py-3 px-2 text-right">T (m)</th>
                  <th className="py-3 px-2 text-right">Jml</th>
                  <th className="py-3 px-3">Formula</th>
                  <th className="py-3 px-3 text-right">Volume</th>
                  <th className="py-3 px-2">Sat</th>
                  <th className="py-3 px-3">Keterangan</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {filteredBvs.map((b) => (
                  <tr key={b.id} className="hover:bg-[#0C2540]/50">
                    <td className="py-3 px-3 font-mono text-sky-400">{b.code}</td>
                    <td className="py-3 px-3 text-slate-300">{b.category}</td>
                    <td className="py-3 px-3 text-white font-medium">{b.description}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">{b.length}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">{b.width}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">{b.height}</td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">{b.count}</td>
                    <td className="py-3 px-3 font-mono text-[11px] text-amber-400">{b.formula}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-400">{b.volume}</td>
                    <td className="py-3 px-2 text-slate-300">{b.unit}</td>
                    <td className="py-3 px-3 text-slate-400">{b.notes || '-'}</td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {b.rabItemId && (
                          <button
                            type="button"
                            onClick={() => void syncBackupToRab(b)}
                            title="Sinkronkan Volume ke RAB"
                            aria-label={`Sinkronkan ${b.code} ke RAB`}
                            className="p-1.5 rounded-[5px] text-emerald-400 hover:bg-emerald-500/15"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void deleteBackupVolume(b.id)}
                          aria-label={`Hapus ${b.code}`}
                          className="p-1.5 rounded-[5px] text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RAB / BOQ TABLE */}
      {!isBackupTab && !isAnalisaTab && (
        <div className="space-y-3">
          <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px] text-[12px]">
                <thead>
                  <tr className="bg-[#061627] border-b border-sky-400/15 text-slate-400 font-semibold">
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-3">Jenis Pekerjaan</th>
                    <th className="py-3 px-3">Uraian Pekerjaan</th>
                    <th className="py-3 px-3 text-right">Volume</th>
                    <th className="py-3 px-2">Satuan</th>
                    {!isBoqTab && <th className="py-3 px-3 text-right">Harga Satuan</th>}
                    {!isBoqTab && <th className="py-3 px-3 text-right">Total Harga</th>}
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedByCategory.length === 0 && (
                    <tr>
                      <td colSpan={isBoqTab ? 6 : 8} className="py-10 px-4 text-center text-[12.5px] text-slate-400">
                        Belum ada item RAB. Klik &ldquo;Tambah Item&rdquo; atau &ldquo;Impor Excel&rdquo; untuk menambahkan item pekerjaan.
                      </td>
                    </tr>
                  )}
                  {groupedByCategory.map((group) => (
                    <React.Fragment key={group.category}>
                      <tr className="bg-[#0A223B] border-y border-sky-400/15">
                        <td colSpan={isBoqTab ? 6 : 8} className="py-2 px-4 font-semibold text-amber-400 text-[12px]">
                          {group.category}
                        </td>
                      </tr>
                      {group.items.map((item) => (
                        <tr key={item.id} className="border-b border-sky-400/10 hover:bg-[#0C2540]/50">
                          <td className="py-2.5 px-4 font-mono text-sky-400">{item.code}</td>
                          <td className="py-2.5 px-3 text-slate-300">{item.category}</td>
                          <td className="py-2.5 px-3 text-white">{item.description}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">{item.volume}</td>
                          <td className="py-2.5 px-2 text-slate-300">{item.unit}</td>
                          {!isBoqTab && (
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                              {formatRupiah(item.unitPrice)}
                            </td>
                          )}
                          {!isBoqTab && (
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-white">
                              {formatRupiah(item.totalPrice)}
                            </td>
                          )}
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void duplicateRabItem(item)}
                                aria-label={`Duplikasi ${item.code}`}
                                className="p-1.5 rounded-[5px] text-sky-400 hover:bg-sky-500/15"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditRab(item)}
                                aria-label={`Edit ${item.code}`}
                                className="p-1.5 rounded-[5px] text-amber-400 hover:bg-amber-500/15"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRab(item)}
                                aria-label={`Hapus ${item.code}`}
                                className="p-1.5 rounded-[5px] text-rose-400 hover:bg-rose-500/15"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!isBoqTab && (
                        <tr className="bg-[#061627]/70 border-b border-sky-400/15">
                          <td colSpan={6} className="py-2 px-4 text-right text-[11.5px] font-semibold text-slate-300">
                            Subtotal {group.category}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-sky-400">
                            {formatRupiah(group.subtotal)}
                          </td>
                          <td />
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {!isBoqTab && (
              <div className="px-5 py-3.5 bg-[#051220] border-t border-sky-400/20 flex items-center justify-between">
                <span className="text-[13px] font-bold text-white uppercase tracking-wide">
                  Grand Total RAB
                </span>
                <span className="text-[18px] font-bold font-mono tabular-nums text-[#F59E0B]">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RAB Modal */}
      <Modal
        open={rabModalOpen}
        onClose={() => setRabModalOpen(false)}
        title={editingRab ? 'Edit Item Pekerjaan' : 'Tambah Item Pekerjaan Baru'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveRab(e)} className="space-y-3.5 text-[12.5px]">
          {/* Searchable Excel Catalog Picker Card */}
          <div className="p-3.5 rounded-[8px] bg-[#051426] border border-sky-400/25 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-white">
                Pilih dari Daftar Harga Kontrak (Excel)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportRabCatalogTemplate}
                  className="text-[11px] text-slate-300 hover:text-white underline-offset-2 hover:underline"
                >
                  Template Excel
                </button>
                <button
                  type="button"
                  disabled={catalogImporting}
                  onClick={() => {
                    setCatalogImportMode('replace');
                    catalogFileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] bg-[#081C30] border border-sky-400/30 text-sky-300 hover:text-white hover:border-sky-400/60 text-[11px] font-medium"
                >
                  <Upload className="w-3 h-3" />
                  {catalogImporting ? 'Mengimpor...' : 'Impor Database Excel'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCatalogPickerOpen((v) => !v)}
              className="w-full px-3 py-2 rounded-[7px] bg-[#041526] border border-sky-400/35 text-left flex items-center justify-between gap-2 hover:border-sky-400/60 transition-colors"
            >
              <span className={selectedCatalogItem ? 'text-white font-medium truncate' : 'text-amber-400 font-medium truncate'}>
                {selectedCatalogItem
                  ? `${selectedCatalogItem.code} — ${selectedCatalogItem.description}`
                  : '-- Cari / Pilih Item Harga Kontrak --'}
              </span>
              {catalogPickerOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {catalogPickerOpen && (
              <div className="p-2.5 rounded-[7px] bg-[#041322] border border-sky-400/20 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => {
                      setCatalogSearch(e.target.value);
                      setPickerLimit(100);
                    }}
                    placeholder="Find: kode, nomor, satuan, atau uraian pekerjaan..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-[6px] bg-[#06182B] border border-sky-400/25 text-[12px] text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400/60"
                  />
                </div>

                {rabCatalogItems.length === 0 ? (
                  <div className="py-5 px-3 text-center text-[11.5px] text-slate-400">
                    Belum ada database item RAB dari Excel. Klik <strong className="text-sky-300">Impor Database Excel</strong> di atas untuk mengimpor daftar harga satuan &amp; satuan.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-1">
                      <span>
                        Menampilkan <strong className="text-slate-200">{liveCatalogSearch.matches.length}</strong> dari{' '}
                        <strong className="text-slate-200">{liveCatalogSearch.totalMatches}</strong> item
                      </span>
                      {liveCatalogSearch.totalMatches > liveCatalogSearch.matches.length && (
                        <button
                          type="button"
                          onClick={() => setPickerLimit(Math.max(liveCatalogSearch.totalMatches, 5000))}
                          className="text-sky-300 hover:text-sky-200 font-medium underline underline-offset-2"
                        >
                          Tampilkan semua ({liveCatalogSearch.totalMatches} item)
                        </button>
                      )}
                    </div>
                    <div className="max-h-52 overflow-y-auto divide-y divide-sky-400/10 pr-1">
                      {liveCatalogSearch.matches.length === 0 ? (
                        <div className="py-4 text-center text-[11.5px] text-slate-400">
                          Tidak ada item yang cocok dengan pencarian &ldquo;{catalogSearch}&rdquo;.
                        </div>
                      ) : (
                        liveCatalogSearch.matches.map((item) => {
                          const isSelected = selectedCatalogItem?.id === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectCatalogItem(item)}
                              className={`w-full text-left px-2.5 py-2 rounded-[5px] transition-colors flex items-start gap-2.5 ${
                                isSelected ? 'bg-sky-500/15' : 'hover:bg-[#0A223B]'
                              }`}
                            >
                              <span className="font-mono text-[11px] font-semibold text-amber-400 shrink-0 pt-0.5 min-w-[74px]">
                                {item.code}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-[12px] text-white leading-snug break-words">
                                  {item.description}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                                  <span className="text-emerald-400 font-semibold">
                                    {formatRupiah(item.unitPrice)}
                                  </span>
                                  <span className="text-slate-400">/ {item.unit}</span>
                                  <span className="text-sky-400/80 font-sans text-[10.5px]">• {item.category}</span>
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Memilih item mengisi <strong className="text-slate-200">Kode</strong>, <strong className="text-slate-200">Kategori</strong>, <strong className="text-slate-200">Uraian</strong>, <strong className="text-slate-200">Satuan</strong>, dan <strong className="text-slate-200">Harga Satuan</strong> secara otomatis. Volume tetap diisi sesuai kondisi RAB proyek.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
              <select
                value={rabForm.projectId}
                onChange={(e) => setRabForm({ ...rabForm, projectId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {projects.length === 0 && <option value="">Umum / Tanpa Proyek</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kode Item</label>
              <input
                value={rabForm.code}
                onChange={(e) => setRabForm({ ...rabForm, code: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-[11px] text-slate-400">Kategori</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInlineAddCategoryOpen((prev) => !prev)}
                    className="text-[11px] font-medium text-sky-300 hover:text-sky-200"
                  >
                    + Tambah Kategori
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryModalOpen(true)}
                    className="text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    Kelola
                  </button>
                </div>
              </div>
              <select
                aria-label="Kategori Item RAB"
                value={rabForm.category}
                onChange={(e) => {
                  if (e.target.value === '__add_new__') {
                    setInlineAddCategoryOpen(true);
                    return;
                  }
                  setRabForm({ ...rabForm, category: e.target.value as RabCategory });
                }}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__add_new__">+ Tambah Kategori Baru...</option>
              </select>
              {inlineAddCategoryOpen && (
                <div className="mt-2 p-2 rounded-[6px] bg-[#041322] border border-sky-400/30 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={inlineCategoryInput}
                    onChange={(e) => setInlineCategoryInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveInlineCategory();
                      }
                    }}
                    placeholder="Nama kategori baru..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[5px] bg-[#06182B] border border-sky-400/25 text-[12px] text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
                    autoFocus
                  />
                  <button
                    type="button"
                    disabled={savingCategory}
                    onClick={() => void handleSaveInlineCategory()}
                    className="px-2.5 py-1.5 rounded-[5px] bg-[#EA7818] hover:bg-[#d96c12] disabled:opacity-50 text-white text-[11.5px] font-semibold shrink-0"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInlineAddCategoryOpen(false);
                      setInlineCategoryInput('');
                    }}
                    className="px-2 py-1.5 rounded-[5px] border border-sky-400/20 text-slate-300 hover:bg-white/5 text-[11.5px] shrink-0"
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Satuan</label>
              <input
                value={rabForm.unit}
                onChange={(e) => setRabForm({ ...rabForm, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="m3 / m2 / kg / ls"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Volume</label>
              <input
                type="number"
                step="any"
                value={rabForm.volume}
                onChange={(e) => setRabForm({ ...rabForm, volume: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Harga Satuan (Rp)</label>
              <input
                type="number"
                value={rabForm.unitPrice}
                onChange={(e) => setRabForm({ ...rabForm, unitPrice: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Uraian Pekerjaan *</label>
            <input
              required
              value={rabForm.description}
              onChange={(e) => setRabForm({ ...rabForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              placeholder="Contoh: Pekerjaan Cor Kolom Beton K-350"
            />
          </div>

          {/* Optional Link ke Analisa Harga Satuan (AHSP) */}
          {ahspItems.length > 0 && (
            <div className="rounded-[7px] bg-[#051426] border border-sky-400/20 overflow-hidden">
              <button
                type="button"
                onClick={() => setAhspLinkOpen((v) => !v)}
                className="w-full px-3 py-2 text-left flex items-center justify-between text-[12px] text-slate-200 hover:bg-white/5"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <Wrench className="w-3.5 h-3.5 text-amber-400" />
                  Link ke Analisa Harga Satuan (AHSP)
                </span>
                {ahspLinkOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
              </button>
              {ahspLinkOpen && (
                <div className="p-2 border-t border-sky-400/15 max-h-36 overflow-y-auto divide-y divide-sky-400/10">
                  {ahspItems.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setRabForm((prev) => ({
                          ...prev,
                          code: prev.description.trim() ? prev.code : a.code,
                          description: prev.description.trim() ? prev.description : a.description,
                          unitPrice: String(a.totalUnitPrice),
                        }));
                        setAhspLinkOpen(false);
                      }}
                      className="w-full text-left px-2 py-1.5 hover:bg-[#0A223B] rounded flex items-center justify-between gap-2 text-[11.5px]"
                    >
                      <span className="text-slate-200 truncate">
                        <strong className="font-mono text-sky-400 mr-2">{a.code}</strong>
                        {a.description}
                      </span>
                      <span className="font-mono text-amber-400 shrink-0">{formatRupiah(a.totalUnitPrice)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="p-3 rounded-[7px] bg-[#051220] border border-sky-400/20 flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-amber-400" />
              Total Harga Otomatis (Volume × Harga Satuan)
            </span>
            <span className="font-mono font-bold text-amber-400 tabular-nums">{formatRupiah(liveTotalPreview)}</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRabModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              Simpan Item
            </button>
          </div>
        </form>
      </Modal>

      {/* Backup Volume Modal */}
      <Modal open={bvModalOpen} onClose={() => setBvModalOpen(false)} title="Tambah Backup Volume">
        <form onSubmit={(e) => void handleSaveBv(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Proyek</label>
              <select
                value={bvForm.projectId}
                onChange={(e) => setBvForm({ ...bvForm, projectId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Hubungkan ke Item RAB</label>
              <select
                value={bvForm.rabItemId}
                onChange={(e) => setBvForm({ ...bvForm, rabItemId: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
              >
                <option value="">— Opsional —</option>
                {rabItems.map((r) => (
                  <option key={r.id} value={r.id}>{r.code} - {r.description}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kode</label>
              <input value={bvForm.code} onChange={(e) => setBvForm({ ...bvForm, code: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" placeholder="BV-04" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Formula</label>
              <select value={bvForm.formula} onChange={(e) => setBvForm({ ...bvForm, formula: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white">
                <option value="P x L x T x Jml">P x L x T x Jml</option>
                <option value="P x L x Jml">P x L x Jml</option>
                <option value="P x T x Jml">P x T x Jml</option>
                <option value="P x Jml">P x Jml</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Uraian *</label>
            <input required value={bvForm.description} onChange={(e) => setBvForm({ ...bvForm, description: e.target.value })} className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white" />
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Panjang</label>
              <input type="number" step="any" value={bvForm.length} onChange={(e) => setBvForm({ ...bvForm, length: e.target.value })} className="w-full px-2.5 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Lebar</label>
              <input type="number" step="any" value={bvForm.width} onChange={(e) => setBvForm({ ...bvForm, width: e.target.value })} className="w-full px-2.5 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tinggi</label>
              <input type="number" step="any" value={bvForm.height} onChange={(e) => setBvForm({ ...bvForm, height: e.target.value })} className="w-full px-2.5 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Jumlah</label>
              <input type="number" step="any" value={bvForm.count} onChange={(e) => setBvForm({ ...bvForm, count: e.target.value })} className="w-full px-2.5 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono" />
            </div>
          </div>

          <div className="p-3 rounded-[7px] bg-[#051220] border border-sky-400/20 flex items-center justify-between">
            <span className="text-slate-400">Volume Terhitung</span>
            <span className="font-mono font-bold text-emerald-400 tabular-nums">{liveBvPreview} {bvForm.unit}</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBvModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">Simpan Volume</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteRab)}
        onCancel={() => setConfirmDeleteRab(null)}
        onConfirm={() => {
          if (confirmDeleteRab) void deleteRabItem(confirmDeleteRab.id).catch(() => undefined);
          setConfirmDeleteRab(null);
        }}
        title="Hapus Item RAB"
        message={`Hapus item "${confirmDeleteRab?.description}" dari daftar RAB?`}
      />

      <ConfirmDialog
        open={confirmDeleteAllRab}
        onCancel={() => setConfirmDeleteAllRab(false)}
        onConfirm={() => {
          const targetProject = selectedProject;
          setConfirmDeleteAllRab(false);
          setDeletingAllRab(true);
          void deleteAllRabItems(targetProject)
            .catch(() => undefined)
            .finally(() => setDeletingAllRab(false));
        }}
        title="Hapus Semua Item RAB"
        confirmLabel="Hapus Semua"
        message={
          selectedProject === 'all'
            ? `Apakah Anda yakin ingin menghapus semua ${filteredRabs.length} item RAB di seluruh proyek? Tindakan ini tidak dapat dibatalkan.`
            : `Apakah Anda yakin ingin menghapus semua ${filteredRabs.length} item RAB pada proyek "${projects.find((p) => p.id === selectedProject)?.name || 'terpilih'}"? Tindakan ini tidak dapat dibatalkan.`
        }
      />
      <ConfirmDialog
        open={Boolean(confirmDeleteAhsp)}
        onCancel={() => setConfirmDeleteAhsp(null)}
        onConfirm={() => {
          if (confirmDeleteAhsp) void deleteAhspItem(confirmDeleteAhsp.id).catch(() => undefined);
          setConfirmDeleteAhsp(null);
        }}
        title="Hapus Analisa Harga"
        message={`Hapus analisa "${confirmDeleteAhsp?.description}" dari daftar AHSP?`}
      />

      <Modal
        open={ahspModalOpen}
        onClose={() => setAhspModalOpen(false)}
        title={editingAhsp ? 'Edit Analisa Harga (AHSP)' : 'Tambah Analisa Harga (AHSP)'}
      >
        <form onSubmit={(e) => void handleSaveAhsp(e)} className="space-y-3 text-[12.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kode AHSP *</label>
              <input
                required
                value={ahspForm.code}
                onChange={(e) => setAhspForm({ ...ahspForm, code: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
                placeholder="AHS-STR-01"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Uraian Analisa Pekerjaan *</label>
              <input
                required
                value={ahspForm.description}
                onChange={(e) => setAhspForm({ ...ahspForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
                placeholder="Contoh: 1 m3 Beton Bertulang Mutu K-350"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Komponen Upah (Rp)</label>
              <input
                type="number"
                min="0"
                value={ahspForm.laborCost}
                onChange={(e) => setAhspForm({ ...ahspForm, laborCost: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Komponen Material (Rp)</label>
              <input
                type="number"
                min="0"
                value={ahspForm.materialCost}
                onChange={(e) => setAhspForm({ ...ahspForm, materialCost: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Komponen Alat (Rp)</label>
              <input
                type="number"
                min="0"
                value={ahspForm.equipmentCost}
                onChange={(e) => setAhspForm({ ...ahspForm, equipmentCost: e.target.value })}
                className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white font-mono"
              />
            </div>
          </div>

          <div className="p-3 rounded-[7px] bg-[#051220] border border-sky-400/20 flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-amber-400" />
              Harga Satuan Total (Upah + Material + Alat)
            </span>
            <span className="font-mono font-bold text-amber-400 tabular-nums">{formatRupiah(liveAhspPreview)}</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAhspModalOpen(false)} className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 rounded-[6px] bg-[#EA7818] text-white font-semibold">
              Simpan Analisa
            </button>
          </div>
        </form>
      </Modal>

      {/* Database Item RAB (Excel) Manager Modal */}
      <Modal
        open={catalogModalOpen}
        onClose={() => setCatalogModalOpen(false)}
        title="Database Item RAB (Excel)"
        subtitle="Impor daftar harga satuan & satuan dari Excel agar dapat dipilih otomatis saat menambah item RAB."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-3 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[7px] bg-[#051426] border border-sky-400/20">
            <div>
              <div className="text-white font-semibold">
                {rabCatalogItems.length} item referensi tersimpan
              </div>
              <div className="text-[11px] text-slate-400">
                {rabCatalogItems[0]?.sourceFileName
                  ? `Sumber terakhir: ${rabCatalogItems[0].sourceFileName}`
                  : 'Mendukung kolom: Kode, Kategori/Jenis Pekerjaan, Uraian Pekerjaan, Satuan, Harga Satuan.'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportRabCatalogTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#081C30] border border-sky-400/20 text-slate-200 hover:border-sky-400/40"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Unduh Template
              </button>
              <button
                type="button"
                disabled={catalogImporting}
                onClick={() => {
                  setCatalogImportMode('replace');
                  catalogFileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] text-white font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                {catalogImporting ? 'Mengimpor...' : 'Impor Excel (Ganti)'}
              </button>
              {rabCatalogItems.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={catalogImporting}
                    onClick={() => {
                      setCatalogImportMode('append');
                      catalogFileInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#081C30] border border-sky-400/25 text-sky-300 hover:border-sky-400/50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearCatalog(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Database
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={catalogManageSearch}
              onChange={(e) => setCatalogManageSearch(e.target.value)}
              placeholder="Cari item dalam database Excel..."
              className="w-full pl-8 pr-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/20 text-white"
            />
          </div>

          {rabCatalogItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-slate-300">
              <span>
                Menampilkan <strong className="text-white">{manageCatalogSearch.matches.length}</strong> dari{' '}
                <strong className="text-white">{manageCatalogSearch.totalMatches}</strong> item
              </span>
              {manageCatalogSearch.totalMatches > 200 && (
                <button
                  type="button"
                  onClick={() => setManageShowAll((prev) => !prev)}
                  className="text-sky-300 hover:text-sky-200 font-medium underline underline-offset-2"
                >
                  {manageShowAll
                    ? 'Batasi 200 item teratas'
                    : `Tampilkan Semua (${manageCatalogSearch.totalMatches} item)`}
                </button>
              )}
            </div>
          )}

          <div className="bg-[#041526] border border-sky-400/15 rounded-[7px] overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="sticky top-0 bg-[#061627] border-b border-sky-400/15 text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Kode</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Kategori</th>
                  <th className="py-2.5 px-3">Uraian Pekerjaan</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Satuan</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Harga Satuan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {manageCatalogSearch.matches.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      {rabCatalogItems.length === 0
                        ? 'Belum ada data di database Excel. Klik "Impor Excel (Ganti)" untuk memuat file Excel.'
                        : 'Tidak ada item yang cocok dengan pencarian.'}
                    </td>
                  </tr>
                ) : (
                  manageCatalogSearch.matches.map((item) => (
                    <tr key={item.id} className="hover:bg-[#0C2540]/50">
                      <td className="py-2 px-3 font-mono text-amber-400 whitespace-nowrap">{item.code}</td>
                      <td className="py-2 px-3 text-slate-300 whitespace-nowrap">{item.category}</td>
                      <td className="py-2 px-3 text-white">{item.description}</td>
                      <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{item.unit}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                        {formatRupiah(item.unitPrice)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmClearCatalog}
        onCancel={() => setConfirmClearCatalog(false)}
        onConfirm={() => {
          setConfirmClearCatalog(false);
          void clearRabCatalogItems().catch(() => undefined);
        }}
        title="Hapus Database Item RAB"
        confirmLabel="Hapus Database"
        message={`Hapus seluruh ${rabCatalogItems.length} item referensi dari database Excel? Item RAB proyek yang sudah ditambahkan tidak akan berubah.`}
      />

      {/* Preview & Column Mapping Modal for Excel Catalog Import */}
      <Modal
        open={Boolean(importDraft)}
        onClose={() => !catalogImporting && setImportDraft(null)}
        title="Pratinjau & Pemetaan Kolom Excel"
        subtitle={
          importDraft
            ? `File: ${importDraft.inspection.fileName} (${catalogImportMode === 'replace' ? 'Ganti Database' : 'Tambahkan ke Database'})`
            : undefined
        }
        maxWidth="max-w-4xl"
      >
        {importDraft && draftSheet && (
          <div className="space-y-3.5 text-[12px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-[7px] bg-[#051426] border border-sky-400/20">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Sheet Excel</label>
                <select
                  aria-label="Pilih Sheet Excel"
                  value={importDraft.sheetIndex}
                  onChange={(e) => {
                    const nextIdx = Number(e.target.value);
                    const nextSheet = importDraft.inspection.sheets[nextIdx];
                    if (!nextSheet) return;
                    const detected = detectRabCatalogLayout(nextSheet.matrix);
                    setImportDraft({
                      ...importDraft,
                      sheetIndex: nextIdx,
                      headerRowIndex: detected.headerRowIndex,
                      dataStartRowIndex: detected.dataStartRowIndex,
                      mapping: detected.mapping,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white"
                >
                  {importDraft.inspection.sheets.map((s, idx) => (
                    <option key={s.name} value={idx}>
                      {s.name} ({s.previewCount} item • {s.nonZeroPriceCount} ada harga)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Baris Header Tabel</label>
                <select
                  aria-label="Baris Header Tabel"
                  value={importDraft.headerRowIndex}
                  onChange={(e) => {
                    const nextHeaderRow = Number(e.target.value);
                    setImportDraft({
                      ...importDraft,
                      headerRowIndex: nextHeaderRow,
                      dataStartRowIndex: nextHeaderRow >= 0 ? nextHeaderRow + 1 : 0,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white"
                >
                  <option value={-1}>Tanpa Header (Data dimulai dari Baris 1)</option>
                  {draftSheet.matrix.slice(0, 25).map((row, rIdx) => {
                    const previewTxt = (Array.isArray(row) ? row : [])
                      .map((c) => String(c ?? '').replace(/\s+/g, ' ').trim())
                      .filter(Boolean)
                      .slice(0, 4)
                      .join(' | ');
                    if (!previewTxt) return null;
                    return (
                      <option key={rIdx} value={rIdx}>
                        Baris {rIdx + 1}: {previewTxt.slice(0, 75)}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-[7px] bg-[#051426] border border-sky-400/20 space-y-2.5">
              <div className="text-[11.5px] font-semibold text-white">
                Sesuaikan Pemetaan Kolom Excel
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {[
                  { key: 'code' as const, label: 'Kolom Kode / No', emptyLabel: 'Otomatis (DB-0001...)' },
                  { key: 'description' as const, label: 'Kolom Uraian Pekerjaan *', emptyLabel: '— Pilih Kolom —' },
                  { key: 'unit' as const, label: 'Kolom Satuan', emptyLabel: 'Default (ls)' },
                  { key: 'unitPrice' as const, label: 'Kolom Harga Satuan (Rp) *', emptyLabel: '— Pilih Kolom Harga —' },
                  { key: 'category' as const, label: 'Kolom Kategori (Opsional)', emptyLabel: 'Deteksi Otomatis' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-[11px] text-slate-400 mb-1">{field.label}</label>
                    <select
                      aria-label={field.label}
                      value={importDraft.mapping[field.key]}
                      onChange={(e) =>
                        setImportDraft({
                          ...importDraft,
                          mapping: {
                            ...importDraft.mapping,
                            [field.key]: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white text-[11.5px]"
                    >
                      <option value={-1}>{field.emptyLabel}</option>
                      {draftColumnOptions.map((col) => (
                        <option key={col.index} value={col.index}>
                          Kolom {col.letter} — {col.header}
                          {col.sample ? ` (${col.sample.slice(0, 28)})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {draftPreviewItems.length > 0 && draftNonZeroPriceCount === 0 && (
              <div className="p-3 rounded-[7px] bg-amber-500/10 border border-amber-500/35 text-amber-200 text-[11.5px]">
                Harga satuan pada hasil pembacaan saat ini masih <strong>Rp 0</strong>. Pastikan Anda memilih{' '}
                <strong>Sheet Excel</strong>, <strong>Baris Header</strong>, dan{' '}
                <strong>Kolom Harga Satuan (Rp)</strong> yang memuat angka harga pada file Excel Anda.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px]">
              <span className="text-slate-300">
                Terbaca <strong className="text-white">{draftPreviewItems.length} item</strong> sesuai urutan Excel
                {draftPreviewItems.length > 0 && (
                  <span className="text-slate-400">
                    {' '}
                    (menampilkan{' '}
                    <strong className="text-slate-200">
                      {previewShowAll ? draftPreviewItems.length : Math.min(draftPreviewItems.length, 100)}
                    </strong>{' '}
                    dari {draftPreviewItems.length} — seluruh {draftPreviewItems.length} item akan disimpan)
                  </span>
                )}
              </span>
              <div className="flex items-center gap-3">
                {draftPreviewItems.length > 100 && (
                  <button
                    type="button"
                    onClick={() => setPreviewShowAll((prev) => !prev)}
                    className="text-sky-300 hover:text-sky-200 font-medium underline underline-offset-2"
                  >
                    {previewShowAll
                      ? 'Batasi 100 teratas'
                      : `Tampilkan Semua (${draftPreviewItems.length} item)`}
                  </button>
                )}
                <span className={draftNonZeroPriceCount > 0 ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                  {draftNonZeroPriceCount} item memiliki Harga Satuan &gt; Rp 0
                </span>
              </div>
            </div>

            <div className="bg-[#041526] border border-sky-400/15 rounded-[7px] overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-left border-collapse text-[11.5px]">
                <thead className="sticky top-0 bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <tr>
                    <th className="py-2 px-3 whitespace-nowrap">#</th>
                    <th className="py-2 px-3 whitespace-nowrap">Kode</th>
                    <th className="py-2 px-3 whitespace-nowrap">Kategori</th>
                    <th className="py-2 px-3">Uraian Pekerjaan</th>
                    <th className="py-2 px-2 whitespace-nowrap">Satuan</th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">Harga Satuan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-400/10">
                  {draftPreviewItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Tidak ada baris item yang terbaca. Coba ubah pilihan Sheet, Baris Header, atau Kolom Uraian.
                      </td>
                    </tr>
                  ) : (
                    (previewShowAll ? draftPreviewItems : draftPreviewItems.slice(0, 100)).map((item, idx) => (
                      <tr key={`${item.code}-${idx}`} className="hover:bg-[#0C2540]/50">
                        <td className="py-1.5 px-3 font-mono text-slate-500 whitespace-nowrap">{idx + 1}</td>
                        <td className="py-1.5 px-3 font-mono text-amber-400 whitespace-nowrap">{item.code}</td>
                        <td className="py-1.5 px-3 text-slate-300 whitespace-nowrap">{item.category}</td>
                        <td className="py-1.5 px-3 text-white">{item.description}</td>
                        <td className="py-1.5 px-2 text-slate-300 whitespace-nowrap">{item.unit}</td>
                        <td
                          className={`py-1.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                            item.unitPrice > 0 ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {formatRupiah(item.unitPrice)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="sticky bottom-0 bg-[#071A2D] pt-2 pb-0.5 border-t border-sky-400/15 flex justify-end gap-2">
              <button
                type="button"
                disabled={catalogImporting}
                onClick={() => setImportDraft(null)}
                className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300 hover:bg-white/5"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={catalogImporting || draftPreviewItems.length === 0}
                onClick={() => void handleConfirmImportDraft()}
                className="px-4 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] disabled:opacity-40 text-white font-semibold"
              >
                {catalogImporting
                  ? 'Menyimpan...'
                  : `Simpan ${draftPreviewItems.length} Item ke Database`}
              </button>
            </div>
          </div>
        )}
      </Modal>
      {/* Preview & Column Mapping Modal for Direct RAB Excel Import */}
      <Modal
        open={Boolean(rabImportDraft)}
        onClose={() => !rabImporting && setRabImportDraft(null)}
        title="Pratinjau & Pemetaan Impor Excel RAB"
        subtitle={rabImportDraft ? `File: ${rabImportDraft.inspection.fileName}` : undefined}
        maxWidth="max-w-4xl"
      >
        {rabImportDraft && rabDraftSheet && (
          <div className="space-y-3.5 text-[12px]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-[7px] bg-[#051426] border border-sky-400/20">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Proyek Tujuan *</label>
                <select
                  aria-label="Proyek Tujuan Impor RAB"
                  value={rabImportDraft.targetProjectId}
                  onChange={(e) =>
                    setRabImportDraft({
                      ...rabImportDraft,
                      targetProjectId: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white"
                >
                  {projects.length === 0 && <option value="">— Belum Ada Proyek —</option>}
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Sheet Excel</label>
                <select
                  aria-label="Pilih Sheet Excel RAB"
                  value={rabImportDraft.sheetIndex}
                  onChange={(e) => {
                    const nextIdx = Number(e.target.value);
                    const nextSheet = rabImportDraft.inspection.sheets[nextIdx];
                    if (!nextSheet) return;
                    const detected = detectRabImportLayout(nextSheet.matrix);
                    setRabImportDraft({
                      ...rabImportDraft,
                      sheetIndex: nextIdx,
                      headerRowIndex: detected.headerRowIndex,
                      dataStartRowIndex: detected.dataStartRowIndex,
                      mapping: detected.mapping,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white"
                >
                  {rabImportDraft.inspection.sheets.map((s, idx) => (
                    <option key={s.name} value={idx}>
                      {s.name} ({s.previewCount} item valid)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Baris Header Tabel</label>
                <select
                  aria-label="Baris Header Tabel RAB"
                  value={rabImportDraft.headerRowIndex}
                  onChange={(e) => {
                    const nextHeaderRow = Number(e.target.value);
                    setRabImportDraft({
                      ...rabImportDraft,
                      headerRowIndex: nextHeaderRow,
                      dataStartRowIndex: nextHeaderRow >= 0 ? nextHeaderRow + 1 : 0,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white"
                >
                  <option value={-1}>Tanpa Header (Data dimulai dari Baris 1)</option>
                  {rabDraftSheet.matrix.slice(0, 30).map((row, rIdx) => {
                    const previewTxt = (Array.isArray(row) ? row : [])
                      .map((c) => String(c ?? '').replace(/\s+/g, ' ').trim())
                      .filter(Boolean)
                      .slice(0, 4)
                      .join(' | ');
                    if (!previewTxt) return null;
                    return (
                      <option key={rIdx} value={rIdx}>
                        Baris {rIdx + 1}: {previewTxt.slice(0, 65)}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-[7px] bg-[#051426] border border-sky-400/20 space-y-2.5">
              <div className="text-[11.5px] font-semibold text-white">
                Sesuaikan Pemetaan Kolom RAB
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {[
                  { key: 'code' as const, label: 'Kolom Kode / No', emptyLabel: 'Otomatis (IMP-1...)' },
                  { key: 'description' as const, label: 'Kolom Uraian Pekerjaan *', emptyLabel: '— Pilih Kolom —' },
                  { key: 'volume' as const, label: 'Kolom Volume', emptyLabel: 'Default (1)' },
                  { key: 'unit' as const, label: 'Kolom Satuan', emptyLabel: 'Default (ls)' },
                  { key: 'unitPrice' as const, label: 'Kolom Harga Satuan (Rp)', emptyLabel: 'Default (Rp 0)' },
                  { key: 'category' as const, label: 'Kolom Kategori / Jenis', emptyLabel: 'Deteksi Otomatis' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-[11px] text-slate-400 mb-1">{field.label}</label>
                    <select
                      aria-label={`RAB ${field.label}`}
                      value={rabImportDraft.mapping[field.key]}
                      onChange={(e) =>
                        setRabImportDraft({
                          ...rabImportDraft,
                          mapping: {
                            ...rabImportDraft.mapping,
                            [field.key]: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white text-[11.5px]"
                    >
                      <option value={-1}>{field.emptyLabel}</option>
                      {rabDraftColumnOptions.map((col) => (
                        <option key={col.index} value={col.index}>
                          Kolom {col.letter} — {col.header}
                          {col.sample ? ` (${col.sample.slice(0, 24)})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[7px] bg-[#041526] border border-sky-400/15 text-[11.5px]">
              <div className="space-y-0.5">
                <div className="text-slate-200">
                  Terbaca <strong className="text-emerald-400">{rabDraftParsed.items.length} item RAB valid</strong>
                  {(rabDraftParsed.stats.skippedEmptyRows > 0 ||
                    rabDraftParsed.stats.skippedSectionRows > 0 ||
                    rabDraftParsed.stats.skippedSummaryRows > 0) && (
                    <span className="text-slate-400">
                      {' '}
                      • Dilewati otomatis:{' '}
                      {[
                        rabDraftParsed.stats.skippedEmptyRows > 0
                          ? `${rabDraftParsed.stats.skippedEmptyRows} baris kosong`
                          : null,
                        rabDraftParsed.stats.skippedSectionRows > 0
                          ? `${rabDraftParsed.stats.skippedSectionRows} baris judul/sub`
                          : null,
                        rabDraftParsed.stats.skippedSummaryRows > 0
                          ? `${rabDraftParsed.stats.skippedSummaryRows} baris subtotal/total`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  Estimasi Total Nilai Impor:{' '}
                  <strong className="font-mono text-amber-400">{formatRupiah(rabDraftTotalBudget)}</strong>
                </div>
              </div>
              {rabDraftParsed.items.length > 100 && (
                <button
                  type="button"
                  onClick={() => setRabPreviewShowAll((prev) => !prev)}
                  className="text-sky-300 hover:text-sky-200 font-medium underline underline-offset-2"
                >
                  {rabPreviewShowAll
                    ? 'Batasi 100 teratas'
                    : `Tampilkan Semua (${rabDraftParsed.items.length} item)`}
                </button>
              )}
            </div>

            {rabDraftParsed.items.length === 0 && (
              <div className="p-3 rounded-[7px] bg-amber-500/10 border border-amber-500/35 text-amber-200 text-[11.5px]">
                Tidak ada item RAB valid yang terbaca. Baris kosong, nomor urut tanpa uraian, judul bab, dan subtotal otomatis diabaikan agar tidak menginput data kosong. Periksa pilihan <strong>Sheet Excel</strong>, <strong>Baris Header</strong>, atau <strong>Kolom Uraian Pekerjaan</strong> di atas.
              </div>
            )}

            <div className="bg-[#041526] border border-sky-400/15 rounded-[7px] overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-left border-collapse text-[11.5px]">
                <thead className="sticky top-0 bg-[#061627] border-b border-sky-400/15 text-slate-400">
                  <tr>
                    <th className="py-2 px-3 whitespace-nowrap">#</th>
                    <th className="py-2 px-3 whitespace-nowrap">Kode</th>
                    <th className="py-2 px-3 whitespace-nowrap">Kategori</th>
                    <th className="py-2 px-3">Uraian Pekerjaan</th>
                    <th className="py-2 px-2 text-right whitespace-nowrap">Vol</th>
                    <th className="py-2 px-2 whitespace-nowrap">Sat</th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">Harga Satuan</th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-400/10">
                  {rabDraftParsed.items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Belum ada item RAB valid untuk diimpor.
                      </td>
                    </tr>
                  ) : (
                    (rabPreviewShowAll ? rabDraftParsed.items : rabDraftParsed.items.slice(0, 100)).map((item, idx) => (
                      <tr key={`${item.code}-${idx}`} className="hover:bg-[#0C2540]/50">
                        <td className="py-1.5 px-3 font-mono text-slate-500 whitespace-nowrap">{idx + 1}</td>
                        <td className="py-1.5 px-3 font-mono text-sky-400 whitespace-nowrap">{item.code}</td>
                        <td className="py-1.5 px-3 text-slate-300 whitespace-nowrap">{item.category}</td>
                        <td className="py-1.5 px-3 text-white">{item.description}</td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums text-white whitespace-nowrap">
                          {item.volume}
                        </td>
                        <td className="py-1.5 px-2 text-slate-300 whitespace-nowrap">{item.unit}</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {formatRupiah(item.unitPrice)}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                          {formatRupiah(calculateRabTotal(item.volume, item.unitPrice))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="sticky bottom-0 bg-[#071A2D] pt-2 pb-0.5 border-t border-sky-400/15 flex justify-end gap-2">
              <button
                type="button"
                disabled={rabImporting}
                onClick={() => setRabImportDraft(null)}
                className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300 hover:bg-white/5"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={rabImporting || rabDraftParsed.items.length === 0 || !rabImportDraft.targetProjectId}
                onClick={() => void handleConfirmRabImportDraft()}
                className="px-4 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] disabled:opacity-40 text-white font-semibold"
              >
                {rabImporting
                  ? 'Mengimpor...'
                  : `Impor ${rabDraftParsed.items.length} Item ke RAB`}
              </button>
            </div>
          </div>
        )}
      </Modal>
      {/* Manage Custom RAB Categories Modal */}
      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="Kelola Kategori Pekerjaan RAB"
        subtitle="Tambahkan kategori baru sesuai struktur pekerjaan proyek Anda."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-[12.5px]">
          <form onSubmit={(e) => void handleSaveCategoryModal(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
              placeholder="Contoh: Pekerjaan Pondasi Dalam, Lansekap..."
              className="flex-1 min-w-0 px-3 py-2 rounded-[6px] bg-[#041526] border border-sky-400/25 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
            />
            <button
              type="submit"
              disabled={savingCategory || !newCategoryInput.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] disabled:opacity-40 text-white font-semibold shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah
            </button>
          </form>

          <div className="bg-[#041526] border border-sky-400/15 rounded-[7px] divide-y divide-sky-400/10 max-h-72 overflow-y-auto">
            {DEFAULT_RAB_CATEGORIES.map((cat) => (
              <div key={cat} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-200">{cat}</span>
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">Bawaan</span>
              </div>
            ))}
            {rabCategories.map((cat) => (
              <div key={cat.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[#071D34]/40">
                <span className="text-white font-medium">{cat.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10.5px] px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">Kustom</span>
                  <button
                    type="button"
                    onClick={() => void deleteRabCategory(cat.id)}
                    aria-label={`Hapus kategori ${cat.name}`}
                    className="p-1 rounded-[5px] text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCategoryModalOpen(false)}
              className="px-4 py-2 rounded-[6px] border border-sky-400/20 text-slate-300 hover:bg-white/5"
            >
              Tutup
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
